import { supabase } from './supabase';
import type {
  AdminDealRow,
  AdminDebitType,
  AdminLedgerRow,
  AdminOrderRow,
  AdminOverview,
  DealStatus,
  OrderStatus,
  AdminRechargeRow,
  PlatformSettings,
  RechargeRequest,
  RechargeStatus,
  Store,
} from '../types/database';

// Wrappers for the admin RPCs in supabase/admin_wallet.sql and supabase/admin_v2.sql. Each RPC checks
// public.app_admins on the server; these throw "Admin access only." otherwise.

export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin');
  if (error) throw error;
  return data === true;
}

export async function fetchAllStores(): Promise<Store[]> {
  const { data, error } = await supabase.rpc('admin_list_stores');
  if (error) throw error;
  return data;
}

export async function fetchRecentLedger(limit = 50): Promise<AdminLedgerRow[]> {
  const { data, error } = await supabase.rpc('admin_recent_ledger', { p_limit: limit });
  if (error) throw error;
  return data;
}

export async function adminSetStoreVerified(storeId: string, verified: boolean): Promise<Store> {
  const { data, error } = await supabase.rpc('admin_set_store_verified', { p_store_id: storeId, p_verified: verified });
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// admin_v2.sql
// ---------------------------------------------------------------------------

export async function fetchOverview(): Promise<AdminOverview> {
  const { data, error } = await supabase.rpc('admin_overview');
  if (error) throw error;
  const [row] = data;
  if (!row) throw new Error('Overview returned no data.');
  return row;
}

export async function fetchSettings(): Promise<PlatformSettings> {
  const { data, error } = await supabase.rpc('admin_get_settings');
  if (error) throw error;
  return data;
}

export async function updateSettings(commissionPercent: number, minCommissionFee: number): Promise<PlatformSettings> {
  const { data, error } = await supabase.rpc('admin_update_settings', {
    p_commission_percent: commissionPercent,
    p_min_commission_fee: minCommissionFee,
  });
  if (error) throw error;
  return data;
}

/** Positive amount = recharge, negative = deduction recorded as `debitType`. Returns the new balance. */
export async function adjustWallet(
  storeId: string,
  amount: number,
  note: string | null,
  debitType: AdminDebitType,
): Promise<number> {
  const { data, error } = await supabase.rpc('admin_adjust_wallet', {
    p_store_id: storeId,
    p_amount: amount,
    p_note: note,
    p_debit_type: debitType,
  });
  if (error) throw error;
  return data;
}

export async function adminSetStoreActive(storeId: string, active: boolean): Promise<Store> {
  const { data, error } = await supabase.rpc('admin_set_store_active', { p_store_id: storeId, p_active: active });
  if (error) throw error;
  return data;
}

export async function fetchAdminDeals(liveOnly: boolean): Promise<AdminDealRow[]> {
  const { data, error } = await supabase.rpc('admin_list_deals', { p_live_only: liveOnly, p_limit: 100 });
  if (error) throw error;
  return data;
}

export async function adminSetDealStatus(dealId: string, status: DealStatus): Promise<void> {
  const { error } = await supabase.rpc('admin_set_deal_status', { p_deal_id: dealId, p_status: status });
  if (error) throw error;
}

export async function adminDeleteDeal(dealId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_deal', { p_deal_id: dealId });
  if (error) throw error;
}

export async function fetchAdminOrders(status: OrderStatus | null): Promise<AdminOrderRow[]> {
  const { data, error } = await supabase.rpc('admin_recent_orders', { p_status: status, p_limit: 100 });
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// launch_prep.sql
// ---------------------------------------------------------------------------

export async function updateUpiSettings(upiId: string, upiName: string): Promise<PlatformSettings> {
  const { data, error } = await supabase.rpc('admin_update_upi', { p_upi_id: upiId, p_upi_name: upiName });
  if (error) throw error;
  return data;
}

export async function fetchRechargeRequests(status: RechargeStatus | null): Promise<AdminRechargeRow[]> {
  const { data, error } = await supabase.rpc('admin_list_recharge_requests', { p_status: status, p_limit: 100 });
  if (error) throw error;
  return data;
}

/** Approve credits the wallet and writes a wallet_recharge ledger row in the same transaction. */
export async function reviewRechargeRequest(requestId: string, approve: boolean, note: string | null): Promise<RechargeRequest> {
  const { data, error } = await supabase.rpc('admin_review_recharge', {
    p_request_id: requestId,
    p_approve: approve,
    p_note: note,
  });
  if (error) throw error;
  return data;
}
