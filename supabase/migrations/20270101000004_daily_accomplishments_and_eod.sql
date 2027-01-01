-- ============================================================================
-- SOLEIL — Additive Migration 0004
-- Adds Daily Accomplishments ("What I Did Today") & End-of-Day Summaries
-- STRICTLY ADDITIVE: Never drops, alters destructively, or truncates existing tables.
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 1. Unplanned Daily Accomplishments & Personal Wins
create table if not exists public.daily_accomplishments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  entry_time text not null default '12:00',
  title text not null,
  description text not null default '',
  minutes_spent integer not null default 0 check (minutes_spent >= 0 and minutes_spent <= 1440),
  category text not null default 'Development',
  skills text[] not null default '{}',
  attachments jsonb not null default '[]'::jsonb,
  importance text not null default 'medium' check (importance in ('low','medium','high','critical')),
  satisfaction integer not null default 4 check (satisfaction between 1 and 5),
  goal_id uuid references public.goals(id) on delete set null,
  win_badge text check (win_badge in ('Small Win','Major Achievement','Personal Milestone','Beautiful Memory','First Time Experience', null)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_daily_accomplishments_user_date
  on public.daily_accomplishments(user_id, entry_date desc);

create unique index if not exists idx_daily_accomplishments_dedup
  on public.daily_accomplishments(user_id, entry_date, lower(title));

-- 2. End-of-Day Summaries & Guided Self-Reflection
create table if not exists public.daily_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  summary_date date not null,
  biggest_achievement text not null default '',
  lessons_learned text not null default '',
  tomorrow_priorities text[] not null default '{}',
  priorities_committed boolean not null default false,
  metrics_snapshot jsonb not null default '{}'::jsonb,
  reflection_answers jsonb not null default '{}'::jsonb,
  reflection_completed boolean not null default false,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, summary_date)
);

create index if not exists idx_daily_summaries_user_date
  on public.daily_summaries(user_id, summary_date desc);

-- updated_at triggers (uses existing public.set_updated_at)
do $$
declare t text;
begin
  foreach t in array array['daily_accomplishments','daily_summaries'] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', t, t);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- Strict Row Level Security
do $$
declare t text;
begin
  foreach t in array array['daily_accomplishments','daily_summaries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_select_own on public.%I', t, t);
    execute format('drop policy if exists %I_insert_own on public.%I', t, t);
    execute format('drop policy if exists %I_update_own on public.%I', t, t);
    execute format('drop policy if exists %I_delete_own on public.%I', t, t);
    execute format('create policy %I_select_own on public.%I for select using (auth.uid() = user_id)', t, t);
    execute format('create policy %I_insert_own on public.%I for insert with check (auth.uid() = user_id)', t, t);
    execute format('create policy %I_update_own on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
    execute format('create policy %I_delete_own on public.%I for delete using (auth.uid() = user_id)', t, t);
  end loop;
end $$;

-- Enable Supabase Realtime safely
do $$
declare t text;
begin
  foreach t in array array['daily_accomplishments','daily_summaries'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

notify pgrst, 'reload schema';
