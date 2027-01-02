import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Sparkles,
} from 'lucide-react';
import { useToggleTaskSync } from '../../hooks/useSoleilData';
import { formatDisplayDate, getDaysInMonth, getWeekdayIndex } from '../../lib/dates';
import type { SoleilDatabaseSnapshot, Task } from '../../types/domain';
import { Badge, Button, Card, ProgressBar, cn } from '../ui';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const TaskHistoryCalendar: React.FC<{
  data: SoleilDatabaseSnapshot;
  todayISO: string;
}> = ({ data, todayISO }) => {
  const toggleTask = useToggleTaskSync();

  const [monthKey, setMonthKey] = useState(() => todayISO.slice(0, 7)); // YYYY-MM
  const [selectedDay, setSelectedDay] = useState(todayISO);

  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7)); // 1..12
  const totalDays = getDaysInMonth(year, month);
  const firstWeekday = getWeekdayIndex(`${monthKey}-01`);

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(year, month - 1 + delta, 15));
    const next = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    setMonthKey(next);
  };

  const dedupeTasksForDate = (list: Task[]) => {
    const seen = new Map<string, Task>();
    for (const t of list) {
      const isRoutine = Boolean(t.recurrenceRule || t.recurrenceParentId || t.linkedHabitId);
      if (!isRoutine) {
        seen.set(`id:${t.id}`, t);
        continue;
      }
      const key = `r:${t.dueDate}|${t.title.trim().toLowerCase()}`;
      const prev = seen.get(key);
      if (!prev || (t.completed && !prev.completed)) {
        seen.set(key, t);
      }
    }
    return Array.from(seen.values());
  };

  // Precompute per-day stats for the displayed month
  const dayStatsMap = useMemo(() => {
    const map = new Map<string, { tasks: Task[]; done: number; total: number; wins: number }>();
    for (let day = 1; day <= totalDays; day++) {
      const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
      map.set(iso, { tasks: [], done: 0, total: 0, wins: 0 });
    }
    const monthTasks = dedupeTasksForDate(
      data.tasks.filter((t) => t.dueDate.startsWith(`${monthKey}-`)),
    );
    monthTasks.forEach((t) => {
      const bucket = map.get(t.dueDate);
      if (!bucket) return;
      bucket.tasks.push(t);
      bucket.total++;
      if (t.completed) bucket.done++;
    });
    (data.accomplishments ?? []).forEach((a) => {
      if (!a.entryDate.startsWith(`${monthKey}-`)) return;
      const bucket = map.get(a.entryDate);
      if (!bucket) return;
      bucket.wins++;
    });
    return map;
  }, [data.tasks, data.accomplishments, monthKey, totalDays]);

  const monthSummary = useMemo(() => {
    let totalDone = 0;
    let totalTasks = 0;
    let activeDays = 0;
    let perfectDays = 0;
    dayStatsMap.forEach((v) => {
      totalDone += v.done;
      totalTasks += v.total;
      if (v.done > 0 || v.wins > 0) activeDays++;
      if (v.total > 0 && v.done === v.total) perfectDays++;
    });
    return { totalDone, totalTasks, activeDays, perfectDays };
  }, [dayStatsMap]);

  const selectedTasks = useMemo(
    () =>
      dedupeTasksForDate(data.tasks.filter((t) => t.dueDate === selectedDay)).sort(
        (a, b) => Number(b.completed) - Number(a.completed) || a.sortOrder - b.sortOrder,
      ),
    [data.tasks, selectedDay],
  );
  const selectedDone = selectedTasks.filter((t) => t.completed);
  const selectedMissed = selectedTasks.filter((t) => !t.completed);
  const selectedWins = useMemo(
    () => (data.accomplishments ?? []).filter((a) => a.entryDate === selectedDay),
    [data.accomplishments, selectedDay],
  );
  const selectedPct = selectedTasks.length > 0 ? Math.round((selectedDone.length / selectedTasks.length) * 100) : 0;

  const monthLabel = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 15)));

  return (
    <div className="space-y-5">
      {/* Month summary strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        <Card className="p-3 sm:p-4 text-center">
          <p className="text-[10px] sm:text-[11px] text-[var(--text-muted)]">Tasks done</p>
          <p className="text-lg sm:text-xl font-bold tabular-nums mt-0.5 text-[var(--accent)]">
            {monthSummary.totalDone}
            <span className="text-xs font-normal text-[var(--text-muted)]">/{monthSummary.totalTasks}</span>
          </p>
        </Card>
        <Card className="p-3 sm:p-4 text-center">
          <p className="text-[10px] sm:text-[11px] text-[var(--text-muted)]">Active days</p>
          <p className="text-lg sm:text-xl font-bold tabular-nums mt-0.5">{monthSummary.activeDays}</p>
        </Card>
        <Card className="p-3 sm:p-4 text-center">
          <p className="text-[10px] sm:text-[11px] text-[var(--text-muted)]">100% days</p>
          <p className="text-lg sm:text-xl font-bold tabular-nums mt-0.5 text-[var(--secondary)]">
            {monthSummary.perfectDays}
          </p>
        </Card>
      </div>

      {/* Interactive Monthly Task Calendar */}
      <Card className="p-3.5 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="text-center">
            <h3 className="font-editorial text-lg sm:text-xl font-medium">{monthLabel}</h3>
            <p className="text-[10px] sm:text-[11px] text-[var(--text-muted)]">
              Tap any day to see completed &amp; remaining tasks
            </p>
          </div>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
          {WEEKDAYS.map((w) => (
            <div key={w} className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] py-1">
              {w}
            </div>
          ))}
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}
          {Array.from({ length: totalDays }).map((_, idx) => {
            const day = idx + 1;
            const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
            const stats = dayStatsMap.get(iso) ?? { done: 0, total: 0, wins: 0 };
            const isToday = iso === todayISO;
            const isSelected = iso === selectedDay;
            const pct = stats.total > 0 ? stats.done / stats.total : 0;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDay(iso)}
                className={cn(
                  'relative min-h-[48px] sm:min-h-[58px] rounded-xl border p-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all tabular-nums tap-spring',
                  isSelected
                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                    : isToday
                      ? 'border-[var(--secondary)]/70'
                      : 'border-[var(--border)]',
                  stats.total > 0 && pct === 1
                    ? 'bg-[var(--accent)]/25 text-[var(--text)]'
                    : stats.done > 0
                      ? 'bg-[var(--accent-soft)]/70 text-[var(--text)]'
                      : stats.total > 0 && iso < todayISO
                        ? 'bg-[var(--danger)]/10 text-[var(--text-secondary)]'
                        : 'bg-[var(--surface-2)]/35 text-[var(--text-muted)]',
                )}
              >
                <span className={cn('text-xs font-semibold leading-none', isToday && 'text-[var(--secondary)]')}>
                  {day}
                </span>
                {stats.total > 0 ? (
                  <span
                    className={cn(
                      'text-[9px] sm:text-[10px] font-semibold leading-none',
                      pct === 1 ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]',
                    )}
                  >
                    {stats.done}/{stats.total}
                  </span>
                ) : (
                  <span className="text-[9px] opacity-40 leading-none">—</span>
                )}
                {stats.wins > 0 && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--secondary)] absolute top-1 right-1"
                    title={`${stats.wins} extra win(s)`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Calm Legend */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[10px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent)]/35 border border-[var(--accent)]/40" /> All done
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent-soft)]" /> Partial
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[var(--danger)]/15" /> Missed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[var(--secondary)]" /> Extra win
          </span>
        </div>
      </Card>

      {/* Selected Day Breakdown */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-editorial text-lg font-medium">
              {formatDisplayDate(selectedDay, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
            </h4>
            <p className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
              {selectedDone.length} completed · {selectedMissed.length} not completed
              {selectedWins.length > 0 ? ` · ${selectedWins.length} extra win(s)` : ''}
            </p>
          </div>
          {selectedTasks.length > 0 && (
            <Badge tone={selectedPct === 100 ? 'accent' : selectedPct >= 50 ? 'warm' : 'neutral'}>
              {selectedPct}%
            </Badge>
          )}
        </div>

        {selectedTasks.length > 0 && <ProgressBar value={selectedPct} height="sm" />}

        {selectedTasks.length === 0 && selectedWins.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-4 text-center">
            No tasks or extra wins recorded on this date.
          </p>
        ) : (
          <div className="space-y-4">
            {selectedDone.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
                  Completed ({selectedDone.length})
                </p>
                {selectedDone.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTask.mutate({ taskId: t.id, completed: false })}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--accent-soft)]/35 border border-[var(--accent)]/20 text-left text-xs cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    <span className="flex-1 line-through text-[var(--text-secondary)] truncate">{t.title}</span>
                    <span className="text-[10px] text-[var(--text-muted)] shrink-0">{t.category}</span>
                  </button>
                ))}
              </div>
            )}

            {selectedMissed.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Not completed ({selectedMissed.length})
                </p>
                {selectedMissed.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTask.mutate({ taskId: t.id, completed: true })}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--surface-2)]/50 border border-[var(--border)] text-left text-xs cursor-pointer hover:border-[var(--accent)]/40"
                  >
                    <Circle className="w-4 h-4 text-[var(--border-strong)] shrink-0" />
                    <span className="flex-1 text-[var(--text)] truncate">{t.title}</span>
                    <span className="text-[10px] text-[var(--text-muted)] shrink-0">{t.category}</span>
                  </button>
                ))}
              </div>
            )}

            {selectedWins.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--secondary)] flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> What I Did (Extra Wins · {selectedWins.length})
                </p>
                {selectedWins.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--secondary-soft)]/30 border border-[var(--secondary)]/30 text-xs"
                  >
                    <span className="font-medium truncate">{w.title}</span>
                    {w.winBadge && <Badge tone="warm">{w.winBadge}</Badge>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
};
