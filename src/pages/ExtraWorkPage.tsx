import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Clock,
  ListTodo,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Textarea,
  cn,
} from '../components/ui';
import { useDeleteItem, useToggleTaskSync, useUpsertItem } from '../hooks/useSoleilData';
import { diffDaysISO, formatDisplayDate, getTodayISO, uid } from '../lib/dates';
import { resolveTaskHook } from '../lib/taskLinks';
import { useAppStore } from '../store/useAppStore';
import type { SoleilDatabaseSnapshot, Task, TaskPriority } from '../types/domain';

const EXTRA_CATEGORIES = [
  'Pending Work',
  'Client',
  'Business',
  'Career',
  'Content',
  'Personal',
  'Family',
  'Errand',
  'General',
] as const;

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const isExtraTask = (t: Task) =>
  !t.linkedHabitId && !t.recurrenceRule && !t.recurrenceParentId;

export const ExtraWorkPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const setRoute = useAppStore((s) => s.setRoute);
  const pushToast = useAppStore((s) => s.pushToast);

  const toggleTask = useToggleTaskSync();
  const upsertTask = useUpsertItem('tasks');
  const deleteTask = useDeleteItem('tasks');

  const tz = data.profile.timezone || 'Asia/Kolkata';
  const todayISO = getTodayISO(tz);

  const [tab, setTab] = useState<'pending' | 'today' | 'completed'>('pending');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [quickDate, setQuickDate] = useState(todayISO);
  const [quickBusy, setQuickBusy] = useState(false);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  // Full edit/add modal state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('Pending Work');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(todayISO);
  const [dueTime, setDueTime] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('');
  const [saving, setSaving] = useState(false);

  const extraTasks = useMemo(
    () => data.tasks.filter(isExtraTask),
    [data.tasks],
  );

  const pendingTasks = useMemo(
    () =>
      extraTasks
        .filter((t) => !t.completed)
        .filter((t) => priorityFilter === 'all' || t.priority === priorityFilter)
        .sort((a, b) => {
          const dCmp = a.dueDate.localeCompare(b.dueDate);
          if (dCmp !== 0) return dCmp;
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        }),
    [extraTasks, priorityFilter],
  );

  const overdueTasks = useMemo(
    () => extraTasks.filter((t) => !t.completed && t.dueDate < todayISO),
    [extraTasks, todayISO],
  );

  const todayExtraTasks = useMemo(
    () =>
      extraTasks
        .filter((t) => t.dueDate === todayISO)
        .filter((t) => priorityFilter === 'all' || t.priority === priorityFilter)
        .sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        }),
    [extraTasks, todayISO, priorityFilter],
  );

  const completedTasks = useMemo(
    () =>
      extraTasks
        .filter((t) => t.completed)
        .sort((a, b) => (b.completedAt || b.dueDate).localeCompare(a.completedAt || a.dueDate)),
    [extraTasks],
  );

  const visibleList =
    tab === 'pending' ? pendingTasks : tab === 'today' ? todayExtraTasks : completedTasks;

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean || quickBusy) return;
    setQuickBusy(true);
    try {
      const now = new Date().toISOString();
      await upsertTask.mutateAsync({
        id: uid('task'),
        title: clean,
        description: '',
        category: 'Pending Work',
        priority: quickPriority,
        dueDate: quickDate || todayISO,
        estimatedMinutes: 0,
        completed: false,
        isMit: false,
        isLightRoutine: false,
        sortOrder: data.tasks.length,
        recurrenceRule: null,
        subtasks: [],
        createdAt: now,
        updatedAt: now,
      });
      setQuickTitle('');
      pushToast({ message: 'Added to Extra & Pending Work.', tone: 'success' });
    } finally {
      setQuickBusy(false);
    }
  };

  const openModal = (task?: Task) => {
    setOpenMenuId(null);
    setEditing(task ?? null);
    setTitle(task?.title ?? '');
    setDescription(task?.description ?? '');
    setCategory(task?.category ?? 'Pending Work');
    setPriority(task?.priority ?? 'medium');
    setDueDate(task?.dueDate ?? todayISO);
    setDueTime(task?.dueTime ?? '');
    setEstimatedMinutes(task && task.estimatedMinutes > 0 ? String(task.estimatedMinutes) : '');
    setModalOpen(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await upsertTask.mutateAsync({
        id: editing?.id ?? uid('task'),
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        dueDate: dueDate || todayISO,
        dueTime: dueTime || undefined,
        estimatedMinutes: Math.max(0, Number(estimatedMinutes) || 0),
        completed: editing?.completed ?? false,
        completedAt: editing?.completedAt,
        isMit: editing?.isMit ?? false,
        isLightRoutine: false,
        sortOrder: editing?.sortOrder ?? data.tasks.length,
        recurrenceRule: null,
        subtasks: editing?.subtasks ?? [],
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      });
      setModalOpen(false);
      pushToast({ message: editing ? 'Task updated.' : 'Extra work saved.', tone: 'success' });
    } finally {
      setSaving(false);
    }
  };

  const moveAllOverdueToToday = async () => {
    if (overdueTasks.length === 0) return;
    for (const t of overdueTasks) {
      await upsertTask.mutateAsync({
        ...t,
        dueDate: todayISO,
        carriedFromDate: t.carriedFromDate || t.dueDate,
        updatedAt: new Date().toISOString(),
      });
    }
    pushToast({
      message: `Moved ${overdueTasks.length} overdue item(s) to Today.`,
      tone: 'success',
    });
  };

  const getDueBadge = (task: Task) => {
    if (task.completed) {
      return {
        label: `Done ${task.completedAt ? task.completedAt.slice(0, 10) : task.dueDate}`,
        tone: 'accent' as const,
      };
    }
    const diff = diffDaysISO(task.dueDate, todayISO);
    if (diff < 0) return { label: `Pending ${Math.abs(diff)}d`, tone: 'danger' as const };
    if (diff === 0) return { label: 'Today', tone: 'warm' as const };
    if (diff === 1) return { label: 'Tomorrow', tone: 'neutral' as const };
    return { label: task.dueDate, tone: 'neutral' as const };
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Ad-Hoc & Backlog"
        title="Extra & Pending Work"
        description="A separate calm space for daily extra work and unfinished pending tasks — without cluttering your fixed routine."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {overdueTasks.length > 0 && (
              <Button variant="secondary" size="sm" onClick={() => void moveAllOverdueToToday()}>
                <CalendarPlus className="w-3.5 h-3.5" /> Move overdue to Today ({overdueTasks.length})
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={() => openModal()}>
              <Plus className="w-4 h-4" /> Full entry
            </Button>
          </div>
        }
      />

      {/* Ultra-fast 1-line Quick Add bar */}
      <Card className="p-3 sm:p-4 space-y-2.5">
        <form onSubmit={handleQuickAdd} className="flex items-center gap-2">
          <Input
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Write pending / extra work… e.g. Send invoice to client"
            className="h-10 text-sm"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={quickBusy || !quickTitle.trim()}
            className="h-10 px-4 shrink-0"
          >
            {quickBusy ? '…' : 'Add'}
          </Button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            {(['low', 'medium', 'high', 'urgent'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setQuickPriority(p)}
                className={cn(
                  'px-2.5 py-0.5 rounded-full capitalize border cursor-pointer transition-colors',
                  quickPriority === p
                    ? p === 'urgent'
                      ? 'bg-[var(--danger)] text-white border-transparent'
                      : p === 'high'
                        ? 'bg-[var(--secondary)] text-white border-transparent'
                        : 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                    : 'bg-[var(--surface-2)]/60 border-[var(--border)] text-[var(--text-muted)]',
                )}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <span>Due:</span>
            <input
              type="date"
              value={quickDate}
              onChange={(e) => e.target.value && setQuickDate(e.target.value)}
              className="h-7 px-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)]"
            />
          </div>
        </div>
      </Card>

      {/* Tabs + priority filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tab}
          onChange={(v) => setTab(v as typeof tab)}
          options={[
            { value: 'pending', label: 'Pending', count: extraTasks.filter((t) => !t.completed).length },
            { value: 'today', label: 'Today', count: extraTasks.filter((t) => t.dueDate === todayISO).length },
            { value: 'completed', label: 'Done', count: completedTasks.length },
          ]}
        />
        {tab !== 'completed' && (
          <div className="flex flex-wrap gap-1">
            {(['all', 'urgent', 'high', 'medium', 'low'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={cn(
                  'px-2.5 py-1 rounded-full text-[11px] font-medium capitalize border cursor-pointer transition-colors',
                  priorityFilter === p
                    ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]',
                )}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Task list */}
      {visibleList.length === 0 ? (
        <EmptyState
          icon={<ListTodo className="w-5 h-5" />}
          title={
            tab === 'pending'
              ? 'No pending extra work!'
              : tab === 'today'
                ? 'No extra work scheduled for today'
                : 'No completed extra work yet'
          }
          description={
            tab === 'pending'
              ? 'Add any one-off or pending task above — it stays here until you check it off.'
              : 'Your fixed daily routine stays neatly inside Daily Planner & To-Do.'
          }
          action={
            <Button variant="secondary" size="sm" onClick={() => setRoute('planner')}>
              Open Daily Routine <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {visibleList.map((task) => {
            const due = getDueBadge(task);
            const hook = resolveTaskHook(task);
            const menuOpen = openMenuId === task.id;

            return (
              <Card
                key={task.id}
                className={cn(
                  'px-3 py-2.5 sm:px-4 sm:py-3 flex items-start gap-2.5 relative',
                  task.completed && 'opacity-70',
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleTask.mutate({ taskId: task.id, completed: !task.completed })}
                  className="mt-0.5 p-1 -m-1 shrink-0 cursor-pointer tap-spring"
                  aria-label={task.completed ? 'Mark pending' : 'Mark complete'}
                >
                  {task.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-[var(--accent)] check-pop" />
                  ) : (
                    <Circle className="w-5 h-5 text-[var(--border-strong)] hover:text-[var(--accent)] transition-colors" />
                  )}
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <p
                    className={cn(
                      'text-sm font-medium leading-snug break-words',
                      task.completed && 'line-through text-[var(--text-muted)]',
                    )}
                  >
                    {task.title}
                  </p>
                  {task.description && (
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed break-words">
                      {task.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <Badge tone={due.tone} className="py-0.5 text-[10px]">
                      {due.label}
                    </Badge>
                    {task.priority !== 'medium' && (
                      <Badge
                        tone={task.priority === 'urgent' ? 'danger' : task.priority === 'high' ? 'warm' : 'neutral'}
                        className="py-0.5 text-[10px] capitalize"
                      >
                        {task.priority}
                      </Badge>
                    )}
                    {task.category && task.category !== 'Pending Work' && (
                      <Badge tone="outline" className="py-0.5 text-[10px]">
                        {task.category}
                      </Badge>
                    )}
                    {task.estimatedMinutes > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[var(--text-muted)] tabular-nums">
                        <Clock className="w-2.5 h-2.5" /> {task.estimatedMinutes}m
                      </span>
                    )}
                    {hook && (
                      <button
                        type="button"
                        onClick={() => setRoute(hook.route)}
                        className="inline-flex items-center gap-0.5 text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        {hook.label} <ArrowUpRight className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Compact action menu */}
                <div className="relative shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 -mr-1"
                    onClick={() => setOpenMenuId(menuOpen ? null : task.id)}
                    aria-label="Task actions"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </Button>
                  {menuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setOpenMenuId(null)}
                        aria-hidden="true"
                      />
                      <div className="absolute right-0 top-9 z-20 w-44 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] shadow-xl p-1 space-y-0.5">
                      {!task.completed && task.dueDate !== todayISO && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            upsertTask.mutate({
                              ...task,
                              dueDate: todayISO,
                              carriedFromDate: task.carriedFromDate || task.dueDate,
                            });
                            pushToast({ message: 'Moved to Today.', tone: 'success' });
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left hover:bg-[var(--surface-2)] cursor-pointer"
                        >
                          <CalendarPlus className="w-3.5 h-3.5 text-[var(--accent)]" /> Move to Today
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openModal(task)}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left hover:bg-[var(--surface-2)] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit details
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          deleteTask.mutate(task.id);
                          pushToast({ message: 'Task deleted.' });
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left text-[var(--danger)] hover:bg-[var(--surface-2)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                      </div>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Full Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Extra / Pending Work' : 'Add Extra / Pending Work'}
        subtitle={`Logged separately from your fixed daily routine · ${formatDisplayDate(dueDate)}`}
      >
        <form onSubmit={handleSaveModal} className="space-y-3.5">
          <Field label="Task">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              placeholder="e.g. Follow up on Krishna Library payment"
            />
          </Field>
          <Field label="Notes (optional)">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Any details or next step…"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Due date">
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
            </Field>
            <Field label="Time (optional)">
              <Input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Field label="Priority">
              <Select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </Field>
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {EXTRA_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Minutes (opt.)">
              <Input
                type="number"
                min="0"
                max="1440"
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                placeholder="e.g. 30"
              />
            </Field>
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving} className="w-full sm:w-auto">
              {saving ? 'Saving…' : editing ? 'Update' : 'Save task'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
