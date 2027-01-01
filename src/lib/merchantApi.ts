import { DEAL_IMAGES_BUCKET, supabase } from './supabase';
import { fileExtensionFor } from './image';
import type { Deal, DealInsert, Order, Store, StoreInsert, StoreLedgerEntry } from '../types/database';

// Every function throws on failure; callers turn errors into messages with toMessage().

// ---------------------------------------------------------------------------
// Stores
// ---------------------------------------------------------------------------

export async function createStore(input: StoreInsert): Promise<Store> {
  const { data, error } = await supabase.from('stores').insert(input).select().single();
  if (error) throw error;
  return data;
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

/**
 * MVP testing only: credits the merchant's own wallet via the `mvp_self_recharge`
 * RPC (supabase/admin_wallet.sql), which also writes a wallet_recharge ledger row.
 * Returns the new balance.
 */
export async function selfRechargeForTesting(storeId: string, amount: number): Promise<number> {
  const { data, error } = await supabase.rpc('mvp_self_recharge', { p_store_id: storeId, p_amount: amount });
  if (error) throw error;
  return data;
}
