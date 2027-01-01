import React, { useEffect, useMemo, useState } from 'react';
import { Award, Printer, Sparkles } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Badge,
  Button,
  Card,
  Field,
  PageHeader,
  Tabs,
  Textarea,
} from '../components/ui';
import { useUpsertItem } from '../hooks/useSoleilData';
import { calculateFinanceSummary, calculatePeriodStats, calculateWeeklyPerformance } from '../lib/analytics';
import { addDaysISO, getDaysInMonth, getISOWeekKey, getMonthKey, getTodayISO, uid } from '../lib/dates';
import { triggerPrintPDF } from '../lib/export';
import { formatINR } from '../lib/money';
import { useAppStore } from '../store/useAppStore';
import type { ReviewEntry, SoleilDatabaseSnapshot } from '../types/domain';

export const ReviewsPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const activeYear = useAppStore((s) => s.activeYear);
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertReview = useUpsertItem('reviews');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [tab, setTab] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');

  const weekKey = getISOWeekKey(todayISO);
  const monthKey = getMonthKey(todayISO);
  const yearKey = String(activeYear);
  const periodKey = tab === 'weekly' ? weekKey : tab === 'monthly' ? monthKey : yearKey;

  const range = useMemo(() => {
    if (tab === 'weekly') {
      return { start: addDaysISO(todayISO, -6), end: todayISO };
    }
    if (tab === 'monthly') {
      const y = Number(monthKey.slice(0, 4));
      const m = Number(monthKey.slice(5, 7));
      return { start: `${monthKey}-01`, end: `${monthKey}-${String(getDaysInMonth(y, m)).padStart(2, '0')}` };
    }
    return { start: `${activeYear}-01-01`, end: `${activeYear}-12-31` };
  }, [tab, todayISO, monthKey, activeYear]);

  const stats = useMemo(() => calculatePeriodStats(data, range.start, range.end), [data, range]);
  const weeklyPerf = useMemo(
    () => calculateWeeklyPerformance(data, range.start, range.end),
    [data, range],
  );
  const yearlyWins = useMemo(
    () =>
      (data.accomplishments ?? [])
        .filter((a) => Boolean(a.winBadge) && a.entryDate.startsWith(`${activeYear}-`))
        .sort((a, b) => b.entryDate.localeCompare(a.entryDate)),
    [data.accomplishments, activeYear],
  );
  const yearPlan = data.yearPlans.find((y) => y.year === activeYear) ?? {
    year: activeYear,
    incomeTargetPaise: 50000000,
  };
  const finance = useMemo(
    () => calculateFinanceSummary(data.transactions, data.receivables, data.accounts, yearPlan, todayISO),
    [data.transactions, data.receivables, data.accounts, yearPlan, todayISO],
  );

  const existing = data.reviews.find((r) => r.reviewType === tab && r.periodKey === periodKey);
  const [bestMoment, setBestMoment] = useState(existing?.bestMoment ?? '');
  const [biggestChallenge, setBiggestChallenge] = useState(existing?.biggestChallenge ?? '');
  const [lessonsLearned, setLessonsLearned] = useState(existing?.lessonsLearned ?? '');
  const [improvements, setImprovements] = useState(existing?.improvements ?? '');
  const [nextPriorities, setNextPriorities] = useState(existing?.nextPriorities ?? '');
  const [favoriteMemory, setFavoriteMemory] = useState(existing?.favoriteMemory ?? '');

  useEffect(() => {
    setBestMoment(existing?.bestMoment ?? '');
    setBiggestChallenge(existing?.biggestChallenge ?? '');
    setLessonsLearned(existing?.lessonsLearned ?? '');
    setImprovements(existing?.improvements ?? '');
    setNextPriorities(existing?.nextPriorities ?? '');
    setFavoriteMemory(existing?.favoriteMemory ?? '');
  }, [periodKey, existing?.id]);

  const saveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const record: ReviewEntry = {
      id: existing?.id ?? uid('rev'),
      reviewType: tab,
      periodKey,
      bestMoment,
      biggestChallenge,
      lessonsLearned,
      improvements,
      nextPriorities,
      favoriteMemory,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await upsertReview.mutateAsync(record);
    pushToast({ message: `${tab.charAt(0).toUpperCase() + tab.slice(1)} review saved.`, tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reflection & Proof"
        title={tab === 'yearly' ? `My ${activeYear} Wrapped` : 'Reviews & Reflections'}
        description="Every number below is calculated automatically from your real recorded life data."
        actions={
          <Button variant="outline" size="sm" onClick={triggerPrintPDF}>
            <Printer className="w-3.5 h-3.5" /> Export PDF
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
        options={[
          { value: 'weekly', label: `Weekly (${weekKey})` },
          { value: 'monthly', label: `Monthly (${monthKey})` },
          { value: 'yearly', label: `My ${activeYear} Wrapped` },
        ]}
      />

      {tab === 'yearly' && (
        <Card className="p-8 sm:p-10 bg-[var(--accent)] text-[var(--accent-text)] border-transparent space-y-6">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] opacity-80">
            <Sparkles className="w-4 h-4" />
            <span>SOLEIL · {activeYear} Annual Recap</span>
          </div>
          <h2 className="font-editorial text-4xl sm:text-5xl font-medium leading-tight">
            {data.profile.displayName}’s {activeYear}, remembered honestly.
          </h2>
          <p className="font-editorial italic text-base opacity-85 max-w-2xl">
            “I will work for the people I love, build the life I dream of, and never forget myself in the process.”
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 pt-4 border-t border-white/20">
            {[
              ['Total Income', formatINR(finance.totalCollectedThisYearPaise, { hide: hideAmounts })],
              ['Total Savings', formatINR(finance.totalSavingsTransferredPaise, { hide: hideAmounts })],
              ['Goals Achieved', `${stats.goalsCompleted}`],
              ['Books Completed', `${stats.booksCompleted}`],
              ['Pages Read', `${stats.pagesRead}`],
              ['Workouts', `${stats.workouts}`],
              ['Clients', `${data.clients.filter((c) => ['Converted','In Progress','Delivered','Payment Pending','Completed'].includes(c.stage)).length}`],
              ['Videos Published', `${stats.videosPublished}`],
              ['Places Visited', `${stats.placesVisited}`],
              ['Diary Entries', `${stats.diaryEntries}`],
              ['Personal Wins', `${yearlyWins.length}`],
            ].map(([label, val]) => (
              <div key={label} className="space-y-0.5">
                <p className="text-[11px] opacity-75">{label}</p>
                <p className="text-2xl font-semibold tabular-nums">{val}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'yearly' && yearlyWins.length > 0 && (
        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-editorial text-xl font-medium flex items-center gap-2">
              <Award className="w-5 h-5 text-[var(--secondary)]" /> Personal Wins & Milestones ({yearlyWins.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {yearlyWins.map((w) => (
              <div key={w.id} className="p-3.5 rounded-xl bg-[var(--surface-2)]/60 border border-[var(--border)] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] tabular-nums text-[var(--text-muted)]">{w.entryDate}</span>
                  <Badge tone="warm">{w.winBadge}</Badge>
                </div>
                <p className="text-sm font-medium text-[var(--text)]">{w.title}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{w.category}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'weekly' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-editorial text-xl font-medium">Planned vs Actual Work</h3>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                Unplanned productive work matters just as much as planned tasks. A skipped task never erases what you actually built.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[var(--surface-2)]/60 border border-[var(--border)]">
                <p className="text-[11px] text-[var(--text-muted)]">Planned done</p>
                <p className="text-xl font-semibold tabular-nums mt-0.5">
                  {weeklyPerf.plannedCompleted}
                  <span className="text-xs font-normal text-[var(--text-muted)]">/{weeklyPerf.plannedTotal}</span>
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-2)]/60 border border-[var(--border)]">
                <p className="text-[11px] text-[var(--text-muted)]">Unplanned wins</p>
                <p className="text-xl font-semibold tabular-nums mt-0.5 text-[var(--secondary)]">
                  {weeklyPerf.unplannedCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-2)]/60 border border-[var(--border)]">
                <p className="text-[11px] text-[var(--text-muted)]">Tracked time</p>
                <p className="text-xl font-semibold tabular-nums mt-0.5">
                  {Math.round((weeklyPerf.totalTrackedMinutes / 60) * 10) / 10}h
                </p>
              </div>
            </div>

            {weeklyPerf.skillsDeveloped.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Skills practiced
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {weeklyPerf.skillsDeveloped.map((skill) => (
                    <Badge key={skill} tone="accent">{skill}</Badge>
                  ))}
                </div>
              </div>
            )}

            {weeklyPerf.wins.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--secondary)] flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" /> Wins this week
                </p>
                <ul className="space-y-1.5 text-xs">
                  {weeklyPerf.wins.map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{w.title}</span>
                      <Badge tone="warm">{w.winBadge}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-editorial text-xl font-medium">Time Across Categories</h3>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Combined tracked hours from completed tasks and unplanned accomplishments (excluding sleep).
              </p>
            </div>
            {weeklyPerf.timeByCategory.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-10 text-center">
                Log durations on tasks or “What I Did Today” items to see your time distribution.
              </p>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyPerf.timeByCategory} layout="vertical" margin={{ left: 10, right: 16 }}>
                    <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} unit="h" />
                    <YAxis type="category" dataKey="category" width={108} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="hours" name="Hours" fill="var(--accent)" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Auto-calculated summary metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Tasks completed', value: `${stats.tasksCompleted}/${stats.tasksTotal}` },
          { label: 'Habit consistency', value: `${stats.habitConsistency}%` },
          { label: 'Income received', value: formatINR(stats.incomeReceivedPaise, { hide: hideAmounts }) },
          { label: 'Clients contacted', value: String(stats.clientsContacted) },
          { label: 'Books completed', value: String(stats.booksCompleted) },
          { label: 'Study hours logged', value: `${stats.studyHours}h` },
          { label: 'Workout days', value: String(stats.workouts) },
          { label: 'Videos published', value: String(stats.videosPublished) },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-[11px] text-[var(--text-muted)]">{s.label}</p>
            <p className="text-xl font-semibold tabular-nums mt-1">{s.value}</p>
          </Card>
        ))}
      </div>

      {/* Qualitative reflection form */}
      <Card className="p-6 no-print">
        <form onSubmit={saveReview} className="space-y-4">
          <h3 className="font-editorial text-xl font-medium">Written Reflection — {periodKey}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Best moment"><Textarea value={bestMoment} onChange={(e) => setBestMoment(e.target.value)} rows={2} /></Field>
            <Field label="Biggest challenge"><Textarea value={biggestChallenge} onChange={(e) => setBiggestChallenge(e.target.value)} rows={2} /></Field>
            <Field label="Lessons learned"><Textarea value={lessonsLearned} onChange={(e) => setLessonsLearned(e.target.value)} rows={2} /></Field>
            <Field label="Improvements needed"><Textarea value={improvements} onChange={(e) => setImprovements(e.target.value)} rows={2} /></Field>
            <Field label="Favourite memory"><Textarea value={favoriteMemory} onChange={(e) => setFavoriteMemory(e.target.value)} rows={2} /></Field>
            <Field label="Next period priorities"><Textarea value={nextPriorities} onChange={(e) => setNextPriorities(e.target.value)} rows={2} /></Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary">Save review</Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
