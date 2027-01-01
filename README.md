# BachatBox

Hyper-local flash surplus deals from Indian bakeries, cloud kitchens, dairy and kirana stores.
**Shop Smart • Save More.**

Stack: React, TypeScript, Vite, Tailwind CSS v4, Capacitor, Supabase.

## Setup

```bash
npm install
cp .env.example .env   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Run these once in the Supabase SQL editor, in order:

1. `supabase/functions.sql`: `reserve_deal` and `verify_pickup` (reserving and pickup verification).
2. `supabase/admin_wallet.sql`: wallet test recharge and the MVP admin dashboard. Then add yourself
   as an admin with the `insert into public.app_admins ...` snippet at the bottom of that file.
3. `supabase/admin_v2.sql`: admin dashboard v2 (wallet adjustments, commission settings, store
   pause, deal/order moderation). Also replaces `reserve_deal` so the fee follows the settings.
4. `supabase/launch_prep.sql`: launch changes. Removes the free test recharge, gives new stores a
   ₹200 welcome credit, makes faisalmd44@gmail.com an admin, and adds UPI recharge requests.
   Then set your real UPI ID in Admin → Platform Settings.
5. `supabase/anti_abuse.sql`: ₹200 welcome credit limited to one per device, phone number and
   account, and one store per account.

Put the brand logo at `public/logo.png`. Until it exists, `BachatBoxLogo` shows a text wordmark.

## Android

See [docs/ANDROID.md](docs/ANDROID.md). GitHub Actions builds a debug APK on every push and PR to `main`.

## Structure

```
src/
  components/   shared UI (BachatBoxLogo)
  context/      React context providers
  lib/          supabase client
  pages/        screens
  types/        database types (mirror supabase/schema.sql)
supabase/
  schema.sql    reference copy of the live schema
  functions.sql reserve_deal / verify_pickup RPCs (run in SQL editor)
  admin_wallet.sql admin dashboard + wallet recharge RPCs (run in SQL editor)
  admin_v2.sql     settings, store pause, moderation RPCs (run in SQL editor)
  launch_prep.sql  UPI recharge requests, admin bootstrap (run in SQL editor)
  anti_abuse.sql   welcome credit limits, one store per account (run in SQL editor)
scripts/
  android-permissions.mjs  adds camera/location permissions to the Android manifest
  brand-assets.mjs         builds icon/splash sources from public/logo.png + public/icon.png
```
