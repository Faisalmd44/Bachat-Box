import { supabase } from './supabase';
import type { AdminLedgerRow, Store } from '../types/database';

// Wrappers for the admin RPCs in supabase/admin_wallet.sql. Each RPC checks
// public.app_admins on the server; these throw "Admin access only." otherwise.

export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin');
  if (error) throw error;
  return data === true;
}

export async function fetchCommissionTotal(): Promise<number> {
  const { data, error } = await supabase.rpc('admin_commission_total');
  if (error) throw error;
  return Number(data ?? 0);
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

/** Returns the store's new wallet balance. */
export async function adminRechargeStore(storeId: string, amount: number): Promise<number> {
  const { data, error } = await supabase.rpc('admin_recharge_store', { p_store_id: storeId, p_amount: amount });
  if (error) throw error;
  return data;
}

export async function adminSetStoreVerified(storeId: string, verified: boolean): Promise<Store> {
  const { data, error } = await supabase.rpc('admin_set_store_verified', { p_store_id: storeId, p_verified: verified });
  if (error) throw error;
  return data;
}
