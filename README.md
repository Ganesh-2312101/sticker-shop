# Sticker Shop Manager

A mobile-first Progressive Web Application (PWA) for managing an automobile sticker designing and installation shop, built with **React, TypeScript, Tailwind CSS, Supabase, Dexie.js (IndexedDB), and Vite PWA**.

## Features

- **Two Roles**:
  - **Shop Operator (Father)**: Simplified Tamil-first mobile UI for 5–10 second quick vehicle jobs, custom orders, receiving payments, expenses, and daily closing.
  - **Administrator (Son)**: Remote real-time dashboard with live KPIs, Recharts analytics, customer management, material inventory, financial reports (CSV/PDF), and activity logs.
- **Real-Time Sync**: Supabase Realtime subscriptions update both devices automatically.
- **Offline-First**: IndexedDB queue (`Dexie.js`) stores quick jobs, expenses, and payments when offline and syncs automatically with idempotency keys when reconnected.
- **Security**: Supabase Row Level Security (RLS) on all tables, private `shop-photos` storage bucket, and atomic PostgreSQL RPCs.

## Setup Instructions

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Environment Variables**:
   Copy `.env.example` to `.env` and fill in your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

3. **Supabase Database & Storage**:
   - Run `supabase/migrations/0001_initial_schema.sql` in the Supabase SQL Editor.
   - Run `supabase/migrations/0002_storage_policies.sql` to create the private `shop-photos` bucket.
   - Run `supabase/seed.sql` to seed default vehicle types, service types, and expense categories.
   - Disable public signups in **Supabase Auth -> Providers -> Email**.
   - Create the two authorized users (Operator & Admin) in **Supabase Auth -> Users**, then insert their corresponding rows in `public.profiles` with `role = 'operator'` and `role = 'admin'`.

4. **Local Development**:
   ```bash
   npm run dev
   ```

5. **Run Tests, Typecheck & Build**:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Import the project in Vercel.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Environment Variables.
4. Deploy. `vercel.json` handles SPA routing and Service Worker cache headers.

## Installing on Mobile (PWA)

- **Android (Chrome)**: Open the deployed URL -> tap menu (`⋮`) -> **Add to Home screen**.
- **iPhone (Safari)**: Open the deployed URL -> tap **Share** -> **Add to Home Screen**.
