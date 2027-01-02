import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightCircle,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Feather,
  GripVertical,
  Moon,
  MoreVertical,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Star,
  Timer,
  Trash2,
} from 'lucide-react';
import { AccomplishmentsSection } from '../components/daily/AccomplishmentsSection';
import { CloseMyDayModal } from '../components/daily/CloseMyDayModal';
import { TaskHistoryCalendar } from '../components/planner/TaskHistoryCalendar';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  Tabs,
  cn,
} from '../components/ui';
import { useDeleteItem, useToggleTaskSync, useUpsertItem } from '../hooks/useSoleilData';
import { addDaysISO, formatDisplayDate, getTodayISO, uid } from '../lib/dates';
import {
  TASK_HOOK_OPTIONS,
  encodeTaskHook,
  getTaskExplicitHook,
  resolveTaskHook,
  stripTaskHook,
} from '../lib/taskLinks';
import { useAppStore } from '../store/useAppStore';
import type { PageRoute, RecurrenceRule, SoleilDatabaseSnapshot, Task, TaskPriority } from '../types/domain';

export const PlannerPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const setRoute = useAppStore((s) => s.setRoute);
  const upsertTask = useUpsertItem('tasks');
  const deleteTask = useDeleteItem('tasks');
  const toggleTask = useToggleTaskSync();

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const tomorrowISO = addDaysISO(todayISO, 1);

  const [view, setView] = useState<'today' | 'tomorrow' | 'week' | 'calendar' | 'history'>('today');
  const [catFilter, setCatFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'mit' | TaskPriority>('all');
  const [lightModeOnly, setLightModeOnly] = useState(false);
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [addOpen, setAddOpen] = useState(false);
  const [closeDayOpen, setCloseDayOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [menuTaskId, setMenuTaskId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  // Focus / Pomodoro state
  const [focusTask, setFocusTask] = useState<Task | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Task form
  const [title, setTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [category, setCategory] = useState('Career');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(todayISO);
  const [dueTime, setDueTime] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('');
  const [recurrence, setRecurrence] = useState<RecurrenceRule>(null);
  const [taskHook, setTaskHook] = useState<PageRoute | ''>('');
  const [isLightRoutine, setIsLightRoutine] = useState(false);
  const [isMit, setIsMit] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          pushToast({ message: 'Focus session complete. Take a quiet breath.', tone: 'success' });
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, pushToast]);

  const activeDate = view === 'tomorrow' ? tomorrowISO : view === 'calendar' ? selectedDate : todayISO;

  // Tasks scoped to the active date/view (deduplicating any repeated daily routine copies on the same day)
  const viewScopedTasks = useMemo(() => {
    const base = data.tasks.filter((t) => !(lightModeOnly && !(t.isLightRoutine || t.isMit)));
    if (view === 'history') {
      return [...base].filter((t) => t.completed).sort((a, b) => (b.completedAt ?? b.dueDate).localeCompare(a.completedAt ?? a.dueDate)).slice(0, 60);
    }
    const dedupeDay = (list: Task[]) => {
      const seen = new Map<string, Task>();
      for (const t of list) {
        const isRoutine = Boolean(t.recurrenceRule || t.recurrenceParentId || t.linkedHabitId);
        if (!isRoutine) {
          seen.set(`id:${t.id}`, t);
          continue;
        }
        const key = `r:${t.dueDate}|${t.title.trim().toLowerCase()}`;
        const prev = seen.get(key);
        if (!prev) {
          seen.set(key, t);
        } else if (t.completed && !prev.completed) {
          seen.set(key, t);
        } else if (t.completed === prev.completed && !t.carriedFromDate && prev.carriedFromDate) {
          seen.set(key, t);
        }
      }
      return Array.from(seen.values());
    };
    if (view === 'week') {
      const end = addDaysISO(todayISO, 6);
      return dedupeDay(
        [...base].filter((t) => t.dueDate >= todayISO && t.dueDate <= end),
      ).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.sortOrder - b.sortOrder);
    }
    return dedupeDay([...base].filter((t) => t.dueDate === activeDate)).sort((a, b) => a.sortOrder - b.sortOrder);
  }, [data.tasks, view, activeDate, todayISO, lightModeOnly]);

  const categories = useMemo(
    () => ['All', 'Priority', ...Array.from(new Set(viewScopedTasks.map((t) => t.category)))],
    [viewScopedTasks],
  );

  const isPriorityTask = (t: Task) => t.isMit || t.priority === 'urgent' || t.priority === 'high';

  const priorityCounts = useMemo(() => {
    return {
      all: viewScopedTasks.length,
      mit: viewScopedTasks.filter((t) => t.isMit).length,
      urgent: viewScopedTasks.filter((t) => t.priority === 'urgent').length,
      high: viewScopedTasks.filter((t) => t.priority === 'high').length,
      medium: viewScopedTasks.filter((t) => t.priority === 'medium').length,
      low: viewScopedTasks.filter((t) => t.priority === 'low').length,
    };
  }, [viewScopedTasks]);

  const getCategoryCount = (c: string) => {
    if (c === 'All') return viewScopedTasks.length;
    if (c === 'Priority') return viewScopedTasks.filter(isPriorityTask).length;
    return viewScopedTasks.filter((t) => t.category === c).length;
  };

  const visibleTasks = useMemo(() => {
    return viewScopedTasks.filter((t) => {
      if (catFilter === 'Priority' && !isPriorityTask(t)) return false;
      if (catFilter !== 'All' && catFilter !== 'Priority' && t.category !== catFilter) return false;
      if (priorityFilter === 'mit' && !t.isMit) return false;
      if (priorityFilter !== 'all' && priorityFilter !== 'mit' && t.priority !== priorityFilter) return false;
      return true;
    });
  }, [viewScopedTasks, catFilter, priorityFilter]);

  const priorityTasks = useMemo(() => visibleTasks.filter(isPriorityTask), [visibleTasks]);
  const regularTasks = useMemo(() => visibleTasks.filter((t) => !isPriorityTask(t)), [visibleTasks]);

  // Only carry forward ONE-OFF unfinished tasks — NEVER repeat daily/recurring routine tasks or tasks already scheduled today!
  const unfinishedYesterday = useMemo(() => {
    const todayTitles = new Set(
      data.tasks
        .filter((t) => t.dueDate === todayISO)
        .map((t) => t.title.trim().toLowerCase()),
    );
    return data.tasks.filter(
      (t) =>
        t.dueDate < todayISO &&
        !t.completed &&
        !t.recurrenceRule &&
        !t.recurrenceParentId &&
        !t.linkedHabitId &&
        !todayTitles.has(t.title.trim().toLowerCase()),
    );
  }, [data.tasks, todayISO]);

  const completedCount = visibleTasks.filter((t) => t.completed).length;
  const pct = visibleTasks.length > 0 ? Math.round((completedCount / visibleTasks.length) * 100) : 0;

  const openCreateTask = () => {
    setEditingTask(null);
    setTitle('');
    setTaskNotes('');
    setCategory('Career');
    setPriority('medium');
    setDueDate(activeDate);
    setDueTime('');
    setEstimatedMinutes('');
    setRecurrence(null);
    setTaskHook('');
    setIsLightRoutine(false);
    setIsMit(false);
    setAddOpen(true);
  };

  const openEditTask = (t: Task) => {
    setEditingTask(t);
    setTitle(t.title);
    setTaskNotes(stripTaskHook(t.description));
    setCategory(t.category);
    setPriority(t.priority);
    setDueDate(t.dueDate);
    setDueTime(t.dueTime ?? '');
    setEstimatedMinutes(t.estimatedMinutes > 0 ? String(t.estimatedMinutes) : '');
    setRecurrence(t.recurrenceRule);
    setTaskHook(getTaskExplicitHook(t.description) ?? '');
    setIsLightRoutine(t.isLightRoutine);
    setIsMit(t.isMit);
    setAddOpen(true);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    await upsertTask.mutateAsync({
      id: editingTask?.id ?? uid('task'),
      title: title.trim(),
      description: encodeTaskHook(taskNotes.trim(), taskHook),
      category,
      priority,
      dueDate,
      dueTime: dueTime || undefined,
      estimatedMinutes: Math.max(0, Number(estimatedMinutes) || 0),
      completed: editingTask?.completed ?? false,
      completedAt: editingTask?.completedAt,
      isMit,
      isLightRoutine,
      sortOrder: editingTask?.sortOrder ?? visibleTasks.length + 1,
      recurrenceRule: recurrence,
      recurrenceParentId: editingTask?.recurrenceParentId,
      recurrenceInstanceDate: editingTask?.recurrenceInstanceDate,
      subtasks: editingTask?.subtasks ?? [],
      linkedHabitId: editingTask?.linkedHabitId,
      createdAt: editingTask?.createdAt ?? now,
      updatedAt: now,
    });
    setEditingTask(null);
    setTitle('');
    setTaskNotes('');
    setDueTime('');
    setTaskHook('');
    setAddOpen(false);
    pushToast({ message: editingTask ? 'Task & hook updated.' : 'Task added.', tone: 'success' });
  };

  const carryForwardAll = async () => {
    for (const t of unfinishedYesterday) {
      await upsertTask.mutateAsync({
        ...t,
        carriedFromDate: t.dueDate,
        dueDate: todayISO,
      });
    }
    pushToast({ message: `Carried forward ${unfinishedYesterday.length} task(s) to today.`, tone: 'success' });
  };

  const handleDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const ordered = [...visibleTasks];
    const fromIdx = ordered.findIndex((t) => t.id === dragId);
    const toIdx = ordered.findIndex((t) => t.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    setDragId(null);
    for (let i = 0; i < ordered.length; i++) {
      await upsertTask.mutateAsync({ ...ordered[i], sortOrder: i });
    }
  };

  const formatTimer = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Daily Rhythm"
        title="Daily Planner & To-Do"
        description={
          view === 'today' || view === 'tomorrow'
            ? `${formatDisplayDate(activeDate)} · ${completedCount}/${visibleTasks.length} completed (${pct}%)`
            : 'Plan gently, protect your focus, and carry forward without guilt.'
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCloseDayOpen(true)}
            >
              <Moon className="w-3.5 h-3.5 text-[var(--secondary)]" />
              Close My Day
            </Button>
            <Button
              variant={lightModeOnly ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setLightModeOnly((v) => !v)}
              title="Show only essential light routine for busy or difficult days"
            >
              <Feather className="w-3.5 h-3.5" />
              {lightModeOnly ? 'Light On' : 'Light Day'}
            </Button>
            <Button variant="primary" size="sm" onClick={openCreateTask}>
              <Plus className="w-4 h-4" />
              Add task
            </Button>
          </>
        }
      />

      {view === 'today' && unfinishedYesterday.length > 0 && (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3 bg-[var(--secondary-soft)]/50 border-[var(--secondary)]/30">
          <p className="text-xs text-[var(--text-secondary)]">
            You have <strong className="text-[var(--text)]">{unfinishedYesterday.length}</strong> unfinished task(s) from earlier days.
          </p>
          <Button variant="secondary" size="sm" onClick={carryForwardAll}>
            <ArrowRightCircle className="w-3.5 h-3.5" /> Carry forward to today
          </Button>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={view}
          onChange={(v) => setView(v as typeof view)}
          options={[
            { value: 'today', label: 'Today' },
            { value: 'tomorrow', label: 'Tomorrow' },
            { value: 'week', label: '7-Day Week' },
            { value: 'calendar', label: 'Pick Date' },
            { value: 'history', label: 'History' },
          ]}
        />
        {view === 'calendar' && (
          <Input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="w-auto h-9" />
        )}
      </div>

      {view !== 'history' && visibleTasks.length > 0 && <ProgressBar value={pct} />}

      {/* Category & Priority filter pills with live counts */}
      {view !== 'history' && (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => {
            const count = getCategoryCount(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors inline-flex items-center gap-1.5 tabular-nums',
                  catFilter === c
                    ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                    : 'glass-panel text-[var(--text-secondary)] hover:text-[var(--text)]',
                )}
              >
                <span>{c === 'Priority' ? '★ Priority' : c}</span>
                <span className={cn('text-[10px] px-1.5 rounded-full', catFilter === c ? 'bg-white/20' : 'bg-[var(--surface-2)] text-[var(--text-muted)]')}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dedicated Priority Level Filter Bar with counts */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">Priority:</span>
          {([
            { id: 'all', label: 'All', count: priorityCounts.all },
            { id: 'mit', label: '★ MIT', count: priorityCounts.mit },
            { id: 'urgent', label: 'Urgent', count: priorityCounts.urgent },
            { id: 'high', label: 'High', count: priorityCounts.high },
            { id: 'medium', label: 'Medium', count: priorityCounts.medium },
            { id: 'low', label: 'Low', count: priorityCounts.low },
          ] as Array<{ id: 'all' | 'mit' | TaskPriority; label: string; count: number }>).map((pf) => (
            <button
              key={pf.id}
              type="button"
              onClick={() => setPriorityFilter(pf.id)}
              className={cn(
                'px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors inline-flex items-center gap-1 tabular-nums',
                priorityFilter === pf.id
                  ? pf.id === 'urgent'
                    ? 'bg-[var(--danger)] text-white border-transparent'
                    : pf.id === 'high' || pf.id === 'mit'
                      ? 'bg-[var(--secondary)] text-white border-transparent'
                      : 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                  : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)]',
              )}
            >
              <span>{pf.label}</span>
              <span className="opacity-80">{pf.count}</span>
            </button>
          ))}
        </div>
      </div>
      )}

      {view === 'history' ? (
        <TaskHistoryCalendar data={data} todayISO={todayISO} />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-5 h-5" />}
          title="A clear slate"
          description="Add tasks for today or toggle off filters to view your full routine."
          action={<Button variant="primary" onClick={openCreateTask}><Plus className="w-4 h-4" /> Add task</Button>}
        />
      ) : (
        (() => {
          const renderTaskCard = (task: Task, highlighted = false) => {
            const isExpanded = expandedTaskId === task.id;
            const isMenuOpen = menuTaskId === task.id;
            const hook = resolveTaskHook(task);
            const cleanDesc = stripTaskHook(task.description);
            const showDuration =
              task.estimatedMinutes > 0 &&
              !/content creation|approach potential clients|family time|read a book/i.test(task.title);
            const durationText =
              task.estimatedMinutes >= 60 && task.estimatedMinutes % 60 === 0
                ? `${task.estimatedMinutes / 60}h`
                : `${task.estimatedMinutes}m`;

            return (
              <Card
                key={task.id}
                className={cn(
                  'px-3 py-2.5 sm:p-3.5 transition-opacity relative',
                  highlighted && !task.completed && 'border-[var(--secondary)]/45 bg-[var(--secondary-soft)]/25',
                  task.completed && 'opacity-70',
                  dragId === task.id && 'opacity-40',
                )}
              >
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div
                    draggable={view === 'today' || view === 'tomorrow'}
                    onDragStart={() => setDragId(task.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(task.id)}
                    className="text-[var(--text-muted)] cursor-grab hidden sm:block shrink-0"
                    aria-label="Drag to reorder"
                  >
                    <GripVertical className="w-4 h-4" />
                  </div>

                  {/* Generous easy-to-tap checkbox on mobile */}
                  <button
                    type="button"
                    onClick={() => toggleTask.mutate({ taskId: task.id, completed: !task.completed })}
                    className="shrink-0 p-1 -m-1 cursor-pointer tap-spring"
                    aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5 sm:w-[22px] sm:h-[22px] text-[var(--accent)] check-pop" />
                    ) : (
                      <Circle className="w-5 h-5 sm:w-[22px] sm:h-[22px] text-[var(--border-strong)] hover:text-[var(--accent)] transition-colors" />
                    )}
                  </button>

                  {/* Compact tappable title row — expands details on click */}
                  <button
                    type="button"
                    onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'text-[13.5px] sm:text-sm font-medium leading-snug',
                          task.completed && 'line-through text-[var(--text-muted)]',
                        )}
                      >
                        {task.title}
                      </span>
                      {task.isMit && <Badge tone="warm"><Star className="w-2.5 h-2.5 fill-current" /> MIT</Badge>}
                      {!task.isMit && task.priority === 'urgent' && <Badge tone="danger">Urgent</Badge>}
                      {!task.isMit && task.priority === 'high' && <Badge tone="warm">High</Badge>}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[var(--text-muted)] truncate">
                      <span>{task.category}</span>
                      {showDuration && (
                        <span className="inline-flex items-center gap-0.5 tabular-nums">
                          · <Clock className="w-2.5 h-2.5" /> {durationText}
                        </span>
                      )}
                      {task.dueTime && <span className="tabular-nums">· {task.dueTime}</span>}
                      {view === 'week' && <span className="tabular-nums">· {task.dueDate}</span>}
                    </div>
                  </button>

                  {/* Quick Hook icon + Three-dot action menu (clean on mobile!) */}
                  <div className="flex items-center gap-0.5 shrink-0 relative">
                    {hook && (
                      <button
                        type="button"
                        onClick={() => setRoute(hook.route)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] sm:text-[11px] font-semibold hover:opacity-85 cursor-pointer tap-spring"
                        title={`Open ${hook.label}`}
                      >
                        <ExternalLink className="w-2.5 h-2.5" />
                        <span className="hidden sm:inline">{hook.label}</span>
                      </button>
                    )}

                    {/* Desktop inline quick star & timer */}
                    <div className="hidden md:flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        title={task.isMit ? 'Remove from MIT' : 'Mark as MIT'}
                        onClick={() => {
                          void upsertTask.mutateAsync({ ...task, isMit: !task.isMit });
                          pushToast({ message: task.isMit ? 'Moved to regular tasks.' : 'Pinned to Priority Focus.' });
                        }}
                      >
                        <Star className={cn('w-3.5 h-3.5', task.isMit ? 'text-[var(--secondary)] fill-current' : 'text-[var(--text-muted)]')} />
                      </Button>
                      {!task.completed && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title="Focus mode / Pomodoro"
                          onClick={() => {
                            setFocusTask(task);
                            setSecondsLeft(Math.min(60, task.estimatedMinutes || 25) * 60);
                            setTimerRunning(false);
                          }}
                        >
                          <Timer className="w-3.5 h-3.5 text-[var(--accent)]" />
                        </Button>
                      )}
                    </div>

                    {/* Three-dot secondary actions menu */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label="More actions"
                      onClick={() => setMenuTaskId(isMenuOpen ? null : task.id)}
                    >
                      <MoreVertical className="w-4 h-4 text-[var(--text-muted)]" />
                    </Button>

                    {isMenuOpen && (
                      <>
                        <div className="fixed inset-0 z-20" onClick={() => setMenuTaskId(null)} />
                        <div className="absolute right-0 top-9 z-30 w-44 rounded-2xl bg-[var(--surface-solid)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)] p-1.5 space-y-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuTaskId(null);
                              void upsertTask.mutateAsync({ ...task, isMit: !task.isMit });
                              pushToast({ message: task.isMit ? 'Unpinned MIT.' : 'Pinned to Priority Focus!' });
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[var(--surface-2)] text-left cursor-pointer"
                          >
                            <Star className={cn('w-3.5 h-3.5', task.isMit && 'text-[var(--secondary)] fill-current')} />
                            {task.isMit ? 'Unpin Priority' : 'Pin to Priority'}
                          </button>
                          {!task.completed && (
                            <button
                              type="button"
                              onClick={() => {
                                setMenuTaskId(null);
                                setFocusTask(task);
                                setSecondsLeft(Math.min(60, task.estimatedMinutes || 25) * 60);
                                setTimerRunning(false);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[var(--surface-2)] text-left cursor-pointer"
                            >
                              <Timer className="w-3.5 h-3.5 text-[var(--accent)]" /> Focus Timer
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setMenuTaskId(null);
                              openEditTask(task);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[var(--surface-2)] text-left cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit / Change Hook
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuTaskId(null);
                              upsertTask.mutate({ ...task, dueDate: tomorrowISO });
                              pushToast({ message: 'Moved gently to tomorrow.' });
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[var(--surface-2)] text-left cursor-pointer"
                          >
                            <ArrowRightCircle className="w-3.5 h-3.5" /> Move to Tomorrow
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuTaskId(null);
                              deleteTask.mutate(task.id);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[var(--danger-soft)] text-[var(--danger)] text-left cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete Task
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Expandable task details */}
                {isExpanded && (
                  <div className="mt-2.5 pt-2.5 border-t border-[var(--border-subtle)] pl-8 space-y-2 text-xs text-[var(--text-secondary)]">
                    <div className="flex flex-wrap gap-1.5">
                      {task.linkedHabitId && <Badge tone="accent">Linked habit</Badge>}
                      {task.recurrenceRule && <Badge tone="outline">{task.recurrenceRule}</Badge>}
                      {task.isLightRoutine && <Badge tone="neutral">Light routine</Badge>}
                      <Badge tone="neutral">Priority: {task.priority}</Badge>
                    </div>
                    {cleanDesc && <p className="leading-relaxed">{cleanDesc}</p>}
                    {hook && (
                      <Button variant="outline" size="sm" onClick={() => setRoute(hook.route)}>
                        <ExternalLink className="w-3 h-3" /> Open {hook.label}
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            );
          };

          if (priorityTasks.length === 0) {
            return <div className="space-y-2.5">{visibleTasks.map((t) => renderTaskCard(t))}</div>;
          }

          return (
            <div className="space-y-6">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--secondary)] flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 fill-current" /> Priority Focus ({priorityTasks.length})
                  </p>
                  <span className="text-[11px] text-[var(--text-muted)]">MIT · High · Urgent</span>
                </div>
                {priorityTasks.map((t) => renderTaskCard(t, true))}
              </div>

              {regularTasks.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] px-1">
                    Daily Routine &amp; Other Tasks ({regularTasks.length})
                  </p>
                  {regularTasks.map((t) => renderTaskCard(t, false))}
                </div>
              )}
            </div>
          );
        })()
      )}

      {/* Dedicated "What I Did Today" Unplanned Accomplishments Section */}
      {view !== 'history' && view !== 'week' && (
        <div className="pt-4 border-t border-[var(--border-subtle)]">
          <AccomplishmentsSection data={data} activeDate={activeDate} />
        </div>
      )}

      <CloseMyDayModal
        open={closeDayOpen}
        onClose={() => setCloseDayOpen(false)}
        data={data}
        defaultDate={activeDate}
      />

      {/* Focus / Pomodoro Modal */}
      <Modal
        open={Boolean(focusTask)}
        onClose={() => { setTimerRunning(false); setFocusTask(null); }}
        title="Focus Mode"
        subtitle={focusTask?.title}
        width="sm"
      >
        <div className="text-center py-6 space-y-6">
          <p className="font-editorial text-6xl tabular-nums text-[var(--text)] tracking-tight">
            {formatTimer(secondsLeft)}
          </p>
          <div className="flex justify-center gap-2">
            <Button variant="primary" size="lg" onClick={() => setTimerRunning((r) => !r)}>
              {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {timerRunning ? 'Pause' : 'Start focus'}
            </Button>
            <Button variant="secondary" size="lg" onClick={() => { setTimerRunning(false); setSecondsLeft(25 * 60); }}>
              <RotateCcw className="w-4 h-4" /> 25m
            </Button>
          </div>
          {focusTask && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                toggleTask.mutate({ taskId: focusTask.id, completed: true });
                setTimerRunning(false);
                setFocusTask(null);
              }}
            >
              <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" /> Mark task completed
            </Button>
          )}
        </div>
      </Modal>

      {/* Add / Edit Task Modal */}
      <Modal
        open={addOpen}
        onClose={() => { setAddOpen(false); setEditingTask(null); }}
        title={editingTask ? 'Edit Task & Hook' : 'Add Task'}
        width="md"
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <Field label="Task title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus placeholder="e.g. Ship landing page section" />
          </Field>
          <Field label="Notes (optional)">
            <Input value={taskNotes} onChange={(e) => setTaskNotes(e.target.value)} placeholder="Quick context or checklist note" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {['Career', 'Education', 'Health', 'Brand', 'Communication', 'Family', 'Mindset', 'General'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Date">
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
            <Field label="Time (opt)">
              <Input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
            </Field>
            <Field label="Minutes (opt)">
              <Input type="number" min="0" value={estimatedMinutes} onChange={(e) => setEstimatedMinutes(e.target.value)} placeholder="Flexible" />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Repeat">
              <Select value={recurrence ?? ''} onChange={(e) => setRecurrence((e.target.value || null) as RecurrenceRule)}>
                <option value="">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </Select>
            </Field>
            <Field label="Redirect hook (optional)">
              <Select value={taskHook} onChange={(e) => setTaskHook(e.target.value as PageRoute | '')}>
                <option value="">Auto-detect from title</option>
                {TASK_HOOK_OPTIONS.map((opt) => (
                  <option key={opt.route} value={opt.route}>{opt.label}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex flex-wrap gap-5 pt-1 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isMit} onChange={(e) => setIsMit(e.target.checked)} className="accent-[var(--accent)]" />
              Most Important Task (MIT)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isLightRoutine} onChange={(e) => setIsLightRoutine(e.target.checked)} className="accent-[var(--accent)]" />
              Include in Light Day routine
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
