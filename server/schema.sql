-- Standard PostgreSQL schema for Render Managed PostgreSQL
-- Exact parity with supabase/schema.sql for zero-friction future migration

create table if not exists customers (
  id text primary key default ('cust-' || gen_random_uuid()::text),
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

create index if not exists idx_customers_phone on customers(phone);
create index if not exists idx_customers_last_seen on customers(last_seen_at desc);

create table if not exists orders (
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

create index if not exists idx_orders_created_at on orders(created_at desc);
create index if not exists idx_orders_customer_phone on orders(customer_phone);

create table if not exists reservations (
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

create index if not exists idx_reservations_created_at on reservations(created_at desc);
create index if not exists idx_reservations_date on reservations(reservation_date);

create table if not exists menu_items (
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

create index if not exists idx_menu_items_category on menu_items(category);

create table if not exists site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
