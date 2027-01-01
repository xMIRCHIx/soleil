# SOLEIL — Tasks Checklist

## Phase 1: Foundation, Design System, Auth, DB & Dashboard
- [x] Inspect workspace and plan architecture
- [x] Configure Vite, React, TypeScript, Tailwind CSS v4, PWA, Vitest
- [x] Create design tokens, fonts, sunrise logo, light/dark themes
- [x] Write complete Supabase SQL migrations (tables, FK, indexes, RLS, private storage, finance & time-lock RPCs)
- [x] Build exact-paise money engine, date/leap-year helpers, crypto PIN/WebAuthn utilities, Zod schemas
- [x] Build unified Repository layer (Supabase + Local Persistent mode)
- [x] Build Auth screen, App PIN lock, inactivity lock, Diary lock gate
- [x] Build collapsible Sidebar, Mobile Bottom Nav, Quick-Add modal, Command Palette (Ctrl/Cmd+K)
- [x] Build customizable Home Dashboard with real analytics & Annual Contribution Heatmap

## Phase 2: Goals, Daily Planner & Habits
- [x] Goals & Resolutions (yearly/quarterly/monthly/weekly, 20 preloaded 2027 resolutions, separate ₹1 Cr vision goal, milestones/subtasks)
- [x] Daily Planner & To-Do (today/tomorrow/week/calendar, drag-and-drop, subtasks, recurring deduplication, carry-forward, light routine, Pomodoro Focus Mode)
- [x] Habit Tracker (monthly grid, yes/no & numeric, statuses incl. rest/excused, streaks, personal best, consistency chart, linked task sync)

## Phase 3: Diary & Future Letters
- [x] Private Diary & Journal (TipTap rich-text, autosave, draft recovery, mood/tags/category, optional prompts, voice notes, attachments, search, calendar nav, history, reading mode, PDF/print export, diary lock)
- [x] Letters to Future Self (time capsule lock, countdown, Jan 1→Dec 31 2027 template, snapshot form, year-end side-by-side comparison, PDF/print export)

## Phase 4: Finance & Client CRM
- [x] Finance Management (INR paise ledger, accounts, income/expense/savings/transfers/refunds, partial payment collection, budgets, emergency fund, pending receivables, onboarding suggestions requiring confirmation, charts, CSV/PDF reports)
- [x] Client & Business CRM (Kanban & table views, full pipeline stages, outreach/conversion metrics, linked finance payments without duplication)

## Phase 5: Content, Health, Books, Mood & Letting Go
- [x] Content Creation Studio (52-video goal, stages, script/hook editor, calendar, platforms, manual analytics & follower chart)
- [x] Fitness & Health (45→52–55 kg editable, vegetarian meals, weight graph, measurements, workout planner/sets/reps, water, sleep, energy, rest days, private photo records)
- [x] Books & Learning (12-book bookshelf, quotes/notes/lessons, 7 skill trackers, study timer, resources)
- [x] Mood & Mental Well-Being (12 moods, intensity/stress/energy, monthly mood calendar, gentle insights)
- [x] Letting Go (15 preloaded commitments, editable, reflections, weekly reviews, zero shame scoring)

## Phase 6: Dreams, Memories & Unified Timeline
- [x] Dreams & Bucket List (9 preloaded dreams, savings/budget/milestones/images)
- [x] Memory Jar (timeline, random memory, On This Day, annual recap, photos)
- [x] Unified Personal Timeline (all categories, filters, clickable day summary drawer)

## Phase 7: Reviews, Wrapped & Settings
- [x] Weekly & Monthly Reviews (auto-calculated from real data + reflections)
- [x] Yearly Recap / "My 2027 Wrapped" (dynamic per year, comparison, PDF/print export)
- [x] Settings & Data Ownership (profile, theme, Asia/Kolkata timezone, multi-year plans, targets, security locks, custom categories, JSON backup/restore, CSV export, account delete)

## Phase 8: Verification & Docs
- [x] Write automated Vitest test suite (money math, analytics, dates/leap years, repository isolation/dedup/locks, backup validation)
- [x] Run `tsc --noEmit` (0 errors) and `npm test` (11/11 passed)
- [x] Update README, vercel.json, netlify.toml with Supabase setup, deployment, backup/recovery, and live blocked-test checklist
- [x] Confirm production build completes (`npm run build`)
