-- =============================================================================
-- BachatBox: launch preparation
--
-- Run once in Supabase Dashboard → SQL Editor, AFTER functions.sql,
-- admin_wallet.sql and admin_v2.sql. Safe to re-run.
--
--   1. Removes the free MVP self-recharge
--   2. ₹200 welcome credit for every new store (+ ledger entry)
--   3. Makes faisalmd44@gmail.com an admin (if that account exists)
--   4. Real UPI recharge flow: UPI settings + recharge_requests + admin review
--
-- Admin RPCs all start with public._require_admin() (admin_v2.sql), which checks
--   exists (select 1 from public.app_admins where user_id = auth.uid()).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. No more free balance
-- -----------------------------------------------------------------------------
drop function if exists public.mvp_self_recharge(uuid, numeric);


-- -----------------------------------------------------------------------------
-- 2. Welcome credit
-- The BEFORE INSERT trigger from admin_v2.sql forces wallet_balance = 0 for
-- API inserts; this AFTER INSERT trigger then adds the credit and its ledger
-- row. It is SECURITY DEFINER, so it passes the column-protection trigger and
-- can write store_ledger. Existing stores are not credited retroactively.
-- -----------------------------------------------------------------------------
create or replace function public._stores_welcome_credit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_credit constant numeric := 200;
begin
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
-- 3. Bootstrap the admin account. No-op until that user has signed up; re-run
-- this file after the first sign-up if needed.
-- -----------------------------------------------------------------------------
insert into public.app_admins (user_id)
select id from auth.users where lower(email) = 'faisalmd44@gmail.com'
on conflict do nothing;


-- -----------------------------------------------------------------------------
-- 4a. UPI payee settings (where merchants send recharge money)
-- -----------------------------------------------------------------------------
alter table public.platform_settings add column if not exists admin_upi_id text not null default 'yourupi@okaxis';
alter table public.platform_settings add column if not exists admin_upi_name text not null default 'BachatBox';

-- Signed-in users (merchants) can read only the payee details, not the rest of the settings.
create or replace function public.get_recharge_info()
returns table (upi_id text, upi_name text, configured boolean, min_amount numeric, max_amount numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select s.admin_upi_id, s.admin_upi_name, s.admin_upi_id <> 'yourupi@okaxis', 100::numeric, 50000::numeric
  from public.platform_settings s
  where s.id = 1;
$$;

create or replace function public.admin_update_upi(p_upi_id text, p_upi_name text)
returns public.platform_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_upi_id   text := lower(trim(coalesce(p_upi_id, '')));
  v_upi_name text := trim(coalesce(p_upi_name, ''));
  v_settings public.platform_settings%rowtype;
begin
  perform public._require_admin();
  if v_upi_id !~ '^[a-z0-9._-]{2,256}@[a-z]{2,64}$' then
    raise exception 'Enter a valid UPI ID, e.g. name@okaxis.' using errcode = '22023';
  end if;
  if length(v_upi_name) < 1 or length(v_upi_name) > 50 then
    raise exception 'Payee name must be 1 to 50 characters.' using errcode = '22023';
  end if;

  update public.platform_settings
  set admin_upi_id = v_upi_id, admin_upi_name = v_upi_name, updated_at = now(), updated_by = auth.uid()
  where id = 1
  returning * into v_settings;
  return v_settings;
end;
$$;


-- -----------------------------------------------------------------------------
-- 4b. recharge_requests
-- Merchants insert 'pending' requests for their own store and read their own;
-- they cannot update or delete. Only admin_review_recharge changes status.
-- -----------------------------------------------------------------------------
create table if not exists public.recharge_requests (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references public.stores(id) on delete cascade,
  amount      numeric not null check (amount >= 100 and amount <= 50000),
  utr         text check (utr is null or utr ~ '^[A-Za-z0-9]{6,30}$'),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  admin_note  text
);

create index if not exists recharge_requests_store_idx on public.recharge_requests (store_id, created_at desc);
create index if not exists recharge_requests_status_idx on public.recharge_requests (status, created_at desc);
-- The same UTR can't be claimed twice (a rejected claim frees it again).
create unique index if not exists recharge_requests_utr_unique
  on public.recharge_requests (upper(utr))
  where utr is not null and status <> 'rejected';

alter table public.recharge_requests enable row level security;

revoke all on table public.recharge_requests from anon;
revoke update, delete, truncate on table public.recharge_requests from authenticated;
grant select, insert on table public.recharge_requests to authenticated;

drop policy if exists "recharge_requests: owners read" on public.recharge_requests;
create policy "recharge_requests: owners read"
  on public.recharge_requests for select to authenticated
  using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()));

drop policy if exists "recharge_requests: owners submit pending" on public.recharge_requests;
create policy "recharge_requests: owners submit pending"
  on public.recharge_requests for insert to authenticated
  with check (
    status = 'pending'
    and reviewed_at is null
    and reviewed_by is null
    and admin_note is null
    and exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid())
  );


-- -----------------------------------------------------------------------------
-- 4c. Admin review
-- -----------------------------------------------------------------------------
create or replace function public.admin_list_recharge_requests(p_status text default 'pending', p_limit int default 100)
returns table (
  id          uuid,
  store_id    uuid,
  store_name  text,
  store_phone text,
  amount      numeric,
  utr         text,
  status      text,
  created_at  timestamptz,
  reviewed_at timestamptz,
  admin_note  text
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
    select r.id, r.store_id, s.name, s.phone, r.amount, r.utr, r.status, r.created_at, r.reviewed_at, r.admin_note
    from public.recharge_requests r
    left join public.stores s on s.id = r.store_id
    where p_status is null or r.status = p_status
    order by r.created_at desc nulls last
    limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$$;

-- Approve = credit wallet + wallet_recharge ledger row + mark approved, in one
-- transaction. The request row is locked, so a double tap cannot credit twice.
create or replace function public.admin_review_recharge(p_request_id uuid, p_approve boolean, p_note text default null)
returns public.recharge_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.recharge_requests%rowtype;
  v_note    text := nullif(left(trim(coalesce(p_note, '')), 200), '');
begin
  perform public._require_admin();

  select * into v_request from public.recharge_requests where id = p_request_id for update;
  if not found then
    raise exception 'Recharge request not found.' using errcode = 'P0002';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'This request was already %.', v_request.status using errcode = 'P0001';
  end if;

  if coalesce(p_approve, false) then
    update public.stores
    set wallet_balance = coalesce(wallet_balance, 0) + v_request.amount
    where id = v_request.store_id;
    if not found then
      raise exception 'Store not found.' using errcode = 'P0002';
    end if;

    insert into public.store_ledger (store_id, type, amount, note)
    values (
      v_request.store_id, 'wallet_recharge', v_request.amount,
      'UPI recharge' || coalesce(' · UTR ' || v_request.utr, '')
    );
  end if;

  update public.recharge_requests
  set status = case when coalesce(p_approve, false) then 'approved' else 'rejected' end,
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      admin_note = v_note
  where id = p_request_id
  returning * into v_request;

  return v_request;
end;
$$;


-- -----------------------------------------------------------------------------
-- Permissions
-- -----------------------------------------------------------------------------
revoke all on function public.get_recharge_info() from public, anon;
revoke all on function public.admin_update_upi(text, text) from public, anon;
revoke all on function public.admin_list_recharge_requests(text, int) from public, anon;
revoke all on function public.admin_review_recharge(uuid, boolean, text) from public, anon;

grant execute on function public.get_recharge_info() to authenticated;
grant execute on function public.admin_update_upi(text, text) to authenticated;
grant execute on function public.admin_list_recharge_requests(text, int) to authenticated;
grant execute on function public.admin_review_recharge(uuid, boolean, text) to authenticated;
