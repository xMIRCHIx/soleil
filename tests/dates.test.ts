import { describe, expect, it } from 'vitest';
import { getDaysInYear, getYearProgress, isLeapYear } from '../src/lib/dates';

describe('dates (dynamic & leap-year safe)', () => {
  it('identifies leap years accurately beyond 2027', () => {
    expect(isLeapYear(2027)).toBe(false);
    expect(getDaysInYear(2027)).toBe(365);
    expect(isLeapYear(2028)).toBe(true);
    expect(getDaysInYear(2028)).toBe(366);
    expect(isLeapYear(2100)).toBe(false);
  });

  it('computes Day 1 of 365 on January 1, 2027', () => {
    const prog = getYearProgress(2027, '2027-01-01');
    expect(prog.dayOfYear).toBe(1);
    expect(prog.totalDays).toBe(365);
    expect(prog.daysRemaining).toBe(364);
    expect(prog.monthsRemaining).toBe(12);
    expect(prog.status).toBe('active');
  });

  it('handles future and past year plans cleanly', () => {
    expect(getYearProgress(2029, '2027-06-01').status).toBe('future');
    expect(getYearProgress(2026, '2027-06-01').percentage).toBe(100);
  });
});
