-- Standard PostgreSQL schema for Render Managed PostgreSQL
-- Exact parity with supabase/schema.sql + phone_hash blind index for encrypted PII

create table if not exists customers (
  id text primary key default ('cust-' || gen_random_uuid()::text),
  phone text unique not null,
  phone_hash text,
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

-- Ensure column exists for upgraded databases
alter table customers add column if not exists phone_hash text;

create index if not exists idx_customers_phone on customers(phone);
create unique index if not exists idx_customers_phone_hash on customers(phone_hash) where phone_hash is not null;
create index if not exists idx_customers_last_seen on customers(last_seen_at desc);

create table if not exists orders (
  order_id text primary key,
  customer_phone text not null,
  customer_phone_hash text,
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

alter table orders add column if not exists customer_phone_hash text;

create index if not exists idx_orders_created_at on orders(created_at desc);
create index if not exists idx_orders_customer_phone on orders(customer_phone);
create index if not exists idx_orders_customer_phone_hash on orders(customer_phone_hash);

create table if not exists reservations (
  ref_id text primary key,
  customer_phone text not null,
  customer_phone_hash text,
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

alter table reservations add column if not exists customer_phone_hash text;

create index if not exists idx_reservations_created_at on reservations(created_at desc);
create index if not exists idx_reservations_date on reservations(reservation_date);

create table if not exists menu_items (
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

create index if not exists idx_menu_items_category on menu_items(category);

create table if not exists site_settings (
  key text primary key check (key in ('theme', 'billing', 'payments')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);
