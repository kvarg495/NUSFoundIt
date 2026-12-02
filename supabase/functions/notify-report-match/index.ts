import { withSupabase } from "@supabase/server";
import venuesData from "../_shared/venues.json" with { type: "json" };
import { createMatchingEngine, type VenueData } from "../_shared/matching.ts";

type ReportTable = "found_items" | "lost_items";
type ReportRow = Record<string, unknown>;
type MatchItem = {
    itemName: string;
    category: string;
    description: string;
    location: string;
    date: string;
};
type WebhookPayload = {
    type: string;
    schema: string;
    table: string;
    record: ReportRow | null;
};

const matchingEngine = createMatchingEngine(venuesData as VenueData);

function isRecord(value: unknown): value is ReportRow {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function dateLabel(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function toFoundItem(row: ReportRow): MatchItem | null {
    const { item_name, category, description, location_found, date_found } = row;
    const date = dateLabel(date_found);
    if ([item_name, category, description, location_found].some((value) => typeof value !== "string") || !date) {
        return null;
    }
    return {
        itemName: item_name as string,
        category: category as string,
        description: description as string,
        location: location_found as string,
        date,
    };
}

function toLostItem(row: ReportRow): MatchItem | null {
    const { item_name, category, description, location_lost, date_lost } = row;
    const date = dateLabel(date_lost);
    if ([item_name, category, description, location_lost].some((value) => typeof value !== "string") || !date) {
        return null;
    }
    return {
        itemName: item_name as string,
        category: category as string,
        description: description as string,
        location: location_lost as string,
        date,
    };
}

function getAlerts(value: unknown): Record<string, unknown> {
    return isRecord(value) ? value : {};
}

function escapeHtml(value: string): string {
    const entities: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
    };
    return value.replace(/[&<>"]/g, (character) => entities[character] ?? character);
}

function buildMessage(type: "found" | "lost", item: MatchItem, score: number): string {
    const description = type === "found"
        ? `A newly reported found item <i>"${escapeHtml(item.itemName || "Item")}"</i> matches your lost item report`
        : `A newly reported lost item <i>"${escapeHtml(item.itemName || "Item")}"</i> matches your found item report`;
    const contactLabel = type === "found" ? "contact the finder" : "contact the owner";
    return `<b>🔴 NUSFoundIt Match Alert! 🔴</b>

${description} with a <b>Match Score of ${score}</b>!

• <b>Category:</b> ${escapeHtml(item.category || "N/A")}
• <b>Location:</b> ${escapeHtml(item.location || "N/A")}
• <b>Date:</b> ${escapeHtml(item.date || "N/A")}

Open the NUSFoundIt app to view more details and ${contactLabel}! <i>(To opt out of Match Alerts, disable alerts on your item report.)</i>`;
}

export default {
    fetch: withSupabase({ auth: "secret:report_webhooks_v2" }, async (request, { supabaseAdmin }) => {
        if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });

        let payload: WebhookPayload;
        try {
            payload = await request.json();
        } catch {
            return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        if (
            payload?.type !== "INSERT" ||
            payload.schema !== "public" ||
            !["found_items", "lost_items"].includes(payload.table) ||
            !isRecord(payload.record)
        ) {
            return Response.json({ error: "Unsupported database event" }, { status: 400 });
        }

        const newTable = payload.table as ReportTable;
        const newType = newTable === "found_items" ? "found" : "lost";
        const newItem = newType === "found" ? toFoundItem(payload.record) : toLostItem(payload.record);
        if (!newItem) return Response.json({ error: "Invalid report record" }, { status: 400 });

        const candidateTable: ReportTable = newType === "found" ? "lost_items" : "found_items";
        const columns = candidateTable === "found_items"
            ? "item_name,category,description,location_found,date_found,telegram_alerts"
            : "item_name,category,description,location_lost,date_lost,telegram_alerts";
        const { data: candidates, error } = await supabaseAdmin.from(candidateTable).select(columns);
        if (error) {
            console.error("Unable to load reports for matching", error.message);
            return Response.json({ error: "Unable to process report matches" }, { status: 500 });
        }

        const sends: Promise<void>[] = [];
        for (const candidate of candidates ?? []) {
            const otherItem = newType === "found" ? toLostItem(candidate) : toFoundItem(candidate);
            if (!otherItem) continue;
            const alerts = getAlerts(candidate.telegram_alerts);
            if (Object.keys(alerts).length === 0) continue;

            const foundItem = newType === "found"
                ? { ...newItem, locationFound: newItem.location, dateFound: newItem.date }
                : { ...otherItem, locationFound: otherItem.location, dateFound: otherItem.date };
            const lostItem = newType === "lost"
                ? { ...newItem, locationLost: newItem.location, dateLost: newItem.date }
                : { ...otherItem, locationLost: otherItem.location, dateLost: otherItem.date };
            const score = matchingEngine.getMatchScore(foundItem, lostItem);

            for (const [chatId, thresholdValue] of Object.entries(alerts)) {
                const threshold = typeof thresholdValue === "number" ||
                    (typeof thresholdValue === "string" && thresholdValue.trim() !== "")
                    ? Number(thresholdValue)
                    : Number.NaN;
                if (!chatId.trim() || !Number.isFinite(threshold) || score < threshold) continue;
                sends.push(sendTelegramMessage(chatId, buildMessage(newType, newItem, score)));
            }
        }

        const results = await Promise.allSettled(sends);
        const failures = results.filter((result) => result.status === "rejected").length;
        if (failures) {
            console.error("Telegram match alerts failed", { failureCount: failures, total: sends.length });
            return Response.json({ error: "One or more Telegram alerts failed" }, { status: 502 });
        }
        return Response.json({ sent: sends.length });
    }),
};

async function sendTelegramMessage(chatId: string, text: string): Promise<void> {
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
    if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not configured");

    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
    if (!response.ok) throw new Error(`Telegram API returned ${response.status}`);
}
