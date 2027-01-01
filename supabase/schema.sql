-- =============================================================================
-- BachatBox: reference schema (Supabase / Postgres)
--
-- REFERENCE ONLY. This is the exact SQL already executed in the Supabase
-- project. Do not re-run it against the live project. If the live schema
-- changes, update this file and src/types/database.ts together.
-- =============================================================================

-- 1. Profiles (Customer vs Merchant)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('customer', 'merchant')),
  full_name text,
  phone text,
  created_at timestamptz default now()
);

-- 2. Stores (Merchants)
create table stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  category text not null,
  phone text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  upi_id text,
  wallet_balance numeric default 0,
  is_verified boolean default false,
  created_at timestamptz default now()
);
-- Added later by supabase/admin_v2.sql:
--   is_active boolean not null default true   (false = paused by BachatBox)

-- 3. Flash Deals
create table deals (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references stores(id) on delete cascade,
  title text not null,
  image_url text not null,
  original_price numeric not null,
  deal_price numeric not null,
  quantity_available int not null,
  tag text default 'Fresh Surplus',
  pickup_start timestamptz default now(),
  pickup_end timestamptz not null,
  status text default 'live' check (status in ('live', 'sold_out', 'expired')),
  created_at timestamptz default now()
);

-- 4. Orders / Reservations
create table orders (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid references deals(id) on delete set null,
  store_id uuid references stores(id) on delete set null,
  customer_id uuid references auth.users(id) on delete set null,
  quantity int not null default 1,
  total_amount numeric not null,
  platform_fee numeric not null,
  pickup_code text not null,
  payment_mode text default 'pay_at_store' check (payment_mode in ('pay_at_store', 'upi_online')),
  payment_status text default 'pending' check (payment_status in ('pending', 'paid')),
  order_status text default 'reserved' check (order_status in ('reserved', 'picked_up', 'cancelled')),
  created_at timestamptz default now()
);

-- 5. Store Ledger
create table store_ledger (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references stores(id) on delete cascade,
  order_id uuid references orders(id) on delete set null,
  type text not null check (type in ('commission_deduct', 'wallet_recharge', 'payout')),
  amount numeric not null,
  note text,
  created_at timestamptz default now()
);

-- -----------------------------------------------------------------------------
-- Row Level Security
-- MVP policies were created in the Supabase SQL editor. Paste them here so
-- this file stays a complete record.
--
-- Reserving and pickup verification go through the SECURITY DEFINER functions
-- in supabase/functions.sql, which bypass RLS and do their own checks.
-- Beyond that, the app relies on a signed-in user being able to:
--
-- Merchants:
--   * profiles:     SELECT, INSERT, UPDATE their own row (id = auth.uid())
--   * stores:       SELECT, INSERT rows they own (owner_id = auth.uid())
--   * deals:        INSERT, SELECT, UPDATE (status → 'sold_out') for stores they own
--   * store_ledger: SELECT for stores they own
--   * storage:      INSERT + SELECT on bucket deal-images
--
-- Customers:
--   * profiles:     SELECT, INSERT, UPDATE their own row
--   * deals:        SELECT live deals (and deals referenced by their own orders)
--   * stores:       SELECT name, address, lat, lng, category for any store with deals
--   * orders:       SELECT rows where customer_id = auth.uid()
--
-- Wallet recharges and the admin dashboard use SECURITY DEFINER RPCs in
-- supabase/admin_wallet.sql (admin rights come from public.app_admins).
--
-- No longer needed since the RPCs (safe to drop or narrow):
--   * customers: UPDATE on deals, INSERT on orders
--   * merchants: UPDATE on orders, INSERT on store_ledger, UPDATE on stores.wallet_balance
-- -----------------------------------------------------------------------------

-- TODO: paste MVP RLS policies here.

-- -----------------------------------------------------------------------------
-- Storage
-- Public bucket `deal-images` with public SELECT and INSERT policies
-- (configured in Supabase Dashboard → Storage).
-- -----------------------------------------------------------------------------
