-- =============================================================================
-- BachatBox: MVP admin panel + wallet recharge RPCs
--
-- Run this whole file once in Supabase Dashboard → SQL Editor (after
-- functions.sql). Safe to re-run. Then make yourself an admin (bottom of file).
--
-- All functions are SECURITY DEFINER with search_path = '' and check the caller
-- via auth.uid(). Admin functions require a row in public.app_admins, so a
-- normal signed-in user cannot verify stores or credit wallets.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Admin allowlist. RLS on with no policies: the API cannot read or write it
-- directly; only the functions below (running as the owner) can.
-- -----------------------------------------------------------------------------
create table if not exists public.app_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);
alter table public.app_admins enable row level security;
revoke all on table public.app_admins from anon, authenticated;


-- is_admin(): lets the app decide whether to show the admin dashboard.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;


-- Internal: raise unless the caller is an admin.
create or replace function public._require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access only.' using errcode = '42501';
  end if;
end;
$$;


-- Internal: add money to a store wallet and record a wallet_recharge ledger row.
create or replace function public._credit_store_wallet(p_store_id uuid, p_amount numeric, p_note text)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance numeric;
begin
  if p_amount is null or p_amount <= 0 or p_amount > 10000 then
    raise exception 'Recharge amount must be between ₹1 and ₹10,000.' using errcode = '22023';
  end if;

  update public.stores
  set wallet_balance = coalesce(wallet_balance, 0) + p_amount
  where id = p_store_id
  returning wallet_balance into v_balance;

  if not found then
    raise exception 'Store not found.' using errcode = 'P0002';
  end if;

  insert into public.store_ledger (store_id, type, amount, note)
  values (p_store_id, 'wallet_recharge', p_amount, p_note);

  return v_balance;
end;
$$;


-- -----------------------------------------------------------------------------
-- mvp_self_recharge(p_store_id, p_amount)
-- TESTING ONLY: lets a merchant top up their own wallet without paying, so
-- recharges can be tested end-to-end. Limited to ₹200 / ₹500 / ₹1,000.
-- Remove before launch:  drop function public.mvp_self_recharge(uuid, numeric);
-- -----------------------------------------------------------------------------
create or replace function public.mvp_self_recharge(p_store_id uuid, p_amount numeric)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Please log in.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.stores where id = p_store_id and owner_id = auth.uid()) then
    raise exception 'Store not found, or it is not yours.' using errcode = '42501';
  end if;
  if p_amount not in (200, 500, 1000) then
    raise exception 'Test recharges are limited to ₹200, ₹500 or ₹1,000.' using errcode = '22023';
  end if;
  return public._credit_store_wallet(p_store_id, p_amount, 'Test recharge (MVP self-service)');
end;
$$;


-- -----------------------------------------------------------------------------
-- Admin: dashboard reads
-- -----------------------------------------------------------------------------
create or replace function public.admin_commission_total()
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return (
    select coalesce(sum(amount), 0)
    from public.store_ledger
    where type = 'commission_deduct'
  );
end;
$$;

create or replace function public.admin_list_stores()
returns setof public.stores
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return query
    select * from public.stores order by created_at desc nulls last;
end;
$$;

create or replace function public.admin_recent_ledger(p_limit int default 50)
returns table (
  id         uuid,
  store_id   uuid,
  store_name text,
  order_id   uuid,
  type       text,
  amount     numeric,
  note       text,
  created_at timestamptz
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
    select l.id, l.store_id, s.name, l.order_id, l.type, l.amount, l.note, l.created_at
    from public.store_ledger l
    left join public.stores s on s.id = l.store_id
    where l.type in ('commission_deduct', 'wallet_recharge')
    order by l.created_at desc nulls last
    limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;


-- -----------------------------------------------------------------------------
-- Admin: actions
-- -----------------------------------------------------------------------------
create or replace function public.admin_recharge_store(p_store_id uuid, p_amount numeric)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._require_admin();
  return public._credit_store_wallet(p_store_id, p_amount, 'Admin recharge');
end;
$$;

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
  update public.stores
  set is_verified = coalesce(p_verified, false)
  where id = p_store_id
  returning * into v_store;
  if not found then
    raise exception 'Store not found.' using errcode = 'P0002';
  end if;
  return v_store;
end;
$$;


-- -----------------------------------------------------------------------------
-- Permissions. Internal helpers are not callable through the API at all.
-- -----------------------------------------------------------------------------
revoke all on function public._require_admin() from public, anon, authenticated;
revoke all on function public._credit_store_wallet(uuid, numeric, text) from public, anon, authenticated;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.mvp_self_recharge(uuid, numeric) from public, anon;
revoke all on function public.admin_commission_total() from public, anon;
revoke all on function public.admin_list_stores() from public, anon;
revoke all on function public.admin_recent_ledger(int) from public, anon;
revoke all on function public.admin_recharge_store(uuid, numeric) from public, anon;
revoke all on function public.admin_set_store_verified(uuid, boolean) from public, anon;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.mvp_self_recharge(uuid, numeric) to authenticated;
grant execute on function public.admin_commission_total() to authenticated;
grant execute on function public.admin_list_stores() to authenticated;
grant execute on function public.admin_recent_ledger(int) to authenticated;
grant execute on function public.admin_recharge_store(uuid, numeric) to authenticated;
grant execute on function public.admin_set_store_verified(uuid, boolean) to authenticated;


-- -----------------------------------------------------------------------------
-- Make yourself an admin (edit the email, run once):
--
--   insert into public.app_admins (user_id)
--   select id from auth.users where email = 'you@example.com'
--   on conflict do nothing;
-- -----------------------------------------------------------------------------
