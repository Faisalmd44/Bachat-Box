-- =============================================================================
-- BachatBox: atomic RPC functions
--
-- Run this whole file once in Supabase Dashboard → SQL Editor, BEFORE deploying
-- the app version that calls supabase.rpc('reserve_deal' | 'verify_pickup').
-- It is safe to re-run (create or replace).
--
-- NOTE: supabase/admin_v2.sql replaces reserve_deal (configurable commission,
-- paused stores). If you re-run this file, re-run admin_v2.sql afterwards.
--
-- Both functions are SECURITY DEFINER: they run with the owner's rights and
-- bypass RLS, so each one checks the caller itself via auth.uid().
-- search_path is pinned to '' and every object is schema-qualified, so a caller
-- cannot hijack them with look-alike tables or functions.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- reserve_deal(p_deal_id)
--
-- Reserves one unit of a live deal for the signed-in customer, in one transaction:
--   1. locks the deal row and checks it is live, in stock and not past pickup_end
--   2. picks a 4-digit pickup_code not used by any other 'reserved' order at the
--      same store (serialised per store with an advisory lock)
--   3. decrements quantity_available, setting status = 'sold_out' at 0
--   4. inserts the order (pay_at_store / pending / reserved) and returns it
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
  v_order       public.orders%rowtype;
begin
  if v_customer_id is null then
    raise exception 'Please log in to reserve a deal.' using errcode = '42501';
  end if;

  -- Row lock: concurrent reservations of the same deal queue up here.
  select * into v_deal
  from public.deals
  where id = p_deal_id
  for update;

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

  if exists (
    select 1 from public.stores
    where id = v_deal.store_id and owner_id = v_customer_id
  ) then
    raise exception 'You cannot reserve a deal from your own store.' using errcode = '42501';
  end if;

  -- Serialise code allocation per store, so two reservations for different
  -- deals at the same store cannot pick the same code at the same moment.
  perform pg_advisory_xact_lock(hashtextextended('bachatbox:pickup_code:' || v_deal.store_id::text, 0));

  loop
    v_attempt := v_attempt + 1;
    v_code := (1000 + floor(random() * 9000))::int::text;  -- 1000..9999

    exit when not exists (
      select 1 from public.orders
      where store_id = v_deal.store_id
        and pickup_code = v_code
        and order_status = 'reserved'
    );

    if v_attempt >= 50 then
      raise exception 'Could not generate a pickup code. Please try again.' using errcode = 'P0001';
    end if;
  end loop;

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
    greatest(10, round(v_deal.deal_price * 0.1)),
    v_code, 'pay_at_store', 'pending', 'reserved'
  )
  returning * into v_order;

  return v_order;
end;
$$;


-- -----------------------------------------------------------------------------
-- verify_pickup(p_store_id, p_pickup_code)
--
-- Completes a reservation at the counter, in one transaction:
--   1. checks the caller owns the store (and locks the store row)
--   2. finds exactly one 'reserved' order at that store with this code
--   3. sets order_status = 'picked_up', payment_status = 'paid'
--   4. subtracts platform_fee from stores.wallet_balance
--   5. inserts a 'commission_deduct' row in store_ledger (amount stored positive)
-- Returns the updated order.
-- -----------------------------------------------------------------------------
create or replace function public.verify_pickup(p_store_id uuid, p_pickup_code text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_matches int;
  v_order   public.orders%rowtype;
begin
  if v_user_id is null then
    raise exception 'Please log in to verify pickups.' using errcode = '42501';
  end if;

  if p_pickup_code is null or p_pickup_code !~ '^[0-9]{4}$' then
    raise exception 'Enter the 4-digit pickup code.' using errcode = '22023';
  end if;

  -- Ownership check + row lock: verifications for one store run one at a time,
  -- so wallet deductions can never overwrite each other.
  perform 1
  from public.stores
  where id = p_store_id and owner_id = v_user_id
  for update;

  if not found then
    raise exception 'Store not found, or it is not yours.' using errcode = '42501';
  end if;

  select count(*) into v_matches
  from public.orders
  where store_id = p_store_id
    and pickup_code = p_pickup_code
    and order_status = 'reserved';

  if v_matches = 0 then
    raise exception 'No active reservation found for code %.', p_pickup_code using errcode = 'P0002';
  elsif v_matches > 1 then
    raise exception 'Two active reservations share code %. Check the customer''s order.', p_pickup_code
      using errcode = 'P0001';
  end if;

  update public.orders
  set order_status = 'picked_up',
      payment_status = 'paid'
  where store_id = p_store_id
    and pickup_code = p_pickup_code
    and order_status = 'reserved'
  returning * into v_order;

  if v_order.platform_fee > 0 then
    update public.stores
    set wallet_balance = coalesce(wallet_balance, 0) - v_order.platform_fee
    where id = p_store_id;

    insert into public.store_ledger (store_id, order_id, type, amount, note)
    values (p_store_id, v_order.id, 'commission_deduct', v_order.platform_fee,
            'Commission for pickup ' || p_pickup_code);
  end if;

  return v_order;
end;
$$;


-- -----------------------------------------------------------------------------
-- Permissions: signed-in users only.
-- Postgres grants EXECUTE to PUBLIC by default and Supabase also grants it to
-- anon, so revoke both explicitly.
-- -----------------------------------------------------------------------------
revoke all on function public.reserve_deal(uuid) from public, anon;
revoke all on function public.verify_pickup(uuid, text) from public, anon;
grant execute on function public.reserve_deal(uuid) to authenticated;
grant execute on function public.verify_pickup(uuid, text) to authenticated;


-- -----------------------------------------------------------------------------
-- Follow-up (not run by this file): tighten RLS now that these writes go
-- through the functions. The app no longer needs:
--   * customers: UPDATE on deals
--   * merchants: UPDATE on orders, INSERT on store_ledger,
--                UPDATE on stores.wallet_balance
-- Drop or narrow those policies in the SQL editor once the new app is live.
-- -----------------------------------------------------------------------------


-- -----------------------------------------------------------------------------
-- Manual smoke test (SQL editor). Replace the UUIDs, run one block at a time.
-- Everything runs inside a transaction that is rolled back, so no data changes.
--
-- begin;
--   -- act as a customer
--   select set_config('request.jwt.claims', '{"sub":"<customer-user-uuid>","role":"authenticated"}', true);
--   set local role authenticated;
--   select * from public.reserve_deal('<live-deal-uuid>');        -- returns the new order
--
--   -- act as the merchant who owns that deal's store
--   reset role;
--   select set_config('request.jwt.claims', '{"sub":"<merchant-user-uuid>","role":"authenticated"}', true);
--   set local role authenticated;
--   select * from public.verify_pickup('<store-uuid>', '<code from above>');
-- rollback;
-- -----------------------------------------------------------------------------
