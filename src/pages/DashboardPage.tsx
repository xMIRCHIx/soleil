import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Feather,
  Heart,
  IndianRupee,
  Moon,
  Palette,
  Scale,
  SlidersHorizontal,
  StickyNote,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ContributionHeatmap } from '../components/charts/ContributionHeatmap';
import { ProgressRing } from '../components/charts/ProgressRing';
import { AccomplishmentsSection } from '../components/daily/AccomplishmentsSection';
import { CloseMyDayModal } from '../components/daily/CloseMyDayModal';
import { TimeBoundTargetsCard } from '../components/goals/TimeBoundTargetsCard';
import { Badge, Button, Card, Modal, ProgressBar, cn } from '../components/ui';
import {
  useToggleTaskSync,
  useUpdateProfile,
  useUpsertItem,
} from '../hooks/useSoleilData';
import {
  calculateAnnualHeatmap,
  calculateFinanceSummary,
  getBookStats,
} from '../lib/analytics';
import {
  addDaysISO,
  formatDisplayDate,
  formatLiveClock,
  getGreeting,
  getTodayISO,
  getYearProgress,
  uid,
} from '../lib/dates';
import { formatINR } from '../lib/money';
import { DEFAULT_DASHBOARD_WIDGETS, MOTIVATIONAL_QUOTES } from '../lib/seed';
import { resolveTaskHook } from '../lib/taskLinks';
import { useAppStore } from '../store/useAppStore';
import { MOOD_OPTIONS, type DashboardWidgetConfig, type MoodOption, type SoleilDatabaseSnapshot } from '../types/domain';

const LiveClock: React.FC<{ timezone: string }> = React.memo(({ timezone }) => {
  const [clock, setClock] = useState(() => formatLiveClock(timezone, new Date()));
  useEffect(() => {
    const id = window.setInterval(() => setClock(formatLiveClock(timezone, new Date())), 1000);
    return () => window.clearInterval(id);
  }, [timezone]);
  return <span className="font-medium text-[var(--text-secondary)]">{clock}</span>;
});
LiveClock.displayName = 'LiveClock';

export const DashboardPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const setRoute = useAppStore((s) => s.setRoute);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);
  const setThemeStudioOpen = useAppStore((s) => s.setThemeStudioOpen);
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const activeYear = useAppStore((s) => s.activeYear);
  const pushToast = useAppStore((s) => s.pushToast);

  const toggleTask = useToggleTaskSync();
  const upsertMood = useUpsertItem('moodLogs');
  const updateProfile = useUpdateProfile();

  const tz = data.profile.timezone || 'Asia/Kolkata';
  const [customizing, setCustomizing] = useState(false);
  const [closeDayOpen, setCloseDayOpen] = useState(false);

  // Only recalculate date/greeting once per minute — NOT every second!
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const todayISO = getTodayISO(tz, now);
  const yearPlan = useMemo(
    () =>
      data.yearPlans.find((y) => y.year === activeYear) ??
      data.yearPlans[0] ?? {
        year: activeYear,
        incomeTargetPaise: 50000000,
        booksTarget: 12,
        videosTarget: 52,
        clientsTarget: 10,
      },
    [data.yearPlans, activeYear],
  );

  const yearProg = getYearProgress(activeYear, todayISO);
  const greeting = getGreeting(tz, now);

  const quote = MOTIVATIONAL_QUOTES[yearProg.dayOfYear % MOTIVATIONAL_QUOTES.length];

  const todayTasks = useMemo(
    () => data.tasks.filter((t) => t.dueDate === todayISO).sort((a, b) => a.sortOrder - b.sortOrder),
    [data.tasks, todayISO],
  );
  const completedTasksCount = todayTasks.filter((t) => t.completed).length;
  const taskCompletionPct = todayTasks.length > 0 ? Math.round((completedTasksCount / todayTasks.length) * 100) : 0;
  const mitTask = todayTasks.find((t) => t.isMit) ?? todayTasks.find((t) => !t.completed) ?? todayTasks[0];

  const todayHabits = useMemo(() => {
    const active = data.habits.filter((h) => !h.archived);
    const done = active.filter((h) =>
      data.habitLogs.some((l) => l.habitId === h.id && l.logDate === todayISO && l.status === 'completed'),
    ).length;
    return {
      total: active.length,
      done,
      pct: active.length > 0 ? Math.round((done / active.length) * 100) : 0,
    };
  }, [data.habits, data.habitLogs, todayISO]);

  const finance = useMemo(
    () => calculateFinanceSummary(data.transactions, data.receivables, data.accounts, yearPlan, todayISO),
    [data.transactions, data.receivables, data.accounts, yearPlan, todayISO],
  );

  const bookStats = useMemo(() => getBookStats(data.books), [data.books]);
  const currentBook = bookStats.reading[0];

  const latestWeight = useMemo(() => {
    const withWeight = [...data.healthLogs]
      .filter((h) => h.weightKg && h.weightKg > 0)
      .sort((a, b) => b.logDate.localeCompare(a.logDate));
    return withWeight[0]?.weightKg;
  }, [data.healthLogs]);

  const todayMood = data.moodLogs.find((m) => m.logDate === todayISO);

  const recentDiary = useMemo(
    () =>
      [...data.diaryEntries]
        .filter((e) => e.category !== 'Notion Note')
        .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
        .slice(0, 3),
    [data.diaryEntries],
  );

  const heatmapCells = useMemo(
    () => calculateAnnualHeatmap(activeYear, data.tasks, data.habitLogs, data.diaryEntries, data.healthLogs),
    [activeYear, data.tasks, data.habitLogs, data.diaryEntries, data.healthLogs],
  );

  const weeklyChart = useMemo(() => {
    const rows = [];
    for (let i = 6; i >= 0; i--) {
      const date = addDaysISO(todayISO, -i);
      const t = data.tasks.filter((x) => x.dueDate === date && x.completed).length;
      const h = data.habitLogs.filter((x) => x.logDate === date && x.status === 'completed').length;
      rows.push({
        day: new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short' }),
        tasks: t,
        habits: h,
      });
    }
    return rows;
  }, [data.tasks, data.habitLogs, todayISO]);

  const upcomingDeadlines = useMemo(() => {
    const items: Array<{ id: string; title: string; date: string; kind: string }> = [];
    data.goals
      .filter((g) => g.status === 'active' && g.deadline && g.deadline >= todayISO)
      .forEach((g) => items.push({ id: g.id, title: g.title, date: g.deadline!, kind: 'Goal' }));
    data.clients
      .filter((c) => c.projectDeadline && c.projectDeadline >= todayISO)
      .forEach((c) => items.push({ id: c.id, title: `${c.name} — project`, date: c.projectDeadline!, kind: 'Client' }));
    data.receivables
      .filter((r) => (r.status === 'pending' || r.status === 'partial') && r.expectedDate && r.expectedDate >= todayISO)
      .forEach((r) => items.push({ id: r.id, title: `Payment: ${r.label}`, date: r.expectedDate!, kind: 'Finance' }));
    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [data.goals, data.clients, data.receivables, todayISO]);

  const recentAchievements = useMemo(() => {
    const goalsDone = data.goals
      .filter((g) => g.status === 'completed')
      .map((g) => ({ id: g.id, title: g.title, date: g.completedAt?.slice(0, 10) ?? todayISO, kind: 'Goal achieved' }));
    const booksDone = data.books
      .filter((b) => b.status === 'Completed')
      .map((b) => ({ id: b.id, title: b.title, date: b.finishDate ?? todayISO, kind: 'Book finished' }));
    return [...goalsDone, ...booksDone].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  }, [data.goals, data.books, todayISO]);

  const upcomingEvents = useMemo(() => {
    const events: Array<{ id: string; title: string; date: string }> = [];
    data.futureLetters.forEach((l) =>
      events.push({ id: l.id, title: `Open letter: ${l.title}`, date: l.openAt.slice(0, 10) }),
    );
    data.dreams
      .filter((d) => !d.achievedDate && d.targetDate && d.targetDate >= todayISO)
      .forEach((d) => events.push({ id: d.id, title: d.title, date: d.targetDate! }));
    return events.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  }, [data.futureLetters, data.dreams, todayISO]);

  const widgets: DashboardWidgetConfig[] = useMemo(() => {
    const configured = data.profile.dashboardLayout?.length
      ? data.profile.dashboardLayout
      : DEFAULT_DASHBOARD_WIDGETS;
    return [...configured].sort((a, b) => a.order - b.order);
  }, [data.profile.dashboardLayout]);

  const moveWidget = async (idx: number, dir: -1 | 1) => {
    const copy = [...widgets];
    const target = idx + dir;
    if (target < 0 || target >= copy.length) return;
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    const normalized = copy.map((w, i) => ({ ...w, order: i }));
    await updateProfile.mutateAsync({ dashboardLayout: normalized });
  };

  const toggleWidget = async (id: string) => {
    const next = widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
    await updateProfile.mutateAsync({ dashboardLayout: next });
  };

  const handleQuickMood = async (mood: MoodOption) => {
    const nowIso = new Date().toISOString();
    await upsertMood.mutateAsync({
      id: todayMood?.id ?? uid('mood'),
      logDate: todayISO,
      mood,
      intensity: todayMood?.intensity ?? 6,
      stressLevel: todayMood?.stressLevel ?? 4,
      energyLevel: todayMood?.energyLevel ?? 6,
      gratitude: todayMood?.gratitude ?? '',
      whatHelped: todayMood?.whatHelped ?? '',
      notes: todayMood?.notes ?? '',
      createdAt: todayMood?.createdAt ?? nowIso,
      updatedAt: nowIso,
    });
    pushToast({ message: `Checked in: ${mood}.`, tone: 'success' });
  };

  const renderWidget = (w: DashboardWidgetConfig) => {
    if (!w.visible) return null;

    if (w.id === 'focus') {
      return (
        <div key={w.id} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[var(--secondary)]">
                  Most Important Task
                </p>
                {mitTask ? (
                  <button
                    type="button"
                    onClick={() => toggleTask.mutate({ taskId: mitTask.id, completed: !mitTask.completed })}
                    className="mt-2 flex items-start gap-3 text-left group cursor-pointer"
                  >
                    {mitTask.completed ? (
                      <CheckCircle2 className="w-6 h-6 text-[var(--accent)] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-6 h-6 text-[var(--border-strong)] group-hover:text-[var(--accent)] shrink-0 mt-0.5 transition-colors" />
                    )}
                    <span
                      className={cn(
                        'font-editorial text-2xl font-medium leading-snug',
                        mitTask.completed && 'line-through text-[var(--text-muted)]',
                      )}
                    >
                      {mitTask.title}
                    </span>
                  </button>
                ) : (
                  <p className="mt-2 text-sm text-[var(--text-muted)]">No tasks scheduled for today yet.</p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {mitTask && (() => {
                  const hook = resolveTaskHook(mitTask);
                  if (!hook) return null;
                  return (
                    <Button variant="primary" size="sm" onClick={() => setRoute(hook.route)}>
                      Open {hook.label} <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  );
                })()}
                <Button variant="ghost" size="sm" onClick={() => setRoute('planner')}>
                  Planner <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <p className="font-editorial italic text-sm text-[var(--text-secondary)] border-t border-[var(--border)] pt-4 leading-relaxed">
              “{quote}”
            </p>
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <Heart className="w-3.5 h-3.5 text-[var(--secondary)]" />
                <span>Today’s mood</span>
              </div>
              {todayMood && <Badge tone="accent">{todayMood.mood}</Badge>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_OPTIONS.slice(0, 8).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleQuickMood(m)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer',
                    todayMood?.mood === m
                      ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                      : 'bg-[var(--surface-2)]/60 text-[var(--text-secondary)] border-transparent hover:border-[var(--border-strong)]',
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRoute('mood')}
              className="text-xs text-[var(--accent)] hover:underline cursor-pointer"
            >
              Open gentle check-in →
            </button>
          </Card>
        </div>
      );
    }

    if (w.id === 'stats') {
      return (
        <div key={w.id} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 flex items-center gap-4" onClick={() => setRoute('planner')}>
            <ProgressRing value={taskCompletionPct} size={74} strokeWidth={7} tone="accent" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">Daily tasks</p>
              <p className="text-xl font-bold tabular-nums mt-0.5">
                {completedTasksCount}/{todayTasks.length}
              </p>
              <p className="text-[11px] text-[var(--accent)] font-medium mt-0.5">Tap to focus →</p>
            </div>
          </Card>

          <Card className="p-5 flex items-center gap-4" onClick={() => setRoute('habits')}>
            <ProgressRing value={todayHabits.pct} size={74} strokeWidth={7} tone="secondary" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">Habits today</p>
              <p className="text-xl font-bold tabular-nums mt-0.5">
                {todayHabits.done}/{todayHabits.total}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Gentle streaks</p>
            </div>
          </Card>

          <Card className="p-5 flex items-center gap-4" onClick={() => setRoute('finance')}>
            <ProgressRing value={finance.annualTargetPct} size={74} strokeWidth={7} tone="accent" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">Month income</p>
              <p className="text-lg font-bold tabular-nums mt-0.5 truncate">
                {formatINR(finance.monthlyIncomeCollectedPaise, { hide: hideAmounts, compact: true })}
              </p>
              <p className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">
                Pending {formatINR(finance.totalOutstandingPaise, { hide: hideAmounts, compact: true })}
              </p>
            </div>
          </Card>

          <Card className="p-5 flex items-center gap-4" onClick={() => setRoute('goals')}>
            <ProgressRing value={yearProg.percentage} size={74} strokeWidth={7} tone="secondary" label={`D${yearProg.dayOfYear}`} />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">{activeYear} progress</p>
              <p className="text-xl font-bold tabular-nums mt-0.5">{yearProg.percentage}%</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{yearProg.daysRemaining}d left</p>
            </div>
          </Card>
        </div>
      );
    }

    if (w.id === 'finance') {
      return (
        <Card key={w.id} className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                <IndianRupee className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-editorial text-lg font-medium">{activeYear} Income Progress</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Target {formatINR(finance.annualTargetPaise, { hide: hideAmounts })} · Collected cash only
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setRoute('finance')}>
              Open ledger <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-semibold tabular-nums">
                {formatINR(finance.totalCollectedThisYearPaise, { hide: hideAmounts })}
              </span>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">{finance.annualTargetPct}%</span>
            </div>
            <ProgressBar value={finance.annualTargetPct} height="md" tone="warm" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--border)] text-xs">
            <div>
              <p className="text-[var(--text-muted)]">Remaining</p>
              <p className="font-semibold mt-0.5 tabular-nums">
                {formatINR(finance.annualTargetRemainingPaise, { hide: hideAmounts })}
              </p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Required / month</p>
              <p className="font-semibold mt-0.5 tabular-nums">
                {formatINR(finance.requiredMonthlyAvgPaise, { hide: hideAmounts })}
              </p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Required / day</p>
              <p className="font-semibold mt-0.5 tabular-nums">
                {formatINR(finance.requiredDailyAvgPaise, { hide: hideAmounts })}
              </p>
            </div>
            <div>
              <p className="text-[var(--text-muted)]">Savings rate</p>
              <p className="font-semibold mt-0.5 tabular-nums">{finance.savingsPct}%</p>
            </div>
          </div>
        </Card>
      );
    }

    if (w.id === 'heatmap') {
      return (
        <Card key={w.id} className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-editorial text-lg font-medium">{activeYear} Rhythm</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Tasks, habits, diary notes, and workouts — click any day to open its summary.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setRoute('timeline')}>
              Timeline <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <ContributionHeatmap
            cells={heatmapCells}
            year={activeYear}
            onSelectDate={(date) => {
              setSelectedDate(date);
              setRoute('timeline');
            }}
          />
        </Card>
      );
    }

    if (w.id === 'weekly') {
      return (
        <Card key={w.id} className="p-6 space-y-4">
          <div>
            <h3 className="font-editorial text-lg font-medium">Weekly Activity Overview</h3>
            <p className="text-xs text-[var(--text-muted)]">Last 7 days of completed tasks and habits</p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChart}>
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={24} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="tasks" name="Tasks" fill="var(--accent)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="habits" name="Habits" fill="var(--secondary)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      );
    }

    if (w.id === 'life') {
      return (
        <div key={w.id} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-5 space-y-3" onClick={() => setRoute('books')}>
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Currently reading</span>
            </div>
            {currentBook ? (
              <>
                <p className="font-editorial text-lg font-medium leading-snug">{currentBook.title}</p>
                <p className="text-xs text-[var(--text-muted)]">{currentBook.author}</p>
                <ProgressBar value={(currentBook.currentPage / currentBook.totalPages) * 100} />
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  Page {currentBook.currentPage} of {currentBook.totalPages} · {bookStats.completed}/12 completed
                </p>
              </>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">No active book yet. Add your first 2027 read.</p>
            )}
          </Card>

          <Card className="p-5 space-y-3" onClick={() => setRoute('health')}>
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Scale className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Current weight</span>
            </div>
            <p className="text-3xl font-semibold tabular-nums">
              {latestWeight ? `${latestWeight} kg` : '45 kg'}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Target range: 52–55 kg · Vegetarian plan
            </p>
          </Card>

          <Card className="p-5 space-y-3" onClick={() => setRoute('diary')}>
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Feather className="w-3.5 h-3.5 text-[var(--secondary)]" />
              <span>Recent diary entries</span>
            </div>
            {recentDiary.length > 0 ? (
              <ul className="space-y-2">
                {recentDiary.map((e) => (
                  <li key={e.id} className="text-xs border-b border-[var(--border)] last:border-none pb-1.5 last:pb-0">
                    <p className="font-medium text-[var(--text)] truncate">
                      {e.isLocked ? 'Private locked entry' : e.title || 'Untitled entry'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">{e.entryDate}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">Your pages are waiting for Day 1.</p>
            )}
          </Card>
        </div>
      );
    }

    if (w.id === 'upcoming') {
      return (
        <div key={w.id} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Calendar className="w-3.5 h-3.5 text-[var(--secondary)]" />
              <span>Upcoming deadlines</span>
            </div>
            {upcomingDeadlines.length > 0 ? (
              <ul className="space-y-2.5">
                {upcomingDeadlines.map((d) => (
                  <li key={d.id} className="flex items-start justify-between gap-2 text-xs">
                    <span className="text-[var(--text)] leading-snug">{d.title}</span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0 tabular-nums">{d.date}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">No upcoming deadlines.</p>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Award className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Recent achievements</span>
            </div>
            {recentAchievements.length > 0 ? (
              <ul className="space-y-2.5">
                {recentAchievements.map((a) => (
                  <li key={a.id} className="text-xs">
                    <p className="text-[var(--text)] font-medium">{a.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{a.kind} · {a.date}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">Completed goals and books will appear here.</p>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Upcoming events</span>
            </div>
            {upcomingEvents.length > 0 ? (
              <ul className="space-y-2.5">
                {upcomingEvents.map((ev) => (
                  <li key={ev.id} className="flex items-start justify-between gap-2 text-xs">
                    <span className="text-[var(--text)] leading-snug">{ev.title}</span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0 tabular-nums">{ev.date}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">No personal events scheduled yet.</p>
            )}
          </Card>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-6">
      {/* Calm editorial header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            {formatDisplayDate(todayISO)} · <LiveClock timezone={tz} />
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[var(--text)] mt-1">
            {greeting}, {data.profile.displayName || 'Aryan'}.
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-[var(--text-secondary)] tabular-nums">
            <span>
              Day <strong className="text-[var(--text)]">{yearProg.dayOfYear}</strong> of {yearProg.totalDays}
            </span>
            <span className="text-[var(--border-strong)]">·</span>
            <span>
              <strong className="text-[var(--accent)]">{yearProg.percentage}%</strong> of {activeYear} complete
            </span>
            <span className="text-[var(--border-strong)]">·</span>
            <span>{yearProg.daysRemaining} days remaining</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => setCloseDayOpen(true)}>
            <Moon className="w-3.5 h-3.5" /> Close My Day
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setRoute('notes')}>
            <StickyNote className="w-3.5 h-3.5" /> Notes
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setRoute('diary')}>
            <Feather className="w-3.5 h-3.5" /> Diary
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setThemeStudioOpen(true)}>
            <Palette className="w-3.5 h-3.5 text-[var(--secondary)]" /> Themes
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCustomizing(true)}>
            <SlidersHorizontal className="w-3.5 h-3.5" /> Layout
          </Button>
        </div>
      </div>

      {/* Year progress whisper bar */}
      <ProgressBar value={yearProg.percentage} height="sm" />

      {/* Dynamic ordered widgets */}
      <div className="space-y-5">
        {widgets.map((w) => (
          <React.Fragment key={w.id}>
            {renderWidget(w)}
            {w.id === 'focus' && (
              <div className="space-y-5">
                <TimeBoundTargetsCard data={data} todayISO={todayISO} compact />
                <AccomplishmentsSection data={data} activeDate={todayISO} compact />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* End-of-Day Summary Modal */}
      <CloseMyDayModal
        open={closeDayOpen}
        onClose={() => setCloseDayOpen(false)}
        data={data}
        defaultDate={todayISO}
      />

      {/* Widget customization modal */}
      <Modal
        open={customizing}
        onClose={() => setCustomizing(false)}
        title="Customize Dashboard"
        subtitle="Reorder or hide sections to keep your home calm."
      >
        <div className="space-y-2">
          {widgets.map((w, idx) => (
            <div
              key={w.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)]/60 border border-[var(--border)]"
            >
              <span className={cn('text-sm font-medium', !w.visible && 'text-[var(--text-muted)] line-through')}>
                {w.label}
              </span>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" disabled={idx === 0} onClick={() => moveWidget(idx, -1)} aria-label="Move up">
                  <ArrowUp className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" disabled={idx === widgets.length - 1} onClick={() => moveWidget(idx, 1)} aria-label="Move down">
                  <ArrowDown className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => toggleWidget(w.id)} aria-label="Toggle visibility">
                  {w.visible ? <Eye className="w-4 h-4 text-[var(--accent)]" /> : <EyeOff className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
};
