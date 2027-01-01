-- ============================================================================
-- SOLEIL — Complete One-Shot Supabase Setup Script
-- Run this ENTIRE script once in the Supabase SQL Editor:
--   https://supabase.com/dashboard/project/rouzljnnfjhncobfcdha/sql/new
-- Includes:
--   1. Core schema (22 tables, foreign keys, integer-paise INR math, indexes)
--   2. Strict Row Level Security (auth.uid() = user_id) on every table
--   3. Private Storage bucket ('soleil-private') with per-user folder policies
--   4. Atomic partial-payment collection RPC + time-locked future letters RPC/view
--   5. Auto-profile trigger on signup
-- ============================================================================

create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Profiles & Year Plans
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Aryan',
  full_name text not null default 'Aryan Kumar',
  birthday date,
  avatar_path text,
  currency text not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  active_year integer not null default 2027,
  app_pin_hash text,
  diary_pin_hash text,
  inactivity_lock_minutes integer not null default 15,
  hide_amounts boolean not null default false,
  biometric_enabled boolean not null default false,
  reminder_preferences jsonb not null default '{}'::jsonb,
  dashboard_layout jsonb not null default '[]'::jsonb,
  custom_categories jsonb not null default '{}'::jsonb,
  onboarding_suggestions_dismissed text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe upgrade if an earlier version of profiles already exists
alter table public.profiles
  add column if not exists onboarding_suggestions_dismissed text[] not null default '{}';

create table if not exists public.year_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  year integer not null check (year >= 2024 and year <= 2100),
  title text not null,
  theme_word text,
  promise_text text,
  income_target_paise bigint not null default 50000000,
  savings_target_paise bigint not null default 15000000,
  books_target integer not null default 12,
  videos_target integer not null default 52,
  clients_target integer not null default 10,
  daily_reading_pages integer not null default 10,
  daily_study_minutes integer not null default 60,
  weight_start_kg numeric(5,2) not null default 45.00,
  weight_target_min_kg numeric(5,2) not null default 52.00,
  weight_target_max_kg numeric(5,2) not null default 55.00,
  diet_preference text not null default 'vegetarian',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, year)
);

-- 2. Goals
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  year integer not null default 2027,
  timeframe text not null default 'yearly' check (timeframe in ('yearly','quarterly','monthly','weekly','vision')),
  goal_type text not null default 'completion' check (goal_type in ('numerical','milestone','completion')),
  title text not null,
  description text not null default '',
  category text not null default 'Personal',
  priority text not null default 'medium' check (priority in ('low','medium','high','critical')),
  start_value numeric(16,2) not null default 0,
  target_value numeric(16,2) not null default 100,
  current_value numeric(16,2) not null default 0,
  unit text not null default '%',
  deadline date,
  milestones jsonb not null default '[]'::jsonb,
  subtasks jsonb not null default '[]'::jsonb,
  notes text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('not_started','active','completed','archived','paused')),
  is_vision boolean not null default false,
  metric_scope text not null default 'personal' check (metric_scope in ('personal','company_revenue','company_valuation')),
  completed_at timestamptz,
  reflection text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_goals_user_year on public.goals(user_id, year);

-- 3. Tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'General',
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  due_date date not null,
  due_time text,
  estimated_minutes integer not null default 30,
  completed boolean not null default false,
  completed_at timestamptz,
  is_mit boolean not null default false,
  is_light_routine boolean not null default false,
  sort_order integer not null default 0,
  recurrence_rule text check (recurrence_rule in ('daily','weekdays','weekly','monthly', null)),
  recurrence_parent_id uuid references public.tasks(id) on delete set null,
  recurrence_instance_date date,
  subtasks jsonb not null default '[]'::jsonb,
  reminder_time text,
  linked_habit_id uuid,
  carried_from_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_tasks_user_date on public.tasks(user_id, due_date);
create unique index if not exists idx_tasks_recurrence_dedup
  on public.tasks(user_id, recurrence_parent_id, recurrence_instance_date)
  where recurrence_parent_id is not null and recurrence_instance_date is not null;

-- 4. Habits & Habit Logs
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  category text not null default 'Daily',
  habit_type text not null default 'boolean' check (habit_type in ('boolean','numeric')),
  target_value numeric(10,2) not null default 1,
  unit text not null default 'done',
  scheduled_days integer[] not null default array[0,1,2,3,4,5,6],
  reminder_time text,
  linked_task_title text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  log_date date not null,
  status text not null check (status in ('completed','partial','missed','rest','not_scheduled')),
  value numeric(10,2) not null default 0,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, habit_id, log_date)
);
create index if not exists idx_habit_logs_user_date on public.habit_logs(user_id, log_date);

-- 5. Diary Entries
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  title text not null default '',
  content_html text not null default '',
  content_text text not null default '',
  category text not null default 'Daily Journal',
  mood text,
  tags text[] not null default '{}',
  is_favorite boolean not null default false,
  is_locked boolean not null default false,
  word_count integer not null default 0,
  writing_seconds integer not null default 0,
  attachments jsonb not null default '[]'::jsonb,
  voice_note_path text,
  prompt_used text,
  version_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_diary_user_date on public.diary_entries(user_id, entry_date);
create index if not exists idx_diary_search on public.diary_entries using gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(content_text,'')));

-- 6. Future Letters
create table if not exists public.future_letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  written_date date not null,
  open_at timestamptz not null,
  body text not null default '',
  is_locked boolean not null default true,
  reminder_enabled boolean not null default true,
  attachments jsonb not null default '[]'::jsonb,
  voice_note_path text,
  snapshot_start jsonb not null default '{}'::jsonb,
  snapshot_end jsonb,
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Finance & CRM
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  account_type text not null check (account_type in ('bank','cash','savings','emergency','wallet')),
  opening_balance_paise bigint not null default 0,
  currency text not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  business_name text not null default '',
  phone text not null default '',
  email text not null default '',
  city text not null default '',
  service_required text not null default '',
  lead_source text not null default '',
  stage text not null default 'New Lead',
  expected_budget_paise bigint not null default 0,
  quoted_price_paise bigint not null default 0,
  project_value_paise bigint not null default 0,
  advance_paise bigint not null default 0,
  follow_up_date date,
  project_deadline date,
  notes text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  contacted_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_clients_user_stage on public.clients(user_id, stage);

create table if not exists public.receivables (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  label text not null,
  source_type text not null default 'project' check (source_type in ('salary','project','retainer','freelance','other')),
  total_amount_paise bigint not null check (total_amount_paise >= 0),
  received_amount_paise bigint not null default 0 check (received_amount_paise >= 0),
  earned_year integer not null default 2027,
  expected_date date,
  amount_tbd boolean not null default false,
  status text not null default 'pending' check (status in ('pending','partial','paid','cancelled')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tx_type text not null check (tx_type in ('income','expense','savings','transfer','refund')),
  amount_paise bigint not null check (amount_paise > 0),
  tx_date date not null,
  earned_year integer not null default 2027,
  category text not null default 'General',
  scope text not null default 'personal' check (scope in ('personal','business','family')),
  account_id uuid references public.accounts(id) on delete set null,
  to_account_id uuid references public.accounts(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  receivable_id uuid references public.receivables(id) on delete set null,
  description text not null default '',
  is_recurring boolean not null default false,
  recurrence_rule text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_tx_user_date on public.transactions(user_id, tx_date);
create index if not exists idx_tx_receivable on public.transactions(receivable_id) where receivable_id is not null;

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  year integer not null,
  month integer not null check (month >= 1 and month <= 12),
  category text not null,
  limit_paise bigint not null check (limit_paise >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, year, month, category)
);

-- 8. Content Studio
create table if not exists public.content_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  stage text not null default 'Idea',
  platform text not null default 'Instagram',
  format text not null default 'video' check (format in ('video','reel','short','post','carousel','article')),
  hook text not null default '',
  script text not null default '',
  shot_list text not null default '',
  broll_plan text not null default '',
  thumbnail_idea text not null default '',
  caption text not null default '',
  reference_links text[] not null default '{}',
  scheduled_date date,
  published_date date,
  views integer not null default 0,
  likes integer not null default 0,
  comments integer not null default 0,
  shares integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.follower_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  snapshot_date date not null,
  platform text not null,
  followers integer not null check (followers >= 0),
  created_at timestamptz not null default now(),
  unique(user_id, snapshot_date, platform)
);

-- 9. Health
create table if not exists public.health_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  weight_kg numeric(5,2),
  chest_cm numeric(5,2),
  waist_cm numeric(5,2),
  arms_cm numeric(5,2),
  water_liters numeric(4,2) default 0,
  sleep_hours numeric(4,2) default 0,
  sleep_bedtime text,
  sleep_waketime text,
  energy_level integer check (energy_level between 1 and 10),
  is_rest_day boolean not null default false,
  meals jsonb not null default '[]'::jsonb,
  workout jsonb not null default '[]'::jsonb,
  notes text not null default '',
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, log_date)
);

-- 10. Books & Learning
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  author text not null default '',
  cover_url text not null default '',
  total_pages integer not null default 1 check (total_pages > 0),
  current_page integer not null default 0 check (current_page >= 0),
  status text not null default 'Want to Read' check (status in ('Want to Read','Reading','Completed','Paused')),
  start_date date,
  finish_date date,
  rating integer check (rating between 1 and 5),
  quotes jsonb not null default '[]'::jsonb,
  notes text not null default '',
  lessons text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.learning_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'Programming',
  progress_pct integer not null default 0 check (progress_pct between 0 and 100),
  total_minutes integer not null default 0,
  resources jsonb not null default '[]'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. Mood, Letting Go, Dreams, Memories, Reviews
create table if not exists public.mood_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  mood text not null,
  intensity integer not null default 5 check (intensity between 1 and 10),
  stress_level integer not null default 4 check (stress_level between 1 and 10),
  energy_level integer not null default 6 check (energy_level between 1 and 10),
  gratitude text not null default '',
  what_helped text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, log_date)
);

create table if not exists public.letting_go_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  commitment text not null,
  category text not null default 'Mindset',
  reflections jsonb not null default '[]'::jsonb,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dreams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  image_url text not null default '',
  estimated_budget_paise bigint not null default 0,
  saved_paise bigint not null default 0,
  target_date date,
  milestones jsonb not null default '[]'::jsonb,
  achieved_date date,
  reflection text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  memory_date date not null,
  story text not null default '',
  location text not null default '',
  people text not null default '',
  is_favorite boolean not null default false,
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  review_type text not null check (review_type in ('weekly','monthly','yearly')),
  period_key text not null,
  best_moment text not null default '',
  biggest_challenge text not null default '',
  lessons_learned text not null default '',
  improvements text not null default '',
  next_priorities text not null default '',
  favorite_memory text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, review_type, period_key)
);

-- Updated_at triggers
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','year_plans','goals','tasks','habits','habit_logs',
    'diary_entries','future_letters','accounts','clients','receivables',
    'transactions','budgets','content_items','health_logs','books',
    'learning_skills','mood_logs','letting_go_items','dreams','memories','reviews'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', t, t);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ============================================================================
-- Row Level Security (strict per-user isolation)
-- ============================================================================
alter table public.profiles enable row level security;
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = id);

do $$
declare t text;
begin
  foreach t in array array[
    'year_plans','goals','tasks','habits','habit_logs','diary_entries',
    'future_letters','accounts','clients','receivables','transactions',
    'budgets','content_items','follower_snapshots','health_logs','books',
    'learning_skills','mood_logs','letting_go_items','dreams','memories','reviews'
  ] loop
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

-- Private Storage Bucket
insert into storage.buckets (id, name, public, file_size_limit)
values ('soleil-private', 'soleil-private', false, 15728640)
on conflict (id) do nothing;

drop policy if exists "soleil_private_read" on storage.objects;
drop policy if exists "soleil_private_insert" on storage.objects;
drop policy if exists "soleil_private_update" on storage.objects;
drop policy if exists "soleil_private_delete" on storage.objects;
create policy "soleil_private_read" on storage.objects for select using (bucket_id = 'soleil-private' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "soleil_private_insert" on storage.objects for insert with check (bucket_id = 'soleil-private' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "soleil_private_update" on storage.objects for update using (bucket_id = 'soleil-private' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "soleil_private_delete" on storage.objects for delete using (bucket_id = 'soleil-private' and (storage.foldername(name))[1] = auth.uid()::text);

-- Auto-profile trigger
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', 'Aryan'),
    coalesce(new.raw_user_meta_data->>'full_name', 'Aryan Kumar')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- Atomic Finance & Time-Lock RPCs
-- ============================================================================
create or replace function public.record_payment_collection(
  p_receivable_id uuid,
  p_amount_paise bigint,
  p_tx_date date,
  p_account_id uuid default null,
  p_note text default ''
)
returns jsonb language plpgsql security invoker as $$
declare
  v_rec public.receivables%rowtype;
  v_new_received bigint;
  v_new_status text;
  v_tx_id uuid;
begin
  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception 'Payment amount must be positive';
  end if;

  select * into v_rec from public.receivables where id = p_receivable_id and user_id = auth.uid() for update;
  if not found then raise exception 'Receivable not found'; end if;
  if v_rec.status = 'cancelled' then raise exception 'Cannot collect payment on cancelled receivable'; end if;

  v_new_received := v_rec.received_amount_paise + p_amount_paise;
  if v_rec.amount_tbd = false and v_new_received > v_rec.total_amount_paise then
    raise exception 'Collection exceeds remaining balance';
  end if;

  if v_rec.amount_tbd = false and v_new_received >= v_rec.total_amount_paise then
    v_new_status := 'paid';
  else
    v_new_status := 'partial';
  end if;

  update public.receivables
  set received_amount_paise = v_new_received, status = v_new_status, updated_at = now()
  where id = p_receivable_id;

  insert into public.transactions (
    user_id, tx_type, amount_paise, tx_date, earned_year,
    category, scope, account_id, client_id, receivable_id, description
  ) values (
    auth.uid(), 'income', p_amount_paise, p_tx_date, v_rec.earned_year,
    initcap(v_rec.source_type), 'business', p_account_id, v_rec.client_id, v_rec.id,
    coalesce(nullif(p_note, ''), 'Payment collected: ' || v_rec.label)
  ) returning id into v_tx_id;

  return jsonb_build_object('transaction_id', v_tx_id, 'received_amount_paise', v_new_received, 'status', v_new_status);
end;
$$;

create or replace function public.get_future_letter_safe(p_letter_id uuid)
returns jsonb language plpgsql security invoker as $$
declare
  v_letter public.future_letters%rowtype;
  v_can_open boolean;
begin
  select * into v_letter from public.future_letters where id = p_letter_id and user_id = auth.uid();
  if not found then raise exception 'Letter not found'; end if;
  v_can_open := (not v_letter.is_locked) or (now() >= v_letter.open_at);
  return jsonb_build_object(
    'id', v_letter.id, 'title', v_letter.title, 'written_date', v_letter.written_date,
    'open_at', v_letter.open_at, 'is_locked', v_letter.is_locked, 'can_open', v_can_open,
    'body', case when v_can_open then v_letter.body else null end,
    'snapshot_start', case when v_can_open then v_letter.snapshot_start else '{}'::jsonb end,
    'snapshot_end', v_letter.snapshot_end, 'reminder_enabled', v_letter.reminder_enabled,
    'opened_at', v_letter.opened_at
  );
end;
$$;

create or replace view public.future_letters_meta with (security_invoker = true) as
select
  id, user_id, title, written_date, open_at, is_locked, reminder_enabled, opened_at, created_at, updated_at,
  (not is_locked or now() >= open_at) as can_open,
  case when (not is_locked or now() >= open_at) then body else null end as body,
  case when (not is_locked or now() >= open_at) then snapshot_start else '{}'::jsonb end as snapshot_start,
  snapshot_end
from public.future_letters
where user_id = auth.uid();

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';
