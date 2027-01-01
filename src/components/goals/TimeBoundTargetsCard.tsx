import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Clock, Plus, Target } from 'lucide-react';
import { useUpsertItem } from '../../hooks/useSoleilData';
import { calculateGoalProgress } from '../../lib/analytics';
import { addDaysISO, diffDaysISO, getDaysInMonth, getWeekdayIndex, uid } from '../../lib/dates';
import { formatINR, rupeesToPaise } from '../../lib/money';
import { useAppStore } from '../../store/useAppStore';
import type { Goal, GoalTimeframe, SoleilDatabaseSnapshot } from '../../types/domain';
import { Badge, Button, Card, Field, Input, Modal, ProgressBar, Select, cn } from '../ui';

type QuickPreset = {
  title: string;
  timeframe: GoalTimeframe;
  target: string;
  unit: string;
  category: string;
};

const QUICK_PRESETS: QuickPreset[] = [
  { title: 'Earn ₹50,000 this month', timeframe: 'monthly', target: '50000', unit: '₹', category: 'Career & Finance' },
  { title: 'Close 2 clients this week', timeframe: 'weekly', target: '2', unit: 'clients', category: 'Career & Finance' },
  { title: 'Publish 1 video this week', timeframe: 'weekly', target: '1', unit: 'videos', category: 'Personal Brand' },
  { title: 'Read 1 book this month', timeframe: 'monthly', target: '1', unit: 'books', category: 'Education' },
];

export function getEndDateForTimeframe(tf: GoalTimeframe, todayISO: string): string {
  const year = Number(todayISO.slice(0, 4));
  const month = Number(todayISO.slice(5, 7)); // 1..12
  if (tf === 'weekly') {
    const weekday = getWeekdayIndex(todayISO); // 0=Sun..6=Sat
    const daysToSunday = weekday === 0 ? 0 : 7 - weekday;
    return addDaysISO(todayISO, daysToSunday);
  }
  if (tf === 'monthly') {
    const lastDay = getDaysInMonth(year, month);
    return `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  }
  if (tf === 'quarterly') {
    const qEndMonth = Math.ceil(month / 3) * 3;
    const lastDay = getDaysInMonth(year, qEndMonth);
    return `${year}-${String(qEndMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  }
  return `${year}-12-31`;
}

export function getCountdownMeta(deadline: string | undefined, todayISO: string): {
  label: string;
  daysLeft: number;
  tone: 'accent' | 'warm' | 'danger' | 'neutral';
} | null {
  if (!deadline) return null;
  const daysLeft = diffDaysISO(deadline, todayISO);
  if (daysLeft < 0) {
    return {
      label: `${Math.abs(daysLeft)}d past target`,
      daysLeft,
      tone: 'danger',
    };
  }
  if (daysLeft === 0) return { label: 'Due today', daysLeft: 0, tone: 'warm' };
  if (daysLeft === 1) return { label: '1 day left', daysLeft: 1, tone: 'warm' };
  if (daysLeft <= 7) return { label: `${daysLeft} days left`, daysLeft, tone: 'warm' };
  return { label: `${daysLeft} days left`, daysLeft, tone: 'accent' };
}

export const TimeBoundTargetsCard: React.FC<{
  data: SoleilDatabaseSnapshot;
  todayISO: string;
  compact?: boolean;
}> = ({ data, todayISO, compact = false }) => {
  const activeYear = useAppStore((s) => s.activeYear);
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const setRoute = useAppStore((s) => s.setRoute);
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertGoal = useUpsertItem('goals');

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [timeframe, setTimeframe] = useState<GoalTimeframe>('monthly');
  const [category, setCategory] = useState('Career & Finance');
  const [targetValue, setTargetValue] = useState('50000');
  const [currentValue, setCurrentValue] = useState('0');
  const [unit, setUnit] = useState('₹');
  const [deadline, setDeadline] = useState(() => getEndDateForTimeframe('monthly', todayISO));
  const [busy, setBusy] = useState(false);

  // Real collected income for current month (helpful live reference for ₹ monthly targets)
  const monthCollectedRupees = useMemo(() => {
    const monthPrefix = todayISO.slice(0, 7);
    const paise = data.transactions
      .filter((t) => t.txType === 'income' && t.txDate.startsWith(monthPrefix))
      .reduce((acc, t) => acc + t.amountPaise, 0);
    return Math.round(paise / 100);
  }, [data.transactions, todayISO]);

  // Show active weekly/monthly/quarterly targets + any active goal with deadline <= 45 days away
  const targets = useMemo(() => {
    return data.goals
      .filter((g) => {
        if (g.isVision || g.status === 'archived' || g.status === 'completed') return false;
        if (g.timeframe === 'weekly' || g.timeframe === 'monthly' || g.timeframe === 'quarterly') return true;
        if (g.deadline) {
          const days = diffDaysISO(g.deadline, todayISO);
          return days >= -7 && days <= 45;
        }
        return false;
      })
      .sort((a, b) => {
        if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
        if (a.deadline) return -1;
        if (b.deadline) return 1;
        const order: Record<GoalTimeframe, number> = { weekly: 0, monthly: 1, quarterly: 2, yearly: 3, vision: 4 };
        return order[a.timeframe] - order[b.timeframe];
      });
  }, [data.goals, todayISO]);

  const openModal = (preset?: QuickPreset) => {
    const tf = preset?.timeframe ?? 'monthly';
    setTitle(preset?.title ?? '');
    setTimeframe(tf);
    setCategory(preset?.category ?? 'Career & Finance');
    setTargetValue(preset?.target ?? '50000');
    setCurrentValue(preset?.unit === '₹' && tf === 'monthly' ? String(monthCollectedRupees) : '0');
    setUnit(preset?.unit ?? '₹');
    setDeadline(getEndDateForTimeframe(tf, todayISO));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      const now = new Date().toISOString();
      const targetNum = Math.max(0, Number(targetValue) || 0);
      const currentNum = Math.max(0, Number(currentValue) || 0);
      const record: Goal = {
        id: uid('goal'),
        year: activeYear,
        timeframe,
        goalType: 'numerical',
        title: title.trim(),
        description: `Time-bound ${timeframe} target — recall daily until ${deadline}.`,
        category,
        priority: timeframe === 'weekly' ? 'critical' : 'high',
        startValue: 0,
        targetValue: targetNum,
        currentValue: currentNum,
        unit: unit.trim() || '₹',
        deadline: deadline || undefined,
        milestones: [],
        subtasks: [],
        notes: '',
        attachments: [],
        status: targetNum > 0 && currentNum >= targetNum ? 'completed' : 'active',
        isVision: false,
        metricScope: 'personal',
        completedAt: targetNum > 0 && currentNum >= targetNum ? now : undefined,
        reflection: '',
        createdAt: now,
        updatedAt: now,
      };
      await upsertGoal.mutateAsync(record);
      setModalOpen(false);
      pushToast({ message: `Target set! Recall active till ${deadline}.`, tone: 'success' });
    } finally {
      setBusy(false);
    }
  };

  const quickBump = async (goal: Goal, delta: number) => {
    const next = Math.max(goal.startValue, Math.min(goal.targetValue || 100, goal.currentValue + delta));
    const reached = goal.targetValue > 0 && next >= goal.targetValue;
    await upsertGoal.mutateAsync({
      ...goal,
      currentValue: next,
      status: reached ? 'completed' : goal.status,
      completedAt: reached ? new Date().toISOString() : undefined,
    });
    if (reached) {
      pushToast({ message: `Target achieved: ${goal.title}!`, tone: 'success' });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--secondary)] flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" /> Time-Bound Targets ({targets.length})
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Weekly, monthly & deadline-based goals with live countdown so you stay locked in.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {targets.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setRoute('goals')}>
              All goals
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => openModal()}>
            <Plus className="w-3.5 h-3.5" /> Set target
          </Button>
        </div>
      </div>

      {targets.length === 0 ? (
        <Card className={cn('border-dashed border-[var(--border-strong)] space-y-3', compact ? 'p-4' : 'p-5')}>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Set a clear deadline target like <strong>“Earn ₹50,000 this month”</strong> or <strong>“Close 2 clients this week”</strong> — it stays pinned here with a daily countdown & pace reminder.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PRESETS.slice(0, compact ? 2 : 4).map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => openModal(p)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--surface-2)] text-[var(--text-secondary)] hover:bg-[var(--secondary-soft)] hover:text-[var(--secondary)] cursor-pointer transition-colors"
              >
                + {p.title}
              </button>
            ))}
          </div>
        </Card>
      ) : (
        <div className={cn('grid grid-cols-1 gap-3', targets.length > 1 && 'md:grid-cols-2')}>
          {targets.map((g) => {
            const pct = calculateGoalProgress(g);
            const cd = getCountdownMeta(g.deadline, todayISO);
            const remaining = Math.max(0, g.targetValue - g.currentValue);
            const effectiveDays = cd && cd.daysLeft >= 0 ? Math.max(1, cd.daysLeft) : 0;
            const dailyPace = effectiveDays > 0 && remaining > 0 ? remaining / effectiveDays : 0;
            const isINR = g.unit === '₹';
            const step = isINR ? (g.targetValue >= 100000 ? 5000 : 2500) : 1;

            return (
              <Card key={g.id} className="p-4 space-y-2.5 border-[var(--secondary)]/30">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="neutral" className="capitalize">{g.timeframe}</Badge>
                      {cd && (
                        <Badge tone={cd.tone}>
                          <Clock className="w-2.5 h-2.5" /> {cd.label}
                        </Badge>
                      )}
                    </div>
                    <h4 className="font-editorial text-base font-medium leading-snug text-[var(--text)]">
                      {g.title}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {g.goalType === 'numerical' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        title={`Add ${isINR ? formatINR(rupeesToPaise(step), { hide: hideAmounts }) : step}`}
                        onClick={() => void quickBump(g, step)}
                      >
                        +{isINR ? (step >= 1000 ? `₹${step / 1000}k` : `₹${step}`) : step}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Mark achieved"
                      onClick={() =>
                        void upsertGoal.mutateAsync({
                          ...g,
                          currentValue: g.targetValue || g.currentValue,
                          status: 'completed',
                          completedAt: new Date().toISOString(),
                        })
                      }
                    >
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" />
                    </Button>
                  </div>
                </div>

                <ProgressBar value={pct} tone="warm" height="sm" />

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-[var(--text-muted)]">
                  <span>
                    <strong className="text-[var(--text)]">
                      {isINR
                        ? formatINR(rupeesToPaise(g.currentValue), { hide: hideAmounts })
                        : `${g.currentValue}`}
                    </strong>{' '}
                    /{' '}
                    {isINR
                      ? formatINR(rupeesToPaise(g.targetValue), { hide: hideAmounts })
                      : `${g.targetValue} ${g.unit}`}{' '}
                    ({pct}%)
                  </span>
                  {dailyPace > 0 && (
                    <span className="text-[var(--secondary)] font-medium">
                      Pace:{' '}
                      {isINR
                        ? `${formatINR(rupeesToPaise(Math.ceil(dailyPace)), { hide: hideAmounts })}/day`
                        : `${dailyPace >= 1 ? dailyPace.toFixed(1) : dailyPace.toFixed(2)} ${g.unit}/day`}
                    </span>
                  )}
                </div>

                {isINR && g.timeframe === 'monthly' && monthCollectedRupees > 0 && (
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Live income collected this month: {formatINR(rupeesToPaise(monthCollectedRupees), { hide: hideAmounts })}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Set a Time-Bound Target"
        subtitle="Creates a live countdown target recalled every time you open SOLEIL."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PRESETS.map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => openModal(p)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--surface-2)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] cursor-pointer transition-colors"
              >
                {p.title}
              </button>
            ))}
          </div>

          <Field label="What do you want to achieve?">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Earn ₹50,000 this month"
              required
              autoFocus
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Timeframe">
              <Select
                value={timeframe}
                onChange={(e) => {
                  const tf = e.target.value as GoalTimeframe;
                  setTimeframe(tf);
                  setDeadline(getEndDateForTimeframe(tf, todayISO));
                }}
              >
                <option value="weekly">This Week</option>
                <option value="monthly">This Month</option>
                <option value="quarterly">This Quarter</option>
                <option value="yearly">Custom / Yearly</option>
              </Select>
            </Field>
            <Field label="Deadline date">
              <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} required />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Target amount">
              <Input type="number" step="any" min="0" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} required />
            </Field>
            <Field label="Current progress">
              <Input type="number" step="any" min="0" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} />
            </Field>
            <Field label="Unit">
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="₹, clients, videos" />
            </Field>
          </div>

          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {['Career & Finance', 'Education', 'Personal Brand', 'Health & Self-Growth', 'Family & Experiences'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" disabled={busy}>
              <Target className="w-3.5 h-3.5" /> {busy ? 'Saving…' : 'Save target'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
