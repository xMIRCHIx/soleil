-- ============================================================================
-- SOLEIL — Row Level Security (RLS) & Private Storage Policies
-- Migration 0002: Strict per-user isolation on every table & storage bucket.
-- ============================================================================

-- Profiles RLS (keyed by id = auth.uid())
alter table public.profiles enable row level security;
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = id);

-- Standard user_id tables
do $$
declare
  t text;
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

-- Private Storage Bucket: soleil-private
insert into storage.buckets (id, name, public, file_size_limit)
values ('soleil-private', 'soleil-private', false, 15728640) -- 15 MB limit
on conflict (id) do nothing;

drop policy if exists "soleil_private_read" on storage.objects;
drop policy if exists "soleil_private_insert" on storage.objects;
drop policy if exists "soleil_private_update" on storage.objects;
drop policy if exists "soleil_private_delete" on storage.objects;

create policy "soleil_private_read" on storage.objects
  for select using (bucket_id = 'soleil-private' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "soleil_private_insert" on storage.objects
  for insert with check (bucket_id = 'soleil-private' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "soleil_private_update" on storage.objects
  for update using (bucket_id = 'soleil-private' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "soleil_private_delete" on storage.objects
  for delete using (bucket_id = 'soleil-private' and (storage.foldername(name))[1] = auth.uid()::text);

-- Auto-create profile row on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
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
