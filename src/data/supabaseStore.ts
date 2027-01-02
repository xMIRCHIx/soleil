import type {
  Account,
  Book,
  Budget,
  Client,
  ContentItem,
  DailyAccomplishment,
  DailySummary,
  DiaryEntry,
  Dream,
  FollowerSnapshot,
  FutureLetter,
  Goal,
  Habit,
  HabitLog,
  HabitStatus,
  HealthLog,
  LearningSkill,
  LettingGoItem,
  MemoryItem,
  MoodLog,
  Profile,
  Receivable,
  ReviewEntry,
  SoleilDatabaseSnapshot,
  Task,
  YearPlan,
  Transaction,
} from '../types/domain';
import { getWeekdayIndex, parseISODate, uid } from '../lib/dates';
import { createInitialSeedSnapshot, DEFAULT_DASHBOARD_WIDGETS } from '../lib/seed';
import { getSupabaseClient } from '../lib/supabase';
import type { AuthResult, AuthUser, CollectionKey, CollectionKeyMap, SoleilRepository } from './repository';

const TABLE_MAP: Record<CollectionKey, string> = {
  yearPlans: 'year_plans',
  goals: 'goals',
  tasks: 'tasks',
  habits: 'habits',
  habitLogs: 'habit_logs',
  diaryEntries: 'diary_entries',
  futureLetters: 'future_letters',
  accounts: 'accounts',
  clients: 'clients',
  receivables: 'receivables',
  transactions: 'transactions',
  budgets: 'budgets',
  contentItems: 'content_items',
  followerSnapshots: 'follower_snapshots',
  healthLogs: 'health_logs',
  books: 'books',
  learningSkills: 'learning_skills',
  moodLogs: 'mood_logs',
  lettingGoItems: 'letting_go_items',
  dreams: 'dreams',
  memories: 'memories',
  reviews: 'reviews',
  accomplishments: 'daily_accomplishments',
  dailySummaries: 'daily_summaries',
};

const toSnake = (key: string) => key.replace(/[A-Z]/g, (ch) => `_${ch.toLowerCase()}`);
const toCamel = (key: string) => key.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());

const ARRAY_COLUMNS = new Set([
  'attachments',
  'milestones',
  'subtasks',
  'tags',
  'quotes',
  'resources',
  'reflections',
  'meals',
  'workout',
  'version_history',
  'reference_links',
  'scheduled_days',
  'skills',
  'tomorrow_priorities',
]);

function rowToItem<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === 'user_id') continue;
    const ck = toCamel(k);
    if (ARRAY_COLUMNS.has(k) && (v === null || v === undefined)) {
      out[ck] = [];
      continue;
    }
    // Postgres numeric/bigint strings → JS numbers where expected
    if (
      typeof v === 'string' &&
      (k.endsWith('_paise') || k.endsWith('_kg') || k.endsWith('_cm') || k.endsWith('_liters') || k.endsWith('_hours') || k.endsWith('_value')) &&
      v !== '' &&
      !Number.isNaN(Number(v))
    ) {
      out[ck] = Number(v);
    } else if (v === null && !['recurrence_rule', 'due_time', 'deadline', 'completed_at', 'opened_at', 'snapshot_end'].includes(k)) {
      out[ck] = undefined;
    } else {
      out[ck] = v;
    }
  }
  return out as T;
}

const CLIENT_ONLY_KEYS = new Set([
  'dataUrl',
  'voiceNoteDataUrl',
  'photoDataUrl',
  'avatarUrl',
  'email',
]);

const NULLABLE_COLUMNS = new Set([
  'completed_at',
  'deadline',
  'due_time',
  'follow_up_date',
  'project_deadline',
  'finish_date',
  'start_date',
  'scheduled_date',
  'published_date',
  'expected_date',
  'target_date',
  'achieved_date',
  'birthday',
  'mood',
  'prompt_used',
  'voice_note_path',
  'photo_path',
  'rating',
  'recurrence_rule',
  'contacted_date',
  'reminder_time',
  'goal_id',
  'win_badge',
  'closed_at',
]);

const CONFLICT_MAP: Partial<Record<CollectionKey, string>> = {
  yearPlans: 'user_id,year',
  habitLogs: 'user_id,habit_id,log_date',
  budgets: 'user_id,year,month,category',
  followerSnapshots: 'user_id,snapshot_date,platform',
  healthLogs: 'user_id,log_date',
  moodLogs: 'user_id,log_date',
  reviews: 'user_id,review_type,period_key',
  dailySummaries: 'user_id,summary_date',
};

function itemToRow(userId: string, item: Record<string, unknown>, includeUserId = true): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (includeUserId) row.user_id = userId;
  for (const [k, v] of Object.entries(item)) {
    if (CLIENT_ONLY_KEYS.has(k)) continue;
    const sk = toSnake(k);
    if (v === undefined) {
      if (NULLABLE_COLUMNS.has(sk)) row[sk] = null;
      continue;
    }
    row[sk] = v;
  }
  return row;
}

const defaultCategories = {
  expense: ['Food & Health', 'Business', 'Family', 'Transport', 'Education', 'Rent & Bills', 'Personal', 'Leisure'],
  income: ['Client Project', 'Salary', 'Retainer', 'Freelance', 'Product', 'Other'],
  task: ['Career', 'Education', 'Health', 'Brand', 'Communication', 'Family', 'Mindset', 'General'],
  goal: ['Career & Finance', 'Education', 'Personal Brand', 'Health & Self-Growth', 'Family & Experiences', 'Vision'],
};

const defaultSnapshotStart = {
  currentSavings: '',
  currentIncome: '',
  currentWeight: '45 kg',
  currentSkills: '',
  socialFollowers: '',
  biggestFear: '',
  biggestDream: '',
  personIMissMost: '',
  currentStruggles: '',
  gratefulFor: '',
  happinessRating: 6,
  wantToChange: '',
};

function shouldRecurOnDate(task: Task, targetDate: string): boolean {
  if (!task.recurrenceRule || task.recurrenceParentId) return false;
  if (targetDate <= task.dueDate) return false;
  const weekday = getWeekdayIndex(targetDate);
  if (task.recurrenceRule === 'daily') return true;
  if (task.recurrenceRule === 'weekdays') return weekday >= 1 && weekday <= 5;
  if (task.recurrenceRule === 'weekly') return weekday === getWeekdayIndex(task.dueDate);
  if (task.recurrenceRule === 'monthly') {
    return parseISODate(targetDate).getUTCDate() === parseISODate(task.dueDate).getUTCDate();
  }
  return false;
}

/**
 * Live Production Supabase Repository.
 * Every single module reads and writes directly to PostgreSQL under Row Level Security,
 * with private Storage uploads and atomic Postgres RPCs for partial payments and time-locked letters.
 */
export class SupabaseSoleilRepository implements SoleilRepository {
  readonly mode = 'supabase' as const;
  private seedInFlight = new Map<string, Promise<void>>();

  private client() {
    const c = getSupabaseClient();
    if (!c) throw new Error('Supabase client is not configured.');
    return c;
  }

  async getSession(): Promise<AuthUser | null> {
    const supabase = this.client();
    const { data } = await supabase.auth.getSession();
    const u = data.session?.user;
    if (!u) return null;
    return {
      id: u.id,
      email: u.email ?? '',
      displayName:
        (u.user_metadata?.display_name as string) ||
        (u.user_metadata?.full_name as string)?.split(' ')[0] ||
        'Aryan',
      mode: 'supabase',
    };
  }

  async signUp(email: string, password: string, fullName: string): Promise<AuthResult> {
    const supabase = this.client();
    const displayName = (fullName.trim().split(' ')[0] || 'Aryan').slice(0, 40);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), display_name: displayName } },
    });
    if (error) return { ok: false, error: error.message };
    if (!data.user) return { ok: true, message: 'Check your email to confirm your account.' };
    if (!data.session) {
      return { ok: true, message: 'Account created! Please check your email inbox to verify before signing in.' };
    }
    return {
      ok: true,
      user: {
        id: data.user.id,
        email: data.user.email ?? email,
        displayName,
        mode: 'supabase',
      },
    };
  }

  async signIn(email: string, password: string): Promise<AuthResult> {
    const supabase = this.client();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { ok: false, error: error.message };
    const u = data.user;
    return {
      ok: true,
      user: {
        id: u.id,
        email: u.email ?? email,
        displayName: (u.user_metadata?.display_name as string) || 'Aryan',
        mode: 'supabase',
      },
    };
  }

  async signOut(): Promise<void> {
    await this.client().auth.signOut();
  }

  async requestPasswordReset(email: string): Promise<AuthResult> {
    const { error } = await this.client().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/`,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, message: 'Password reset link sent. Check your inbox.' };
  }

  private async seedNewUserIfEmpty(userId: string, email?: string) {
    const active = this.seedInFlight.get(userId);
    if (active) return active;

    const run = (async () => {
      const supabase = this.client();
      const { data: existingPlans, error } = await supabase
        .from('year_plans')
        .select('id')
        .eq('user_id', userId)
        .limit(1);
      if (error) throw new Error(error.message);
      if (existingPlans && existingPlans.length > 0) return;

      const seed = createInitialSeedSnapshot(userId, email);
      await supabase.from('profiles').upsert({
        id: userId,
        display_name: seed.profile.displayName,
        full_name: seed.profile.fullName,
        timezone: seed.profile.timezone,
        active_year: seed.profile.activeYear,
        dashboard_layout: seed.profile.dashboardLayout,
        custom_categories: seed.profile.customCategories,
        reminder_preferences: seed.profile.reminderPreferences,
        onboarding_suggestions_dismissed: [],
      });

      const bulk = async (table: string, items: Array<Record<string, unknown>>) => {
        if (items.length === 0) return;
        const rows = items.map((i) => itemToRow(userId, i));
        const { error: err } = await supabase.from(table).upsert(rows);
        if (err) throw new Error(`Seed failed for ${table}: ${err.message}`);
      };

      await Promise.all([
        bulk('year_plans', seed.yearPlans as unknown as Record<string, unknown>[]),
        bulk('goals', seed.goals as unknown as Record<string, unknown>[]),
        bulk('habits', seed.habits as unknown as Record<string, unknown>[]),
        bulk('tasks', seed.tasks as unknown as Record<string, unknown>[]),
        bulk('future_letters', seed.futureLetters as unknown as Record<string, unknown>[]),
        bulk('accounts', seed.accounts as unknown as Record<string, unknown>[]),
        bulk('learning_skills', seed.learningSkills as unknown as Record<string, unknown>[]),
        bulk('letting_go_items', seed.lettingGoItems as unknown as Record<string, unknown>[]),
        bulk('dreams', seed.dreams as unknown as Record<string, unknown>[]),
      ]);
    })();

    this.seedInFlight.set(userId, run);
    try {
      await run;
    } finally {
      this.seedInFlight.delete(userId);
    }
  }

  private async fetchAll<T>(table: string, userId: string): Promise<T[]> {
    const { data, error } = await this.client().from(table).select('*').eq('user_id', userId);
    if (error) throw new Error(`Failed loading ${table}: ${error.message}`);
    return (data ?? []).map((r) => rowToItem<T>(r as Record<string, unknown>));
  }

  private async fetchOptional<T>(table: string, userId: string): Promise<T[]> {
    const { data, error } = await this.client().from(table).select('*').eq('user_id', userId);
    if (error) {
      // Safe additive fallback if migration 0004 hasn't been executed in Supabase yet
      if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
      throw new Error(`Failed loading ${table}: ${error.message}`);
    }
    return (data ?? []).map((r) => rowToItem<T>(r as Record<string, unknown>));
  }

  async loadSnapshot(userId: string): Promise<SoleilDatabaseSnapshot> {
    const supabase = this.client();
    const session = await this.getSession();
    await this.seedNewUserIfEmpty(userId, session?.email);

    const [
      profileRes,
      yearPlans,
      goals,
      tasks,
      habits,
      habitLogs,
      diaryEntries,
      letterRes,
      accounts,
      clients,
      receivables,
      transactions,
      budgets,
      contentItems,
      followerSnapshots,
      healthLogs,
      books,
      learningSkills,
      moodLogs,
      lettingGoItems,
      dreams,
      memories,
      reviews,
      accomplishments,
      dailySummaries,
    ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      this.fetchAll<YearPlan>('year_plans', userId),
      this.fetchAll<Goal>('goals', userId),
      this.fetchAll<Task>('tasks', userId),
      this.fetchAll<Habit>('habits', userId),
      this.fetchAll<HabitLog>('habit_logs', userId),
      this.fetchAll<DiaryEntry>('diary_entries', userId),
      supabase.from('future_letters_meta').select('*').eq('user_id', userId),
      this.fetchAll<Account>('accounts', userId),
      this.fetchAll<Client>('clients', userId),
      this.fetchAll<Receivable>('receivables', userId),
      this.fetchAll<Transaction>('transactions', userId),
      this.fetchAll<Budget>('budgets', userId),
      this.fetchAll<ContentItem>('content_items', userId),
      this.fetchAll<FollowerSnapshot>('follower_snapshots', userId),
      this.fetchAll<HealthLog>('health_logs', userId),
      this.fetchAll<Book>('books', userId),
      this.fetchAll<LearningSkill>('learning_skills', userId),
      this.fetchAll<MoodLog>('mood_logs', userId),
      this.fetchAll<LettingGoItem>('letting_go_items', userId),
      this.fetchAll<Dream>('dreams', userId),
      this.fetchAll<MemoryItem>('memories', userId),
      this.fetchAll<ReviewEntry>('reviews', userId),
      this.fetchOptional<DailyAccomplishment>('daily_accomplishments', userId),
      this.fetchOptional<DailySummary>('daily_summaries', userId),
    ]);

    const pr = profileRes.data as Record<string, unknown> | null;
    const now = new Date().toISOString();
    const profile: Profile = {
      id: userId,
      email: session?.email,
      displayName: (pr?.display_name as string) || session?.displayName || 'Aryan',
      fullName: (pr?.full_name as string) || 'Aryan Kumar',
      birthday: (pr?.birthday as string) || undefined,
      currency: 'INR',
      timezone: (pr?.timezone as string) || 'Asia/Kolkata',
      theme: ((pr?.theme as Profile['theme']) || 'light'),
      activeYear: Number(pr?.active_year ?? 2027),
      appPinHash: (pr?.app_pin_hash as string) || undefined,
      diaryPinHash: (pr?.diary_pin_hash as string) || undefined,
      inactivityLockMinutes: Number(pr?.inactivity_lock_minutes ?? 15),
      hideAmounts: Boolean(pr?.hide_amounts),
      biometricEnabled: Boolean(pr?.biometric_enabled),
      reminderPreferences: (pr?.reminder_preferences as Profile['reminderPreferences']) || {
        dailyBriefing: true,
        eveningJournal: true,
        habitReminders: true,
        financeFollowUps: true,
      },
      dashboardLayout:
        Array.isArray(pr?.dashboard_layout) && pr.dashboard_layout.length > 0
          ? (pr.dashboard_layout as Profile['dashboardLayout'])
          : DEFAULT_DASHBOARD_WIDGETS,
      customCategories:
        pr?.custom_categories && Object.keys(pr.custom_categories as object).length > 0
          ? (pr.custom_categories as Profile['customCategories'])
          : defaultCategories,
      onboardingSuggestionsDismissed: Array.isArray(pr?.onboarding_suggestions_dismissed)
        ? (pr.onboarding_suggestions_dismissed as string[])
        : [],
      createdAt: (pr?.created_at as string) || now,
      updatedAt: (pr?.updated_at as string) || now,
    };

    const futureLetters: FutureLetter[] = (letterRes.data ?? []).map((l: Record<string, unknown>) => ({
      id: String(l.id),
      title: String(l.title),
      writtenDate: String(l.written_date),
      openAt: String(l.open_at),
      body: l.can_open ? String(l.body ?? '') : '',
      isLocked: Boolean(l.is_locked),
      reminderEnabled: Boolean(l.reminder_enabled),
      attachments: [],
      snapshotStart:
        l.can_open && l.snapshot_start && Object.keys(l.snapshot_start as object).length > 0
          ? (l.snapshot_start as FutureLetter['snapshotStart'])
          : defaultSnapshotStart,
      snapshotEnd: (l.snapshot_end as FutureLetter['snapshotEnd']) || undefined,
      openedAt: (l.opened_at as string) || undefined,
      createdAt: String(l.created_at),
      updatedAt: String(l.updated_at),
    }));

    return {
      version: 1,
      exportedAt: now,
      profile,
      yearPlans,
      goals,
      tasks,
      habits,
      habitLogs,
      diaryEntries,
      futureLetters,
      accounts,
      clients,
      receivables,
      transactions,
      budgets,
      contentItems,
      followerSnapshots,
      healthLogs,
      books,
      learningSkills,
      moodLogs,
      lettingGoItems,
      dreams,
      memories,
      reviews,
      accomplishments,
      dailySummaries,
    };
  }

  async updateProfile(userId: string, patch: Partial<Profile>): Promise<Profile> {
    const supabase = this.client();
    const row: Record<string, unknown> = { id: userId };
    if (patch.displayName !== undefined) row.display_name = patch.displayName;
    if (patch.fullName !== undefined) row.full_name = patch.fullName;
    if (patch.birthday !== undefined) row.birthday = patch.birthday || null;
    if (patch.timezone !== undefined) row.timezone = patch.timezone;
    if (patch.theme !== undefined) row.theme = patch.theme;
    if (patch.activeYear !== undefined) row.active_year = patch.activeYear;
    if ('appPinHash' in patch) row.app_pin_hash = patch.appPinHash ?? null;
    if ('diaryPinHash' in patch) row.diary_pin_hash = patch.diaryPinHash ?? null;
    if (patch.inactivityLockMinutes !== undefined) row.inactivity_lock_minutes = patch.inactivityLockMinutes;
    if (patch.hideAmounts !== undefined) row.hide_amounts = patch.hideAmounts;
    if (patch.biometricEnabled !== undefined) row.biometric_enabled = patch.biometricEnabled;
    if (patch.reminderPreferences !== undefined) row.reminder_preferences = patch.reminderPreferences;
    if (patch.dashboardLayout !== undefined) row.dashboard_layout = patch.dashboardLayout;
    if (patch.customCategories !== undefined) row.custom_categories = patch.customCategories;
    if (patch.onboardingSuggestionsDismissed !== undefined) {
      row.onboarding_suggestions_dismissed = patch.onboardingSuggestionsDismissed;
    }

    const { error } = await supabase.from('profiles').upsert(row);
    if (error) throw new Error(error.message);
    return (await this.loadSnapshot(userId)).profile;
  }

  async upsertItem<K extends CollectionKey>(
    userId: string,
    collection: K,
    item: CollectionKeyMap[K],
  ): Promise<CollectionKeyMap[K]> {
    const table = TABLE_MAP[collection];
    const row = itemToRow(userId, item as unknown as Record<string, unknown>);
    const onConflict = CONFLICT_MAP[collection];
    // On natural-key conflict tables (e.g., mood_logs per day), omit client-generated id if conflicting row exists
    const opts = onConflict ? { onConflict } : undefined;
    const { data, error } = await this.client().from(table).upsert(row, opts).select('*').single();
    if (error) {
      // Retry without id if Postgres reports unique-key conflict updating an existing natural-key row
      if (onConflict && error.code === '23505') {
        const { id: _drop, ...withoutId } = row;
        const retry = await this.client().from(table).upsert(withoutId, opts).select('*').single();
        if (retry.error) throw new Error(`Save failed in ${table}: ${retry.error.message}`);
        return rowToItem<CollectionKeyMap[K]>(retry.data as Record<string, unknown>);
      }
      throw new Error(`Save failed in ${table}: ${error.message}`);
    }
    return rowToItem<CollectionKeyMap[K]>(data as Record<string, unknown>);
  }

  async deleteItem<K extends CollectionKey>(userId: string, collection: K, id: string): Promise<void> {
    const table = TABLE_MAP[collection];
    const { error } = await this.client().from(table).delete().eq('id', id).eq('user_id', userId);
    if (error) throw new Error(`Delete failed in ${table}: ${error.message}`);
  }

  async ensureRecurringTasksForDate(userId: string, targetDate: string): Promise<Task[]> {
    const tasks = await this.fetchAll<Task>('tasks', userId);
    const existingKeys = new Set(
      tasks
        .filter((t) => t.recurrenceParentId && t.recurrenceInstanceDate)
        .map((t) => `${t.recurrenceParentId}|${t.recurrenceInstanceDate}`),
    );
    const existingTitlesOnDate = new Set(
      tasks
        .filter((t) => t.dueDate === targetDate)
        .map((t) => t.title.trim().toLowerCase()),
    );
    const toInsert: Record<string, unknown>[] = [];
    const now = new Date().toISOString();

    for (const tpl of tasks.filter((t) => t.recurrenceRule && !t.recurrenceParentId)) {
      if (!shouldRecurOnDate(tpl, targetDate)) continue;
      const key = `${tpl.id}|${targetDate}`;
      const normTitle = tpl.title.trim().toLowerCase();
      if (existingKeys.has(key) || existingTitlesOnDate.has(normTitle)) continue;
      const clone: Task = {
        ...tpl,
        id: uid('task'),
        dueDate: targetDate,
        completed: false,
        completedAt: undefined,
        recurrenceParentId: tpl.id,
        recurrenceInstanceDate: targetDate,
        subtasks: (tpl.subtasks ?? []).map((s) => ({ ...s, completed: false })),
        createdAt: now,
        updatedAt: now,
      };
      toInsert.push(itemToRow(userId, clone as unknown as Record<string, unknown>));
      existingKeys.add(key);
      existingTitlesOnDate.add(normTitle);
    }

    if (toInsert.length > 0) {
      await this.client().from('tasks').upsert(toInsert, { ignoreDuplicates: true });
    }
    return this.fetchAll<Task>('tasks', userId);
  }

  async toggleTaskWithHabitSync(userId: string, taskId: string, completed: boolean): Promise<SoleilDatabaseSnapshot> {
    const supabase = this.client();
    const now = new Date().toISOString();
    const { data: taskRow } = await supabase
      .from('tasks')
      .update({ completed, completed_at: completed ? now : null })
      .eq('id', taskId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();

    if (taskRow && taskRow.linked_habit_id) {
      const { data: habit } = await supabase
        .from('habits')
        .select('target_value')
        .eq('id', taskRow.linked_habit_id)
        .eq('user_id', userId)
        .maybeSingle();
      await supabase.from('habit_logs').upsert(
        {
          user_id: userId,
          habit_id: taskRow.linked_habit_id,
          log_date: taskRow.due_date,
          status: completed ? 'completed' : 'missed',
          value: completed ? Number(habit?.target_value ?? 1) : 0,
          note: 'Synced with daily task',
        },
        { onConflict: 'user_id,habit_id,log_date' },
      );
    }

    return this.loadSnapshot(userId);
  }

  async setHabitLogWithTaskSync(
    userId: string,
    habitId: string,
    logDate: string,
    status: HabitStatus,
    value?: number,
    note = '',
  ): Promise<SoleilDatabaseSnapshot> {
    const supabase = this.client();
    const { data: habit } = await supabase
      .from('habits')
      .select('target_value')
      .eq('id', habitId)
      .eq('user_id', userId)
      .maybeSingle();

    const resolvedVal = value ?? (status === 'completed' ? Number(habit?.target_value ?? 1) : 0);
    await supabase.from('habit_logs').upsert(
      {
        user_id: userId,
        habit_id: habitId,
        log_date: logDate,
        status,
        value: resolvedVal,
        note,
      },
      { onConflict: 'user_id,habit_id,log_date' },
    );

    if (status === 'completed' || status === 'missed') {
      await supabase
        .from('tasks')
        .update({ completed: status === 'completed', completed_at: status === 'completed' ? new Date().toISOString() : null })
        .eq('user_id', userId)
        .eq('linked_habit_id', habitId)
        .eq('due_date', logDate);
    }

    return this.loadSnapshot(userId);
  }

  async collectReceivablePayment(
    userId: string,
    params: { receivableId: string; amountPaise: number; txDate: string; accountId?: string; note?: string },
  ): Promise<SoleilDatabaseSnapshot> {
    const { error } = await this.client().rpc('record_payment_collection', {
      p_receivable_id: params.receivableId,
      p_amount_paise: Math.round(params.amountPaise),
      p_tx_date: params.txDate,
      p_account_id: params.accountId ?? null,
      p_note: params.note ?? '',
    });
    if (error) throw new Error(error.message);
    return this.loadSnapshot(userId);
  }

  async restoreBackup(userId: string, snapshot: SoleilDatabaseSnapshot): Promise<SoleilDatabaseSnapshot> {
    const supabase = this.client();
    await this.updateProfile(userId, snapshot.profile);
    for (const key of Object.keys(TABLE_MAP) as CollectionKey[]) {
      const items = (snapshot[key] ?? []) as unknown as Record<string, unknown>[];
      if (items.length === 0) continue;
      const rows = items.map((i) => itemToRow(userId, i));
      const { error } = await supabase.from(TABLE_MAP[key]).upsert(rows);
      if (error) {
        const isOptionalMissing =
          (key === 'accomplishments' || key === 'dailySummaries') &&
          (error.code === 'PGRST205' || /does not exist/i.test(error.message));
        if (isOptionalMissing) continue;
        throw new Error(`Restore failed for ${key}: ${error.message}`);
      }
    }
    return this.loadSnapshot(userId);
  }

  async deleteAccountAndData(userId: string): Promise<void> {
    const supabase = this.client();
    for (const table of Object.values(TABLE_MAP).reverse()) {
      await supabase.from(table).delete().eq('user_id', userId);
    }
    await supabase.from('profiles').delete().eq('id', userId);
    await supabase.auth.signOut();
  }

  async uploadPrivateFile(userId: string, folder: string, file: File): Promise<{ path?: string; dataUrl?: string }> {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${userId}/${folder}/${Date.now()}-${safeName}`;
    const { error } = await this.client().storage.from('soleil-private').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    return { path };
  }
}
