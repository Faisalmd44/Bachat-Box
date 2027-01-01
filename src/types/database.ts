/**
 * Database types for the BachatBox Supabase project.
 * Mirrors supabase/schema.sql exactly. Keep the two in sync.
 *
 * Row shapes are `type` aliases rather than `interface`s on purpose:
 * supabase-js requires table rows to be assignable to Record<string, unknown>,
 * and interfaces do not get an implicit index signature, which would make
 * createClient<Database>() resolve query results to `never`.
 *
 * Mapping rules (same as `supabase gen types typescript`):
 * - uuid / text / timestamptz → string (timestamps are ISO 8601)
 * - numeric / int / double precision → number
 * - a column without `not null` is `| null` in Row
 * - a column is optional in Insert if it is nullable or has a default
 */

// ---------------------------------------------------------------------------
// Enum-like unions (enforced by CHECK constraints in SQL)
// ---------------------------------------------------------------------------

export type UserRole = 'customer' | 'merchant';
export type DealStatus = 'live' | 'sold_out' | 'expired';
export type PaymentMode = 'pay_at_store' | 'upi_online';
export type PaymentStatus = 'pending' | 'paid';
export type OrderStatus = 'reserved' | 'picked_up' | 'cancelled';
export type LedgerEntryType = 'commission_deduct' | 'wallet_recharge' | 'payout';
export type RechargeStatus = 'pending' | 'approved' | 'rejected';

export const USER_ROLES: readonly UserRole[] = ['customer', 'merchant'];

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Row types (what SELECT returns)
// ---------------------------------------------------------------------------

export type Profile = {
  id: string; // → auth.users.id
  role: UserRole;
  full_name: string | null;
  phone: string | null;
  created_at: string | null;
};

export type Store = {
  id: string;
  owner_id: string | null; // → auth.users.id
  name: string;
  category: string;
  phone: string;
  address: string;
  lat: number;
  lng: number;
  upi_id: string | null;
  wallet_balance: number | null;
  is_verified: boolean | null;
  /** Added by supabase/admin_v2.sql. false = paused by BachatBox. */
  is_active: boolean;
  /** Added by supabase/anti_abuse.sql: device that created the store (welcome-bonus limit). */
  device_id: string | null;
  created_at: string | null;
};

export type Deal = {
  id: string;
  store_id: string | null; // → stores.id
  title: string;
  image_url: string;
  original_price: number;
  deal_price: number;
  quantity_available: number;
  tag: string | null;
  pickup_start: string | null;
  pickup_end: string;
  status: DealStatus | null;
  created_at: string | null;
};

export type Order = {
  id: string;
  deal_id: string | null; // → deals.id
  store_id: string | null; // → stores.id
  customer_id: string | null; // → auth.users.id
  quantity: number;
  total_amount: number;
  platform_fee: number;
  pickup_code: string;
  payment_mode: PaymentMode | null;
  payment_status: PaymentStatus | null;
  order_status: OrderStatus | null;
  created_at: string | null;
};

export type StoreLedgerEntry = {
  id: string;
  store_id: string | null; // → stores.id
  order_id: string | null; // → orders.id
  type: LedgerEntryType;
  amount: number;
  note: string | null;
  created_at: string | null;
};

/** public.recharge_requests (launch_prep.sql). */
export type RechargeRequest = {
  id: string;
  store_id: string;
  amount: number;
  utr: string | null;
  status: RechargeStatus;
  created_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  admin_note: string | null;
};

export type RechargeRequestInsert = {
  store_id: string;
  amount: number;
  utr?: string | null;
};

/** get_recharge_info RPC: payee details merchants pay to. */
export type RechargeInfo = {
  upi_id: string;
  upi_name: string;
  /** false while the UPI ID is still the 'yourupi@okaxis' placeholder. */
  configured: boolean;
  min_amount: number;
  max_amount: number;
};

export type AdminRechargeRow = {
  id: string;
  store_id: string;
  store_name: string | null;
  store_phone: string | null;
  amount: number;
  utr: string | null;
  status: RechargeStatus;
  created_at: string | null;
  reviewed_at: string | null;
  admin_note: string | null;
};

/** Row returned by the admin_recent_ledger RPC (ledger entry + store name). */
export type AdminLedgerRow = {
  id: string;
  store_id: string | null;
  store_name: string | null;
  order_id: string | null;
  type: LedgerEntryType;
  amount: number;
  note: string | null;
  created_at: string | null;
};

/** Single row of public.platform_settings (admin_v2.sql). */
export type PlatformSettings = {
  id: number;
  commission_percent: number;
  min_commission_fee: number;
  /** launch_prep.sql: where merchants pay wallet recharges. */
  admin_upi_id: string;
  admin_upi_name: string;
  updated_at: string | null;
  updated_by: string | null;
};

export type AdminOverview = {
  commission_total: number;
  store_count: number;
  verified_count: number;
  paused_count: number;
  live_deal_count: number;
  reserved_order_count: number;
  picked_up_count: number;
  wallet_total: number;
};

/** Ledger type used when an admin deducts from a wallet. */
export type AdminDebitType = 'payout' | 'commission_deduct';

export type AdminDealRow = {
  id: string;
  store_id: string | null;
  store_name: string | null;
  store_is_active: boolean | null;
  title: string;
  image_url: string;
  original_price: number;
  deal_price: number;
  quantity_available: number;
  tag: string | null;
  pickup_end: string;
  status: DealStatus | null;
  created_at: string | null;
};

export type AdminOrderRow = {
  id: string;
  created_at: string | null;
  order_status: OrderStatus | null;
  payment_status: PaymentStatus | null;
  payment_mode: PaymentMode | null;
  pickup_code: string;
  quantity: number;
  total_amount: number;
  platform_fee: number;
  store_name: string | null;
  deal_title: string | null;
  customer_name: string | null;
  customer_email: string | null;
};

// ---------------------------------------------------------------------------
// Insert / Update helpers
// ---------------------------------------------------------------------------

/** Makes keys K optional while keeping the rest of T required. */
type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/** Flattens intersections so editor tooltips and supabase-js see a plain object type. */
type Simplify<T> = { [K in keyof T]: T[K] };

export type ProfileInsert = Simplify<PartialBy<Profile, 'role' | 'full_name' | 'phone' | 'created_at'>>;
export type ProfileUpdate = Simplify<Partial<Profile>>;

export type StoreInsert = Simplify<
  PartialBy<Store, 'id' | 'owner_id' | 'upi_id' | 'wallet_balance' | 'is_verified' | 'is_active' | 'device_id' | 'created_at'>
>;
export type StoreUpdate = Simplify<Partial<Store>>;

export type DealInsert = Simplify<
  PartialBy<Deal, 'id' | 'store_id' | 'tag' | 'pickup_start' | 'status' | 'created_at'>
>;
export type DealUpdate = Simplify<Partial<Deal>>;

export type OrderInsert = Simplify<
  PartialBy<
    Order,
    | 'id'
    | 'deal_id'
    | 'store_id'
    | 'customer_id'
    | 'quantity'
    | 'payment_mode'
    | 'payment_status'
    | 'order_status'
    | 'created_at'
  >
>;
export type OrderUpdate = Simplify<Partial<Order>>;

export type StoreLedgerInsert = Simplify<
  PartialBy<StoreLedgerEntry, 'id' | 'store_id' | 'order_id' | 'note' | 'created_at'>
>;
export type StoreLedgerUpdate = Simplify<Partial<StoreLedgerEntry>>;

// ---------------------------------------------------------------------------
// Supabase `Database` type (same shape as `supabase gen types typescript`)
// Foreign keys into auth.users (profiles.id, stores.owner_id, orders.customer_id)
// live in another schema and are not listed under Relationships.
// ---------------------------------------------------------------------------

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
        Relationships: [];
      };
      stores: {
        Row: Store;
        Insert: StoreInsert;
        Update: StoreUpdate;
        Relationships: [];
      };
      deals: {
        Row: Deal;
        Insert: DealInsert;
        Update: DealUpdate;
        Relationships: [
          {
            foreignKeyName: 'deals_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      orders: {
        Row: Order;
        Insert: OrderInsert;
        Update: OrderUpdate;
        Relationships: [
          {
            foreignKeyName: 'orders_deal_id_fkey';
            columns: ['deal_id'];
            isOneToOne: false;
            referencedRelation: 'deals';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'orders_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      recharge_requests: {
        Row: RechargeRequest;
        Insert: RechargeRequestInsert;
        // Merchants cannot update requests; only admin_review_recharge changes status.
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'recharge_requests_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      store_ledger: {
        Row: StoreLedgerEntry;
        Insert: StoreLedgerInsert;
        Update: StoreLedgerUpdate;
        Relationships: [
          {
            foreignKeyName: 'store_ledger_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'store_ledger_order_id_fkey';
            columns: ['order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    // RPCs defined in supabase/functions.sql
    Functions: {
      reserve_deal: {
        Args: { p_deal_id: string };
        Returns: Order;
      };
      verify_pickup: {
        Args: { p_store_id: string; p_pickup_code: string };
        Returns: Order;
      };
      // RPCs defined in supabase/admin_wallet.sql
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      admin_commission_total: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      admin_list_stores: {
        Args: Record<PropertyKey, never>;
        Returns: Store[];
      };
      admin_recent_ledger: {
        Args: { p_limit?: number };
        Returns: AdminLedgerRow[];
      };
      admin_recharge_store: {
        Args: { p_store_id: string; p_amount: number };
        Returns: number;
      };
      admin_set_store_verified: {
        Args: { p_store_id: string; p_verified: boolean };
        Returns: Store;
      };
      // RPCs defined in supabase/admin_v2.sql
      admin_get_settings: {
        Args: Record<PropertyKey, never>;
        Returns: PlatformSettings;
      };
      admin_update_settings: {
        Args: { p_commission_percent: number; p_min_commission_fee: number };
        Returns: PlatformSettings;
      };
      admin_overview: {
        Args: Record<PropertyKey, never>;
        Returns: AdminOverview[];
      };
      admin_adjust_wallet: {
        Args: { p_store_id: string; p_amount: number; p_note?: string | null; p_debit_type?: AdminDebitType };
        Returns: number;
      };
      admin_set_store_active: {
        Args: { p_store_id: string; p_active: boolean };
        Returns: Store;
      };
      admin_list_deals: {
        Args: { p_live_only?: boolean; p_limit?: number };
        Returns: AdminDealRow[];
      };
      admin_set_deal_status: {
        Args: { p_deal_id: string; p_status: DealStatus };
        Returns: undefined;
      };
      admin_delete_deal: {
        Args: { p_deal_id: string };
        Returns: undefined;
      };
      admin_recent_orders: {
        Args: { p_status?: OrderStatus | null; p_limit?: number };
        Returns: AdminOrderRow[];
      };
      // RPCs defined in supabase/anti_abuse.sql
      welcome_bonus_available: {
        Args: { p_device_id: string; p_phone: string };
        Returns: boolean;
      };
      // RPCs defined in supabase/launch_prep.sql
      get_recharge_info: {
        Args: Record<PropertyKey, never>;
        Returns: RechargeInfo[];
      };
      admin_update_upi: {
        Args: { p_upi_id: string; p_upi_name: string };
        Returns: PlatformSettings;
      };
      admin_list_recharge_requests: {
        Args: { p_status?: RechargeStatus | null; p_limit?: number };
        Returns: AdminRechargeRow[];
      };
      admin_review_recharge: {
        Args: { p_request_id: string; p_approve: boolean; p_note?: string | null };
        Returns: RechargeRequest;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

// ---------------------------------------------------------------------------
// Generic accessors, e.g. Tables<'deals'>, TablesInsert<'orders'>
// ---------------------------------------------------------------------------

type PublicTables = Database['public']['Tables'];
export type TableName = keyof PublicTables;
export type Tables<T extends TableName> = PublicTables[T]['Row'];
export type TablesInsert<T extends TableName> = PublicTables[T]['Insert'];
export type TablesUpdate<T extends TableName> = PublicTables[T]['Update'];
