const { execFileSync } = require("node:child_process");

const output = execFileSync("supabase", [
    "status",
    "-o",
    "env",
    "--override-name",
    "api.url=EXPO_PUBLIC_SUPABASE_URL",
    "--override-name",
    "auth.anon_key=EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "--override-name",
    "auth.service_role_key=SUPABASE_SERVICE_ROLE_KEY",
], { encoding: "utf8" });

for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (!match) continue;
    const value = match[2].trim();
    process.env[match[1]] = value.startsWith('"') ? JSON.parse(value) : value;
}

if (!process.env.EXPO_PUBLIC_SUPABASE_URL?.match(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/)) {
    throw new Error("Integration tests must use the local Supabase stack.");
}
