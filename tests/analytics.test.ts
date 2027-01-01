import { describe, expect, it } from 'vitest';
import {
  calculateDailySummaryMetrics,
  calculateFinanceSummary,
  calculateHabitStats,
  calculateWeeklyPerformance,
} from '../src/lib/analytics';
import { createInitialSeedSnapshot } from '../src/lib/seed';
import { backupSnapshotSchema } from '../src/lib/validation';
import type {
  Account,
  DailyAccomplishment,
  Habit,
  HabitLog,
  Receivable,
  Task,
  Transaction,
} from '../src/types/domain';

describe('analytics (finance integrity & rest-day-safe habits)', () => {
  it('excludes pending payments, internal transfers, and refunds from collected income and separates prior-year collections', () => {
    const now = '2027-01-01T00:00:00Z';
    const accounts: Account[] = [
      { id: 'a1', name: 'Bank', accountType: 'bank', openingBalancePaise: 100_000, currency: 'INR', createdAt: now, updatedAt: now },
    ];
    const receivables: Receivable[] = [
      {
        id: 'r1',
        label: 'Roshan salary',
        sourceType: 'salary',
        totalAmountPaise: 500_000,
        receivedAmountPaise: 200_000,
        earnedYear: 2026,
        amountTbd: false,
        status: 'partial',
        notes: '',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'r2',
        label: 'Zuppo project',
        sourceType: 'project',
        totalAmountPaise: 1_000_000,
        receivedAmountPaise: 0,
        earnedYear: 2026,
        amountTbd: false,
        status: 'pending',
        notes: '',
        createdAt: now,
        updatedAt: now,
      },
    ];
    const transactions: Transaction[] = [
      { id: 't1', txType: 'income', amountPaise: 2_000_000, txDate: '2027-01-05', earnedYear: 2027, category: 'Client Project', scope: 'business', description: '', isRecurring: false, createdAt: now, updatedAt: now },
      { id: 't2', txType: 'income', amountPaise: 300_000, txDate: '2027-01-08', earnedYear: 2026, category: 'Salary', scope: 'business', description: 'Prior year balance', isRecurring: false, createdAt: now, updatedAt: now },
      { id: 't3', txType: 'transfer', amountPaise: 500_000, txDate: '2027-01-09', earnedYear: 2027, category: 'Internal', scope: 'personal', description: '', isRecurring: false, createdAt: now, updatedAt: now },
      { id: 't4', txType: 'refund', amountPaise: 100_000, txDate: '2027-01-10', earnedYear: 2027, category: 'Software', scope: 'business', description: '', isRecurring: false, createdAt: now, updatedAt: now },
      { id: 't5', txType: 'expense', amountPaise: 400_000, txDate: '2027-01-11', earnedYear: 2027, category: 'Food', scope: 'personal', description: '', isRecurring: false, createdAt: now, updatedAt: now },
    ];

    const summary = calculateFinanceSummary(
      transactions,
      receivables,
      accounts,
      { year: 2027, incomeTargetPaise: 50_000_000 },
      '2027-01-15',
    );

    // Collected cash = ₹20,000 (2027) + ₹3,000 (2026) = ₹23,000 (transfer & refund & pending excluded!)
    expect(summary.totalCollectedThisYearPaise).toBe(2_300_000);
    expect(summary.priorYearCollectedThisYearPaise).toBe(300_000);
    expect(summary.totalEarnedThisYearPaise).toBe(2_000_000);
    expect(summary.totalOutstandingPaise).toBe(1_300_000); // ₹3,000 + ₹10,000
    expect(summary.totalSpentThisYearPaise).toBe(400_000);
    expect(summary.availableBalancePaise).toBe(100_000 + 2_300_000 + 100_000 - 400_000);
  });

  it('never breaks habit streak or penalizes percentage on scheduled rest days', () => {
    const now = '2027-01-05T00:00:00Z';
    const habit: Habit = {
      id: 'h1',
      name: 'Exercise',
      description: '',
      category: 'Health',
      habitType: 'boolean',
      targetValue: 1,
      unit: 'done',
      scheduledDays: [0, 1, 2, 3, 4, 5, 6],
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const logs: HabitLog[] = [
      { id: 'l1', habitId: 'h1', logDate: '2027-01-01', status: 'completed', value: 1, note: '', createdAt: now, updatedAt: now },
      { id: 'l2', habitId: 'h1', logDate: '2027-01-02', status: 'rest', value: 0, note: 'Rest day', createdAt: now, updatedAt: now },
      { id: 'l3', habitId: 'h1', logDate: '2027-01-03', status: 'completed', value: 1, note: '', createdAt: now, updatedAt: now },
    ];

    const stats = calculateHabitStats(habit, logs, '2027-01-03');
    expect(stats.currentStreak).toBe(2);
    expect(stats.monthlyPct).toBe(100);
    expect(stats.restCount).toBe(1);
  });

  it('computes End-of-Day metrics excluding sleep and separating planned vs unplanned work', () => {
    const now = '2027-01-01T18:00:00Z';
    const seed = createInitialSeedSnapshot('u1', 'aryan90pm@gmail.com', 'Aryan Kumar');
    const tasks: Task[] = [
      {
        id: 'tk1',
        title: 'Study or develop a skill: 60 minutes',
        description: '',
        category: 'Education',
        priority: 'high',
        dueDate: '2027-01-01',
        estimatedMinutes: 60,
        completed: true,
        isMit: true,
        isLightRoutine: false,
        sortOrder: 0,
        recurrenceRule: null,
        subtasks: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tk2',
        title: 'Sleep: 7–9 hours',
        description: '',
        category: 'Health',
        priority: 'high',
        dueDate: '2027-01-01',
        estimatedMinutes: 480,
        completed: true,
        isMit: false,
        isLightRoutine: true,
        sortOrder: 1,
        recurrenceRule: null,
        subtasks: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tk3',
        title: 'Unfinished task',
        description: '',
        category: 'Career',
        priority: 'medium',
        dueDate: '2027-01-01',
        estimatedMinutes: 30,
        completed: false,
        isMit: false,
        isLightRoutine: false,
        sortOrder: 2,
        recurrenceRule: null,
        subtasks: [],
        createdAt: now,
        updatedAt: now,
      },
    ];
    const accomplishments: DailyAccomplishment[] = [
      {
        id: 'ac1',
        title: 'Built SOLEIL v2 upgrade',
        description: '',
        entryDate: '2027-01-01',
        entryTime: '17:30',
        minutesSpent: 90,
        category: 'Development',
        skills: ['TypeScript', 'Supabase'],
        attachments: [],
        importance: 'high',
        satisfaction: 5,
        winBadge: 'Major Achievement',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'ac2',
        title: 'First stadium workout',
        description: '',
        entryDate: '2027-01-01',
        entryTime: '06:30',
        minutesSpent: 45,
        category: 'Fitness',
        skills: ['Discipline'],
        attachments: [],
        importance: 'medium',
        satisfaction: 5,
        winBadge: 'First Time Experience',
        createdAt: now,
        updatedAt: now,
      },
    ];
    const data = {
      ...seed,
      tasks,
      accomplishments,
      transactions: [
        { id: 'tx1', txType: 'income' as const, amountPaise: 500_000, txDate: '2027-01-01', earnedYear: 2027, category: 'Client', scope: 'business' as const, description: '', isRecurring: false, createdAt: now, updatedAt: now },
        { id: 'tx2', txType: 'expense' as const, amountPaise: 50_000, txDate: '2027-01-01', earnedYear: 2027, category: 'Food', scope: 'personal' as const, description: '', isRecurring: false, createdAt: now, updatedAt: now },
      ],
    };

    const eod = calculateDailySummaryMetrics(data, '2027-01-01');
    expect(eod.plannedTotal).toBe(3);
    expect(eod.plannedCompleted).toBe(2);
    expect(eod.unplannedCount).toBe(2);
    // 60m study + 90m dev + 45m fitness = 195m (480m sleep excluded!)
    expect(eod.totalProductiveMinutes).toBe(195);
    expect(eod.studyMinutes).toBe(60);
    expect(eod.exerciseMinutes).toBe(45);
    expect(eod.incomeReceivedPaise).toBe(500_000);
    expect(eod.expensesPaise).toBe(50_000);

    const weekly = calculateWeeklyPerformance(data, '2027-01-01', '2027-01-07');
    expect(weekly.plannedCompleted).toBe(2);
    expect(weekly.unplannedCount).toBe(2);
    expect(weekly.totalTrackedMinutes).toBe(195);
    expect(weekly.skillsDeveloped).toEqual(expect.arrayContaining(['TypeScript', 'Supabase', 'Discipline']));
    expect(weekly.wins).toHaveLength(2);
  });

  it('keeps backupSnapshotSchema backward compatible when new optional arrays are absent', () => {
    const seed = createInitialSeedSnapshot('u1', 'aryan90pm@gmail.com', 'Aryan Kumar');
    const legacy: Record<string, unknown> = { ...seed };
    delete legacy.accomplishments;
    delete legacy.dailySummaries;

    const parsed = backupSnapshotSchema.safeParse(legacy);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.accomplishments).toEqual([]);
      expect(parsed.data.dailySummaries).toEqual([]);
    }
  });
});
