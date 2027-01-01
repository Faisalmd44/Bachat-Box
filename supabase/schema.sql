-- =============================================================================
-- BachatBox: reference schema (Supabase / Postgres)
--
-- REFERENCE ONLY. These tables already exist in the Supabase project.
-- Do not re-run this against the live project. If the live schema changes,
-- update this file and src/types/database.ts together.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- profiles: one row per auth user
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        text not null default 'customer'
                check (role in ('customer', 'merchant')),
  full_name   text,
  phone       text,
  created_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- stores: merchant storefronts (bakery, cloud kitchen, dairy, kirana, ...)
-- -----------------------------------------------------------------------------
create table if not exists public.stores (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references public.profiles (id) on delete cascade,
  name            text not null,
  category        text,
  phone           text,
  address         text,
  lat             double precision,
  lng             double precision,
  upi_id          text,
  wallet_balance  numeric(12, 2) not null default 0,
  is_verified     boolean not null default false,
  created_at      timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- deals: flash surplus listings
-- -----------------------------------------------------------------------------
create table if not exists public.deals (
  id                  uuid primary key default gen_random_uuid(),
  store_id            uuid not null references public.stores (id) on delete cascade,
  title               text not null,
  image_url           text,
  original_price      numeric(10, 2) not null,
  deal_price          numeric(10, 2) not null,
  quantity_available  integer not null default 0 check (quantity_available >= 0),
  tag                 text,
  pickup_start        timestamptz not null,
  pickup_end          timestamptz not null,
  status              text not null default 'live'
                        check (status in ('live', 'sold_out', 'expired')),
  created_at          timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- orders: customer reservations
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  deal_id         uuid not null references public.deals (id) on delete restrict,
  store_id        uuid not null references public.stores (id) on delete restrict,
  customer_id     uuid not null references public.profiles (id) on delete restrict,
  quantity        integer not null default 1 check (quantity > 0),
  total_amount    numeric(10, 2) not null,
  platform_fee    numeric(10, 2) not null default 0,
  pickup_code     text not null,
  payment_mode    text not null default 'pay_at_store'
                    check (payment_mode in ('pay_at_store', 'upi_online')),
  payment_status  text not null default 'pending'
                    check (payment_status in ('pending', 'paid')),
  order_status    text not null default 'reserved'
                    check (order_status in ('reserved', 'picked_up', 'cancelled')),
  created_at      timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- store_ledger: merchant wallet movements
-- -----------------------------------------------------------------------------
create table if not exists public.store_ledger (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references public.stores (id) on delete cascade,
  order_id    uuid references public.orders (id) on delete set null,
  type        text not null
                check (type in ('commission_deduct', 'wallet_recharge', 'payout')),
  amount      numeric(12, 2) not null,
  note        text,
  created_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Row Level Security
-- RLS is enabled on every table. The MVP policies were created directly in the
-- Supabase SQL editor; paste them below so this file stays a complete record.
-- -----------------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.stores       enable row level security;
alter table public.deals        enable row level security;
alter table public.orders       enable row level security;
alter table public.store_ledger enable row level security;

-- TODO: paste MVP RLS policies here.

-- -----------------------------------------------------------------------------
-- Storage
-- Public bucket `deal-images` with public SELECT and INSERT policies
-- (configured in Supabase Dashboard → Storage).
-- -----------------------------------------------------------------------------
