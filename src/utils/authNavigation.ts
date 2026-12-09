export const defaultAuthReturnTo = "/(tabs)/profile";

export function isNusStudentEmail(value: string): boolean {
  return /^[^\s@]+@u\.nus\.edu$/i.test(value.trim());
}

const allowedReturnPrefixes = ["/(tabs)/report", "/item-details"];

export function safeAuthReturnTo(value: unknown): string {
  if (typeof value !== "string" || value.length > 500 || !value.startsWith("/")) {
    return defaultAuthReturnTo;
  }

  const path = value.split("?")[0];
  if (!allowedReturnPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return defaultAuthReturnTo;
  }
  return value;
}

export function itemDetailsReturnTo(type: string, id: string, action?: "alerts"): string {
  const params = new URLSearchParams({ type, id });
  if (action) params.set("action", action);
  return `/item-details?${params.toString()}`;
}
