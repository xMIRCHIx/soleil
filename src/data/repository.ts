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
  Transaction,
  YearPlan,
} from '../types/domain';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  mode: 'supabase' | 'local';
}

export interface AuthResult {
  ok: boolean;
  user?: AuthUser;
  error?: string;
  message?: string;
}

export interface CollectionKeyMap {
  yearPlans: YearPlan;
  goals: Goal;
  tasks: Task;
  habits: Habit;
  habitLogs: HabitLog;
  diaryEntries: DiaryEntry;
  futureLetters: FutureLetter;
  accounts: Account;
  clients: Client;
  receivables: Receivable;
  transactions: Transaction;
  budgets: Budget;
  contentItems: ContentItem;
  followerSnapshots: FollowerSnapshot;
  healthLogs: HealthLog;
  books: Book;
  learningSkills: LearningSkill;
  moodLogs: MoodLog;
  lettingGoItems: LettingGoItem;
  dreams: Dream;
  memories: MemoryItem;
  reviews: ReviewEntry;
  accomplishments: DailyAccomplishment;
  dailySummaries: DailySummary;
}

export type CollectionKey = keyof CollectionKeyMap;

export interface SoleilRepository {
  readonly mode: 'supabase' | 'local';
  getSession(): Promise<AuthUser | null>;
  signUp(email: string, password: string, fullName: string): Promise<AuthResult>;
  signIn(email: string, password: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<AuthResult>;

  loadSnapshot(userId: string): Promise<SoleilDatabaseSnapshot>;
  updateProfile(userId: string, patch: Partial<Profile>): Promise<Profile>;
  upsertItem<K extends CollectionKey>(
    userId: string,
    collection: K,
    item: CollectionKeyMap[K],
  ): Promise<CollectionKeyMap[K]>;
  deleteItem<K extends CollectionKey>(userId: string, collection: K, id: string): Promise<void>;

  ensureRecurringTasksForDate(userId: string, targetDate: string): Promise<Task[]>;
  toggleTaskWithHabitSync(userId: string, taskId: string, completed: boolean): Promise<SoleilDatabaseSnapshot>;
  setHabitLogWithTaskSync(
    userId: string,
    habitId: string,
    logDate: string,
    status: HabitStatus,
    value?: number,
    note?: string,
  ): Promise<SoleilDatabaseSnapshot>;

  collectReceivablePayment(
    userId: string,
    params: {
      receivableId: string;
      amountPaise: number;
      txDate: string;
      accountId?: string;
      note?: string;
    },
  ): Promise<SoleilDatabaseSnapshot>;

  restoreBackup(userId: string, snapshot: SoleilDatabaseSnapshot): Promise<SoleilDatabaseSnapshot>;
  deleteAccountAndData(userId: string): Promise<void>;
  uploadPrivateFile(userId: string, folder: string, file: File): Promise<{ path?: string; dataUrl?: string }>;
}
