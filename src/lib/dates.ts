/**
 * Dynamic, leap-year-safe date helpers defaulting to Asia/Kolkata timezone.
 */

export const DEFAULT_TZ = 'Asia/Kolkata';

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function getTodayISO(tz = DEFAULT_TZ, now: Date = new Date()): string {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return fmt.format(now); // YYYY-MM-DD
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function getCurrentHour(tz = DEFAULT_TZ, now: Date = new Date()): number {
  try {
    const h = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      hour12: false,
    }).format(now);
    return Number(h) % 24;
  } catch {
    return now.getHours();
  }
}

export function getGreeting(tz = DEFAULT_TZ, now: Date = new Date()): string {
  const hour = getCurrentHour(tz, now);
  if (hour < 5) return 'Quiet night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Good night';
}

export function formatLiveClock(tz = DEFAULT_TZ, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(now);
  } catch {
    return now.toLocaleTimeString();
  }
}

export function getCurrentTimeHHMM(tz = DEFAULT_TZ, now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hh = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${hh === '24' ? '00' : hh}:${mm}`;
  } catch {
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
}

export function extractTimeHHMM(iso: string, tz = DEFAULT_TZ): string {
  if (!iso) return getCurrentTimeHHMM(tz);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return getCurrentTimeHHMM(tz);
  return getCurrentTimeHHMM(tz, d);
}

export function formatTimeDisplay(hhmm: string): string {
  const [hStr, mStr] = (hhmm || '00:00').split(':');
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function combineDateAndTimeISO(dateStr: string, hhmm: string): string {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getTodayISO();
  const safeTime = /^\d{2}:\d{2}$/.test(hhmm) ? hhmm : '12:00';
  // Store with explicit IST offset (+05:30) or local Date converted to UTC ISO so Postgres timestamptz preserves exact instant
  const d = new Date(`${safeDate}T${safeTime}:00`);
  if (Number.isNaN(d.getTime())) return new Date().toISOString();
  return d.toISOString();
}

export function formatDisplayDate(dateStr: string, opts?: Intl.DateTimeFormatOptions): string {
  if (!dateStr) return '';
  const safe = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const d = new Date(safe);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat(
    'en-IN',
    opts ?? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  ).format(d);
}

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
}

export function toISODateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  const d = parseISODate(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return toISODateUTC(d);
}

export function diffDaysISO(a: string, b: string): number {
  const da = parseISODate(a).getTime();
  const db = parseISODate(b).getTime();
  return Math.round((da - db) / 86_400_000);
}

export function getDayOfYear(dateStr: string): number {
  const year = Number(dateStr.slice(0, 4));
  const start = `${year}-01-01`;
  return diffDaysISO(dateStr, start) + 1;
}

export function getYearProgress(year: number, todayISO: string): {
  dayOfYear: number;
  totalDays: number;
  daysRemaining: number;
  percentage: number;
  monthsRemaining: number;
  status: 'active' | 'future' | 'past';
} {
  const totalDays = getDaysInYear(year);
  const currentYear = Number(todayISO.slice(0, 4));

  if (year > currentYear) {
    return {
      dayOfYear: 0,
      totalDays,
      daysRemaining: totalDays,
      percentage: 0,
      monthsRemaining: 12,
      status: 'future',
    };
  }
  if (year < currentYear) {
    return {
      dayOfYear: totalDays,
      totalDays,
      daysRemaining: 0,
      percentage: 100,
      monthsRemaining: 0,
      status: 'past',
    };
  }

  const dayOfYear = Math.min(totalDays, Math.max(1, getDayOfYear(todayISO)));
  const daysRemaining = totalDays - dayOfYear;
  const percentage = Math.round((dayOfYear / totalDays) * 1000) / 10;
  const currentMonth = Number(todayISO.slice(5, 7));
  const monthsRemaining = Math.max(1, 13 - currentMonth);

  return {
    dayOfYear,
    totalDays,
    daysRemaining,
    percentage,
    monthsRemaining,
    status: 'active',
  };
}

export function getWeekdayIndex(dateStr: string): number {
  return parseISODate(dateStr).getUTCDay(); // 0=Sun..6=Sat
}

export function getDaysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

export function getISOWeekKey(dateStr: string): string {
  const d = parseISODate(dateStr);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getYearDates(year: number): string[] {
  const total = getDaysInYear(year);
  const start = `${year}-01-01`;
  const dates: string[] = [];
  for (let i = 0; i < total; i++) {
    dates.push(addDaysISO(start, i));
  }
  return dates;
}

export function getCountdown(targetIso: string, now: Date = new Date()): {
  unlocked: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
} {
  const diff = new Date(targetIso).getTime() - now.getTime();
  if (diff <= 0) {
    return { unlocked: true, days: 0, hours: 0, minutes: 0, seconds: 0, label: 'Ready to open' };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    unlocked: false,
    days,
    hours,
    minutes,
    seconds,
    label: days > 0 ? `${days}d ${hours}h remaining` : `${hours}h ${minutes}m remaining`,
  };
}

export function uid(_prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // RFC-4122 v4 fallback so IDs are always valid Postgres UUIDs
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
