alter table public.found_items
    add column user_id uuid references auth.users(id) on delete set null;
alter table public.lost_items
    add column user_id uuid references auth.users(id) on delete set null;

alter table public.found_items alter column user_id set default auth.uid();
alter table public.lost_items alter column user_id set default auth.uid();
create index found_items_user_id_idx on public.found_items(user_id);
create index lost_items_user_id_idx on public.lost_items(user_id);

drop policy if exists "Anyone can read found items" on public.found_items;
drop policy if exists "Anyone can submit found items" on public.found_items;
drop policy if exists "Anyone can update found item alerts" on public.found_items;
drop policy if exists "Anyone can read lost items" on public.lost_items;
drop policy if exists "Anyone can submit lost items" on public.lost_items;
drop policy if exists "Anyone can update lost item alerts" on public.lost_items;

create policy "Anyone can read found item listings" on public.found_items
    for select to anon using (true);
create policy "NUS users can read found item listings and contacts" on public.found_items
    for select to authenticated
    using (lower((select auth.jwt() ->> 'email')) ~ '^[a-z0-9._%+-]+@u\.nus\.edu$');
create policy "NUS users create owned found reports" on public.found_items
    for insert to authenticated
    with check (
        user_id = (select auth.uid())
        and lower((select auth.jwt() ->> 'email')) ~ '^[a-z0-9._%+-]+@u\.nus\.edu$'
    );
create policy "NUS users manage found alert preferences" on public.found_items
    for update to authenticated
    using (lower((select auth.jwt() ->> 'email')) ~ '^[a-z0-9._%+-]+@u\.nus\.edu$')
    with check (lower((select auth.jwt() ->> 'email')) ~ '^[a-z0-9._%+-]+@u\.nus\.edu$');

create policy "Anyone can read lost item listings" on public.lost_items
    for select to anon using (true);
create policy "NUS users can read lost item listings and contacts" on public.lost_items
    for select to authenticated
    using (lower((select auth.jwt() ->> 'email')) ~ '^[a-z0-9._%+-]+@u\.nus\.edu$');
create policy "NUS users create owned lost reports" on public.lost_items
    for insert to authenticated
    with check (
        user_id = (select auth.uid())
        and lower((select auth.jwt() ->> 'email')) ~ '^[a-z0-9._%+-]+@u\.nus\.edu$'
    );
create policy "NUS users manage lost alert preferences" on public.lost_items
    for update to authenticated
    using (lower((select auth.jwt() ->> 'email')) ~ '^[a-z0-9._%+-]+@u\.nus\.edu$')
    with check (lower((select auth.jwt() ->> 'email')) ~ '^[a-z0-9._%+-]+@u\.nus\.edu$');

revoke all on public.found_items, public.lost_items from anon, authenticated;
grant select (id, item_name, category, description, location_found, date_found, image_url, created_at, expire_at)
    on public.found_items to anon, authenticated;
grant select (id, item_name, category, description, location_lost, date_lost, image_url, created_at, expire_at)
    on public.lost_items to anon, authenticated;
grant select (contact_email, contact_phone_number, telegram_alerts, user_id)
    on public.found_items, public.lost_items to authenticated;
grant insert (item_name, category, description, location_found, date_found, contact_email, contact_phone_number, image_url, image_path, expire_at, telegram_alerts)
    on public.found_items to authenticated;
grant insert (item_name, category, description, location_lost, date_lost, contact_email, contact_phone_number, image_url, image_path, expire_at, telegram_alerts)
    on public.lost_items to authenticated;
grant update (telegram_alerts) on public.found_items, public.lost_items to authenticated;

drop policy if exists "Anyone can upload item images" on storage.objects;
create policy "NUS users upload images to their own folder" on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'item-images'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

create or replace function public.hook_restrict_signup_to_nus_email(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    submitted_email text := lower(coalesce(event #>> '{user,email}', ''));
begin
    if submitted_email !~ '^[a-z0-9._%+-]+@u\.nus\.edu$' then
        return jsonb_build_object(
            'error', jsonb_build_object(
                'http_code', 403,
                'message', 'Only @u.nus.edu email addresses can sign up.'
            )
        );
    end if;
    return '{}'::jsonb;
end;
$$;

revoke all on function public.hook_restrict_signup_to_nus_email(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_restrict_signup_to_nus_email(jsonb) to supabase_auth_admin;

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
                'image_url', 'image_path', 'expire_at', 'user_id'
            ],
            'old_record', null
        )
    );

    return new;
end;
$$;
