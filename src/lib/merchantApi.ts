import { DEAL_IMAGES_BUCKET, supabase } from './supabase';
import { toMessage } from './errors';
import { fileExtensionFor } from './image';
import { roundMoney } from './format';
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
  /** Set when the pickup was completed but the commission step failed. */
  commissionError: string | null;
};

/**
 * Completes a reservation given the customer's pickup code:
 *   1. find the store's reserved order with this code
 *   2. mark it picked_up + paid (only if still reserved, so a double tap cannot complete it twice)
 *   3. add a commission_deduct row to store_ledger (amount = platform_fee, stored as a positive number)
 *   4. subtract platform_fee from stores.wallet_balance
 *
 * These are separate requests, not one transaction. If step 3 or 4 fails the
 * pickup still stands and `commissionError` explains what was not recorded.
 */
export async function verifyPickup(storeId: string, pickupCode: string): Promise<PickupVerification> {
  const { data: matches, error: findError } = await supabase
    .from('orders')
    .select('*')
    .eq('store_id', storeId)
    .eq('pickup_code', pickupCode)
    .eq('order_status', 'reserved')
    .order('created_at', { ascending: false })
    .limit(2);
  if (findError) throw findError;

  const [match, secondMatch] = matches;
  if (!match) throw new Error(`No active reservation found for code ${pickupCode}.`);
  if (secondMatch) {
    throw new Error(`Two active reservations share code ${pickupCode}. Check the customer's order in My Pickups.`);
  }

  const { data: order, error: claimError } = await supabase
    .from('orders')
    .update({ order_status: 'picked_up', payment_status: 'paid' })
    .eq('id', match.id)
    .eq('order_status', 'reserved')
    .select()
    .maybeSingle();
  if (claimError) throw claimError;
  if (!order) throw new Error('This order was already completed or cancelled.');

  const dealTitle = order.deal_id ? await fetchDealTitle(order.deal_id) : null;

  const fee = roundMoney(order.platform_fee);
  if (fee <= 0) return { order, dealTitle, commissionError: null };

  try {
    const { error: ledgerError } = await supabase.from('store_ledger').insert({
      store_id: storeId,
      order_id: order.id,
      type: 'commission_deduct',
      amount: fee,
      note: `Commission for pickup ${pickupCode}`,
    });
    if (ledgerError) throw ledgerError;

    const { data: storeRow, error: readError } = await supabase
      .from('stores')
      .select('wallet_balance')
      .eq('id', storeId)
      .single();
    if (readError) throw readError;

    const { error: walletError } = await supabase
      .from('stores')
      .update({ wallet_balance: roundMoney((storeRow.wallet_balance ?? 0) - fee) })
      .eq('id', storeId);
    if (walletError) throw walletError;

    return { order, dealTitle, commissionError: null };
  } catch (error) {
    return { order, dealTitle, commissionError: `Pickup completed, but the commission was not fully recorded: ${toMessage(error)}` };
  }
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
