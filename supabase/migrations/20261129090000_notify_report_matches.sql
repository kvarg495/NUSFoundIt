create extension if not exists pg_net with schema extensions;

create or replace function public.notify_report_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    project_url text;
    secret_key text;
begin
    select decrypted_secret into project_url
    from vault.decrypted_secrets
    where name = 'nusfoundit_project_url'
    limit 1;

    select decrypted_secret into secret_key
    from vault.decrypted_secrets
    where name = 'nusfoundit_secret_key'
    limit 1;

    -- Keep report writes working when webhook secrets are not configured.
    if project_url is null or secret_key is null then
        return new;
    end if;

    perform net.http_post(
        url := project_url || '/functions/v1/notify-report-match',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'apikey', secret_key
        ),
        body := jsonb_build_object(
            'type', tg_op,
            'schema', tg_table_schema,
            'table', tg_table_name,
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
