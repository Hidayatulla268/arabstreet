-- ============================================================================
-- Arab Street — The Family Restaurant
-- Production-Hardened PostgreSQL Schema for Supabase
-- Run this inside: Supabase Dashboard → SQL Editor (or via supabase db push)
--
-- Security Model:
--   • Managed AES-256 encryption at rest (enabled automatically by Supabase)
--   • TLS encryption in transit (HTTPS / SSL enforced on all connections)
--   • Zero public read access to customer PII (customers, orders, reservations)
--   • Public visitors can ONLY read menu_items / non-secret site_settings and
--     submit new orders / reservations (status locked to 'new' / 'confirmed')
--   • Customer directory CRM updates happen through a SECURITY DEFINER RPC
--     that never returns existing customer rows to anonymous callers
--   • Only authenticated users listed in public.owner_users can read/manage PII,
--     orders, reservations, menu items, and site settings
-- ============================================================================

-- 1. OWNER / ADMIN ACCESS TABLE (maps Supabase Auth users to dashboard access)
create table if not exists public.owner_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now()
);

alter table public.owner_users enable row level security;

-- Helper: true only when the signed-in Supabase Auth user is an authorized owner/staff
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

-- 2. CUSTOMERS (CRM Directory: strictly owner-readable)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  name text not null,
  email text default '',
  last_address text default '',
  total_orders integer not null default 0 check (total_orders >= 0),
  total_spent numeric(12, 2) not null default 0 check (total_spent >= 0),
  total_reservations integer not null default 0 check (total_reservations >= 0),
  notes text default '',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_phone on public.customers(phone);
create index if not exists idx_customers_last_seen on public.customers(last_seen_at desc);

-- 3. ORDERS & PAYMENTS HISTORY (insert-only for public; read/manage owner-only)
create table if not exists public.orders (
  order_id text primary key,
  customer_phone text not null,
  customer_name text not null,
  customer_email text default '',
  address_or_table text not null default '',
  mode text not null check (mode in ('delivery', 'dine-in', 'pickup')),
  status text not null default 'new' check (status in ('new', 'preparing', 'ready', 'out-for-delivery', 'completed', 'cancelled')),
  payment_status text not null default 'pending' check (payment_status in ('paid', 'pending', 'refunded')),
  payment_method text not null check (payment_method in ('upi', 'razorpay', 'card', 'netbanking', 'cod', 'table')),
  transaction_ref text default '',
  spice_level text default 'Medium',
  notes text default '',
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  promo_code text,
  service_charge numeric(12, 2) not null default 0 check (service_charge >= 0),
  delivery_fee numeric(12, 2) not null default 0 check (delivery_fee >= 0),
  packaging_fee numeric(12, 2) not null default 0 check (packaging_fee >= 0),
  gst numeric(12, 2) not null default 0 check (gst >= 0),
  total numeric(12, 2) not null default 0 check (total >= 0),
  estimated_minutes integer not null default 30 check (estimated_minutes >= 0 and estimated_minutes <= 360),
  placed_at text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_customer_phone on public.orders(customer_phone);

-- 4. TABLE & PRIVATE MAJLIS RESERVATIONS (insert-only for public; read/manage owner-only)
create table if not exists public.reservations (
  ref_id text primary key,
  customer_phone text not null,
  customer_name text not null,
  space_name text not null,
  reservation_date text not null,
  time_slot text not null,
  guests integer not null default 4 check (guests >= 1 and guests <= 100),
  occasion text default 'Family Dinner',
  requests text default '',
  status text not null default 'confirmed' check (status in ('confirmed', 'seated', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists idx_reservations_created_at on public.reservations(created_at desc);
create index if not exists idx_reservations_date on public.reservations(reservation_date);

-- 5. MENU ITEMS (public read; owner-only write)
create table if not exists public.menu_items (
  id text primary key,
  name text not null,
  category text not null,
  sub_category text,
  dietary text not null check (dietary in ('veg', 'non-veg')),
  description text not null default '',
  price numeric(10, 2) check (price is null or price >= 0),
  variants jsonb,
  image text,
  unit_label text,
  in_stock boolean not null default true,
  is_custom boolean not null default false,
  is_chef_special boolean not null default false,
  is_bestseller boolean not null default false,
  is_spicy boolean not null default false,
  is_shareable boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_items_category on public.menu_items(category);

-- 6. SITE SETTINGS (public read of non-secret config; owner-only write)
create table if not exists public.site_settings (
  key text primary key check (key in ('theme', 'billing', 'payments')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- 7. SAFE PUBLIC CUSTOMER UPSERT RPC
-- Lets an anonymous guest record/increment their CRM entry during checkout or
-- reservation WITHOUT granting SELECT/UPDATE/DELETE access to other customers.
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

-- ============================================================================
-- STRICT ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.reservations enable row level security;
alter table public.menu_items enable row level security;
alter table public.site_settings enable row level security;

-- Drop legacy wide-open policies if present
drop policy if exists "allow_all_customers" on public.customers;
drop policy if exists "allow_all_orders" on public.orders;
drop policy if exists "allow_all_reservations" on public.reservations;
drop policy if exists "allow_all_menu_items" on public.menu_items;
drop policy if exists "allow_all_site_settings" on public.site_settings;

-- CUSTOMERS: Owner/Staff only (public guests use upsert_customer_from_guest RPC)
drop policy if exists "customers_owner_all" on public.customers;
create policy "customers_owner_all" on public.customers
  for all
  using (public.is_owner())
  with check (public.is_owner());

-- ORDERS: Public can submit a NEW order ONLY with payment_status = 'pending'.
-- Only a verified Razorpay webhook (Edge Function / service_role) or an
-- authenticated Owner can update payment_status to 'paid' or 'refunded'.
drop policy if exists "orders_public_insert" on public.orders;
create policy "orders_public_insert" on public.orders
  for insert
  with check (
    status = 'new'
    and payment_status = 'pending'
    and length(btrim(customer_name)) >= 1
    and length(btrim(customer_phone)) >= 6
    and total >= 0
    and jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) > 0
  );

drop policy if exists "orders_owner_select" on public.orders;
create policy "orders_owner_select" on public.orders
  for select using (public.is_owner());

-- Customers signed in with Email OTP / Magic Link can read ONLY their own orders
drop policy if exists "orders_customer_read_own" on public.orders;
create policy "orders_customer_read_own" on public.orders
  for select using (
    auth.uid() is not null
    and length(btrim(coalesce(customer_email, ''))) > 0
    and lower(btrim(customer_email)) = lower(btrim(coalesce(auth.jwt() ->> 'email', '')))
  );

drop policy if exists "orders_owner_insert" on public.orders;
create policy "orders_owner_insert" on public.orders
  for insert with check (public.is_owner());

drop policy if exists "orders_owner_update" on public.orders;
create policy "orders_owner_update" on public.orders
  for update
  using (public.is_owner())
  with check (public.is_owner());

drop policy if exists "orders_owner_delete" on public.orders;
create policy "orders_owner_delete" on public.orders
  for delete using (public.is_owner());

-- RESERVATIONS: Public can submit a NEW reservation only; only Owner/Staff can read/update/delete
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

-- MENU ITEMS: Public read; Owner/Staff write
drop policy if exists "menu_public_select" on public.menu_items;
create policy "menu_public_select" on public.menu_items
  for select using (true);

drop policy if exists "menu_owner_write" on public.menu_items;
create policy "menu_owner_write" on public.menu_items
  for all
  using (public.is_owner())
  with check (public.is_owner());

-- SITE SETTINGS: Public read (non-secret theme/billing/payments); Owner/Staff write
drop policy if exists "settings_public_select" on public.site_settings;
create policy "settings_public_select" on public.site_settings
  for select using (true);

drop policy if exists "settings_owner_write" on public.site_settings;
create policy "settings_owner_write" on public.site_settings
  for all
  using (public.is_owner())
  with check (public.is_owner());

-- Ensure existing deployments have customer_email + 'razorpay' payment method
alter table public.orders add column if not exists customer_email text default '';
alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('upi', 'razorpay', 'card', 'netbanking', 'cod', 'table'));

-- Safe public status check: returns ONLY status fields when BOTH order_id and phone match
create or replace function public.get_public_order_status(
  p_order_id text,
  p_phone text
)
returns table (
  order_id text,
  status text,
  payment_status text,
  transaction_ref text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    o.order_id,
    o.status,
    o.payment_status,
    o.transaction_ref
  from public.orders o
  where o.order_id = btrim(coalesce(p_order_id, ''))
    and length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 6
    and right(regexp_replace(o.customer_phone, '\D', '', 'g'), 10)
        = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
  limit 1;
$$;

revoke all on function public.get_public_order_status(text, text) from public;
grant execute on function public.get_public_order_status(text, text) to anon, authenticated;

-- ============================================================================
-- AFTER RUNNING THIS SCRIPT:
-- 1. Create the owner account in Supabase Dashboard → Authentication → Users
--    (e.g. owner@arabstreetrestaurant.com with a strong unique password).
-- 2. Copy the user's UUID and run:
--      insert into public.owner_users (user_id, role)
--      values ('PASTE-AUTH-USER-UUID-HERE', 'owner')
--      on conflict (user_id) do nothing;
-- 3. Remove any stored "ownerPin" secret from site_settings:
--      update public.site_settings
--      set value = value - 'ownerPin'
--      where key = 'theme';
-- ============================================================================
