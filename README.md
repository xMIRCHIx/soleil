# SOLEIL

> *A life I'm building, one day at a time.*
> *"I will work for the people I love, build the life I dream of, and never forget myself in the process."*

A complete, private, mobile-first personal life management web application built for **Aryan Kumar**, starting January 1, 2027 and designed to grow seamlessly into 2028, 2029, and beyond.

## Tech Stack

- **Frontend:** React 19, Vite 6, TypeScript (strict), Tailwind CSS v4, Framer Motion, Lucide React
- **State & Data:** TanStack Query, Zustand, Zod validation
- **Rich Text:** TipTap (with autosave, draft recovery, reading mode, print/PDF export)
- **Analytics:** Recharts + custom Annual Contribution Heatmap
- **Backend Ready:** Supabase (PostgreSQL + Auth + Storage + Row Level Security + atomic RPCs)
- **PWA:** Installable on mobile/desktop via `vite-plugin-pwa`
- **Tests:** Vitest + jsdom

## Getting Started (Local Development)

```bash
npm install
npm run dev
```

Out of the box, **SOLEIL** runs cleanly in **Local Persistent Mode** with PBKDF2 password hashing, strict per-user storage isolation, exact integer-paise INR calculations, full CRUD, and JSON backup/restore — even before Supabase credentials are provided.

## Connecting Supabase (Production Cloud Mode)

1. Create a free Supabase project at [supabase.com](https://supabase.com).
2. Run the SQL migrations in order inside the Supabase SQL Editor:
   - [20270101000001_core_schema.sql](supabase/migrations/20270101000001_core_schema.sql)
   - [20270101000002_rls_and_storage.sql](supabase/migrations/20270101000002_rls_and_storage.sql)
   - [20270101000003_finance_and_timelock_rpc.sql](supabase/migrations/20270101000003_finance_and_timelock_rpc.sql)
3. Copy `.env.example` to `.env` and fill in your **public** keys only:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ```
   > **Security:** Never place `service_role` keys in frontend `.env` files.
4. Restart `npm run dev` or redeploy. Settings will display **Cloud Connected**.

### Live Tests Requiring External Supabase Credentials
Because no Supabase URL/Anon Key are supplied in this environment, the following live cloud tests remain blocked until you configure `.env`:
- Live Supabase email/password signup + email verification + password reset email delivery
- Live multi-user PostgreSQL RLS verification across two Supabase Auth sessions
- Live `soleil-private` Storage bucket upload/signed-URL policy enforcement
- Live Postgres RPC verification for `record_payment_collection` and `get_future_letter_safe`

## Backup & Recovery

- **Export:** Go to **Settings → Data Export & Recovery** and download a **Full JSON Backup**, **Finance CSV**, or **Diary CSV**.
- **Restore:** Upload any previously exported JSON backup. Zod validates the schema before replacing records.
- **Database Backup (Supabase):** Use `pg_dump` or Supabase Dashboard scheduled backups.

## Deployment (Vercel / Netlify)

- **Build command:** `npm run build`
- **Output directory:** `dist`
- Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the platform's Environment Variables.
- Configure SPA fallback (`/* → /index.html`).

## Scripts

```bash
npm run dev        # Start dev server
npm run typecheck  # Strict TypeScript check
npm test           # Run Vitest suite
npm run build      # Production build + PWA service worker
npm run preview    # Preview built bundle
```
