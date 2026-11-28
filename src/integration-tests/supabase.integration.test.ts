import { createClient } from "@supabase/supabase-js";
import { createFoundItem, createLostItem, fetchFoundItems, fetchLostItems, updateTelegramAlert, uploadItemImage } from "@/services/itemsService";
import { getPossibleFoundMatches } from "@/utils/matching";

const admin = createClient(
    process.env.EXPO_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const createdReports: { table: "found_items" | "lost_items"; id: string }[] = [];
const createdImagePaths: string[] = [];

afterEach(async () => {
    for (const path of createdImagePaths.splice(0)) {
        const { error } = await admin.storage.from("item-images").remove([path]);
        if (error) throw error;
    }
    for (const report of createdReports.splice(0)) {
        const { error } = await admin.from(report.table).delete().eq("id", report.id);
        if (error) throw error;
    }
});

describe("Supabase integration", () => {
    test("uploads and retrieves an item image", async () => {
        const image = await uploadItemImage("dGVzdCBpbWFnZSBieXRlcw==");
        createdImagePaths.push(image.path);

        const response = await fetch(image.url);
        expect(response.ok).toBe(true);
        expect(await response.text()).toBe("test image bytes");
    });

    test("creates and retrieves a found-item report", async () => {
        const expireAt = new Date("2026-08-20T00:00:00Z");
        const id = await createFoundItem({
            itemName: "Integration Test Laptop Charger",
            category: "electronics",
            description: "White Apple laptop charger",
            locationFound: "COM3",
            dateFound: "21/07/2026",
            contactEmail: "integration@u.nus.edu",
            contactPhoneNumber: "00000000",
            imageUrl: "",
            expireAt,
            telegramAlerts: { "123456789": 8 },
        });
        createdReports.push({ table: "found_items", id });

        const { data: row, error } = await admin.from("found_items").select("*").eq("id", id).single();
        if (error) throw error;

        expect(row).toMatchObject({
            item_name: "Integration Test Laptop Charger",
            category: "electronics",
            description: "White Apple laptop charger",
            location_found: "COM3",
            date_found: "2026-07-21",
            contact_email: "integration@u.nus.edu",
            contact_phone_number: "00000000",
            image_url: null,
            telegram_alerts: { "123456789": 8 },
        });
        expect(new Date(row.expire_at).toISOString()).toBe(expireAt.toISOString());
        expect(row.created_at).toBeDefined();

        const fetched = (await fetchFoundItems()).find((item) => item.id === id);
        expect(fetched).toMatchObject({
            itemName: "Integration Test Laptop Charger",
            locationFound: "COM3",
            dateFound: "21/07/2026",
            contactEmail: "integration@u.nus.edu",
            contactPhoneNumber: "00000000",
        });
        expect(fetched?.createdAt).toBeDefined();
    });

    test("creates and retrieves a lost report with its dateLost", async () => {
        const id = await createLostItem({
            itemName: "Integration Test Laptop Charger",
            category: "electronics",
            description: "White Apple laptop charger",
            locationLost: "COM3",
            dateLost: "20/07/2026",
            contactEmail: "integration@u.nus.edu",
            contactPhoneNumber: "00000000",
            imageUrl: "",
            expireAt: new Date("2026-08-20T00:00:00Z"),
        });
        createdReports.push({ table: "lost_items", id });

        const { data: row, error } = await admin.from("lost_items").select("*").eq("id", id).single();
        if (error) throw error;

        expect(row).toMatchObject({
            item_name: "Integration Test Laptop Charger",
            location_lost: "COM3",
            date_lost: "2026-07-20",
        });
        expect(row).not.toHaveProperty("date_found");
        expect(row.created_at).toBeDefined();

        const fetched = (await fetchLostItems()).find((item) => item.id === id);
        expect(fetched?.dateLost).toBe("20/07/2026");
    });

    test("updates and removes Telegram alert preferences for both item types", async () => {
        const foundId = await createFoundItem({
            itemName: "Alert Test Found Item",
            category: "electronics",
            description: "Black wireless headphones",
            locationFound: "COM3",
            dateFound: "20/07/2026",
            contactEmail: "integration@u.nus.edu",
            contactPhoneNumber: "00000000",
            expireAt: new Date("2026-08-20T00:00:00Z"),
            telegramAlerts: { "123456789": 5, "987654321": 7 },
        });
        createdReports.push({ table: "found_items", id: foundId });

        const lostId = await createLostItem({
            itemName: "Alert Test Lost Item",
            category: "electronics",
            description: "Black wireless headphones",
            locationLost: "COM3",
            dateLost: "20/07/2026",
            contactEmail: "integration@u.nus.edu",
            contactPhoneNumber: "00000000",
            expireAt: new Date("2026-08-20T00:00:00Z"),
            telegramAlerts: { "123456789": 5, "987654321": 7 },
        });
        createdReports.push({ table: "lost_items", id: lostId });

        const alerts = [
            { type: "found" as const, table: "found_items" as const, id: foundId },
            { type: "lost" as const, table: "lost_items" as const, id: lostId },
        ];

        for (const alert of alerts) {
            await updateTelegramAlert(alert.type, alert.id, "123456789", 8);
            const { data: updated, error: updateError } = await admin.from(alert.table)
                .select("telegram_alerts").eq("id", alert.id).single();
            if (updateError) throw updateError;
            expect(updated.telegram_alerts).toEqual({ "123456789": 8, "987654321": 7 });

            await updateTelegramAlert(alert.type, alert.id, "123456789");
            const { data: removed, error: removeError } = await admin.from(alert.table)
                .select("telegram_alerts").eq("id", alert.id).single();
            if (removeError) throw removeError;
            expect(removed.telegram_alerts).toEqual({ "987654321": 7 });
        }
    });

    test("matches reports retrieved from Supabase", async () => {
        const foundId = await createFoundItem({
            itemName: "Laptop Charger",
            category: "electronics",
            description: "White Apple laptop charger",
            locationFound: "COM3",
            dateFound: "20/07/2026",
            contactEmail: "integration@u.nus.edu",
            contactPhoneNumber: "00000000",
            imageUrl: "",
            expireAt: new Date("2026-08-20T00:00:00Z"),
        });
        createdReports.push({ table: "found_items", id: foundId });

        const lostId = await createLostItem({
            itemName: "Laptop Charger",
            category: "electronics",
            description: "White Apple laptop charger",
            locationLost: "COM3",
            dateLost: "20/07/2026",
            contactEmail: "integration@u.nus.edu",
            contactPhoneNumber: "00000000",
            imageUrl: "",
            expireAt: new Date("2026-08-20T00:00:00Z"),
        });
        createdReports.push({ table: "lost_items", id: lostId });

        const [foundItems, lostItems] = await Promise.all([fetchFoundItems(), fetchLostItems()]);
        const found = foundItems.find((item) => item.id === foundId);
        const lost = lostItems.find((item) => item.id === lostId);
        expect(found).toBeDefined();
        expect(lost).toBeDefined();

        const matches = getPossibleFoundMatches(lost!, [found!]);
        expect(matches.length).toBeGreaterThan(0);
        expect(matches[0].id).toBe(foundId);
        expect(matches[0].matchScore).toBeGreaterThanOrEqual(4);
        expect(matches[0].matchReasons.length).toBeGreaterThan(0);
    });
});
