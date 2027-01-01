import { describe, expect, it } from 'vitest';
import { calculateFinanceSummary, calculateHabitStats } from '../src/lib/analytics';
import type { Account, Habit, HabitLog, Receivable, Transaction } from '../src/types/domain';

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
});
