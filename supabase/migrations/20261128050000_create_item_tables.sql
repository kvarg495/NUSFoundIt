create table public.found_items (
    id uuid primary key default gen_random_uuid(),
    item_name text not null check (length(trim(item_name)) > 0),
    category text not null check (length(trim(category)) > 0),
    description text not null check (length(trim(description)) > 0),
    location_found text not null check (length(trim(location_found)) > 0),
    date_found date not null,
    contact_email text not null check (contact_email ~* '^[A-Z0-9._%+-]+@u\.nus\.edu$'),
    contact_phone_number text not null check (contact_phone_number ~ '^[0-9]{8}$'),
    image_url text,
    image_path text,
    expire_at timestamptz not null,
    telegram_alerts jsonb not null default '{}'::jsonb check (jsonb_typeof(telegram_alerts) = 'object'),
    created_at timestamptz not null default now()
);

create table public.lost_items (
    id uuid primary key default gen_random_uuid(),
    item_name text not null check (length(trim(item_name)) > 0),
    category text not null check (length(trim(category)) > 0),
    description text not null check (length(trim(description)) > 0),
    location_lost text not null check (length(trim(location_lost)) > 0),
    date_lost date not null,
    contact_email text not null check (contact_email ~* '^[A-Z0-9._%+-]+@u\.nus\.edu$'),
    contact_phone_number text not null check (contact_phone_number ~ '^[0-9]{8}$'),
    image_url text,
    image_path text,
    expire_at timestamptz not null,
    telegram_alerts jsonb not null default '{}'::jsonb check (jsonb_typeof(telegram_alerts) = 'object'),
    created_at timestamptz not null default now()
);

alter table public.found_items enable row level security;
alter table public.lost_items enable row level security;

grant select on public.found_items, public.lost_items to anon, authenticated;
grant insert (item_name, category, description, location_found, date_found, contact_email, contact_phone_number, image_url, image_path, expire_at, telegram_alerts)
    on public.found_items to anon, authenticated;
grant insert (item_name, category, description, location_lost, date_lost, contact_email, contact_phone_number, image_url, image_path, expire_at, telegram_alerts)
    on public.lost_items to anon, authenticated;
grant update (telegram_alerts) on public.found_items, public.lost_items to anon, authenticated;

create policy "Anyone can read found items" on public.found_items
    for select to anon, authenticated using (true);
create policy "Anyone can submit found items" on public.found_items
    for insert to anon, authenticated with check (true);
create policy "Anyone can update found item alerts" on public.found_items
    for update to anon, authenticated using (true) with check (true);

create policy "Anyone can read lost items" on public.lost_items
    for select to anon, authenticated using (true);
create policy "Anyone can submit lost items" on public.lost_items
    for insert to anon, authenticated with check (true);
create policy "Anyone can update lost item alerts" on public.lost_items
    for update to anon, authenticated using (true) with check (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-images', 'item-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Anyone can view item images" on storage.objects
    for select to anon, authenticated using (bucket_id = 'item-images');
create policy "Anyone can upload item images" on storage.objects
    for insert to anon, authenticated with check (bucket_id = 'item-images');
