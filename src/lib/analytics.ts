import type {
  Account,
  Book,
  Client,
  ContentItem,
  DailyAccomplishment,
  DailySummaryMetrics,
  DiaryEntry,
  Goal,
  Habit,
  HabitLog,
  HealthLog,
  MemoryItem,
  Receivable,
  SoleilDatabaseSnapshot,
  Task,
  Transaction,
  YearPlan,
} from '../types/domain';
import { addDaysISO, getDaysInMonth, getWeekdayIndex, getYearDates, getYearProgress } from './dates';
import { safeAddPaise, safePct } from './money';

export interface FinanceSummary {
  totalEarnedThisYearPaise: number;
  totalCollectedThisYearPaise: number;
  priorYearCollectedThisYearPaise: number;
  monthlyIncomeCollectedPaise: number;
  totalSpentThisYearPaise: number;
  monthlySpentPaise: number;
  totalSavingsTransferredPaise: number;
  totalRefundsPaise: number;
  netCashFlowPaise: number;
  availableBalancePaise: number;
  totalOutstandingPaise: number;
  annualTargetPaise: number;
  annualTargetRemainingPaise: number;
  annualTargetPct: number;
  requiredMonthlyAvgPaise: number;
  requiredDailyAvgPaise: number;
  savingsPct: number;
  incomeByCategory: Array<{ category: string; amountPaise: number }>;
  expenseByCategory: Array<{ category: string; amountPaise: number }>;
  monthlySeries: Array<{
    month: string;
    income: number;
    expense: number;
    savings: number;
  }>;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Strictly computes INR financial metrics in integer paise:
 * - Never counts pending payments as received income.
 * - Never counts internal transfers or refunds as income.
 * - Distinguishes prior-year income collected this year from new income earned this year.
 * - Avoids double-counting partial payments (only `transactions` rows with txType='income' count as collected cash).
 */
export function calculateFinanceSummary(
  transactions: Transaction[],
  receivables: Receivable[],
  accounts: Account[],
  yearPlan: Pick<YearPlan, 'year' | 'incomeTargetPaise'>,
  todayISO: string,
): FinanceSummary {
  const year = yearPlan.year;
  const activeMonth = todayISO.slice(0, 7);
  const yearPrefix = `${year}-`;

  let totalEarnedThisYearPaise = 0;
  let totalCollectedThisYearPaise = 0;
  let priorYearCollectedThisYearPaise = 0;
  let monthlyIncomeCollectedPaise = 0;
  let totalSpentThisYearPaise = 0;
  let monthlySpentPaise = 0;
  let totalSavingsTransferredPaise = 0;
  let totalRefundsPaise = 0;

  const incomeCat = new Map<string, number>();
  const expenseCat = new Map<string, number>();
  const monthly = MONTH_LABELS.map((month) => ({ month, income: 0, expense: 0, savings: 0 }));

  for (const tx of transactions) {
    const inYear = tx.txDate.startsWith(yearPrefix);
    const inMonth = tx.txDate.startsWith(activeMonth);
    const mIdx = Math.max(0, Math.min(11, Number(tx.txDate.slice(5, 7)) - 1));

    if (tx.txType === 'income') {
      if (inYear) {
        totalCollectedThisYearPaise = safeAddPaise(totalCollectedThisYearPaise, tx.amountPaise);
        monthly[mIdx].income = safeAddPaise(monthly[mIdx].income, tx.amountPaise);
        incomeCat.set(tx.category, safeAddPaise(incomeCat.get(tx.category) ?? 0, tx.amountPaise));
        if (tx.earnedYear === year) {
          totalEarnedThisYearPaise = safeAddPaise(totalEarnedThisYearPaise, tx.amountPaise);
        } else if (tx.earnedYear < year) {
          priorYearCollectedThisYearPaise = safeAddPaise(priorYearCollectedThisYearPaise, tx.amountPaise);
        }
      }
      if (inMonth) {
        monthlyIncomeCollectedPaise = safeAddPaise(monthlyIncomeCollectedPaise, tx.amountPaise);
      }
    } else if (tx.txType === 'expense') {
      if (inYear) {
        totalSpentThisYearPaise = safeAddPaise(totalSpentThisYearPaise, tx.amountPaise);
        monthly[mIdx].expense = safeAddPaise(monthly[mIdx].expense, tx.amountPaise);
        expenseCat.set(tx.category, safeAddPaise(expenseCat.get(tx.category) ?? 0, tx.amountPaise));
      }
      if (inMonth) {
        monthlySpentPaise = safeAddPaise(monthlySpentPaise, tx.amountPaise);
      }
    } else if (tx.txType === 'savings') {
      if (inYear) {
        totalSavingsTransferredPaise = safeAddPaise(totalSavingsTransferredPaise, tx.amountPaise);
        monthly[mIdx].savings = safeAddPaise(monthly[mIdx].savings, tx.amountPaise);
      }
    } else if (tx.txType === 'refund') {
      if (inYear) {
        // Refunds reduce net expenses instead of inflating income.
        totalRefundsPaise = safeAddPaise(totalRefundsPaise, tx.amountPaise);
      }
    }
    // Internal transfers never count as income or expense.
  }

  // Account balance = opening balances + all-time income + refunds - expenses
  const openingTotal = accounts.reduce((acc, a) => safeAddPaise(acc, a.openingBalancePaise), 0);
  const allTimeIncome = transactions
    .filter((t) => t.txType === 'income')
    .reduce((acc, t) => safeAddPaise(acc, t.amountPaise), 0);
  const allTimeRefunds = transactions
    .filter((t) => t.txType === 'refund')
    .reduce((acc, t) => safeAddPaise(acc, t.amountPaise), 0);
  const allTimeExpenses = transactions
    .filter((t) => t.txType === 'expense')
    .reduce((acc, t) => safeAddPaise(acc, t.amountPaise), 0);
  const availableBalancePaise = openingTotal + allTimeIncome + allTimeRefunds - allTimeExpenses;

  // Pending receivables (only open non-cancelled balances, excluding TBD from numeric sum)
  const totalOutstandingPaise = receivables
    .filter((r) => r.status === 'pending' || r.status === 'partial')
    .reduce((acc, r) => {
      if (r.amountTbd) return acc;
      const pending = Math.max(0, r.totalAmountPaise - r.receivedAmountPaise);
      return safeAddPaise(acc, pending);
    }, 0);

  // Add remaining receivables earned in this year to "total earned" (still separate from collected)
  const pendingEarnedThisYear = receivables
    .filter((r) => (r.status === 'pending' || r.status === 'partial') && !r.amountTbd && r.earnedYear === year)
    .reduce((acc, r) => safeAddPaise(acc, Math.max(0, r.totalAmountPaise - r.receivedAmountPaise)), 0);
  totalEarnedThisYearPaise = safeAddPaise(totalEarnedThisYearPaise, pendingEarnedThisYear);

  const netCashFlowPaise = totalCollectedThisYearPaise + totalRefundsPaise - totalSpentThisYearPaise;
  const annualTargetPaise = yearPlan.incomeTargetPaise;
  const annualTargetRemainingPaise = Math.max(0, annualTargetPaise - totalCollectedThisYearPaise);
  const annualTargetPct = safePct(totalCollectedThisYearPaise, annualTargetPaise);

  const progress = getYearProgress(year, todayISO);
  const remainingDaysDivisor = Math.max(1, progress.daysRemaining || 1);
  const remainingMonthsDivisor = Math.max(1, progress.monthsRemaining || 1);

  const requiredMonthlyAvgPaise =
    annualTargetRemainingPaise > 0 ? Math.ceil(annualTargetRemainingPaise / remainingMonthsDivisor) : 0;
  const requiredDailyAvgPaise =
    annualTargetRemainingPaise > 0 ? Math.ceil(annualTargetRemainingPaise / remainingDaysDivisor) : 0;

  const savingsBase = totalCollectedThisYearPaise;
  const savingsEffective = Math.max(0, totalSavingsTransferredPaise > 0 ? totalSavingsTransferredPaise : netCashFlowPaise);
  const savingsPct = safePct(savingsEffective, savingsBase);

  const incomeByCategory = Array.from(incomeCat.entries())
    .map(([category, amountPaise]) => ({ category, amountPaise }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const expenseByCategory = Array.from(expenseCat.entries())
    .map(([category, amountPaise]) => ({ category, amountPaise }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  return {
    totalEarnedThisYearPaise,
    totalCollectedThisYearPaise,
    priorYearCollectedThisYearPaise,
    monthlyIncomeCollectedPaise,
    totalSpentThisYearPaise,
    monthlySpentPaise,
    totalSavingsTransferredPaise,
    totalRefundsPaise,
    netCashFlowPaise,
    availableBalancePaise,
    totalOutstandingPaise,
    annualTargetPaise,
    annualTargetRemainingPaise,
    annualTargetPct,
    requiredMonthlyAvgPaise,
    requiredDailyAvgPaise,
    savingsPct,
    incomeByCategory,
    expenseByCategory,
    monthlySeries: monthly,
  };
}

export function calculateGoalProgress(goal: Goal): number {
  if (goal.status === 'completed') return 100;
  if (goal.goalType === 'milestone') {
    if (goal.milestones.length === 0) return goal.targetValue > 0 ? safePct(goal.currentValue, goal.targetValue) : 0;
    const done = goal.milestones.filter((m) => m.completed).length;
    return safePct(done, goal.milestones.length);
  }
  if (goal.goalType === 'numerical') {
    const span = goal.targetValue - goal.startValue;
    if (span <= 0) return goal.currentValue >= goal.targetValue ? 100 : 0;
    return safePct(goal.currentValue - goal.startValue, span);
  }
  if (goal.subtasks.length > 0) {
    const done = goal.subtasks.filter((s) => s.completed).length;
    return safePct(done, goal.subtasks.length);
  }
  return safePct(goal.currentValue, goal.targetValue || 100);
}

/**
 * Habit streak & success calculation that never penalizes scheduled rest days or not-scheduled days.
 */
export function calculateHabitStats(
  habit: Habit,
  logs: HabitLog[],
  todayISO: string,
): {
  currentStreak: number;
  bestStreak: number;
  successPct30d: number;
  monthlyPct: number;
  completedCount: number;
  restCount: number;
} {
  const byDate = new Map<string, HabitLog>();
  for (const log of logs) {
    if (log.habitId === habit.id) byDate.set(log.logDate, log);
  }

  let completedCount = 0;
  let restCount = 0;
  let eligible30 = 0;
  let earned30 = 0;

  for (let i = 0; i < 30; i++) {
    const date = addDaysISO(todayISO, -i);
    const wd = getWeekdayIndex(date);
    const scheduled = habit.scheduledDays.includes(wd);
    const log = byDate.get(date);

    if (log?.status === 'rest' || log?.status === 'not_scheduled' || (!scheduled && !log)) {
      if (log?.status === 'rest') restCount++;
      continue;
    }
    eligible30++;
    if (log?.status === 'completed') {
      earned30 += 1;
      completedCount++;
    } else if (log?.status === 'partial') {
      earned30 += 0.5;
    }
  }

  // Monthly percentage
  const year = Number(todayISO.slice(0, 4));
  const month = Number(todayISO.slice(5, 7));
  const todayDay = Number(todayISO.slice(8, 10));
  const daysInMonth = getDaysInMonth(year, month);
  let monthEligible = 0;
  let monthEarned = 0;
  for (let d = 1; d <= Math.min(todayDay, daysInMonth); d++) {
    const date = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const wd = getWeekdayIndex(date);
    const log = byDate.get(date);
    if (log?.status === 'rest' || log?.status === 'not_scheduled' || (!habit.scheduledDays.includes(wd) && !log)) {
      continue;
    }
    monthEligible++;
    if (log?.status === 'completed') monthEarned += 1;
    else if (log?.status === 'partial') monthEarned += 0.5;
  }

  // Current streak (walk backward from today; rest days pause streak without breaking)
  let currentStreak = 0;
  for (let i = 0; i < 366; i++) {
    const date = addDaysISO(todayISO, -i);
    const log = byDate.get(date);
    const scheduled = habit.scheduledDays.includes(getWeekdayIndex(date));

    if (log?.status === 'completed') {
      currentStreak++;
    } else if (log?.status === 'rest' || log?.status === 'not_scheduled' || (!scheduled && !log)) {
      continue;
    } else if (i === 0 && !log) {
      // Today not yet logged doesn't break yesterday's streak
      continue;
    } else {
      break;
    }
  }

  // Best streak across all logged history
  const sortedDates = Array.from(byDate.keys()).sort();
  let bestStreak = 0;
  let running = 0;
  for (let i = 0; i < sortedDates.length; i++) {
    const log = byDate.get(sortedDates[i])!;
    if (log.status === 'completed') {
      running++;
      bestStreak = Math.max(bestStreak, running);
    } else if (log.status === 'rest' || log.status === 'not_scheduled') {
      // preserve running streak
    } else {
      running = 0;
    }
  }
  bestStreak = Math.max(bestStreak, currentStreak);

  return {
    currentStreak,
    bestStreak,
    successPct30d: eligible30 > 0 ? Math.round((earned30 / eligible30) * 1000) / 10 : 0,
    monthlyPct: monthEligible > 0 ? Math.round((monthEarned / monthEligible) * 1000) / 10 : 0,
    completedCount,
    restCount,
  };
}

export function calculateAnnualHeatmap(
  year: number,
  tasks: Task[],
  habitLogs: HabitLog[],
  diaryEntries: DiaryEntry[],
  healthLogs: HealthLog[],
): Array<{ date: string; score: number; level: 0 | 1 | 2 | 3 | 4; details: string }> {
  const dates = getYearDates(year);
  const taskDone = new Map<string, number>();
  for (const t of tasks) {
    if (t.completed) taskDone.set(t.dueDate, (taskDone.get(t.dueDate) ?? 0) + 1);
  }
  const habitDone = new Map<string, number>();
  for (const h of habitLogs) {
    if (h.status === 'completed') habitDone.set(h.logDate, (habitDone.get(h.logDate) ?? 0) + 1);
  }
  const diaryCount = new Map<string, number>();
  for (const d of diaryEntries) {
    diaryCount.set(d.entryDate, (diaryCount.get(d.entryDate) ?? 0) + 1);
  }
  const workoutSet = new Set<string>();
  for (const w of healthLogs) {
    if (w.workout.length > 0) workoutSet.add(w.logDate);
  }

  return dates.map((date) => {
    const t = taskDone.get(date) ?? 0;
    const h = habitDone.get(date) ?? 0;
    const d = diaryCount.get(date) ?? 0;
    const w = workoutSet.has(date) ? 1 : 0;
    const score = t + h + d * 2 + w * 2;
    const level: 0 | 1 | 2 | 3 | 4 =
      score === 0 ? 0 : score <= 2 ? 1 : score <= 5 ? 2 : score <= 9 ? 3 : 4;
    const parts = [];
    if (t) parts.push(`${t} tasks`);
    if (h) parts.push(`${h} habits`);
    if (d) parts.push(`${d} diary`);
    if (w) parts.push(`workout`);
    return {
      date,
      score,
      level,
      details: parts.length ? parts.join(' · ') : 'No activity logged',
    };
  });
}

export function calculateCrmMetrics(clients: Client[]) {
  const active = clients.filter((c) => c.stage !== 'Lost');
  const convertedStages = new Set(['Converted', 'In Progress', 'Delivered', 'Payment Pending', 'Completed']);
  const converted = clients.filter((c) => convertedStages.has(c.stage));
  const contacted = clients.filter((c) => c.stage !== 'New Lead');
  const totalProjectValuePaise = active.reduce((acc, c) => safeAddPaise(acc, c.projectValuePaise), 0);
  const revenuePerClientPaise =
    converted.length > 0 ? Math.round(totalProjectValuePaise / converted.length) : 0;
  return {
    totalClients: clients.length,
    contactedCount: contacted.length,
    convertedCount: converted.length,
    conversionRate: safePct(converted.length, contacted.length || clients.length),
    responseRate: safePct(
      clients.filter((c) => !['New Lead', 'Contacted'].includes(c.stage)).length,
      contacted.length,
    ),
    totalProjectValuePaise,
    revenuePerClientPaise,
  };
}

export function calculatePeriodStats(
  data: SoleilDatabaseSnapshot,
  startDate: string,
  endDate: string,
) {
  const inRange = (d?: string) => Boolean(d && d >= startDate && d <= endDate);

  const tasks = data.tasks.filter((t) => inRange(t.dueDate));
  const tasksCompleted = tasks.filter((t) => t.completed).length;

  const habitLogs = data.habitLogs.filter((l) => inRange(l.logDate) && l.status !== 'rest' && l.status !== 'not_scheduled');
  const habitsEarned = habitLogs.reduce((acc, l) => acc + (l.status === 'completed' ? 1 : l.status === 'partial' ? 0.5 : 0), 0);
  const habitConsistency = habitLogs.length > 0 ? Math.round((habitsEarned / habitLogs.length) * 100) : 0;

  const incomeReceivedPaise = data.transactions
    .filter((t) => t.txType === 'income' && inRange(t.txDate))
    .reduce((acc, t) => safeAddPaise(acc, t.amountPaise), 0);

  const expensePaise = data.transactions
    .filter((t) => t.txType === 'expense' && inRange(t.txDate))
    .reduce((acc, t) => safeAddPaise(acc, t.amountPaise), 0);

  const clientsContacted = data.clients.filter((c) => inRange(c.contactedDate || c.createdAt.slice(0, 10))).length;
  const workouts = data.healthLogs.filter((h) => inRange(h.logDate) && h.workout.length > 0).length;
  const videosPublished = data.contentItems.filter((c) => c.stage === 'Published' && inRange(c.publishedDate)).length;
  const diaryEntries = data.diaryEntries.filter((d) => inRange(d.entryDate)).length;
  const memoriesCreated = data.memories.filter((m) => inRange(m.memoryDate)).length;
  const booksCompleted = data.books.filter((b: Book) => b.status === 'Completed' && inRange(b.finishDate)).length;
  const studyHours = Math.round((data.learningSkills.reduce((acc, s) => acc + s.totalMinutes, 0) / 60) * 10) / 10;

  return {
    tasksTotal: tasks.length,
    tasksCompleted,
    habitConsistency,
    incomeReceivedPaise,
    expensePaise,
    clientsContacted,
    workouts,
    videosPublished,
    diaryEntries,
    memoriesCreated,
    booksCompleted,
    studyHours,
    goalsCompleted: data.goals.filter((g) => g.status === 'completed' && inRange(g.completedAt?.slice(0, 10))).length,
    pagesRead: data.books.reduce((acc, b) => acc + b.currentPage, 0),
    placesVisited: new Set(data.memories.filter((m: MemoryItem) => m.location).map((m) => m.location)).size,
    contentTotal: data.contentItems.length,
  };
}

export function getBookStats(books: Book[]) {
  const completed = books.filter((b) => b.status === 'Completed').length;
  const reading = books.filter((b) => b.status === 'Reading');
  const pagesRead = books.reduce((acc, b) => acc + Math.min(b.currentPage, b.totalPages), 0);
  return { completed, reading, pagesRead };
}

export function getContentStats(items: ContentItem[], year: number) {
  const published = items.filter(
    (c) => c.stage === 'Published' && (c.publishedDate ? c.publishedDate.startsWith(`${year}-`) : true),
  ).length;
  const totalViews = items.reduce((acc, c) => acc + c.views, 0);
  const totalEngagement = items.reduce((acc, c) => acc + c.likes + c.comments + c.shares, 0);
  return { published, totalViews, totalEngagement };
}

/**
 * Computes real End-of-Day summary metrics for a single date without double-counting
 * planned completed tasks and unplanned accomplishments.
 */
export function calculateDailySummaryMetrics(
  data: SoleilDatabaseSnapshot,
  dateISO: string,
): DailySummaryMetrics {
  const dayTasks = data.tasks.filter((t) => t.dueDate === dateISO);
  const plannedCompletedTasks = dayTasks.filter((t) => t.completed);
  const unplanned = (data.accomplishments ?? []).filter((a) => a.entryDate === dateISO);

  const studyTasksMin = plannedCompletedTasks
    .filter((t) => /study|skill|english|college|learn/i.test(t.title))
    .reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
  const studyUnplannedMin = unplanned
    .filter((a) => a.category === 'Learning')
    .reduce((sum, a) => sum + (a.minutesSpent || 0), 0);

  const exerciseTasksMin = plannedCompletedTasks
    .filter((t) => /exercise|workout|gym|run|walk|stadium/i.test(t.title))
    .reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
  const exerciseUnplannedMin = unplanned
    .filter((a) => a.category === 'Fitness')
    .reduce((sum, a) => sum + (a.minutesSpent || 0), 0);

  // Exclude Sleep (480m) from "productive tracked time" so it reflects real focused effort
  const plannedProductiveMin = plannedCompletedTasks
    .filter((t) => !/sleep/i.test(t.title))
    .reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
  const unplannedProductiveMin = unplanned.reduce((sum, a) => sum + (a.minutesSpent || 0), 0);

  const readHabit = data.habits.find((h) => /read/i.test(h.name));
  const readLog = readHabit
    ? data.habitLogs.find((l) => l.habitId === readHabit.id && l.logDate === dateISO && l.status === 'completed')
    : undefined;

  const clientHabit = data.habits.find((h) => /client|approach/i.test(h.name));
  const clientLog = clientHabit
    ? data.habitLogs.find((l) => l.habitId === clientHabit.id && l.logDate === dateISO && l.status === 'completed')
    : undefined;
  const crmToday = data.clients.filter((c) => (c.contactedDate || c.createdAt.slice(0, 10)) === dateISO).length;

  const incomeReceivedPaise = data.transactions
    .filter((t) => t.txType === 'income' && t.txDate === dateISO)
    .reduce((acc, t) => safeAddPaise(acc, t.amountPaise), 0);

  const expensesPaise = data.transactions
    .filter((t) => t.txType === 'expense' && t.txDate === dateISO)
    .reduce((acc, t) => safeAddPaise(acc, t.amountPaise), 0);

  const mood = data.moodLogs.find((m) => m.logDate === dateISO)?.mood;

  return {
    plannedTotal: dayTasks.length,
    plannedCompleted: plannedCompletedTasks.length,
    unplannedCount: unplanned.length,
    totalProductiveMinutes: plannedProductiveMin + unplannedProductiveMin,
    studyMinutes: studyTasksMin + studyUnplannedMin,
    exerciseMinutes: exerciseTasksMin + exerciseUnplannedMin,
    pagesRead: readLog ? Number(readLog.value || readHabit?.targetValue || 10) : 0,
    clientsApproached: Math.max(crmToday, clientLog ? Number(clientLog.value || 5) : 0),
    incomeReceivedPaise,
    expensesPaise,
    mood,
  };
}

/**
 * Weekly performance comparison honoring BOTH planned tasks AND unplanned accomplishments
 * with zero judgmental scores.
 */
export function calculateWeeklyPerformance(
  data: SoleilDatabaseSnapshot,
  startDate: string,
  endDate: string,
) {
  const inRange = (d?: string) => Boolean(d && d >= startDate && d <= endDate);
  const plannedTasks = data.tasks.filter((t) => inRange(t.dueDate));
  const plannedCompleted = plannedTasks.filter((t) => t.completed);
  const unplanned: DailyAccomplishment[] = (data.accomplishments ?? []).filter((a) => inRange(a.entryDate));

  const categoryMinutes = new Map<string, number>();
  for (const t of plannedCompleted) {
    if (/sleep/i.test(t.title) || !t.estimatedMinutes) continue;
    categoryMinutes.set(t.category, (categoryMinutes.get(t.category) ?? 0) + t.estimatedMinutes);
  }
  for (const a of unplanned) {
    if (!a.minutesSpent) continue;
    categoryMinutes.set(a.category, (categoryMinutes.get(a.category) ?? 0) + a.minutesSpent);
  }

  const timeByCategory = Array.from(categoryMinutes.entries())
    .map(([category, minutes]) => ({ category, minutes, hours: Math.round((minutes / 60) * 10) / 10 }))
    .sort((a, b) => b.minutes - a.minutes);

  const skillsSet = new Set<string>();
  for (const a of unplanned) {
    a.skills.forEach((s) => {
      if (s.trim()) skillsSet.add(s.trim());
    });
  }

  const wins = unplanned.filter((a) => Boolean(a.winBadge));
  const totalTrackedMinutes = timeByCategory.reduce((acc, c) => acc + c.minutes, 0);

  return {
    plannedTotal: plannedTasks.length,
    plannedCompleted: plannedCompleted.length,
    unplannedCount: unplanned.length,
    totalActionsCompleted: plannedCompleted.length + unplanned.length,
    totalTrackedMinutes,
    timeByCategory,
    skillsDeveloped: Array.from(skillsSet),
    wins,
  };
}
