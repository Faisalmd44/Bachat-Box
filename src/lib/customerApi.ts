import { supabase } from './supabase';
import { roundMoney } from './format';
import type { Deal, Order, Store } from '../types/database';

// Every function throws on failure; callers turn errors into messages with toMessage().

// ---------------------------------------------------------------------------
// Live deals feed
// ---------------------------------------------------------------------------

export type FeedStore = Pick<Store, 'name' | 'address' | 'lat' | 'lng' | 'category' | 'is_active'>;
export type FeedDeal = Deal & { stores: FeedStore | null };

/**
 * Deals that can be reserved right now: live, in stock, pickup window still open,
 * from stores that are not paused. Ending soonest first.
 */
export async function fetchFeedDeals(): Promise<FeedDeal[]> {
  const { data, error } = await supabase
    .from('deals')
    .select('*, stores!inner(name, address, lat, lng, category, is_active)')
    .eq('stores.is_active', true)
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

/**
 * Reserves one unit for pay-at-store pickup via the atomic `reserve_deal` RPC
 * (supabase/functions.sql). In one transaction it checks stock, decrements
 * quantity_available (sold_out at 0), picks a 4-digit pickup_code that no other
 * active order at the store uses, sets platform_fee = max(10, round(price × 10%)),
 * and inserts the order. The customer is taken from the session (auth.uid()).
 */
export async function reserveDeal(dealId: string): Promise<Order> {
  const { data, error } = await supabase.rpc('reserve_deal', { p_deal_id: dealId });
  if (error) throw error;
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
