# SOLEIL — Implementation Plan

> *A life I'm building, one day at a time.*
> *"I will work for the people I love, build the life I dream of, and never forget myself in the process."*

## Architecture Overview

SOLEIL is a production-ready, mobile-first personal life management web application built with React 19, Vite, TypeScript, Tailwind CSS v4, Supabase (PostgreSQL + Auth + Storage + RLS), Zustand, TanStack Query, TipTap, Recharts, Framer Motion, Lucide React, and PWA support.

### Dual-Mode Repository Layer (Zero Fake Data)
- **Supabase Mode (Production):** Automatically activates when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured. All reads/writes go directly to PostgreSQL under Row Level Security (`auth.uid() = user_id`), private storage buckets, and atomic SQL RPC functions.
- **Local Persistent Mode (Out-of-the-Box):** When Supabase keys are absent, a strongly typed persistent local repository (`localStorage` + per-user namespacing) runs the exact same domain logic, Zod validations, exact integer-paise math, and privacy lock checks so every screen is genuinely editable and persistent across refreshes. Settings clearly surfaces the active backend mode and notes which live cloud tests require Supabase credentials.

### Key Engineering Principles
1. **Decimal-Safe INR Finance:** All monetary values are stored and calculated internally as integer paise (`₹1 = 100 paise`). Pending payments, internal transfers, and refunds are strictly excluded from received income. Previous-year income collected in the current year is tracked separately via `earned_year` vs. `collected_date`. Partial payment collections link atomically to parent invoices/receivables.
2. **Multi-Year Continuity:** Every yearly plan, target, review, and time capsule is scoped dynamically by year (`2027`, `2028`, `2029`...). Leap years and day-of-year percentages are calculated dynamically for the configured timezone (`Asia/Kolkata`).
3. **Privacy & Security:**
   - No `service_role` keys in client code.
   - Salted PBKDF2 hashing via Web Crypto API for App PIN Lock and Separate Diary Privacy Lock.
   - Optional WebAuthn/biometric check when supported by the device.
   - Automatic inactivity session lock and sensitive-amount masking (`₹•••••`).
   - Private diary content is never logged to the console.
   - Future-letter time lock enforced via PostgreSQL RLS/RPC in Supabase mode and repository gating locally, with transparent documentation of lock limitations.
4. **Honest Onboarding Seed:** 2027 resolutions, aspirational vision goal (separate company valuation), default daily routine, Letting Go commitments, dreams, and default future letter template are preloaded cleanly. Pending financial items (Roshan salary, Zuppo project, Krishna Library) are presented as *editable onboarding suggestions requiring confirmation* before entering the ledger.

## Phases

1. **Phase 1 — Foundation:** Project scaffold, editorial design system (light/dark tokens, typography, sunrise logo), Supabase SQL migrations (core schema, RLS, private storage, atomic finance RPC, time-lock enforcement), unified repository layer, authentication, security locks, responsive shell, command palette, quick-add modal, and customizable Home Dashboard with annual heatmap.
2. **Phase 2 — Execution & Rhythm:** Goals & Resolutions (with separate ₹1 Cr vision goal), Daily Planner & To-Do (drag-and-drop, recurring deduplication, subtasks, Pomodoro/Focus mode, light routines), and Habit Tracker (monthly grid, rest/excused days, streaks, linked task sync without double-counting).
3. **Phase 3 — Reflection & Time Capsule:** Private Diary & Journal (TipTap rich-text, autosave, draft recovery, moods, tags, categories, prompts, voice notes, attachments, reading mode, print/PDF export, separate diary lock) and Letters to Future Self (time capsule lock, countdown, personal snapshot form, year-end side-by-side comparison).
4. **Phase 4 — Money & Clients:** Finance Management (accounts, exact-paise transactions, partial payments, budgets, emergency fund, pending receivables, onboarding suggestions, cash flow/category analytics, CSV/PDF reports) and Client & Business CRM (Kanban & table views, outreach funnel, linked payments without duplicates).
5. **Phase 5 — Creation, Growth & Health:** Content Studio (52-video goal, script/hook editor, pipeline, calendar, platform analytics), Books & Learning (12-book bookshelf, quotes, notes, skill study timers), Fitness & Health (vegetarian-friendly tracking, weight curve, measurements, workouts, meals, water, sleep, energy, private photo metadata), Mood & Mental Well-Being (gentle calendar & non-judgmental insights), and Letting Go.
6. **Phase 6 — Dreams & Continuity:** Dreams & Bucket List, Memory Jar (random memory, On This Day, timeline, annual recap), Unified Personal Timeline (category/date filters + day summary drawer).
7. **Phase 7 — Reviews, Wrapped & Ownership:** Automatic Weekly & Monthly Reviews, "My 2027 Wrapped" recap experience with print/PDF export, Settings (profile, multi-year plans, targets, security locks, custom categories, full JSON backup/restore with Zod validation, CSV exports, account deletion).
8. **Phase 8 — Quality & Deployment:** Automated Vitest suite, TypeScript strict check, production Vite build with PWA, responsive polish, README + deployment + backup/recovery docs.
