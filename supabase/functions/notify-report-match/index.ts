import { withSupabase } from "@supabase/server";
import venuesData from "../_shared/venues.json" with { type: "json" };
import { createMatchingEngine, type VenueData } from "../_shared/matching.ts";
import { handleNotifyReportMatch } from "./handler.ts";

const matchingEngine = createMatchingEngine(venuesData as VenueData);

export default {
    // privileged database access and external calls using secret key at Edge Runtime boundary
    fetch: withSupabase({ auth: "secret:report_webhooks_v2" }, async (request, { supabaseAdmin }) =>
        handleNotifyReportMatch(request, {
            getCandidates: async (table, columns) => {
                const { data, error } = await supabaseAdmin.from(table).select(columns);
                return { data, error };
            },
            getMatchScore: (foundItem, lostItem) => matchingEngine.getMatchScore(
                foundItem as unknown as Parameters<typeof matchingEngine.getMatchScore>[0],
                lostItem as unknown as Parameters<typeof matchingEngine.getMatchScore>[1],
            ),
            // bot token is separate from webhook authentication and stays server-side
            sendTelegramMessage,
        }),
    ),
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
