-- =============================================================================
-- BachatBox: Admin Dashboard v2
--
-- Run once in Supabase Dashboard → SQL Editor, AFTER functions.sql and
-- admin_wallet.sql. Safe to re-run (if not exists / create or replace).
--
-- Adds:
--   * stores.is_active (pause / block a store)
--   * platform_settings (commission % and minimum fee)
--   * reserve_deal v2: reads the commission from platform_settings and refuses
--     paused stores (replaces the version in functions.sql; if you ever re-run
--     functions.sql, re-run this file afterwards)
--   * a trigger so merchants cannot change their own wallet_balance,
--     is_verified or is_active through the API
--   * admin RPCs for wallet adjustments, settings, stores, deals and orders
--
-- Every admin RPC is SECURITY DEFINER with search_path = '' and starts with
-- public._require_admin(), which checks
--   exists (select 1 from public.app_admins where user_id = auth.uid()).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Admin allowlist (also created by admin_wallet.sql) + guard
-- -----------------------------------------------------------------------------
create table if not exists public.app_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);
alter table public.app_admins enable row level security;
revoke all on table public.app_admins from anon, authenticated;

create or replace function public._require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.app_admins where user_id = auth.uid()) then
    raise exception 'Admin access only.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public._require_admin() from public, anon, authenticated;


-- -----------------------------------------------------------------------------
-- stores.is_active: false = paused by BachatBox (deals hidden, no reservations)
-- -----------------------------------------------------------------------------
alter table public.stores add column if not exists is_active boolean not null default true;


-- -----------------------------------------------------------------------------
-- Merchants may edit their store details, but not the money or moderation
-- columns. Direct API requests run as role "authenticated"; SECURITY DEFINER
-- functions run as their owner, so admin RPCs and verify_pickup still work.
-- -----------------------------------------------------------------------------
create or replace function public._stores_protect_admin_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.wallet_balance := 0;
      new.is_verified := false;
      new.is_active := true;
    elsif new.wallet_balance is distinct from old.wallet_balance
       or new.is_verified is distinct from old.is_verified
       or new.is_active is distinct from old.is_active then
      raise exception 'Only BachatBox can change the wallet balance, verification or pause status.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public._stores_protect_admin_columns() from public, anon, authenticated;

drop trigger if exists stores_protect_admin_columns on public.stores;
create trigger stores_protect_admin_columns
  before insert or update on public.stores
  for each row execute function public._stores_protect_admin_columns();


-- -----------------------------------------------------------------------------
-- platform_settings: exactly one row (id = 1)
-- -----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id                 int primary key default 1 check (id = 1),
  commission_percent numeric not null default 10 check (commission_percent >= 0 and commission_percent <= 50),
  min_commission_fee numeric not null default 10 check (min_commission_fee >= 0 and min_commission_fee <= 500),
  updated_at         timestamptz default now(),
  updated_by         uuid references auth.users(id) on delete set null
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;
alter table public.platform_settings enable row level security;
revoke all on table public.platform_settings from anon, authenticated;


-- -----------------------------------------------------------------------------
-- reserve_deal v2 (same behaviour as functions.sql, plus paused-store check and
-- platform_fee = GREATEST(min_commission_fee, ROUND(deal_price * commission_percent / 100)))
-- -----------------------------------------------------------------------------
create or replace function public.reserve_deal(p_deal_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid := auth.uid();
  v_deal        public.deals%rowtype;
  v_code        text;
  v_attempt     int := 0;
  v_percent     numeric;
  v_min_fee     numeric;
  v_order       public.orders%rowtype;
begin
  if v_customer_id is null then
    raise exception 'Please log in to reserve a deal.' using errcode = '42501';
  end if;

  select * into v_deal from public.deals where id = p_deal_id for update;

  if not found then
    raise exception 'This deal no longer exists.' using errcode = 'P0002';
  end if;

  if v_deal.status is distinct from 'live'
     or v_deal.quantity_available < 1
     or v_deal.pickup_end <= now() then
    raise exception 'Sorry, this deal just sold out or closed.' using errcode = 'P0001';
  end if;

  if v_deal.store_id is null then
    raise exception 'This deal is no longer linked to a store.' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.stores where id = v_deal.store_id and is_active) then
    raise exception 'This store is not taking orders right now.' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.stores where id = v_deal.store_id and owner_id = v_customer_id) then
    raise exception 'You cannot reserve a deal from your own store.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('bachatbox:pickup_code:' || v_deal.store_id::text, 0));

  loop
    v_attempt := v_attempt + 1;
    v_code := (1000 + floor(random() * 9000))::int::text;
    exit when not exists (
      select 1 from public.orders
      where store_id = v_deal.store_id and pickup_code = v_code and order_status = 'reserved'
    );
    if v_attempt >= 50 then
      raise exception 'Could not generate a pickup code. Please try again.' using errcode = 'P0001';
    end if;
  end loop;

  select commission_percent, min_commission_fee into v_percent, v_min_fee
  from public.platform_settings where id = 1;

  update public.deals
  set quantity_available = quantity_available - 1,
      status = case when quantity_available - 1 = 0 then 'sold_out' else status end
  where id = v_deal.id;

  insert into public.orders (
    deal_id, store_id, customer_id, quantity, total_amount, platform_fee,
    pickup_code, payment_mode, payment_status, order_status
  )
  values (
    v_deal.id, v_deal.store_id, v_customer_id, 1, v_deal.deal_price,
    greatest(coalesce(v_min_fee, 10), round(v_deal.deal_price * coalesce(v_percent, 10) / 100)),
    v_code, 'pay_at_store', 'pending', 'reserved'
  )
  returning * into v_order;

  return v_order;
end;
$$;
revoke all on function public.reserve_deal(uuid) from public, anon;
grant execute on function public.reserve_deal(uuid) to authenticated;


-- -----------------------------------------------------------------------------
-- Settings
-- -----------------------------------------------------------------------------
create or replace function public.admin_get_settings()
returns public.platform_settings
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.platform_settings%rowtype;
begin
  perform public._require_admin();
  select * into v_settings from public.platform_settings where id = 1;
  return v_settings;
end;
$$;

create or replace function public.admin_update_settings(p_commission_percent numeric, p_min_commission_fee numeric)
returns public.platform_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.platform_settings%rowtype;
begin
  perform public._require_admin();
  if p_commission_percent is null or p_commission_percent < 0 or p_commission_percent > 50 then
    raise exception 'Commission must be between 0%% and 50%%.' using errcode = '22023';
  end if;
  if p_min_commission_fee is null or p_min_commission_fee < 0 or p_min_commission_fee > 500 then
    raise exception 'Minimum fee must be between ₹0 and ₹500.' using errcode = '22023';
  end if;

  insert into public.platform_settings (id, commission_percent, min_commission_fee, updated_at, updated_by)
  values (1, round(p_commission_percent, 2), round(p_min_commission_fee, 2), now(), auth.uid())
  on conflict (id) do update
    set commission_percent = excluded.commission_percent,
        min_commission_fee = excluded.min_commission_fee,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by
  returning * into v_settings;
  return v_settings;
end;
$$;


-- -----------------------------------------------------------------------------
-- Overview numbers (one row)
-- -----------------------------------------------------------------------------
create or replace function public.admin_overview()
returns table (
  commission_total     numeric,
  store_count          int,
  verified_count       int,
  paused_count         int,
  live_deal_count      int,
  reserved_order_count int,
  picked_up_count      int,
  wallet_total         numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return query select
    (select coalesce(sum(l.amount), 0) from public.store_ledger l where l.type = 'commission_deduct'),
    (select count(*)::int from public.stores),
    (select count(*)::int from public.stores s where s.is_verified),
    (select count(*)::int from public.stores s where not s.is_active),
    (select count(*)::int from public.deals d
       where d.status = 'live' and d.quantity_available > 0 and d.pickup_end > now()),
    (select count(*)::int from public.orders o where o.order_status = 'reserved'),
    (select count(*)::int from public.orders o where o.order_status = 'picked_up'),
    (select coalesce(sum(s.wallet_balance), 0) from public.stores s);
end;
$$;


-- -----------------------------------------------------------------------------
-- Wallet adjustment: positive = wallet_recharge; negative = payout (default)
-- or commission_deduct. Ledger amounts are stored positive; type sets direction.
-- -----------------------------------------------------------------------------
create or replace function public.admin_adjust_wallet(
  p_store_id   uuid,
  p_amount     numeric,
  p_note       text default null,
  p_debit_type text default 'payout'
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_amount  numeric := round(p_amount, 2);
  v_type    text;
  v_note    text := nullif(left(trim(coalesce(p_note, '')), 200), '');
  v_balance numeric;
begin
  perform public._require_admin();

  if v_amount is null or v_amount = 0 or abs(v_amount) > 100000 then
    raise exception 'Amount must be between ₹1 and ₹1,00,000 (use a minus for deductions).' using errcode = '22023';
  end if;

  if v_amount > 0 then
    v_type := 'wallet_recharge';
  elsif p_debit_type in ('payout', 'commission_deduct') then
    v_type := p_debit_type;
  else
    raise exception 'Deductions must be a payout or commission_deduct.' using errcode = '22023';
  end if;

  update public.stores
  set wallet_balance = coalesce(wallet_balance, 0) + v_amount
  where id = p_store_id
  returning wallet_balance into v_balance;

  if not found then
    raise exception 'Store not found.' using errcode = 'P0002';
  end if;

  insert into public.store_ledger (store_id, type, amount, note)
  values (p_store_id, v_type, abs(v_amount), coalesce(v_note, 'Admin adjustment'));

  return v_balance;
end;
$$;


-- -----------------------------------------------------------------------------
-- Stores
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_store_verified(p_store_id uuid, p_verified boolean)
returns public.stores
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store public.stores%rowtype;
begin
  perform public._require_admin();
  update public.stores set is_verified = coalesce(p_verified, false)
  where id = p_store_id returning * into v_store;
  if not found then
    raise exception 'Store not found.' using errcode = 'P0002';
  end if;
  return v_store;
end;
$$;

create or replace function public.admin_set_store_active(p_store_id uuid, p_active boolean)
returns public.stores
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store public.stores%rowtype;
begin
  perform public._require_admin();
  update public.stores set is_active = coalesce(p_active, true)
  where id = p_store_id returning * into v_store;
  if not found then
    raise exception 'Store not found.' using errcode = 'P0002';
  end if;
  return v_store;
end;
$$;

-- admin_list_stores (admin_wallet.sql) returns setof stores, so it includes is_active automatically.


-- -----------------------------------------------------------------------------
-- Deals
-- -----------------------------------------------------------------------------
create or replace function public.admin_list_deals(p_live_only boolean default false, p_limit int default 100)
returns table (
  id                 uuid,
  store_id           uuid,
  store_name         text,
  store_is_active    boolean,
  title              text,
  image_url          text,
  original_price     numeric,
  deal_price         numeric,
  quantity_available int,
  tag                text,
  pickup_end         timestamptz,
  status             text,
  created_at         timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public._require_admin();
  return query
    select d.id, d.store_id, s.name, s.is_active, d.title, d.image_url, d.original_price, d.deal_price,
           d.quantity_available, d.tag, d.pickup_end, d.status, d.created_at
    from public.deals d
    left join public.stores s on s.id = d.store_id
    where not coalesce(p_live_only, false)
       or (d.status = 'live' and d.quantity_available > 0 and d.pickup_end > now())
    order by d.created_at desc nulls last
    limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$$;

create or replace function public.admin_set_deal_status(p_deal_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  if p_status not in ('live', 'sold_out', 'expired') then
    raise exception 'Unknown deal status.' using errcode = '22023';
  end if;
  update public.deals set status = p_status where id = p_deal_id;
  if not found then
    raise exception 'Deal not found.' using errcode = 'P0002';
  end if;
end;
$$;

-- Refuses deals with active reservations: deleting would orphan customers'
-- pickups (orders.deal_id is set null). Mark those sold out instead.
create or replace function public.admin_delete_deal(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  if exists (select 1 from public.orders where deal_id = p_deal_id and order_status = 'reserved') then
    raise exception 'This deal has active reservations. Mark it sold out instead, and delete it after pickups finish.'
      using errcode = 'P0001';
  end if;
  delete from public.deals where id = p_deal_id;
  if not found then
    raise exception 'Deal not found.' using errcode = 'P0002';
  end if;
end;
$$;


-- -----------------------------------------------------------------------------
-- Orders (with customer name from profiles and email from auth.users)
-- -----------------------------------------------------------------------------
create or replace function public.admin_recent_orders(p_status text default null, p_limit int default 100)
returns table (
  id             uuid,
  created_at     timestamptz,
  order_status   text,
  payment_status text,
  payment_mode   text,
  pickup_code    text,
  quantity       int,
  total_amount   numeric,
  platform_fee   numeric,
  store_name     text,
  deal_title     text,
  customer_name  text,
  customer_email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public._require_admin();
  return query
    select o.id, o.created_at, o.order_status, o.payment_status, o.payment_mode, o.pickup_code,
           o.quantity, o.total_amount, o.platform_fee, s.name, d.title, p.full_name, u.email::text
    from public.orders o
    left join public.stores s on s.id = o.store_id
    left join public.deals d on d.id = o.deal_id
    left join public.profiles p on p.id = o.customer_id
    left join auth.users u on u.id = o.customer_id
    where p_status is null or o.order_status = p_status
    order by o.created_at desc nulls last
    limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$$;


-- -----------------------------------------------------------------------------
-- Permissions: signed-in users may call; each function checks app_admins itself.
-- -----------------------------------------------------------------------------
revoke all on function public.admin_get_settings() from public, anon;
revoke all on function public.admin_update_settings(numeric, numeric) from public, anon;
revoke all on function public.admin_overview() from public, anon;
revoke all on function public.admin_adjust_wallet(uuid, numeric, text, text) from public, anon;
revoke all on function public.admin_set_store_verified(uuid, boolean) from public, anon;
revoke all on function public.admin_set_store_active(uuid, boolean) from public, anon;
revoke all on function public.admin_list_deals(boolean, int) from public, anon;
revoke all on function public.admin_set_deal_status(uuid, text) from public, anon;
revoke all on function public.admin_delete_deal(uuid) from public, anon;
revoke all on function public.admin_recent_orders(text, int) from public, anon;

grant execute on function public.admin_get_settings() to authenticated;
grant execute on function public.admin_update_settings(numeric, numeric) to authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_adjust_wallet(uuid, numeric, text, text) to authenticated;
grant execute on function public.admin_set_store_verified(uuid, boolean) to authenticated;
grant execute on function public.admin_set_store_active(uuid, boolean) to authenticated;
grant execute on function public.admin_list_deals(boolean, int) to authenticated;
grant execute on function public.admin_set_deal_status(uuid, text) to authenticated;
grant execute on function public.admin_delete_deal(uuid) to authenticated;
grant execute on function public.admin_recent_orders(text, int) to authenticated;
