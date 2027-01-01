-- =============================================================================
-- BachatBox: welcome-bonus anti-abuse + one store per account
--
-- Run once in Supabase Dashboard → SQL Editor, AFTER launch_prep.sql.
-- Safe to re-run.
--
--   * stores.device_id (sent by the app from @capacitor/device)
--   * welcome_bonus_claims: at most one ₹200 bonus per device, phone number
--     and account
--   * the welcome-credit trigger now only pays out when none of those have
--     claimed before (otherwise the store starts at ₹0)
--   * one store per account (unique index on stores.owner_id)
--   * welcome_bonus_available(): lets Store Setup tell the merchant up front
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Columns / tables
-- -----------------------------------------------------------------------------
alter table public.stores add column if not exists device_id text;

create table if not exists public.welcome_bonus_claims (
  id         uuid primary key default gen_random_uuid(),
  device_id  text unique,                                   -- null for claims backfilled below
  phone      text not null unique,                          -- last 10 digits
  owner_id   uuid unique references auth.users(id) on delete set null,
  store_id   uuid references public.stores(id) on delete set null,
  claimed_at timestamptz default now()
);
alter table public.welcome_bonus_claims enable row level security;
revoke all on table public.welcome_bonus_claims from anon, authenticated;


-- Last 10 digits of a phone number, or null if there are fewer than 10.
create or replace function public._normalize_phone(p_phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 10
      then right(regexp_replace(p_phone, '\D', '', 'g'), 10)
  end;
$$;
revoke all on function public._normalize_phone(text) from public, anon, authenticated;


-- Record bonuses already paid by launch_prep.sql, so those phones/accounts
-- can't claim again.
insert into public.welcome_bonus_claims (phone, owner_id, store_id, claimed_at)
select distinct on (public._normalize_phone(s.phone))
       public._normalize_phone(s.phone), s.owner_id, s.id, l.created_at
from public.store_ledger l
join public.stores s on s.id = l.store_id
where l.type = 'wallet_recharge'
  and l.note = 'Welcome bonus credit'
  and public._normalize_phone(s.phone) is not null
order by public._normalize_phone(s.phone), l.created_at
on conflict do nothing;


-- -----------------------------------------------------------------------------
-- Welcome credit v2 (replaces the version from launch_prep.sql)
-- Pays ₹200 only if the new store has an owner, a 10-digit phone and a device
-- ID, and none of the three has claimed before. The claim insert uses
-- ON CONFLICT DO NOTHING, so two simultaneous sign-ups can't both win and a
-- duplicate never blocks the store itself from being created.
-- -----------------------------------------------------------------------------
create or replace function public._stores_welcome_credit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_credit constant numeric := 200;
  v_phone  text := public._normalize_phone(new.phone);
  v_device text := nullif(trim(coalesce(new.device_id, '')), '');
  v_rows   int;
begin
  if new.owner_id is null or v_phone is null or v_device is null then
    return null;
  end if;

  insert into public.welcome_bonus_claims (device_id, phone, owner_id, store_id)
  values (v_device, v_phone, new.owner_id, new.id)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return null;   -- device, phone or account already claimed: store starts at ₹0
  end if;

  update public.stores
  set wallet_balance = coalesce(wallet_balance, 0) + v_credit
  where id = new.id;

  insert into public.store_ledger (store_id, type, amount, note)
  values (new.id, 'wallet_recharge', v_credit, 'Welcome bonus credit');

  return null;
end;
$$;
revoke all on function public._stores_welcome_credit() from public, anon, authenticated;

drop trigger if exists stores_welcome_credit on public.stores;
create trigger stores_welcome_credit
  after insert on public.stores
  for each row execute function public._stores_welcome_credit();


-- -----------------------------------------------------------------------------
-- One store per account. If existing data already has duplicates the index
-- can't be built: the notice lists them so you can merge or delete first.
-- -----------------------------------------------------------------------------
do $$
declare
  v_dupes text;
begin
  select string_agg(owner_id::text || ' (' || n || ' stores)', ', ')
  into v_dupes
  from (
    select owner_id, count(*) as n from public.stores
    where owner_id is not null group by owner_id having count(*) > 1
  ) d;

  if v_dupes is null then
    create unique index if not exists stores_one_per_owner on public.stores (owner_id);
  else
    raise notice 'stores_one_per_owner NOT created. Owners with several stores: %', v_dupes;
  end if;
end;
$$;


-- -----------------------------------------------------------------------------
-- Pre-check for Store Setup. Returns only true/false.
-- -----------------------------------------------------------------------------
create or replace function public.welcome_bonus_available(p_device_id text, p_phone text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
     and not exists (
       select 1 from public.welcome_bonus_claims c
       where c.owner_id = auth.uid()
          or c.phone = public._normalize_phone(p_phone)
          or (nullif(trim(coalesce(p_device_id, '')), '') is not null and c.device_id = trim(p_device_id))
     );
$$;
revoke all on function public.welcome_bonus_available(text, text) from public, anon;
grant execute on function public.welcome_bonus_available(text, text) to authenticated;
