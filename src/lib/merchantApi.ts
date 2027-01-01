import { DEAL_IMAGES_BUCKET, supabase } from './supabase';
import { fileExtensionFor } from './image';
import type {
  Deal,
  DealInsert,
  Order,
  RechargeInfo,
  RechargeRequest,
  Store,
  StoreInsert,
  StoreLedgerEntry,
} from '../types/database';

// Every function throws on failure; callers turn errors into messages with toMessage().

// ---------------------------------------------------------------------------
// Stores
// ---------------------------------------------------------------------------

export class StoreAlreadyExistsError extends Error {}

/** One store per account is enforced by the stores_one_per_owner unique index (anti_abuse.sql). */
export async function createStore(input: StoreInsert): Promise<Store> {
  const { data, error } = await supabase.from('stores').insert(input).select().single();
  if (error) {
    if (error.code === '23505') throw new StoreAlreadyExistsError('Your account already has a store.');
    throw error;
  }
  return data;
}

/** Whether a new store from this account, device and phone would get the ₹200 welcome credit. */
export async function checkWelcomeBonus(deviceId: string, phone: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('welcome_bonus_available', { p_device_id: deviceId, p_phone: phone });
  if (error) throw error;
  return data === true;
}

// ---------------------------------------------------------------------------
// Deals
// ---------------------------------------------------------------------------

/** Uploads to `deal-images/<storeId>/<uuid>.<ext>` and returns the public URL. */
export async function uploadDealImage(storeId: string, image: Blob, originalName: string): Promise<string> {
  const path = `${storeId}/${crypto.randomUUID()}.${fileExtensionFor(image, originalName)}`;
  const { error } = await supabase.storage.from(DEAL_IMAGES_BUCKET).upload(path, image, {
    contentType: image.type || 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw error;
  return supabase.storage.from(DEAL_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function createDeal(input: DealInsert): Promise<Deal> {
  const { data, error } = await supabase.from('deals').insert(input).select().single();
  if (error) throw error;
  return data;
}

/** Deals with status 'live', soonest pickup_end first. May include deals whose window has passed. */
export async function fetchLiveDeals(storeId: string): Promise<Deal[]> {
  const { data, error } = await supabase
    .from('deals')
    .select('*')
    .eq('store_id', storeId)
    .eq('status', 'live')
    .order('pickup_end', { ascending: true });
  if (error) throw error;
  return data;
}

export async function markDealSoldOut(storeId: string, dealId: string): Promise<void> {
  const { data, error } = await supabase
    .from('deals')
    .update({ status: 'sold_out' })
    .eq('id', dealId)
    .eq('store_id', storeId)
    .select('id');
  if (error) throw error;
  if (data.length === 0) throw new Error('Could not update this deal. It may have been removed.');
}

// ---------------------------------------------------------------------------
// Pickup verification
// ---------------------------------------------------------------------------

export type PickupVerification = {
  order: Order;
  dealTitle: string | null;
};

/**
 * Completes a reservation with the customer's pickup code via the atomic
 * `verify_pickup` RPC (supabase/functions.sql): marks the order picked_up + paid,
 * deducts platform_fee from the wallet and writes the commission_deduct ledger row
 * in one transaction.
 */
export async function verifyPickup(storeId: string, pickupCode: string): Promise<PickupVerification> {
  const { data: order, error } = await supabase.rpc('verify_pickup', {
    p_store_id: storeId,
    p_pickup_code: pickupCode,
  });
  if (error) throw error;

  const dealTitle = order.deal_id ? await fetchDealTitle(order.deal_id) : null;
  return { order, dealTitle };
}

async function fetchDealTitle(dealId: string): Promise<string | null> {
  const { data } = await supabase.from('deals').select('title').eq('id', dealId).maybeSingle();
  return data?.title ?? null;
}

// ---------------------------------------------------------------------------
// Wallet
// ---------------------------------------------------------------------------

export const LEDGER_PAGE_SIZE = 50;

/** Most recent ledger entries first. */
export async function fetchLedger(storeId: string): Promise<StoreLedgerEntry[]> {
  const { data, error } = await supabase
    .from('store_ledger')
    .select('*')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false })
    .limit(LEDGER_PAGE_SIZE);
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// UPI recharge requests (supabase/launch_prep.sql)
// ---------------------------------------------------------------------------

const UNIQUE_VIOLATION = '23505';

export async function fetchRechargeInfo(): Promise<RechargeInfo> {
  const { data, error } = await supabase.rpc('get_recharge_info');
  if (error) throw error;
  const [info] = data;
  if (!info) throw new Error('Recharge settings are missing. Ask BachatBox support.');
  return info;
}

/** Merchant says "I have paid": creates a pending request for an admin to approve. */
export async function submitRechargeRequest(storeId: string, amount: number, utr: string | null): Promise<RechargeRequest> {
  const { data, error } = await supabase
    .from('recharge_requests')
    .insert({ store_id: storeId, amount, utr })
    .select()
    .single();
  if (error) {
    if (error.code === UNIQUE_VIOLATION) throw new Error('This UTR has already been submitted.');
    throw error;
  }
  return data;
}

export async function fetchMyRechargeRequests(storeId: string): Promise<RechargeRequest[]> {
  const { data, error } = await supabase
    .from('recharge_requests')
    .select('*')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) throw error;
  return data;
}
