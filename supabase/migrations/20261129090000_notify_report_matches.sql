create or replace function public.notify_report_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    perform net.http_post(
        url := (
            select decrypted_secret
            from vault.decrypted_secrets
            where name = 'nusfoundit_project_url'
            limit 1
        ) || '/functions/v1/notify-report-match',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'apikey', (
                select decrypted_secret
                from vault.decrypted_secrets
                where name = 'nusfoundit_secret_key'
                limit 1
            )
        ),
        body := jsonb_build_object(
            'type', tg_op,
            'schema', tg_table_schema,
            'table', tg_table_name,
            -- matching does not need contact, alert, image or expiry fields
            'record', to_jsonb(new) - array[
                'contact_email', 'contact_phone_number', 'telegram_alerts',
                'image_url', 'image_path', 'expire_at'
            ],
            'old_record', null
        )
    );

    return new;
end;
$$;

drop trigger if exists notify_report_match_found on public.found_items;
create trigger notify_report_match_found
after insert on public.found_items
for each row execute function public.notify_report_match();

drop trigger if exists notify_report_match_lost on public.lost_items;
create trigger notify_report_match_lost
after insert on public.lost_items
for each row execute function public.notify_report_match();
