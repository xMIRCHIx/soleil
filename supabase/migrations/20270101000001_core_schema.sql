-- ============================================================================
-- SOLEIL — Core PostgreSQL Schema
-- Migration 0001: Tables, Foreign Keys, Constraints & Indexes
-- Monetary values use BIGINT integer paise (₹1 = 100 paise) for exact math.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. User Profile & Yearly Plans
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

create table if not exists public.year_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  year integer not null check (year >= 2024 and year <= 2100),
  title text not null,
  theme_word text,
  promise_text text,
  income_target_paise bigint not null default 50000000, -- ₹5,00,000.00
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

-- 2. Goals & Resolutions (separate valuation vision supported via is_vision)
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

-- 3. Tasks & Daily Planner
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
  is_mit boolean not null default false, -- Most Important Task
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

-- 4. Habits & Logs
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  category text not null default 'Daily',
  habit_type text not null default 'boolean' check (habit_type in ('boolean','numeric')),
  target_value numeric(10,2) not null default 1,
  unit text not null default 'done',
  scheduled_days integer[] not null default array[0,1,2,3,4,5,6], -- 0=Sun..6=Sat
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

-- 5. Diary Entries & History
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

-- 6. Future Letters (Time Capsule)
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

-- 7. Finance Accounts, Transactions, Receivables & Budgets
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

-- 8. Content Creation Studio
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

-- 9. Fitness & Health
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

-- 11. Mood & Mental Well-Being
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

-- 12. Letting Go Commitments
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

-- 13. Dreams, Memories & Reviews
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
  period_key text not null, -- e.g. '2027-W01', '2027-01', '2027'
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

-- Attach updated_at triggers dynamically
do $$
declare
  t text;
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
