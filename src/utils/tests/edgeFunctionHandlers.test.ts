import { handleCleanupReportImage } from "../../../supabase/functions/cleanup-report-image/handler";
import { handleNotifyReportMatch } from "../../../supabase/functions/notify-report-match/handler";

// keep fixtures in the same database webhook format used by the handlers.
function webhookRequest(payload: unknown): Request {
    return new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
}

const foundReport = {
    item_name: "Laptop charger",
    category: "Electronics",
    description: "White laptop charger",
    location_found: "COM3",
    date_found: "2026-11-28",
};

// create similar test reports to easily activate matching threshold
const lostReport = {
    item_name: "Laptop charger",
    category: "Electronics",
    description: "White laptop charger",
    location_lost: "COM3",
    date_lost: "2026-11-28",
};

// directly injecting services keeps test independent of supabase, storage and telegram. 
describe("notify-report-match handler", () => {
    test("sends alerts for found reports when the score meets each subscriber threshold", async () => {
        const getCandidates = jest.fn().mockResolvedValue({
            data: [{ ...lostReport, telegram_alerts: { "chat-1": 8, "chat-2": 9 } }],
            error: null,
        });
        const sendTelegramMessage = jest.fn().mockResolvedValue(undefined);

        const response = await handleNotifyReportMatch(webhookRequest({
            type: "INSERT",
            schema: "public",
            table: "found_items",
            record: foundReport,
        }), {
            getCandidates,
            getMatchScore: () => 8,
            sendTelegramMessage,
        });

        expect(await response.json()).toEqual({ sent: 1 });
        expect(getCandidates).toHaveBeenCalledWith(
            "lost_items",
            "item_name,category,description,location_lost,date_lost,telegram_alerts",
        );
        expect(sendTelegramMessage).toHaveBeenCalledWith("chat-1", expect.stringContaining("Match Score of 8"));
    });

    test("checks found reports for a new lost report and skips below-threshold alerts", async () => {
        const getCandidates = jest.fn().mockResolvedValue({
            data: [{ ...foundReport, telegram_alerts: { "chat-1": 9 } }],
            error: null,
        });
        const sendTelegramMessage = jest.fn();

        const response = await handleNotifyReportMatch(webhookRequest({
            type: "INSERT",
            schema: "public",
            table: "lost_items",
            record: lostReport,
        }), {
            getCandidates,
            getMatchScore: () => 8,
            sendTelegramMessage,
        });

        expect(await response.json()).toEqual({ sent: 0 });
        expect(getCandidates).toHaveBeenCalledWith(
            "found_items",
            "item_name,category,description,location_found,date_found,telegram_alerts",
        );
        expect(sendTelegramMessage).not.toHaveBeenCalled();
    });

    test("rejects unsupported events without querying reports", async () => {
        const getCandidates = jest.fn();
        const response = await handleNotifyReportMatch(webhookRequest({
            type: "UPDATE",
            schema: "public",
            table: "found_items",
            record: foundReport,
        }), {
            getCandidates,
            getMatchScore: () => 0,
            sendTelegramMessage: jest.fn(),
        });

        expect(response.status).toBe(400);
        expect(getCandidates).not.toHaveBeenCalled();
    });
});

describe("cleanup-report-image handler", () => {
    test.each(["found_items", "lost_items"] as const)("removes the image for a deleted %s report", async (table) => {
        const removeImage = jest.fn().mockResolvedValue({ error: null });
        const imagePath = "1764412345678-ab12.jpg";

        const response = await handleCleanupReportImage(webhookRequest({
            type: "DELETE",
            schema: "public",
            table,
            old_record: { image_path: imagePath },
        }), { removeImage });

        expect(await response.json()).toEqual({ deleted: true });
        expect(removeImage).toHaveBeenCalledWith(imagePath);
    });

    test("does nothing when a deleted report has no image", async () => {
        const removeImage = jest.fn();
        const response = await handleCleanupReportImage(webhookRequest({
            type: "DELETE",
            schema: "public",
            table: "found_items",
            old_record: { image_path: null },
        }), { removeImage });

        expect(await response.json()).toEqual({ deleted: false, reason: "No report image" });
        expect(removeImage).not.toHaveBeenCalled();
    });

    test("rejects invalid image paths without removing a file", async () => {
        const removeImage = jest.fn();
        const response = await handleCleanupReportImage(webhookRequest({
            type: "DELETE",
            schema: "public",
            table: "lost_items",
            old_record: { image_path: "../private.jpg" },
        }), { removeImage });

        expect(response.status).toBe(400);
        expect(removeImage).not.toHaveBeenCalled();
    });
});
