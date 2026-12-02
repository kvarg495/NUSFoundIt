import { withSupabase } from "@supabase/server";

type ReportTable = "found_items" | "lost_items";
type ReportRow = Record<string, unknown>;
type WebhookPayload = {
    type: string;
    schema: string;
    table: string;
    old_record: ReportRow | null;
};

const imagePathPattern = /^\d{13}-[a-z0-9]+\.jpg$/;

function isRecord(value: unknown): value is ReportRow {
    return typeof value === "object" && value !== null && !Array.isArray(value);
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
            payload?.type !== "DELETE" ||
            payload.schema !== "public" ||
            !["found_items", "lost_items"].includes(payload.table) ||
            !isRecord(payload.old_record)
        ) {
            return Response.json({ error: "Unsupported database event" }, { status: 400 });
        }

        const table = payload.table as ReportTable;
        const imagePath = payload.old_record.image_path;
        if (imagePath === null || imagePath === undefined || imagePath === "") {
            return Response.json({ deleted: false, reason: "No report image" });
        }
        if (typeof imagePath !== "string" || !imagePathPattern.test(imagePath)) {
            return Response.json({ error: "Invalid report image path" }, { status: 400 });
        }

        const { error } = await supabaseAdmin.storage.from("item-images").remove([imagePath]);
        if (error) {
            console.error("Unable to remove report image", { table, message: error.message });
            return Response.json({ error: "Unable to remove report image" }, { status: 502 });
        }

        return Response.json({ deleted: true });
    }),
};
