import type {
  DashboardWidgetConfig,
  Goal,
  OnboardingSuggestion,
  SoleilDatabaseSnapshot,
} from '../types/domain';
import { ANNUAL_INCOME_TARGET_PAISE } from './money';
import { uid } from './dates';

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'focus', label: "Today's Focus & Progress", visible: true, order: 0 },
  { id: 'stats', label: 'Daily Pulse Metrics', visible: true, order: 1 },
  { id: 'finance', label: 'Income & Financial Progress', visible: true, order: 2 },
  { id: 'heatmap', label: 'Annual Contribution Heatmap', visible: true, order: 3 },
  { id: 'weekly', label: 'Weekly Activity Overview', visible: true, order: 4 },
  { id: 'life', label: 'Reading, Weight & Recent Diary', visible: true, order: 5 },
  { id: 'upcoming', label: 'Deadlines, Achievements & Events', visible: true, order: 6 },
];

export const DIARY_PROMPTS = [
  'How was my day?',
  'What made me happy today?',
  'What bothered me?',
  'What did I learn?',
  'What am I grateful for?',
  'What am I proud of?',
  'What could I improve tomorrow?',
  'What am I feeling but unable to express?',
  'Did I take care of myself today?',
];

export const MOTIVATIONAL_QUOTES = [
  'I will work for the people I love, build the life I dream of, and never forget myself in the process.',
  'Quiet consistency compounds faster than loud bursts of motivation.',
  'You do not need to finish everything today. Just move one honest step forward.',
  'Protect your peace, honor your body, and respect your craft.',
  'Every rupee earned cleanly, every page read slowly, every promise kept to yourself counts.',
  'Rest is part of building a life meant to last.',
];

/**
 * Editable onboarding suggestions — NEVER automatically inserted into real financial records.
 * Aryan must review and explicitly confirm each entry before it enters the ledger.
 */
export const FINANCE_ONBOARDING_SUGGESTIONS: OnboardingSuggestion[] = [
  {
    id: 'sug_roshan_salary',
    label: 'Roshan salary',
    sourceType: 'salary',
    totalRupees: 5000,
    receivedRupees: 2000,
    pendingRupees: 3000,
    earnedYear: 2026,
    note: 'Total ₹5,000 · Received ₹2,000 · Pending ₹3,000. Confirm earned year before adding.',
  },
  {
    id: 'sug_zuppo_project',
    label: 'Zuppo project',
    sourceType: 'project',
    totalRupees: 10000,
    receivedRupees: 0,
    pendingRupees: 10000,
    earnedYear: 2026,
    note: 'Outstanding ₹10,000. Confirm if earned in 2026 or 2027.',
  },
  {
    id: 'sug_krishna_library',
    label: 'Krishna Library',
    sourceType: 'project',
    totalRupees: null,
    receivedRupees: 0,
    pendingRupees: null,
    expectedDate: '2027-01-10',
    earnedYear: 2027,
    note: 'Payment expected around January 10, 2027. Amount to be confirmed.',
  },
];

export function createInitialSeedSnapshot(userId = 'local-aryan', email?: string): SoleilDatabaseSnapshot {
  const now = new Date().toISOString();
  const today = '2027-01-01';

  const makeGoal = (
    title: string,
    category: string,
    goalType: 'numerical' | 'milestone' | 'completion',
    targetValue: number,
    unit: string,
    priority: 'low' | 'medium' | 'high' | 'critical',
    deadline?: string,
    description = '',
    isVision = false,
    metricScope: 'personal' | 'company_revenue' | 'company_valuation' = 'personal',
  ): Goal => ({
    id: uid('goal'),
    year: 2027,
    timeframe: isVision ? 'vision' : 'yearly',
    goalType,
    title,
    description,
    category,
    priority,
    startValue: 0,
    targetValue,
    currentValue: 0,
    unit,
    deadline,
    milestones: [],
    subtasks: [],
    notes: '',
    attachments: [],
    status: 'active',
    isVision,
    metricScope,
    reflection: '',
    createdAt: now,
    updatedAt: now,
  });

  const goals = [
    // Career & Finance
    makeGoal('Earn at least ₹5,00,000 in personal income', 'Career & Finance', 'numerical', 500000, '₹', 'critical', '2027-12-31', 'Average ₹41,666.67/month across salary, freelance, and company income.', false, 'personal'),
    makeGoal('Establish a profitable company', 'Career & Finance', 'milestone', 100, '%', 'high', '2027-12-31', 'Formalize services, pricing, delivery workflow, and positive net margin.', false, 'company_revenue'),
    makeGoal('Acquire 10 new paying clients', 'Career & Finance', 'numerical', 10, 'clients', 'high', '2027-12-31', 'Consistent daily outreach of 5 potential clients.'),
    makeGoal('Master one high-value skill', 'Career & Finance', 'numerical', 100, '%', 'high', '2027-09-30', 'Deep mastery with portfolio proof and client value.'),
    makeGoal('Build savings and an emergency fund', 'Career & Finance', 'numerical', 150000, '₹', 'high', '2027-12-31', 'Create calm financial runway independent of monthly variance.'),

    // Education
    makeGoal('Get admission into college', 'Education', 'milestone', 100, '%', 'critical', '2027-08-31', 'Prepare consistently, apply on time, and experience college life.'),
    makeGoal('Read 12 books', 'Education', 'numerical', 12, 'books', 'medium', '2027-12-31', 'One book per month through 10+ pages daily.'),
    makeGoal('Study for one hour daily', 'Education', 'numerical', 365, 'days', 'high', '2027-12-31', '60 focused minutes every day for craft and education.'),
    makeGoal('Improve spoken English and communication', 'Education', 'numerical', 100, '%', 'high', '2027-12-31', '15 minutes of daily speaking practice and recording.'),

    // Personal Brand
    makeGoal('Build a recognisable personal brand', 'Personal Brand', 'milestone', 100, '%', 'medium', '2027-12-31', 'Share honest building-in-public lessons and developer stories.'),
    makeGoal('Publish at least 52 videos', 'Personal Brand', 'numerical', 52, 'videos', 'high', '2027-12-31', 'One meaningful video every week.'),

    // Health & Self-Growth
    makeGoal('Exercise regularly and build a healthy physique', 'Health & Self-Growth', 'numerical', 52, 'kg', 'high', '2027-12-31', 'Steady vegetarian nutrition and consistent training from ~45 kg.'),
    makeGoal('Maintain a healthy diet and sleep schedule', 'Health & Self-Growth', 'numerical', 100, '%', 'high', '2027-12-31', '7–9 hours of restful sleep and regular vegetarian meals.'),
    makeGoal('Prioritise mental health and emotional independence', 'Health & Self-Growth', 'completion', 100, '%', 'high', '2027-12-31', 'Journaling, gentle boundaries, and checking in without judgment.'),
    makeGoal('Learn to love myself and develop confidence', 'Health & Self-Growth', 'completion', 100, '%', 'high', '2027-12-31', 'Keep small promises to myself and honor rest.'),

    // Family & Experiences
    makeGoal('Move into a peaceful new home with my family', 'Family & Experiences', 'milestone', 100, '%', 'critical', '2027-12-31', 'A quieter, brighter home where family can breathe easily.'),
    makeGoal('Buy my own bike by April 2027 if financially ready', 'Family & Experiences', 'milestone', 100, '%', 'medium', '2027-04-30', 'Only purchase when savings and cash flow remain healthy.'),
    makeGoal('Experience solo travelling', 'Family & Experiences', 'completion', 100, '%', 'medium', '2027-12-31', 'Take at least one intentional solo trip.'),
    makeGoal('Take two trips with friends and two with family', 'Family & Experiences', 'numerical', 4, 'trips', 'medium', '2027-12-31', '2 trips with friends + 2 trips with family.'),
    makeGoal('Explore new places and create lasting memories', 'Family & Experiences', 'numerical', 12, 'memories', 'low', '2027-12-31', 'Capture places, people, and quiet moments in the Memory Jar.'),

    // Separate Aspirational Vision Goal (Company Valuation — never mixed with personal income)
    makeGoal(
      'Build a company worth ₹1,00,00,000',
      'Vision',
      'numerical',
      10000000,
      '₹',
      'medium',
      undefined,
      'Long-term aspirational valuation goal. Tracked strictly separate from personal income and annual company revenue.',
      true,
      'company_valuation',
    ),
  ];

  // Add helpful milestones for key milestone goals
  const bikeGoal = goals.find((g) => g.title.includes('bike'));
  if (bikeGoal) {
    bikeGoal.milestones = [
      { id: uid('ms'), title: 'Research reliable model & on-road cost', completed: false },
      { id: uid('ms'), title: 'Confirm emergency fund stays intact', completed: false },
      { id: uid('ms'), title: 'Save full down payment / purchase fund', completed: false },
    ];
  }
  const collegeGoal = goals.find((g) => g.title.includes('college'));
  if (collegeGoal) {
    collegeGoal.milestones = [
      { id: uid('ms'), title: 'Shortlist target colleges & entrance requirements', completed: false },
      { id: uid('ms'), title: 'Complete application forms before deadlines', completed: false },
      { id: uid('ms'), title: 'Confirm admission & orientation', completed: false },
    ];
  }
  const homeGoal = goals.find((g) => g.title.includes('new home'));
  if (homeGoal) {
    homeGoal.milestones = [
      { id: uid('ms'), title: 'Define budget & peaceful neighborhood criteria', completed: false },
      { id: uid('ms'), title: 'Save moving & deposit buffer', completed: false },
      { id: uid('ms'), title: 'Finalize home & move in with family', completed: false },
    ];
  }

  // Habits (paired cleanly with daily routine via linkedTaskTitle)
  const makeHabit = (
    name: string,
    category: string,
    habitType: 'boolean' | 'numeric',
    targetValue: number,
    unit: string,
    linkedTaskTitle: string,
    scheduledDays = [0, 1, 2, 3, 4, 5, 6],
  ) => ({
    id: uid('hab'),
    name,
    description: '',
    category,
    habitType,
    targetValue,
    unit,
    scheduledDays,
    linkedTaskTitle,
    archived: false,
    createdAt: now,
    updatedAt: now,
  });

  const habits = [
    makeHabit('Exercise', 'Health', 'numeric', 30, 'min', 'Exercise: 30 minutes', [1, 2, 3, 4, 5, 6]),
    makeHabit('Read a book', 'Education', 'numeric', 10, 'pages', 'Read a book: 10 pages'),
    makeHabit('Study / develop a skill', 'Education', 'numeric', 60, 'min', 'Study or develop a skill: 60 minutes'),
    makeHabit('English speaking', 'Communication', 'numeric', 15, 'min', 'English speaking: 15 minutes'),
    makeHabit('Approach potential clients', 'Career', 'numeric', 5, 'clients', 'Approach potential clients: 5', [1, 2, 3, 4, 5, 6]),
    makeHabit('Content creation', 'Brand', 'boolean', 1, 'done', 'Content creation', [1, 2, 3, 4, 5, 6]),
    makeHabit('Self-reflection', 'Mindset', 'numeric', 5, 'min', 'Self-reflection: 5 minutes'),
    makeHabit('Family time', 'Family', 'boolean', 1, 'done', 'Family time'),
    makeHabit('Sleep 7–9 hours', 'Health', 'numeric', 8, 'hrs', 'Sleep: 7–9 hours'),
  ];

  const routineSpecs: Array<{
    title: string;
    category: string;
    minutes: number;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    isMit?: boolean;
    isLightRoutine: boolean;
    linkedHabitId: string;
  }> = [
    { title: 'Exercise: 30 minutes', category: 'Health', minutes: 30, priority: 'high', isLightRoutine: true, linkedHabitId: habits[0].id },
    { title: 'Read a book: 10 pages', category: 'Education', minutes: 0, priority: 'medium', isLightRoutine: true, linkedHabitId: habits[1].id },
    { title: 'Study or develop a skill: 60 minutes', category: 'Education', minutes: 60, priority: 'high', isMit: true, isLightRoutine: false, linkedHabitId: habits[2].id },
    { title: 'English speaking: 15 minutes', category: 'Communication', minutes: 15, priority: 'medium', isLightRoutine: true, linkedHabitId: habits[3].id },
    { title: 'Approach potential clients: 5', category: 'Career', minutes: 0, priority: 'high', isLightRoutine: false, linkedHabitId: habits[4].id },
    { title: 'Content creation', category: 'Brand', minutes: 0, priority: 'medium', isLightRoutine: false, linkedHabitId: habits[5].id },
    { title: 'Self-reflection: 5 minutes', category: 'Mindset', minutes: 5, priority: 'medium', isLightRoutine: true, linkedHabitId: habits[6].id },
    { title: 'Family time', category: 'Family', minutes: 0, priority: 'high', isLightRoutine: true, linkedHabitId: habits[7].id },
    { title: 'Sleep: 7–9 hours', category: 'Health', minutes: 480, priority: 'high', isLightRoutine: true, linkedHabitId: habits[8].id },
  ];

  const tasks = routineSpecs.map((r, idx) => ({
    id: uid('task'),
    title: r.title,
    description: '',
    category: r.category,
    priority: r.priority,
    dueDate: today,
    estimatedMinutes: r.minutes,
    completed: false,
    isMit: Boolean(r.isMit),
    isLightRoutine: r.isLightRoutine,
    sortOrder: idx,
    recurrenceRule: 'daily' as const,
    subtasks: [],
    linkedHabitId: r.linkedHabitId,
    createdAt: now,
    updatedAt: now,
  }));

  const lettingGoCommitments = [
    ['Stop comparing myself with others.', 'Mindset'],
    ['Stop waiting for perfect circumstances.', 'Action'],
    ['Avoid unnecessary overthinking.', 'Peace'],
    ['Reduce mindless scrolling.', 'Focus'],
    ['Avoid smoking and unhealthy addictions.', 'Health'],
    ['Stop accepting unpaid or unclear work.', 'Boundaries'],
    ['Avoid unnecessary spending.', 'Finance'],
    ['Stop sacrificing education permanently.', 'Education'],
    ['Stop neglecting physical health.', 'Health'],
    ['Stop depending on others for happiness.', 'Emotional Independence'],
    ['Respect personal boundaries.', 'Boundaries'],
    ['Stop chasing validation.', 'Self-Worth'],
    ['Avoid abandoning unfinished projects impulsively.', 'Consistency'],
    ['Stop feeling guilty for resting.', 'Self-Care'],
    ['Never lose myself while caring for others.', 'Self-Love'],
  ];

  const lettingGoItems = lettingGoCommitments.map(([commitment, category]) => ({
    id: uid('let'),
    commitment,
    category,
    reflections: [],
    archived: false,
    createdAt: now,
    updatedAt: now,
  }));

  const dreamSpecs = [
    ['Buy my first bike', 'Own a reliable bike by April 2027 once financially comfortable and emergency fund is safe.', 12000000, '2027-04-30'],
    ['Move into a better home with family', 'A peaceful, sunlit home where my family feels calm and proud.', 0, '2027-12-31'],
    ['Start my own company', 'Build an independent, profitable business rooted in real value.', 5000000, '2027-12-31'],
    ['Experience college life', 'Get admitted, learn deeply, make real friendships, and grow.', 0, '2027-08-31'],
    ['Travel solo', 'One quiet solo journey to discover independence and perspective.', 1500000, '2027-10-31'],
    ['Two trips with friends', 'Two memorable adventures filled with laughter and stories.', 2000000, '2027-12-31'],
    ['Two trips with family', 'Create warm, lasting memories together away from routine.', 2500000, '2027-12-31'],
    ['Build a personal brand', 'Share honestly across 52+ videos and inspire other young builders.', 0, '2027-12-31'],
    ['Achieve financial freedom', 'Steady income, healthy savings, and freedom from financial anxiety.', 50000000, '2030-12-31'],
  ] as const;

  const dreams = dreamSpecs.map(([title, description, budgetPaise, targetDate]) => ({
    id: uid('drm'),
    title,
    description,
    imageUrl: '',
    estimatedBudgetPaise: budgetPaise,
    savedPaise: 0,
    targetDate,
    milestones: [],
    reflection: '',
    createdAt: now,
    updatedAt: now,
  }));

  const skillCategories = [
    'Programming',
    'English speaking',
    'AI automation',
    'Business',
    'Communication',
    'College preparation',
    'General knowledge',
  ] as const;

  const learningSkills = skillCategories.map((category) => ({
    id: uid('skl'),
    name: category,
    category,
    progressPct: 0,
    totalMinutes: 0,
    resources: [],
    notes: '',
    createdAt: now,
    updatedAt: now,
  }));

  const defaultLetter = {
    id: uid('ltr'),
    title: 'Dear Aryan on December 31, 2027',
    writtenDate: '2027-01-01',
    openAt: '2027-12-31T00:00:00+05:30',
    body: '',
    isLocked: false, // Unlocked initially so Aryan can finish writing it, then seal it!
    reminderEnabled: true,
    attachments: [],
    snapshotStart: {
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
    },
    createdAt: now,
    updatedAt: now,
  };

  const accounts = [
    {
      id: uid('acc'),
      name: 'Primary Bank',
      accountType: 'bank' as const,
      openingBalancePaise: 0,
      currency: 'INR' as const,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: uid('acc'),
      name: 'Cash Wallet',
      accountType: 'cash' as const,
      openingBalancePaise: 0,
      currency: 'INR' as const,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: uid('acc'),
      name: 'Emergency Fund',
      accountType: 'emergency' as const,
      openingBalancePaise: 0,
      currency: 'INR' as const,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    version: 1,
    exportedAt: now,
    profile: {
      id: userId,
      email,
      displayName: 'Aryan',
      fullName: 'Aryan Kumar',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      theme: 'light',
      activeYear: 2027,
      inactivityLockMinutes: 15,
      hideAmounts: false,
      biometricEnabled: false,
      reminderPreferences: {
        dailyBriefing: true,
        eveningJournal: true,
        habitReminders: true,
        financeFollowUps: true,
      },
      dashboardLayout: DEFAULT_DASHBOARD_WIDGETS,
      customCategories: {
        expense: ['Food & Health', 'Business', 'Family', 'Transport', 'Education', 'Rent & Bills', 'Personal', 'Leisure'],
        income: ['Client Project', 'Salary', 'Retainer', 'Freelance', 'Product', 'Other'],
        task: ['Career', 'Education', 'Health', 'Brand', 'Communication', 'Family', 'Mindset', 'General'],
        goal: ['Career & Finance', 'Education', 'Personal Brand', 'Health & Self-Growth', 'Family & Experiences', 'Vision'],
      },
      onboardingSuggestionsDismissed: [],
      createdAt: now,
      updatedAt: now,
    },
    yearPlans: [
      {
        id: uid('yr'),
        year: 2027,
        title: 'Year One of Becoming',
        themeWord: 'Grounded',
        promiseText: 'I will work for the people I love, build the life I dream of, and never forget myself in the process.',
        incomeTargetPaise: ANNUAL_INCOME_TARGET_PAISE,
        savingsTargetPaise: 15000000,
        booksTarget: 12,
        videosTarget: 52,
        clientsTarget: 10,
        dailyReadingPages: 10,
        dailyStudyMinutes: 60,
        weightStartKg: 45,
        weightTargetMinKg: 52,
        weightTargetMaxKg: 55,
        dietPreference: 'vegetarian',
        createdAt: now,
        updatedAt: now,
      },
    ],
    goals,
    tasks,
    habits,
    habitLogs: [],
    diaryEntries: [],
    futureLetters: [defaultLetter],
    accounts,
    clients: [],
    receivables: [],
    transactions: [],
    budgets: [],
    contentItems: [],
    followerSnapshots: [],
    healthLogs: [],
    books: [],
    learningSkills,
    moodLogs: [],
    lettingGoItems,
    dreams,
    memories: [],
    reviews: [],
    accomplishments: [],
    dailySummaries: [],
  };
}
