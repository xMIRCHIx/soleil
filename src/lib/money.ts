/**
 * Exact integer-paise monetary helpers for INR.
 * ₹1.00 = 100 paise. All aggregations operate strictly on integer paise
 * to avoid floating-point drift (e.g., 0.1 + 0.2 !== 0.3).
 */

export const PAISE_PER_RUPEE = 100;
export const ANNUAL_INCOME_TARGET_PAISE = 500_000 * PAISE_PER_RUPEE; // ₹5,00,000.00
export const MONTHLY_INCOME_TARGET_PAISE = Math.round(ANNUAL_INCOME_TARGET_PAISE / 12); // ₹41,666.67

export function rupeesToPaise(input: number | string): number {
  if (typeof input === 'string') {
    const cleaned = input.replace(/[₹,\s]/g, '').trim();
    if (!cleaned) return 0;
    const match = cleaned.match(/^(-)?(\d+)(?:\.(\d{1,2})\d*)?$/);
    if (!match) {
      const parsed = Number(cleaned);
      if (!Number.isFinite(parsed)) return 0;
      return Math.round(parsed * PAISE_PER_RUPEE);
    }
    const sign = match[1] ? -1 : 1;
    const whole = Number(match[2]);
    const frac = (match[3] ?? '').padEnd(2, '0');
    return sign * (whole * PAISE_PER_RUPEE + Number(frac));
  }
  if (!Number.isFinite(input)) return 0;
  return Math.round(input * PAISE_PER_RUPEE);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / PAISE_PER_RUPEE;
}

export function formatINR(
  paise: number,
  options: { showDecimals?: boolean; hide?: boolean; compact?: boolean } = {},
): string {
  if (options.hide) return '₹•••••';
  const rupees = paiseToRupees(paise);

  if (options.compact) {
    const abs = Math.abs(rupees);
    const sign = rupees < 0 ? '-' : '';
    if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(abs % 1_00_00_000 === 0 ? 0 : 2)} Cr`;
    if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(abs % 1_00_000 === 0 ? 0 : 1)}L`;
    if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1)}k`;
  }

  const hasFraction = Math.abs(Math.round(paise)) % 100 !== 0;
  const showDecimals = options.showDecimals ?? hasFraction;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
}

export function safeAddPaise(...values: number[]): number {
  return values.reduce((sum, v) => sum + (Number.isFinite(v) ? Math.round(v) : 0), 0);
}

export function safePct(numerator: number, denominator: number): number {
  if (!Number.isFinite(denominator) || denominator <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((numerator / denominator) * 1000) / 10));
}

export function safeRawPct(numerator: number, denominator: number): number {
  if (!Number.isFinite(denominator) || denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}
