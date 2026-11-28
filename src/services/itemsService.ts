import type { FoundItem, LostItem } from "@/types/items";
import { supabase } from "@/supabase/client";

type TelegramAlerts = Record<string, number>;

type NewItemBase = {
    itemName: string;
    category: string;
    description: string;
    contactEmail: string;
    contactPhoneNumber: string;
    imageUrl?: string;
    imagePath?: string;
    expireAt: Date;
    telegramAlerts?: TelegramAlerts;
};

export type NewFoundItem = NewItemBase & { locationFound: string; dateFound: string };
export type NewLostItem = NewItemBase & { locationLost: string; dateLost: string };

type ItemRow = {
    id: string;
    item_name: string;
    category: string;
    description: string;
    contact_email: string;
    contact_phone_number: string;
    image_url: string | null;
    telegram_alerts: TelegramAlerts;
    created_at: string;
    location_found?: string;
    date_found?: string;
    location_lost?: string;
    date_lost?: string;
};

function toFoundItem(row: ItemRow): FoundItem {
    return {
        id: row.id,
        itemName: row.item_name,
        category: row.category,
        description: row.description,
        locationFound: row.location_found ?? "",
        dateFound: toDateLabel(row.date_found ?? ""),
        contactEmail: row.contact_email,
        contactPhoneNumber: row.contact_phone_number,
        imageUrl: row.image_url ?? undefined,
        createdAt: row.created_at,
    };
}

function toLostItem(row: ItemRow): LostItem {
    return {
        id: row.id,
        itemName: row.item_name,
        category: row.category,
        description: row.description,
        locationLost: row.location_lost ?? "",
        dateLost: toDateLabel(row.date_lost ?? ""),
        contactEmail: row.contact_email,
        contactPhoneNumber: row.contact_phone_number,
        imageUrl: row.image_url ?? undefined,
        createdAt: row.created_at,
    };
}

function toDateLabel(isoDate: string): string {
    if (!isoDate) return "";
    const [year, month, day] = isoDate.split("-");
    return `${Number(day)}/${Number(month)}/${year}`;
}

function toIsoDate(label: string): string {
    const [day, month, year] = label.split("/");
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export async function createFoundItem(item: NewFoundItem): Promise<string> {
    const { data, error } = await supabase.from("found_items").insert({
        item_name: item.itemName.trim(),
        category: item.category,
        description: item.description,
        location_found: item.locationFound,
        date_found: toIsoDate(item.dateFound),
        contact_email: item.contactEmail,
        contact_phone_number: item.contactPhoneNumber,
        image_url: item.imageUrl || null,
        image_path: item.imagePath || null,
        expire_at: item.expireAt.toISOString(),
        telegram_alerts: item.telegramAlerts ?? {},
    }).select("id").single();
    if (error) throw error;
    return data.id;
}

export async function createLostItem(item: NewLostItem): Promise<string> {
    const { data, error } = await supabase.from("lost_items").insert({
        item_name: item.itemName.trim(),
        category: item.category,
        description: item.description,
        location_lost: item.locationLost,
        date_lost: toIsoDate(item.dateLost),
        contact_email: item.contactEmail,
        contact_phone_number: item.contactPhoneNumber,
        image_url: item.imageUrl || null,
        image_path: item.imagePath || null,
        expire_at: item.expireAt.toISOString(),
        telegram_alerts: item.telegramAlerts ?? {},
    }).select("id").single();
    if (error) throw error;
    return data.id;
}

export async function fetchFoundItems(): Promise<FoundItem[]> {
    const { data, error } = await supabase.from("found_items").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data as ItemRow[]).map(toFoundItem);
}

export async function fetchLostItems(): Promise<LostItem[]> {
    const { data, error } = await supabase.from("lost_items").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data as ItemRow[]).map(toLostItem);
}

export async function fetchItem(type: "lost" | "found", id: string): Promise<FoundItem | LostItem | null> {
    const table = type === "lost" ? "lost_items" : "found_items";
    const { data, error } = await supabase.from(table).select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return type === "lost" ? toLostItem(data as ItemRow) : toFoundItem(data as ItemRow);
}

export async function updateTelegramAlert(type: "lost" | "found", id: string, chatId: string, threshold?: number): Promise<void> {
    const table = type === "lost" ? "lost_items" : "found_items";
    const { data, error: fetchError } = await supabase.from(table).select("telegram_alerts").eq("id", id).single();
    if (fetchError) throw fetchError;
    const alerts = { ...((data.telegram_alerts as TelegramAlerts | null) ?? {}) };
    if (threshold === undefined) delete alerts[chatId];
    else alerts[chatId] = threshold;
    const { error } = await supabase.from(table).update({ telegram_alerts: alerts }).eq("id", id);
    if (error) throw error;
}

export async function uploadItemImage(uri: string, base64: string | null, isWeb: boolean): Promise<{ url: string; path: string }> {
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
    let body: Blob | Uint8Array;
    if (isWeb) {
        if (!base64) throw new Error("Image data is unavailable.");
        const response = await fetch(`data:image/jpeg;base64,${base64}`);
        body = await response.blob();
    } else {
        body = await (await fetch(uri)).blob();
    }
    const { error } = await supabase.storage.from("item-images").upload(path, body, { contentType: "image/jpeg", upsert: false });
    if (error) throw error;
    const { data } = supabase.storage.from("item-images").getPublicUrl(path);
    return { url: data.publicUrl, path };
}
