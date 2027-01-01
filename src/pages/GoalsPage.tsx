import React, { useMemo, useState } from 'react';
import { Archive, CheckCircle2, Circle, Clock, Compass, Pencil, Plus, Trash2 } from 'lucide-react';
import { getCountdownMeta, getEndDateForTimeframe } from '../components/goals/TimeBoundTargetsCard';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  Tabs,
  Textarea,
  cn,
} from '../components/ui';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { calculateGoalProgress } from '../lib/analytics';
import { getTodayISO, uid } from '../lib/dates';
import { formatINR, rupeesToPaise } from '../lib/money';
import { useAppStore } from '../store/useAppStore';
import type { Goal, GoalPriority, GoalStatus, GoalTimeframe, GoalType, MetricScope, SoleilDatabaseSnapshot } from '../types/domain';

export const GoalsPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const activeYear = useAppStore((s) => s.activeYear);
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const pushToast = useAppStore((s) => s.pushToast);

  const upsertGoal = useUpsertItem('goals');
  const deleteGoal = useDeleteItem('goals');
  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');

  const [tab, setTab] = useState<'all' | GoalTimeframe | 'archived'>('all');
  const [catFilter, setCatFilter] = useState('All');
  const [editing, setEditing] = useState<Goal | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);
  const [newMilestone, setNewMilestone] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Career & Finance');
  const [timeframe, setTimeframe] = useState<GoalTimeframe>('yearly');
  const [goalType, setGoalType] = useState<GoalType>('numerical');
  const [priority, setPriority] = useState<GoalPriority>('high');
  const [startValue, setStartValue] = useState('0');
  const [targetValue, setTargetValue] = useState('100');
  const [currentValue, setCurrentValue] = useState('0');
  const [unit, setUnit] = useState('%');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [reflection, setReflection] = useState('');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [metricScope, setMetricScope] = useState<MetricScope>('personal');
  const [isVision, setIsVision] = useState(false);

  const visionGoals = useMemo(
    () => data.goals.filter((g) => g.isVision || g.metricScope === 'company_valuation'),
    [data.goals],
  );

  const regularGoals = useMemo(
    () => data.goals.filter((g) => !g.isVision && g.metricScope !== 'company_valuation' && g.year === activeYear),
    [data.goals, activeYear],
  );

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(regularGoals.map((g) => g.category)))],
    [regularGoals],
  );

  const filtered = useMemo(() => {
    return regularGoals.filter((g) => {
      if (tab === 'archived') return g.status === 'archived';
      if (g.status === 'archived') return false;
      if (tab !== 'all' && g.timeframe !== tab) return false;
      if (catFilter !== 'All' && g.category !== catFilter) return false;
      return true;
    });
  }, [regularGoals, tab, catFilter]);

  const openCreate = (presetVision = false) => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory(presetVision ? 'Vision' : 'Career & Finance');
    setTimeframe(presetVision ? 'vision' : 'yearly');
    setGoalType('numerical');
    setPriority('high');
    setStartValue('0');
    setTargetValue(presetVision ? '10000000' : '100');
    setCurrentValue('0');
    setUnit(presetVision ? '₹' : '%');
    setDeadline('');
    setNotes('');
    setReflection('');
    setStatus('active');
    setMetricScope(presetVision ? 'company_valuation' : 'personal');
    setIsVision(presetVision);
    setModalOpen(true);
  };

  const openEdit = (g: Goal) => {
    setEditing(g);
    setTitle(g.title);
    setDescription(g.description);
    setCategory(g.category);
    setTimeframe(g.timeframe);
    setGoalType(g.goalType);
    setPriority(g.priority);
    setStartValue(String(g.startValue));
    setTargetValue(String(g.targetValue));
    setCurrentValue(String(g.currentValue));
    setUnit(g.unit);
    setDeadline(g.deadline ?? '');
    setNotes(g.notes);
    setReflection(g.reflection);
    setStatus(g.status);
    setMetricScope(g.metricScope);
    setIsVision(g.isVision);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const record: Goal = {
      id: editing?.id ?? uid('goal'),
      year: activeYear,
      timeframe,
      goalType,
      title: title.trim(),
      description: description.trim(),
      category,
      priority,
      startValue: Number(startValue) || 0,
      targetValue: Number(targetValue) || 0,
      currentValue: Number(currentValue) || 0,
      unit: unit.trim() || '%',
      deadline: deadline || undefined,
      milestones: editing?.milestones ?? [],
      subtasks: editing?.subtasks ?? [],
      notes,
      attachments: editing?.attachments ?? [],
      status,
      isVision,
      metricScope,
      completedAt: status === 'completed' ? editing?.completedAt ?? now : undefined,
      reflection,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    await upsertGoal.mutateAsync(record);
    setModalOpen(false);
    pushToast({ message: editing ? 'Goal updated.' : 'Goal added.', tone: 'success' });
  };

  const toggleMilestone = async (goal: Goal, msId: string) => {
    const next = goal.milestones.map((m) => (m.id === msId ? { ...m, completed: !m.completed } : m));
    const allDone = next.length > 0 && next.every((m) => m.completed);
    await upsertGoal.mutateAsync({
      ...goal,
      milestones: next,
      status: allDone ? 'completed' : goal.status === 'completed' ? 'active' : goal.status,
      completedAt: allDone ? new Date().toISOString() : undefined,
    });
  };

  const addMilestone = async (goal: Goal) => {
    if (!newMilestone.trim()) return;
    const updated: Goal = {
      ...goal,
      milestones: [...goal.milestones, { id: uid('ms'), title: newMilestone.trim(), completed: false }],
    };
    await upsertGoal.mutateAsync(updated);
    setEditing(updated);
    setNewMilestone('');
  };

  const getStepForGoal = (g: Goal) => {
    if (g.unit === '₹') return g.targetValue >= 1000000 ? 100000 : 5000;
    if (g.unit === '%') return 5;
    if (g.unit === 'kg') return 0.5;
    return 1;
  };

  const adjustGoalValue = async (goal: Goal, nextRaw: number) => {
    const clamped = Math.max(goal.startValue, Math.min(goal.targetValue || 100, Math.round(nextRaw * 100) / 100));
    const reachedTarget = goal.targetValue > 0 && clamped >= goal.targetValue;
    await upsertGoal.mutateAsync({
      ...goal,
      currentValue: clamped,
      status: reachedTarget ? 'completed' : goal.status === 'completed' ? 'active' : goal.status,
      completedAt: reachedTarget ? goal.completedAt ?? new Date().toISOString() : undefined,
    });
  };

  const completedCount = regularGoals.filter((g) => g.status === 'completed').length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${activeYear} Direction`}
        title="Goals & Resolutions"
        description={`${completedCount} of ${regularGoals.filter((g) => g.status !== 'archived').length} resolutions completed. Progress grows steadily, not all at once.`}
        actions={
          <Button variant="primary" onClick={() => openCreate(false)}>
            <Plus className="w-4 h-4" />
            New goal
          </Button>
        }
      />

      {/* Separate Aspirational Vision Goal Banner */}
      {visionGoals.map((vg) => {
        const pct = calculateGoalProgress(vg);
        return (
          <Card key={vg.id} className="p-6 border-[var(--secondary)]/45 bg-[var(--secondary-soft)]/35">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[var(--secondary)]" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--secondary)]">
                    Long-Term Aspirational Vision · Company Valuation
                  </span>
                </div>
                <h2 className="font-editorial text-2xl font-medium text-[var(--text)]">{vg.title}</h2>
                <p className="text-xs text-[var(--text-secondary)] max-w-2xl">
                  Tracked strictly separate from personal income (₹5,00,000 target) and annual company revenue.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => openEdit(vg)}>
                <Pencil className="w-3.5 h-3.5" /> Update
              </Button>
            </div>
            <div className="mt-4 space-y-1.5">
              <div className="flex justify-between text-xs tabular-nums">
                <span className="text-[var(--text-secondary)]">
                  Estimated valuation: <strong>{formatINR(rupeesToPaise(vg.currentValue), { hide: hideAmounts })}</strong>
                </span>
                <span className="text-[var(--text-muted)]">Target {formatINR(rupeesToPaise(vg.targetValue), { hide: hideAmounts, compact: true })} ({pct}%)</span>
              </div>
              <ProgressBar value={pct} tone="warm" height="md" />
            </div>
          </Card>
        );
      })}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tab}
          onChange={(v) => setTab(v as typeof tab)}
          options={[
            { value: 'all', label: 'All Active', count: regularGoals.filter((g) => g.status !== 'archived').length },
            { value: 'yearly', label: 'Yearly' },
            { value: 'quarterly', label: 'Quarterly' },
            { value: 'monthly', label: 'Monthly' },
            { value: 'weekly', label: 'Weekly' },
            { value: 'archived', label: 'Archived' },
          ]}
        />
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-medium cursor-pointer border transition-colors',
                catFilter === c
                  ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Goal cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Compass className="w-5 h-5" />}
          title="No goals in this view"
          description="Add a clear goal with a calm pace and meaningful milestones."
          action={<Button variant="primary" onClick={() => openCreate(false)}><Plus className="w-4 h-4" />Add goal</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((goal) => {
            const pct = calculateGoalProgress(goal);
            const done = goal.status === 'completed';
            return (
              <Card key={goal.id} className="p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="accent">{goal.category}</Badge>
                      <Badge tone={goal.priority === 'critical' ? 'danger' : goal.priority === 'high' ? 'warm' : 'outline'}>
                        {goal.priority}
                      </Badge>
                      {goal.metricScope === 'company_revenue' && <Badge tone="neutral">Company revenue</Badge>}
                      {done && <Badge tone="accent">Completed</Badge>}
                    </div>
                    <h3 className={cn('font-editorial text-lg font-medium leading-snug', done && 'line-through text-[var(--text-muted)]')}>
                      {goal.title}
                    </h3>
                    {goal.description && (
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">{goal.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        upsertGoal.mutate({
                          ...goal,
                          status: done ? 'active' : 'completed',
                          completedAt: done ? undefined : new Date().toISOString(),
                        })
                      }
                      title={done ? 'Mark active' : 'Mark completed'}
                    >
                      {done ? <CheckCircle2 className="w-4 h-4 text-[var(--accent)] check-pop" /> : <Circle className="w-4 h-4 transition-colors" />}
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openEdit(goal)} title="Edit">
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        upsertGoal.mutate({
                          ...goal,
                          status: goal.status === 'archived' ? 'active' : 'archived',
                        })
                      }
                      title={goal.status === 'archived' ? 'Restore' : 'Archive'}
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(goal)} title="Delete">
                      <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[var(--text-secondary)]">
                      {goal.goalType === 'numerical'
                        ? goal.unit === '₹'
                          ? `${formatINR(rupeesToPaise(goal.currentValue), { hide: hideAmounts })} / ${formatINR(rupeesToPaise(goal.targetValue), { hide: hideAmounts })}`
                          : `${goal.currentValue} / ${goal.targetValue} ${goal.unit}`
                        : goal.goalType === 'milestone'
                          ? `${goal.milestones.filter((m) => m.completed).length} of ${goal.milestones.length} milestones`
                          : done
                            ? 'Completed'
                            : goal.currentValue > 0
                              ? `${Math.round(pct)}% in progress`
                              : 'In progress'}
                    </span>
                    <span className="font-semibold text-[var(--accent)]">{pct}%</span>
                  </div>
                  <ProgressBar value={pct} />

                  {/* Instant 1-click inline progress controls */}
                  {(goal.goalType === 'numerical' || goal.goalType === 'completion') && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min={goal.startValue}
                        max={goal.goalType === 'completion' ? 100 : goal.targetValue || 100}
                        step={getStepForGoal(goal)}
                        value={goal.currentValue}
                        aria-label={`Progress for ${goal.title}`}
                        onChange={(e) => void adjustGoalValue(goal, Number(e.target.value))}
                        className="flex-1 h-1.5 accent-[var(--accent)] cursor-pointer"
                      />
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          title="Decrease"
                          onClick={() => void adjustGoalValue(goal, goal.currentValue - getStepForGoal(goal))}
                        >
                          −
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          title="Increase progress"
                          onClick={() => void adjustGoalValue(goal, goal.currentValue + getStepForGoal(goal))}
                        >
                          +
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {goal.milestones.length > 0 && (
                  <ul className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                    {goal.milestones.map((m) => (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => toggleMilestone(goal, m.id)}
                          className="w-full flex items-center gap-2 text-xs text-left cursor-pointer hover:text-[var(--text)]"
                        >
                          {m.completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-[var(--border-strong)] shrink-0" />
                          )}
                          <span className={cn(m.completed && 'line-through text-[var(--text-muted)]')}>
                            {m.title}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {goal.deadline && (() => {
                  const cd = getCountdownMeta(goal.deadline, todayISO);
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] tabular-nums mt-auto">
                      <span>Target date: {goal.deadline}</span>
                      {cd && !done && (
                        <Badge tone={cd.tone}>
                          <Clock className="w-2.5 h-2.5" /> {cd.label}
                        </Badge>
                      )}
                    </div>
                  );
                })()}
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Goal' : 'Create Goal'}
        width="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Read 12 books" />
          </Field>
          <Field label="Description">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {['Career & Finance', 'Education', 'Personal Brand', 'Health & Self-Growth', 'Family & Experiences', 'Vision'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Timeframe">
              <Select
                value={timeframe}
                onChange={(e) => {
                  const tf = e.target.value as GoalTimeframe;
                  setTimeframe(tf);
                  if (!editing && !deadline) setDeadline(getEndDateForTimeframe(tf, todayISO));
                }}
              >
                <option value="yearly">Yearly</option>
                <option value="quarterly">Quarterly</option>
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="vision">Vision</option>
              </Select>
            </Field>
            <Field label="Type">
              <Select value={goalType} onChange={(e) => setGoalType(e.target.value as GoalType)}>
                <option value="numerical">Numerical</option>
                <option value="milestone">Milestone-based</option>
                <option value="completion">Completion-based</option>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Start">
              <Input type="number" step="any" value={startValue} onChange={(e) => setStartValue(e.target.value)} />
            </Field>
            <Field label="Current">
              <Input type="number" step="any" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} />
            </Field>
            <Field label="Target">
              <Input type="number" step="any" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
            </Field>
            <Field label="Unit">
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="₹, books, %" />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Priority">
              <Select value={priority} onChange={(e) => setPriority(e.target.value as GoalPriority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as GoalStatus)}>
                <option value="not_started">Not started</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </Select>
            </Field>
            <Field label="Deadline">
              <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </Field>
          </div>
          <Field label="Metric scope" hint="Keeps company valuation strictly separate">
            <Select value={metricScope} onChange={(e) => {
              const s = e.target.value as MetricScope;
              setMetricScope(s);
              if (s === 'company_valuation') setIsVision(true);
            }}>
              <option value="personal">Personal</option>
              <option value="company_revenue">Company Revenue</option>
              <option value="company_valuation">Company Valuation (Vision)</option>
            </Select>
          </Field>

          {editing && (
            <div className="space-y-2 pt-2 border-t border-[var(--border)]">
              <p className="text-xs font-medium text-[var(--text-secondary)]">Milestones</p>
              <div className="flex gap-2">
                <Input
                  value={newMilestone}
                  onChange={(e) => setNewMilestone(e.target.value)}
                  placeholder="Add a milestone…"
                />
                <Button variant="secondary" onClick={() => addMilestone(editing)}>Add</Button>
              </div>
            </div>
          )}

          <Field label="Notes">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </Field>
          <Field label="Personal reflection">
            <Textarea value={reflection} onChange={(e) => setReflection(e.target.value)} rows={2} placeholder="What matters most about this goal?" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save goal</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete this goal?"
        description={`"${deleteTarget?.title}" will be permanently removed. You can archive it instead if you want to keep history.`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) {
            deleteGoal.mutate(deleteTarget.id);
            pushToast({ message: 'Goal deleted.' });
          }
        }}
      />
    </div>
  );
};
