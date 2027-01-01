import React, { useEffect, useMemo, useState } from 'react';
import { Cake, X } from 'lucide-react';
import { getEventKind, getNextOccurrence } from '../../pages/BirthdaysPage';
import { getTodayISO } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import type { SoleilDatabaseSnapshot } from '../../types/domain';

/**
 * Displays a gentle celebration/reminder banner immediately upon opening SOLEIL
 * when a birthday, anniversary, or event is happening today (or tomorrow).
 * Also sends a single native browser notification if permission is granted.
 */
export const BirthdayReminderBanner: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const setRoute = useAppStore((s) => s.setRoute);
  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const dismissKey = `soleil_bday_dismiss_${todayISO}`;

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(dismissKey) === '1';
    } catch {
      return false;
    }
  });

  const dueEvents = useMemo(() => {
    return data.memories
      .map((m) => ({ item: m, kind: getEventKind(m) }))
      .filter((x): x is { item: typeof data.memories[number]; kind: NonNullable<ReturnType<typeof getEventKind>> } => x.kind !== null)
      .map((x) => {
        const repeat = x.kind === 'birthday' || x.kind === 'anniversary';
        return { ...x, ...getNextOccurrence(x.item.memoryDate, todayISO, repeat) };
      })
      .filter((x) => x.daysUntil === 0 || x.daysUntil === 1)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }, [data.memories, todayISO]);

  // Fire native browser notification once per day if granted
  useEffect(() => {
    if (dueEvents.length === 0) return;
    if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
    const notifKey = `soleil_bday_notified_${todayISO}`;
    try {
      if (localStorage.getItem(notifKey) === '1') return;
      localStorage.setItem(notifKey, '1');
    } catch {
      return;
    }
    const todayOnes = dueEvents.filter((e) => e.daysUntil === 0);
    if (todayOnes.length > 0) {
      new Notification('SOLEIL · Special Day Today!', {
        body: todayOnes.map((e) => `${e.item.title} (${e.kind})`).join(', '),
        icon: '/pwa-192x192.png',
      });
    }
  }, [dueEvents, todayISO]);

  if (dismissed || dueEvents.length === 0) return null;

  return (
    <div className="mb-5 rounded-2xl border border-[var(--secondary)]/45 bg-[var(--secondary-soft)]/70 px-4 py-3 flex items-center justify-between gap-3 no-print">
      <button
        type="button"
        onClick={() => setRoute('birthdays')}
        className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
      >
        <div className="w-9 h-9 rounded-xl bg-[var(--secondary)]/20 text-[var(--secondary)] flex items-center justify-center shrink-0">
          <Cake className="w-4 h-4" />
        </div>
        <div className="min-w-0 text-xs">
          <p className="font-semibold text-[var(--text)] truncate">
            {dueEvents
              .map((e) =>
                e.daysUntil === 0
                  ? `Today: ${e.item.title} (${e.kind}${e.turningAge ? ` · ${e.turningAge}` : ''})`
                  : `Tomorrow: ${e.item.title} (${e.kind})`,
              )
              .join('  ·  ')}
          </p>
          <p className="text-[var(--text-muted)]">Tap to open Birthdays &amp; Events calendar →</p>
        </div>
      </button>
      <button
        type="button"
        aria-label="Dismiss reminder"
        onClick={() => {
          setDismissed(true);
          try {
            sessionStorage.setItem(dismissKey, '1');
          } catch {
            // ignore
          }
        }}
        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)] cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
