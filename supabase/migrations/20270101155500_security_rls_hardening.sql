-- ============================================================================
-- Migration: Harden RLS policies, add owner_users + safe guest customer RPC
-- ============================================================================

create table if not exists public.owner_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now()
);

alter table public.owner_users enable row level security;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.owner_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to anon, authenticated;

drop policy if exists "owners_read_self" on public.owner_users;
create policy "owners_read_self" on public.owner_users
  for select using (auth.uid() = user_id);

create or replace function public.upsert_customer_from_guest(
  p_phone text,
  p_name text,
  p_address text default '',
  p_order_total numeric default 0,
  p_is_order boolean default false,
  p_is_reservation boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text := left(btrim(coalesce(p_phone, '')), 32);
  v_name text := left(btrim(coalesce(p_name, '')), 120);
  v_address text := left(btrim(coalesce(p_address, '')), 400);
  v_amount numeric := greatest(0, coalesce(p_order_total, 0));
begin
  if length(v_phone) < 6 or length(v_name) < 1 then
    raise exception 'Invalid customer phone or name';
  end if;

  insert into public.customers (
    phone, name, last_address, total_orders, total_spent, total_reservations, last_seen_at, updated_at
  ) values (
    v_phone,
    v_name,
    v_address,
    case when p_is_order then 1 else 0 end,
    case when p_is_order then v_amount else 0 end,
    case when p_is_reservation then 1 else 0 end,
    now(),
    now()
  )
  on conflict (phone) do update set
    name = excluded.name,
    last_address = case when length(excluded.last_address) > 0 then excluded.last_address else customers.last_address end,
    total_orders = customers.total_orders + case when p_is_order then 1 else 0 end,
    total_spent = customers.total_spent + case when p_is_order then v_amount else 0 end,
    total_reservations = customers.total_reservations + case when p_is_reservation then 1 else 0 end,
    last_seen_at = now(),
    updated_at = now();
end;
$$;

revoke all on function public.upsert_customer_from_guest(text, text, text, numeric, boolean, boolean) from public;
grant execute on function public.upsert_customer_from_guest(text, text, text, numeric, boolean, boolean) to anon, authenticated;

-- Remove wide-open legacy policies
drop policy if exists "allow_all_customers" on public.customers;
drop policy if exists "allow_all_orders" on public.orders;
drop policy if exists "allow_all_reservations" on public.reservations;
drop policy if exists "allow_all_menu_items" on public.menu_items;
drop policy if exists "allow_all_site_settings" on public.site_settings;

-- Strict policies
drop policy if exists "customers_owner_all" on public.customers;
create policy "customers_owner_all" on public.customers
  for all
  using (public.is_owner())
  with check (public.is_owner());

drop policy if exists "orders_public_insert" on public.orders;
create policy "orders_public_insert" on public.orders
  for insert
  with check (
    status = 'new'
    and payment_status in ('pending', 'paid')
    and length(btrim(customer_name)) >= 1
    and length(btrim(customer_phone)) >= 6
    and total >= 0
    and jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) > 0
  );

drop policy if exists "orders_owner_select" on public.orders;
create policy "orders_owner_select" on public.orders
  for select using (public.is_owner());

drop policy if exists "orders_owner_update" on public.orders;
create policy "orders_owner_update" on public.orders
  for update
  using (public.is_owner())
  with check (public.is_owner());

drop policy if exists "orders_owner_delete" on public.orders;
create policy "orders_owner_delete" on public.orders
  for delete using (public.is_owner());

drop policy if exists "reservations_public_insert" on public.reservations;
create policy "reservations_public_insert" on public.reservations
  for insert
  with check (
    status = 'confirmed'
    and length(btrim(customer_name)) >= 1
    and length(btrim(customer_phone)) >= 6
    and guests >= 1
    and guests <= 100
  );

drop policy if exists "reservations_owner_select" on public.reservations;
create policy "reservations_owner_select" on public.reservations
  for select using (public.is_owner());

drop policy if exists "reservations_owner_update" on public.reservations;
create policy "reservations_owner_update" on public.reservations
  for update
  using (public.is_owner())
  with check (public.is_owner());

drop policy if exists "reservations_owner_delete" on public.reservations;
create policy "reservations_owner_delete" on public.reservations
  for delete using (public.is_owner());

drop policy if exists "menu_public_select" on public.menu_items;
create policy "menu_public_select" on public.menu_items
  for select using (true);

drop policy if exists "menu_owner_write" on public.menu_items;
create policy "menu_owner_write" on public.menu_items
  for all
  using (public.is_owner())
  with check (public.is_owner());

drop policy if exists "settings_public_select" on public.site_settings;
create policy "settings_public_select" on public.site_settings
  for select using (true);

drop policy if exists "settings_owner_write" on public.site_settings;
create policy "settings_owner_write" on public.site_settings
  for all
  using (public.is_owner())
  with check (public.is_owner());

-- Strip any legacy plaintext ownerPin from public site_settings
update public.site_settings
set value = value - 'ownerPin'
where key = 'theme';
