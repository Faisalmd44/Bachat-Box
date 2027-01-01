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

Put the brand logo at `public/logo.png`. Until it exists, `BachatBoxLogo` shows a text wordmark.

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
```
