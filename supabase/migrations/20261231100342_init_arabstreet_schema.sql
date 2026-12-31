-- ============================================================================
-- Arab Street — The Family Restaurant
-- Production PostgreSQL Schema for Supabase (Free Tier Compatible)
-- Paste & run this entire script inside: Supabase Dashboard → SQL Editor
-- ============================================================================

-- 1. CUSTOMERS (CRM Directory: auto-populated from Orders & Reservations)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  name text not null,
  email text default '',
  last_address text default '',
  total_orders integer not null default 0,
  total_spent numeric(12, 2) not null default 0,
  total_reservations integer not null default 0,
  notes text default '',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_phone on public.customers(phone);
create index if not exists idx_customers_last_seen on public.customers(last_seen_at desc);

-- 2. ORDERS & PAYMENTS HISTORY
create table if not exists public.orders (
  order_id text primary key,
  customer_phone text not null,
  customer_name text not null,
  address_or_table text not null default '',
  mode text not null check (mode in ('delivery', 'dine-in', 'pickup')),
  status text not null default 'new',
  payment_status text not null default 'pending',
  payment_method text not null,
  transaction_ref text default '',
  spice_level text default 'Medium',
  notes text default '',
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12, 2) not null default 0,
  discount numeric(12, 2) not null default 0,
  promo_code text,
  service_charge numeric(12, 2) not null default 0,
  delivery_fee numeric(12, 2) not null default 0,
  packaging_fee numeric(12, 2) not null default 0,
  gst numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  estimated_minutes integer not null default 30,
  placed_at text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_customer_phone on public.orders(customer_phone);

-- 3. TABLE & PRIVATE MAJLIS RESERVATIONS
create table if not exists public.reservations (
  ref_id text primary key,
  customer_phone text not null,
  customer_name text not null,
  space_name text not null,
  reservation_date text not null,
  time_slot text not null,
  guests integer not null default 4,
  occasion text default 'Family Dinner',
  requests text default '',
  status text not null default 'confirmed',
  created_at timestamptz not null default now()
);

create index if not exists idx_reservations_created_at on public.reservations(created_at desc);
create index if not exists idx_reservations_date on public.reservations(reservation_date);

-- 4. MENU ITEMS (custom items, price edits, stock toggles, real food photos)
create table if not exists public.menu_items (
  id text primary key,
  name text not null,
  category text not null,
  sub_category text,
  dietary text not null check (dietary in ('veg', 'non-veg')),
  description text not null default '',
  price numeric(10, 2),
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

-- 5. SITE SETTINGS (singleton key/value for theme, billing & payment config)
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- NOTE: For a public ordering storefront without end-user logins, this demo
-- policy enables the anon client to insert orders/reservations/customers and
-- sync the menu/settings. For strict enterprise security, protect Owner read/
-- write endpoints using Supabase Auth roles.
-- ============================================================================
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.reservations enable row level security;
alter table public.menu_items enable row level security;
alter table public.site_settings enable row level security;

drop policy if exists "allow_all_customers" on public.customers;
create policy "allow_all_customers" on public.customers for all using (true) with check (true);

drop policy if exists "allow_all_orders" on public.orders;
create policy "allow_all_orders" on public.orders for all using (true) with check (true);

drop policy if exists "allow_all_reservations" on public.reservations;
create policy "allow_all_reservations" on public.reservations for all using (true) with check (true);

drop policy if exists "allow_all_menu_items" on public.menu_items;
create policy "allow_all_menu_items" on public.menu_items for all using (true) with check (true);

drop policy if exists "allow_all_site_settings" on public.site_settings;
create policy "allow_all_site_settings" on public.site_settings for all using (true) with check (true);
