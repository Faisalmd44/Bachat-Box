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

Run `supabase/functions.sql` once in the Supabase SQL editor. Reserving deals and verifying
pickups call its `reserve_deal` and `verify_pickup` functions.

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
scripts/
  android-permissions.mjs  adds camera/location permissions to the Android manifest
```
