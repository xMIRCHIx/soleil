import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, History, Moon, Sparkles } from 'lucide-react';
import { useUpsertItem } from '../../hooks/useSoleilData';
import { calculateDailySummaryMetrics } from '../../lib/analytics';
import { addDaysISO, formatDisplayDate, uid } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { useAppStore } from '../../store/useAppStore';
import type { DailySummary, SoleilDatabaseSnapshot } from '../../types/domain';
import { Badge, Button, Field, Input, Modal, Tabs, Textarea } from '../ui';

const formatMins = (m: number) => {
  if (!m) return '0m';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
};

export const CloseMyDayModal: React.FC<{
  open: boolean;
  onClose: () => void;
  data: SoleilDatabaseSnapshot;
  defaultDate: string;
}> = ({ open, onClose, data, defaultDate }) => {
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertSummary = useUpsertItem('dailySummaries');
  const upsertTask = useUpsertItem('tasks');

  const [tab, setTab] = useState<'today' | 'history'>('today');
  const [date, setDate] = useState(defaultDate);

  useEffect(() => {
    if (open) setDate(defaultDate);
  }, [open, defaultDate]);

  const existing = useMemo(
    () => (data.dailySummaries ?? []).find((s) => s.summaryDate === date),
    [data.dailySummaries, date],
  );

  const metrics = useMemo(() => calculateDailySummaryMetrics(data, date), [data, date]);

  const [biggestAchievement, setBiggestAchievement] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [prio1, setPrio1] = useState('');
  const [prio2, setPrio2] = useState('');
  const [prio3, setPrio3] = useState('');
  const [createTomorrowTasks, setCreateTomorrowTasks] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBiggestAchievement(existing?.biggestAchievement ?? '');
    setLessonsLearned(existing?.lessonsLearned ?? existing?.reflectionAnswers?.learned ?? '');
    const p = existing?.tomorrowPriorities ?? [];
    setPrio1(p[0] ?? '');
    setPrio2(p[1] ?? '');
    setPrio3(p[2] ?? '');
  }, [date, existing?.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const priorities = [prio1, prio2, prio3].map((x) => x.trim()).filter(Boolean);
      const tomorrowISO = addDaysISO(date, 1);
      const now = new Date().toISOString();

      let createdCount = 0;
      if (createTomorrowTasks && priorities.length > 0) {
        const existingTomorrowTitles = new Set(
          data.tasks
            .filter((t) => t.dueDate === tomorrowISO)
            .map((t) => t.title.trim().toLowerCase()),
        );
        for (let i = 0; i < priorities.length; i++) {
          const title = priorities[i];
          if (existingTomorrowTitles.has(title.toLowerCase())) continue;
          await upsertTask.mutateAsync({
            id: uid('task'),
            title,
            description: `Priority carried from ${date} End-of-Day review`,
            category: 'Career',
            priority: i === 0 ? 'urgent' : 'high',
            dueDate: tomorrowISO,
            estimatedMinutes: 0,
            completed: false,
            isMit: i === 0,
            isLightRoutine: false,
            sortOrder: i,
            recurrenceRule: null,
            subtasks: [],
            createdAt: now,
            updatedAt: now,
          });
          existingTomorrowTitles.add(title.toLowerCase());
          createdCount++;
        }
      }

      const record: DailySummary = {
        id: existing?.id ?? uid('eod'),
        summaryDate: date,
        biggestAchievement: biggestAchievement.trim(),
        lessonsLearned: lessonsLearned.trim(),
        tomorrowPriorities: priorities,
        prioritiesCommitted: Boolean(existing?.prioritiesCommitted || createdCount > 0),
        metricsSnapshot: metrics,
        reflectionAnswers: existing?.reflectionAnswers ?? {},
        reflectionCompleted: existing?.reflectionCompleted ?? false,
        closedAt: now,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await upsertSummary.mutateAsync(record);

      pushToast({
        message:
          createdCount > 0
            ? `Day closed gently! Created ${createdCount} priority task(s) for tomorrow.`
            : 'Daily summary saved.',
        tone: 'success',
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const pastSummaries = useMemo(
    () => [...(data.dailySummaries ?? [])].sort((a, b) => b.summaryDate.localeCompare(a.summaryDate)),
    [data.dailySummaries],
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Close My Day"
      subtitle="An honest, gentle snapshot calculated from everything you actually saved."
      width="lg"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs
            value={tab}
            onChange={(v) => setTab(v as 'today' | 'history')}
            options={[
              { value: 'today', label: 'Summary' },
              { value: 'history', label: 'Past Days', count: pastSummaries.length },
            ]}
          />
          {tab === 'today' && (
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto h-9 text-xs" />
          )}
        </div>

        {tab === 'history' ? (
          pastSummaries.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-8">
              No closed days yet. Close today to start your archive.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[55vh] overflow-y-auto scroll-isolate">
              {pastSummaries.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setDate(s.summaryDate);
                    setTab('today');
                  }}
                  className="w-full text-left p-4 rounded-2xl bg-[var(--surface-2)]/70 hover:bg-[var(--accent-soft)] transition-colors cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-editorial text-base font-medium flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-[var(--accent)]" />
                      {formatDisplayDate(s.summaryDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                    <Badge tone="accent">
                      {s.metricsSnapshot.plannedCompleted} planned · {s.metricsSnapshot.unplannedCount} unplanned
                    </Badge>
                  </div>
                  {s.biggestAchievement && (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                      Win: {s.biggestAchievement}
                    </p>
                  )}
                </button>
              ))}
            </div>
          )
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            {/* Real calculated stats grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                ['Planned tasks', `${metrics.plannedCompleted}/${metrics.plannedTotal}`],
                ['Unplanned wins', String(metrics.unplannedCount)],
                ['Productive time', formatMins(metrics.totalProductiveMinutes)],
                ['Study duration', formatMins(metrics.studyMinutes)],
                ['Exercise', formatMins(metrics.exerciseMinutes)],
                ['Pages read', String(metrics.pagesRead)],
                ['Clients approached', String(metrics.clientsApproached)],
                ['Mood', metrics.mood || 'Not logged'],
                ['Income received', formatINR(metrics.incomeReceivedPaise, { hide: hideAmounts })],
                ['Expenses', formatINR(metrics.expensesPaise, { hide: hideAmounts })],
              ].map(([lbl, val]) => (
                <div key={lbl} className="p-3 rounded-2xl bg-[var(--surface-2)]/70">
                  <p className="text-[10px] text-[var(--text-muted)]">{lbl}</p>
                  <p className="text-sm font-semibold tabular-nums mt-0.5 text-[var(--text)]">{val}</p>
                </div>
              ))}
            </div>

            <Field label="Today's biggest achievement">
              <Input
                value={biggestAchievement}
                onChange={(e) => setBiggestAchievement(e.target.value)}
                placeholder="One thing you're genuinely proud of today…"
              />
            </Field>
            <Field label="Lessons learned">
              <Textarea
                value={lessonsLearned}
                onChange={(e) => setLessonsLearned(e.target.value)}
                rows={2}
                placeholder="What will you remember from today?"
              />
            </Field>

            <div className="space-y-2.5 p-4 rounded-2xl bg-[var(--secondary-soft)]/35 border border-[var(--secondary)]/30">
              <p className="text-xs font-semibold text-[var(--secondary)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Tomorrow’s Top 3 Priorities ({addDaysISO(date, 1)})
              </p>
              <Input value={prio1} onChange={(e) => setPrio1(e.target.value)} placeholder="1. Most Important Task (MIT)" className="h-9 text-xs" />
              <Input value={prio2} onChange={(e) => setPrio2(e.target.value)} placeholder="2. Second priority" className="h-9 text-xs" />
              <Input value={prio3} onChange={(e) => setPrio3(e.target.value)} placeholder="3. Third priority" className="h-9 text-xs" />
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createTomorrowTasks}
                  onChange={(e) => setCreateTomorrowTasks(e.target.checked)}
                />
                Automatically create tomorrow’s tasks (no duplicates)
              </label>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                {existing?.closedAt ? (
                  <><CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)]" /> Previously saved — editing updates cleanly</>
                ) : (
                  <><Moon className="w-3.5 h-3.5 text-[var(--secondary)]" /> Rest well tonight</>
                )}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button type="submit" variant="primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save & Close Day'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
