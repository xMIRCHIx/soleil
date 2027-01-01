import { describe, expect, it } from 'vitest';
import {
  ANNUAL_INCOME_TARGET_PAISE,
  MONTHLY_INCOME_TARGET_PAISE,
  formatINR,
  paiseToRupees,
  rupeesToPaise,
  safeAddPaise,
} from '../src/lib/money';

describe('money (exact integer-paise INR math)', () => {
  it('converts rupee strings and numbers cleanly without float drift', () => {
    expect(rupeesToPaise('₹5,00,000')).toBe(50_000_000);
    expect(rupeesToPaise('41666.67')).toBe(4_166_667);
    expect(rupeesToPaise(0.1) + rupeesToPaise(0.2)).toBe(30);
    expect(paiseToRupees(30)).toBe(0.3);
  });

  it('matches Aryan’s annual and monthly income targets', () => {
    expect(ANNUAL_INCOME_TARGET_PAISE).toBe(50_000_000);
    expect(paiseToRupees(MONTHLY_INCOME_TARGET_PAISE)).toBe(41666.67);
  });

  it('adds paise safely and formats INR with Indian numbering', () => {
    expect(safeAddPaise(200_000, 300_000, 50)).toBe(500_050);
    expect(formatINR(50_000_000)).toBe('₹5,00,000');
    expect(formatINR(50_000_000, { hide: true })).toBe('₹•••••');
  });
});
