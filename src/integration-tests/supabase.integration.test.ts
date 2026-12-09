import { createClient } from "@supabase/supabase-js";
import { createFoundItem, createLostItem, fetchFoundItems, fetchItem, fetchLostItems, fetchMyReports, updateTelegramAlert, uploadItemImage } from "@/services/itemsService";
import { getPossibleFoundMatches } from "@/utils/matching";
import { supabase } from "@/supabase/client";

const admin = createClient(
    process.env.EXPO_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const createdReports: { table: "found_items" | "lost_items"; id: string }[] = [];
const createdImagePaths: string[] = [];
const testEmail = `integration-${Date.now()}@u.nus.edu`;
const testPassword = `LocalTest-${Date.now()}-NUS!`;
let testUserId: string | null = null;

beforeAll(async () => {
    const { data, error } = await admin.auth.admin.createUser({
        email: testEmail,
        password: testPassword,
        email_confirm: true,
    });
    if (error) throw error;
    testUserId = data.user.id;

    const { error: signInError } = await supabase.auth.signInWithPassword({ email: testEmail, password: testPassword });
    if (signInError) throw signInError;
});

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

afterAll(async () => {
    await supabase.auth.signOut();
    if (testUserId) {
        const { error } = await admin.auth.admin.deleteUser(testUserId);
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

    test("does not allow anonymous image uploads", async () => {
        const anonymous = createClient(
            process.env.EXPO_PUBLIC_SUPABASE_URL!,
            process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        );
        const { data, error } = await anonymous.storage.from("item-images").upload(
            "anonymous-upload-test.jpg",
            new Uint8Array([1, 2, 3]),
            { contentType: "image/jpeg" },
        );
        if (data) await admin.storage.from("item-images").remove([data.path]);
        expect(error).not.toBeNull();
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
            user_id: testUserId,
        });
        expect(new Date(row.expire_at).toISOString()).toBe(expireAt.toISOString());
        expect(row.created_at).toBeDefined();

        const fetched = (await fetchFoundItems()).find((item) => item.id === id);
        expect(fetched).toMatchObject({
            itemName: "Integration Test Laptop Charger",
            locationFound: "COM3",
            dateFound: "21/07/2026",
            contactEmail: "",
            contactPhoneNumber: "",
        });
        expect(fetched?.createdAt).toBeDefined();

        const details = await fetchItem("found", id, { includeContactDetails: true });
        expect(details?.contactEmail).toBe("integration@u.nus.edu");
        expect((await fetchMyReports("found")).some((item) => item.id === id)).toBe(true);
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

    test("keeps listings public while denying anonymous contact reads and mutations", async () => {
        const id = await createFoundItem({
            itemName: "Public Visibility Test",
            category: "other",
            description: "Check public listing and private contact access",
            locationFound: "COM3",
            dateFound: "20/07/2026",
            contactEmail: "integration@u.nus.edu",
            contactPhoneNumber: "00000000",
            expireAt: new Date("2026-08-20T00:00:00Z"),
        });
        createdReports.push({ table: "found_items", id });

        const anonymous = createClient(
            process.env.EXPO_PUBLIC_SUPABASE_URL!,
            process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        );
        const { data: listing, error: listingError } = await anonymous.from("found_items")
            .select("id,item_name").eq("id", id).single();
        expect(listingError).toBeNull();
        expect(listing?.item_name).toBe("Public Visibility Test");

        const { error: contactError } = await anonymous.from("found_items")
            .select("contact_email").eq("id", id).single();
        expect(contactError).not.toBeNull();

        const { error: updateError } = await anonymous.from("found_items")
            .update({ telegram_alerts: { "123456789": 8 } }).eq("id", id);
        expect(updateError).not.toBeNull();

        const { error: insertError } = await anonymous.from("found_items").insert({
            item_name: "Anonymous Insert Should Fail",
            category: "other",
            description: "This report has no authenticated owner",
            location_found: "COM3",
            date_found: "2026-07-20",
            contact_email: "integration@u.nus.edu",
            contact_phone_number: "00000000",
            expire_at: new Date("2026-08-20T00:00:00Z").toISOString(),
        });
        expect(insertError).not.toBeNull();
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
