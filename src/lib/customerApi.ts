import { supabase } from './supabase';
import { roundMoney } from './format';
import type { Deal, Order, OrderInsert, Store } from '../types/database';

// Every function throws on failure; callers turn errors into messages with toMessage().

// ---------------------------------------------------------------------------
// Live deals feed
// ---------------------------------------------------------------------------

export type FeedStore = Pick<Store, 'name' | 'address' | 'lat' | 'lng' | 'category'>;
export type FeedDeal = Deal & { stores: FeedStore | null };

/** Deals that can be reserved right now: live, in stock, pickup window still open. Ending soonest first. */
export async function fetchFeedDeals(): Promise<FeedDeal[]> {
  const { data, error } = await supabase
    .from('deals')
    .select('*, stores(name, address, lat, lng, category)')
    .eq('status', 'live')
    .gt('quantity_available', 0)
    .gt('pickup_end', new Date().toISOString())
    .order('pickup_end', { ascending: true });
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Reservations
// ---------------------------------------------------------------------------

/** Each reservation is for one unit. */
const RESERVE_QUANTITY = 1;
/** Retries when another customer changes the stock between our read and write. */
const MAX_CLAIM_ATTEMPTS = 3;

export function platformFeeFor(dealPrice: number): number {
  return Math.max(10, Math.round(dealPrice * 0.1));
}

/** Random code from 1000 to 9999 (no leading zero, so it is always 4 digits when read aloud). */
export function generatePickupCode(): string {
  const [random = 0] = crypto.getRandomValues(new Uint32Array(1));
  return String(1000 + (random % 9000));
}

export class DealUnavailableError extends Error {}

/**
 * Takes one unit off the deal, only if its quantity is still what we last read
 * (optimistic concurrency), so two customers cannot both take the last box.
 * Returns the quantity that was claimed from, for rollback.
 */
async function claimStock(dealId: string): Promise<number> {
  for (let attempt = 0; attempt < MAX_CLAIM_ATTEMPTS; attempt += 1) {
    const { data: current, error: readError } = await supabase
      .from('deals')
      .select('quantity_available, status, pickup_end')
      .eq('id', dealId)
      .maybeSingle();
    if (readError) throw readError;
    if (
      !current ||
      current.status !== 'live' ||
      current.quantity_available < RESERVE_QUANTITY ||
      new Date(current.pickup_end).getTime() <= Date.now()
    ) {
      throw new DealUnavailableError('Sorry, this deal just sold out or closed.');
    }

    const remaining = current.quantity_available - RESERVE_QUANTITY;
    const { data: claimed, error: updateError } = await supabase
      .from('deals')
      .update({ quantity_available: remaining, status: remaining === 0 ? 'sold_out' : 'live' })
      .eq('id', dealId)
      .eq('status', 'live')
      .eq('quantity_available', current.quantity_available)
      .select('id');
    if (updateError) throw updateError;
    if (claimed.length > 0) return current.quantity_available;
  }
  throw new DealUnavailableError('This deal is very popular right now. Please try again.');
}

/** Puts the unit back if the order could not be created. Best effort. */
async function releaseStock(dealId: string, claimedFrom: number): Promise<void> {
  await supabase
    .from('deals')
    .update({ quantity_available: claimedFrom, status: 'live' })
    .eq('id', dealId)
    .eq('quantity_available', claimedFrom - RESERVE_QUANTITY);
}

/**
 * Reserves one unit for pay-at-store pickup:
 *   1. decrement deals.quantity_available (status → 'sold_out' at 0)
 *   2. insert the order with a random 4-digit pickup_code
 * Stock is claimed first so a failed step never leaves an order without stock.
 */
export async function reserveDeal(deal: FeedDeal, customerId: string): Promise<Order> {
  if (!deal.store_id) throw new DealUnavailableError('This deal is no longer linked to a store.');

  const claimedFrom = await claimStock(deal.id);

  const newOrder: OrderInsert = {
    deal_id: deal.id,
    store_id: deal.store_id,
    customer_id: customerId,
    quantity: RESERVE_QUANTITY,
    total_amount: roundMoney(deal.deal_price * RESERVE_QUANTITY),
    platform_fee: platformFeeFor(deal.deal_price),
    pickup_code: generatePickupCode(),
    payment_mode: 'pay_at_store',
    payment_status: 'pending',
    order_status: 'reserved',
  };

  const { data, error } = await supabase.from('orders').insert(newOrder).select().single();
  if (error) {
    await releaseStock(deal.id, claimedFrom).catch(() => undefined);
    throw error;
  }
  return data;
}

// ---------------------------------------------------------------------------
// My pickups
// ---------------------------------------------------------------------------

export type PickupDeal = Pick<Deal, 'title' | 'image_url' | 'original_price' | 'deal_price' | 'pickup_end'>;
export type PickupStore = Pick<Store, 'name' | 'address' | 'lat' | 'lng'>;
export type CustomerOrder = Order & { deals: PickupDeal | null; stores: PickupStore | null };

export async function fetchMyOrders(customerId: string): Promise<CustomerOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, deals(title, image_url, original_price, deal_price, pickup_end), stores(name, address, lat, lng)')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data;
}

/** order_status defaults to 'reserved' in SQL, so treat a missing value the same way. */
export function isActiveOrder(order: Order): boolean {
  return (order.order_status ?? 'reserved') === 'reserved';
}

// ---------------------------------------------------------------------------
// Savings
// ---------------------------------------------------------------------------

export type SavingsSummary = {
  totalSaved: number;
  pickupCount: number;
};

/** Sum of (original_price − deal_price) × quantity across picked-up orders. */
export async function fetchSavings(customerId: string): Promise<SavingsSummary> {
  const { data, error } = await supabase
    .from('orders')
    .select('quantity, deals(original_price, deal_price)')
    .eq('customer_id', customerId)
    .eq('order_status', 'picked_up');
  if (error) throw error;

  const totalSaved = data.reduce((sum, order) => {
    if (!order.deals) return sum;
    const perUnit = Math.max(0, order.deals.original_price - order.deals.deal_price);
    return sum + perUnit * order.quantity;
  }, 0);

  return { totalSaved: roundMoney(totalSaved), pickupCount: data.length };
}
