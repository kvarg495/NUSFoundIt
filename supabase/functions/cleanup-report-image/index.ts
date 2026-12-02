import { withSupabase } from "@supabase/server";
import { handleCleanupReportImage } from "./handler.ts";

export default {
    fetch: withSupabase({ auth: "secret:report_webhooks_v2" }, async (request, { supabaseAdmin }) =>
        handleCleanupReportImage(request, {
            removeImage: async (path) => {
                const { error } = await supabaseAdmin.storage.from("item-images").remove([path]);
                return { error };
            },
        }),
    ),
};
