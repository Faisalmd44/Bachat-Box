/**
 * Database types for the BachatBox Supabase project.
 * Keep in sync with supabase/schema.sql.
 *
 * Row shapes are `type` aliases rather than `interface`s on purpose:
 * supabase-js requires table rows to be assignable to Record<string, unknown>,
 * and interfaces do not get an implicit index signature, which would make
 * createClient<Database>() resolve query results to `never`.
 *
 * Conventions:
 * - uuid / text / timestamptz columns → string (timestamps are ISO 8601)
 * - numeric / double precision columns → number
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

// ---------------------------------------------------------------------------
// Row types (what SELECT returns)
// ---------------------------------------------------------------------------

export type Profile = {
  id: string; // = auth.users.id
  role: UserRole;
  full_name: string | null;
  phone: string | null;
  created_at: string;
};

export type Store = {
  id: string;
  owner_id: string; // → profiles.id
  name: string;
  category: string | null;
  phone: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  upi_id: string | null;
  wallet_balance: number;
  is_verified: boolean;
  created_at: string;
};

export type Deal = {
  id: string;
  store_id: string; // → stores.id
  title: string;
  image_url: string | null;
  original_price: number;
  deal_price: number;
  quantity_available: number;
  tag: string | null;
  pickup_start: string;
  pickup_end: string;
  status: DealStatus;
  created_at: string;
};

export type Order = {
  id: string;
  deal_id: string; // → deals.id
  store_id: string; // → stores.id
  customer_id: string; // → profiles.id
  quantity: number;
  total_amount: number;
  platform_fee: number;
  pickup_code: string;
  payment_mode: PaymentMode;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  created_at: string;
};

export type StoreLedgerEntry = {
  id: string;
  store_id: string; // → stores.id
  order_id: string | null; // → orders.id (null for recharges / payouts)
  type: LedgerEntryType;
  amount: number;
  note: string | null;
  created_at: string;
};

// ---------------------------------------------------------------------------
// Insert / Update helpers
// ---------------------------------------------------------------------------

/** Makes keys K optional while keeping the rest of T required. */
type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/** Flattens intersections so editor tooltips and supabase-js see a plain object type. */
type Simplify<T> = { [K in keyof T]: T[K] };

export type ProfileInsert = Simplify<
  PartialBy<Profile, 'role' | 'full_name' | 'phone' | 'created_at'>
>;
export type ProfileUpdate = Simplify<Partial<Omit<Profile, 'id'>>>;

export type StoreInsert = Simplify<
  PartialBy<
    Store,
    | 'id'
    | 'category'
    | 'phone'
    | 'address'
    | 'lat'
    | 'lng'
    | 'upi_id'
    | 'wallet_balance'
    | 'is_verified'
    | 'created_at'
  >
>;
export type StoreUpdate = Simplify<Partial<Omit<Store, 'id'>>>;

export type DealInsert = Simplify<
  PartialBy<Deal, 'id' | 'image_url' | 'tag' | 'status' | 'created_at'>
>;
export type DealUpdate = Simplify<Partial<Omit<Deal, 'id'>>>;

export type OrderInsert = Simplify<
  PartialBy<
    Order,
    'id' | 'quantity' | 'platform_fee' | 'payment_mode' | 'payment_status' | 'order_status' | 'created_at'
  >
>;
export type OrderUpdate = Simplify<Partial<Omit<Order, 'id'>>>;

export type StoreLedgerInsert = Simplify<
  PartialBy<StoreLedgerEntry, 'id' | 'order_id' | 'note' | 'created_at'>
>;
export type StoreLedgerUpdate = Simplify<Partial<Omit<StoreLedgerEntry, 'id'>>>;

// ---------------------------------------------------------------------------
// Supabase `Database` type (same shape as `supabase gen types typescript`)
// ---------------------------------------------------------------------------

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
        // profiles.id → auth.users.id lives in the `auth` schema, so it is not listed here.
        Relationships: [];
      };
      stores: {
        Row: Store;
        Insert: StoreInsert;
        Update: StoreUpdate;
        Relationships: [
          {
            foreignKeyName: 'stores_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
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
          {
            foreignKeyName: 'orders_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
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
    Functions: { [_ in never]: never };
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
