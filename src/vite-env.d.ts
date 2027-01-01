/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  /** Optional: BachatBox's UPI ID shown on the wallet recharge sheet. */
  readonly VITE_PLATFORM_UPI_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
