export type ThemeMode = 'light' | 'dark' | 'system';

export type VisualTheme =
  | 'ice-glass'
  | 'chand-sitare'
  | 'sunrise'
  | 'golden-dusk'
  | 'forest'
  | 'obsidian';

export type DiaryFont = 'serif' | 'hand' | 'sans';

export type PageRoute =
  | 'dashboard'
  | 'notes'
  | 'goals'
  | 'planner'
  | 'extra-work'
  | 'habits'
  | 'diary'
  | 'letters'
  | 'finance'
  | 'crm'
  | 'content'
  | 'health'
  | 'books'
  | 'mood'
  | 'letting-go'
  | 'dreams'
  | 'birthdays'
  | 'reviews'
  | 'timeline'
  | 'settings';

export interface MilestoneItem {
  id: string;
  title: string;
  completed: boolean;
  dueDate?: string;
}

export interface SubtaskItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface AttachmentMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  storagePath?: string;
  dataUrl?: string; // local-mode fallback for small images/audio
  createdAt: string;
}

export interface DashboardWidgetConfig {
  id: string;
  label: string;
  visible: boolean;
  order: number;
}

export interface Profile {
  id: string;
  email?: string;
  displayName: string;
  fullName: string;
  birthday?: string;
  avatarUrl?: string;
  currency: 'INR';
  timezone: string;
  theme: ThemeMode;
  activeYear: number;
  appPinHash?: string;
  diaryPinHash?: string;
  inactivityLockMinutes: number;
  hideAmounts: boolean;
  biometricEnabled: boolean;
  reminderPreferences: {
    dailyBriefing: boolean;
    eveningJournal: boolean;
    habitReminders: boolean;
    financeFollowUps: boolean;
  };
  dashboardLayout: DashboardWidgetConfig[];
  customCategories: {
    expense: string[];
    income: string[];
    task: string[];
    goal: string[];
  };
  onboardingSuggestionsDismissed: string[];
  createdAt: string;
  updatedAt: string;
}

export interface YearPlan {
  id: string;
  year: number;
  title: string;
  themeWord: string;
  promiseText: string;
  incomeTargetPaise: number;
  savingsTargetPaise: number;
  booksTarget: number;
  videosTarget: number;
  clientsTarget: number;
  dailyReadingPages: number;
  dailyStudyMinutes: number;
  weightStartKg: number;
  weightTargetMinKg: number;
  weightTargetMaxKg: number;
  dietPreference: 'vegetarian' | 'vegan' | 'eggetarian' | 'omnivore';
  createdAt: string;
  updatedAt: string;
}

export type GoalTimeframe = 'yearly' | 'quarterly' | 'monthly' | 'weekly' | 'vision';
export type GoalType = 'numerical' | 'milestone' | 'completion';
export type GoalPriority = 'low' | 'medium' | 'high' | 'critical';
export type GoalStatus = 'not_started' | 'active' | 'completed' | 'archived' | 'paused';
export type MetricScope = 'personal' | 'company_revenue' | 'company_valuation';

export interface Goal {
  id: string;
  year: number;
  timeframe: GoalTimeframe;
  goalType: GoalType;
  title: string;
  description: string;
  category: string;
  priority: GoalPriority;
  startValue: number;
  targetValue: number;
  currentValue: number;
  unit: string;
  deadline?: string;
  milestones: MilestoneItem[];
  subtasks: SubtaskItem[];
  notes: string;
  attachments: AttachmentMeta[];
  status: GoalStatus;
  isVision: boolean;
  metricScope: MetricScope;
  completedAt?: string;
  reflection: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type RecurrenceRule = 'daily' | 'weekdays' | 'weekly' | 'monthly' | null;

export interface Task {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  estimatedMinutes: number;
  completed: boolean;
  completedAt?: string;
  isMit: boolean;
  isLightRoutine: boolean;
  sortOrder: number;
  recurrenceRule: RecurrenceRule;
  recurrenceParentId?: string;
  recurrenceInstanceDate?: string;
  subtasks: SubtaskItem[];
  reminderTime?: string;
  linkedHabitId?: string;
  carriedFromDate?: string;
  createdAt: string;
  updatedAt: string;
}

export type HabitStatus = 'completed' | 'partial' | 'missed' | 'rest' | 'not_scheduled';

export interface Habit {
  id: string;
  name: string;
  description: string;
  category: string;
  habitType: 'boolean' | 'numeric';
  targetValue: number;
  unit: string;
  scheduledDays: number[]; // 0=Sun..6=Sat
  reminderTime?: string;
  linkedTaskTitle?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  logDate: string; // YYYY-MM-DD
  status: HabitStatus;
  value: number;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export const DIARY_CATEGORIES = [
  'Daily Journal',
  'Personal Thoughts',
  'Gratitude',
  'Career',
  'Relationships',
  'Family',
  'Memories',
  'Lessons Learned',
  'Dreams',
  'Unsent Letters',
  'Private Thoughts',
  'Future Self',
] as const;

export const MOOD_OPTIONS = [
  'Happy',
  'Peaceful',
  'Excited',
  'Motivated',
  'Neutral',
  'Confused',
  'Anxious',
  'Overwhelmed',
  'Sad',
  'Lonely',
  'Angry',
  'Exhausted',
] as const;

export type MoodOption = (typeof MOOD_OPTIONS)[number];

export interface DiaryVersion {
  savedAt: string;
  title: string;
  contentHtml: string;
  wordCount: number;
}

export interface DiaryEntry {
  id: string;
  entryDate: string; // YYYY-MM-DD
  title: string;
  contentHtml: string;
  contentText: string;
  category: string;
  mood?: MoodOption;
  tags: string[];
  isFavorite: boolean;
  isLocked: boolean;
  wordCount: number;
  writingSeconds: number;
  attachments: AttachmentMeta[];
  voiceNoteDataUrl?: string;
  voiceNotePath?: string;
  promptUsed?: string;
  versionHistory: DiaryVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface FutureSnapshot {
  currentSavings: string;
  currentIncome: string;
  currentWeight: string;
  currentSkills: string;
  socialFollowers: string;
  biggestFear: string;
  biggestDream: string;
  personIMissMost: string;
  currentStruggles: string;
  gratefulFor: string;
  happinessRating: number;
  wantToChange: string;
}

export interface FutureLetter {
  id: string;
  title: string;
  writtenDate: string;
  openAt: string; // ISO string
  body: string;
  isLocked: boolean;
  reminderEnabled: boolean;
  attachments: AttachmentMeta[];
  voiceNoteDataUrl?: string;
  snapshotStart: FutureSnapshot;
  snapshotEnd?: FutureSnapshot;
  openedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Account {
  id: string;
  name: string;
  accountType: 'bank' | 'cash' | 'savings' | 'emergency' | 'wallet';
  openingBalancePaise: number;
  currency: 'INR';
  createdAt: string;
  updatedAt: string;
}

export const PIPELINE_STAGES = [
  'New Lead',
  'Contacted',
  'Interested',
  'Demo Scheduled',
  'Proposal Sent',
  'Negotiation',
  'Converted',
  'In Progress',
  'Delivered',
  'Payment Pending',
  'Completed',
  'Lost',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export interface Client {
  id: string;
  name: string;
  businessName: string;
  phone: string;
  email: string;
  city: string;
  serviceRequired: string;
  leadSource: string;
  stage: PipelineStage;
  expectedBudgetPaise: number;
  quotedPricePaise: number;
  projectValuePaise: number;
  advancePaise: number;
  followUpDate?: string;
  projectDeadline?: string;
  notes: string;
  attachments: AttachmentMeta[];
  contactedDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Receivable {
  id: string;
  clientId?: string;
  label: string;
  sourceType: 'salary' | 'project' | 'retainer' | 'freelance' | 'other';
  totalAmountPaise: number;
  receivedAmountPaise: number;
  earnedYear: number;
  expectedDate?: string;
  amountTbd: boolean;
  status: 'pending' | 'partial' | 'paid' | 'cancelled';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType = 'income' | 'expense' | 'savings' | 'transfer' | 'refund';

export interface Transaction {
  id: string;
  txType: TransactionType;
  amountPaise: number;
  txDate: string; // YYYY-MM-DD
  earnedYear: number;
  category: string;
  scope: 'personal' | 'business' | 'family';
  accountId?: string;
  toAccountId?: string;
  clientId?: string;
  receivableId?: string;
  description: string;
  isRecurring: boolean;
  recurrenceRule?: RecurrenceRule;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  year: number;
  month: number; // 1..12
  category: string;
  limitPaise: number;
  createdAt: string;
  updatedAt: string;
}

export const CONTENT_STAGES = [
  'Idea',
  'Research',
  'Scripting',
  'Ready to Shoot',
  'Shooting',
  'Editing',
  'Scheduled',
  'Published',
] as const;

export type ContentStage = (typeof CONTENT_STAGES)[number];

export interface ContentItem {
  id: string;
  title: string;
  stage: ContentStage;
  platform: 'Instagram' | 'YouTube' | 'LinkedIn' | 'Other';
  format: 'video' | 'reel' | 'short' | 'post' | 'carousel' | 'article';
  hook: string;
  script: string;
  shotList: string;
  brollPlan: string;
  thumbnailIdea: string;
  caption: string;
  referenceLinks: string[];
  scheduledDate?: string;
  publishedDate?: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  createdAt: string;
  updatedAt: string;
}

export interface FollowerSnapshot {
  id: string;
  snapshotDate: string;
  platform: 'Instagram' | 'YouTube' | 'LinkedIn' | 'Other';
  followers: number;
  createdAt: string;
}

export interface MealEntry {
  id: string;
  slot: 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner';
  description: string;
  caloriesEst?: number;
  proteinEstG?: number;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  weightKg?: number;
}

export interface HealthLog {
  id: string;
  logDate: string;
  weightKg?: number;
  chestCm?: number;
  waistCm?: number;
  armsCm?: number;
  waterLiters: number;
  sleepHours: number;
  sleepBedtime?: string;
  sleepWaketime?: string;
  energyLevel: number;
  isRestDay: boolean;
  meals: MealEntry[];
  workout: WorkoutExercise[];
  notes: string;
  photoDataUrl?: string;
  photoPath?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookQuote {
  id: string;
  text: string;
  page?: number;
  createdAt: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  coverUrl: string;
  totalPages: number;
  currentPage: number;
  status: 'Want to Read' | 'Reading' | 'Completed' | 'Paused';
  startDate?: string;
  finishDate?: string;
  rating?: number;
  quotes: BookQuote[];
  notes: string;
  lessons: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearningResource {
  id: string;
  title: string;
  url: string;
  completed: boolean;
}

export interface LearningSkill {
  id: string;
  name: string;
  category:
    | 'Programming'
    | 'English speaking'
    | 'AI automation'
    | 'Business'
    | 'Communication'
    | 'College preparation'
    | 'General knowledge';
  progressPct: number;
  totalMinutes: number;
  resources: LearningResource[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface MoodLog {
  id: string;
  logDate: string;
  mood: MoodOption;
  intensity: number; // 1..10
  stressLevel: number; // 1..10
  energyLevel: number; // 1..10
  gratitude: string;
  whatHelped: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface LettingGoReflection {
  id: string;
  date: string;
  note: string;
}

export interface LettingGoItem {
  id: string;
  commitment: string;
  category: string;
  reflections: LettingGoReflection[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Dream {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  estimatedBudgetPaise: number;
  savedPaise: number;
  targetDate?: string;
  milestones: MilestoneItem[];
  achievedDate?: string;
  reflection: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryItem {
  id: string;
  title: string;
  memoryDate: string;
  story: string;
  location: string;
  people: string;
  isFavorite: boolean;
  photoDataUrl?: string;
  photoPath?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewEntry {
  id: string;
  reviewType: 'weekly' | 'monthly' | 'yearly';
  periodKey: string; // '2027-W01', '2027-01', '2027'
  bestMoment: string;
  biggestChallenge: string;
  lessonsLearned: string;
  improvements: string;
  nextPriorities: string;
  favoriteMemory: string;
  createdAt: string;
  updatedAt: string;
}

export const ACCOMPLISHMENT_CATEGORIES = [
  'Development',
  'Business',
  'Learning',
  'Fitness',
  'Content Creation',
  'Personal Growth',
  'Family',
  'Helping Others',
  'Other',
] as const;

export type AccomplishmentCategory = (typeof ACCOMPLISHMENT_CATEGORIES)[number];

export const WIN_BADGES = [
  'Small Win',
  'Major Achievement',
  'Personal Milestone',
  'Beautiful Memory',
  'First Time Experience',
] as const;

export type WinBadge = (typeof WIN_BADGES)[number];

export interface DailyAccomplishment {
  id: string;
  entryDate: string; // YYYY-MM-DD
  entryTime: string; // HH:mm
  title: string;
  description: string;
  minutesSpent: number;
  category: AccomplishmentCategory;
  skills: string[];
  attachments: AttachmentMeta[];
  importance: 'low' | 'medium' | 'high' | 'critical';
  satisfaction: number; // 1..5
  goalId?: string;
  winBadge?: WinBadge;
  createdAt: string;
  updatedAt: string;
}

export interface GuidedReflectionAnswers {
  accomplished: string;
  learned: string;
  feltAndWhy: string;
  madeHappy: string;
  doneBetter: string;
  gratefulFor: string;
  challenges: string;
  selfCare: string;
  tomorrowPriorities: string;
}

export interface DailySummaryMetrics {
  plannedTotal: number;
  plannedCompleted: number;
  unplannedCount: number;
  totalProductiveMinutes: number;
  studyMinutes: number;
  exerciseMinutes: number;
  pagesRead: number;
  clientsApproached: number;
  incomeReceivedPaise: number;
  expensesPaise: number;
  mood?: string;
}

export interface DailySummary {
  id: string;
  summaryDate: string; // YYYY-MM-DD
  biggestAchievement: string;
  lessonsLearned: string;
  tomorrowPriorities: string[];
  prioritiesCommitted: boolean;
  metricsSnapshot: DailySummaryMetrics;
  reflectionAnswers: Partial<GuidedReflectionAnswers>;
  reflectionCompleted: boolean;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SoleilDatabaseSnapshot {
  version: number;
  exportedAt: string;
  profile: Profile;
  yearPlans: YearPlan[];
  goals: Goal[];
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  diaryEntries: DiaryEntry[];
  futureLetters: FutureLetter[];
  accounts: Account[];
  clients: Client[];
  receivables: Receivable[];
  transactions: Transaction[];
  budgets: Budget[];
  contentItems: ContentItem[];
  followerSnapshots: FollowerSnapshot[];
  healthLogs: HealthLog[];
  books: Book[];
  learningSkills: LearningSkill[];
  moodLogs: MoodLog[];
  lettingGoItems: LettingGoItem[];
  dreams: Dream[];
  memories: MemoryItem[];
  reviews: ReviewEntry[];
  accomplishments: DailyAccomplishment[];
  dailySummaries: DailySummary[];
}

export interface OnboardingSuggestion {
  id: string;
  label: string;
  sourceType: 'salary' | 'project' | 'freelance';
  totalRupees: number | null;
  receivedRupees: number;
  pendingRupees: number | null;
  expectedDate?: string;
  earnedYear: number;
  note: string;
}
