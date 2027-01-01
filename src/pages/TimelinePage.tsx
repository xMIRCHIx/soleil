import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, PageHeader, Tabs } from '../components/ui';
import { addDaysISO, formatDisplayDate, formatTimeDisplay, getTodayISO } from '../lib/dates';
import { formatINR } from '../lib/money';
import { useAppStore } from '../store/useAppStore';
import type { SoleilDatabaseSnapshot } from '../types/domain';

type TimelineCategory =
  | 'Task'
  | 'Accomplishment'
  | 'Study'
  | 'Workout'
  | 'Reading'
  | 'Content'
  | 'Client'
  | 'Finance'
  | 'Diary'
  | 'Note'
  | 'Mood'
  | 'Goal'
  | 'Memory';

type TimelineEvent = {
  id: string;
  date: string;
  time?: string; // HH:mm
  durationMinutes?: number;
  category: TimelineCategory;
  title: string;
  detail: string;
  badge?: string;
};

const CATEGORIES: Array<'All' | TimelineCategory> = [
  'All',
  'Accomplishment',
  'Task',
  'Study',
  'Workout',
  'Reading',
  'Content',
  'Client',
  'Finance',
  'Diary',
  'Note',
  'Mood',
  'Goal',
  'Memory',
];

function extractLocalHHMM(iso?: string, tz = 'Asia/Kolkata'): string | undefined {
  if (!iso || iso.length <= 10) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const h = parts.find((p) => p.type === 'hour')?.value;
    const m = parts.find((p) => p.type === 'minute')?.value;
    if (!h || !m) return undefined;
    return `${h === '24' ? '00' : h}:${m}`;
  } catch {
    return undefined;
  }
}

function formatDuration(mins?: number): string | null {
  if (!mins || mins <= 0) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export const TimelinePage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);

  const tz = data.profile.timezone || 'Asia/Kolkata';
  const todayISO = getTodayISO(tz);

  const [mode, setMode] = useState<'day' | 'all'>('day');
  const [activeDate, setActiveDate] = useState(selectedDate || todayISO);
  const [catFilter, setCatFilter] = useState<(typeof CATEGORIES)[number]>('All');

  const switchDate = (next: string) => {
    setActiveDate(next);
    setSelectedDate(next);
  };

  const events = useMemo<TimelineEvent[]>(() => {
    const list: TimelineEvent[] = [];

    // 1. Completed planned tasks
    data.tasks
      .filter((t) => t.completed)
      .forEach((t) =>
        list.push({
          id: `tk_${t.id}`,
          date: t.dueDate,
          time: t.dueTime || extractLocalHHMM(t.completedAt, tz),
          durationMinutes: !/sleep/i.test(t.title) && t.estimatedMinutes > 0 ? t.estimatedMinutes : undefined,
          category: 'Task',
          title: t.title,
          detail: `${t.category} · Planned task completed`,
          badge: t.isMit ? 'MIT' : undefined,
        }),
      );

    // 2. Unplanned daily accomplishments
    (data.accomplishments ?? []).forEach((a) =>
      list.push({
        id: `acc_${a.id}`,
        date: a.entryDate,
        time: a.entryTime || extractLocalHHMM(a.createdAt, tz),
        durationMinutes: a.minutesSpent > 0 ? a.minutesSpent : undefined,
        category: 'Accomplishment',
        title: a.title,
        detail: [a.category, a.skills?.length ? `Skills: ${a.skills.join(', ')}` : '', a.description]
          .filter(Boolean)
          .join(' · '),
        badge: a.winBadge || undefined,
      }),
    );

    // 3. Study / learning skills updated on a date
    data.learningSkills
      .filter((s) => s.totalMinutes > 0 && s.updatedAt)
      .forEach((s) =>
        list.push({
          id: `st_${s.id}`,
          date: s.updatedAt.slice(0, 10),
          time: extractLocalHHMM(s.updatedAt, tz),
          durationMinutes: s.totalMinutes,
          category: 'Study',
          title: `Studied: ${s.name}`,
          detail: `${s.category} · ${s.progressPct}% mastery`,
        }),
      );

    // 4. Workouts
    data.healthLogs
      .filter((h) => h.workout.length > 0)
      .forEach((h) =>
        list.push({
          id: `w_${h.id}`,
          date: h.logDate,
          time: extractLocalHHMM(h.updatedAt, tz),
          category: 'Workout',
          title: `Workout logged (${h.workout.length} exercises)`,
          detail: [
            h.workout.slice(0, 3).map((ex) => ex.name).join(', '),
            h.weightKg ? `Weight: ${h.weightKg} kg` : '',
          ]
            .filter(Boolean)
            .join(' · '),
        }),
      );

    // 5. Reading sessions (habit logs + finished books)
    const readHabitIds = new Set(data.habits.filter((h) => /read/i.test(h.name)).map((h) => h.id));
    data.habitLogs
      .filter((l) => readHabitIds.has(l.habitId) && (l.status === 'completed' || l.status === 'partial'))
      .forEach((l) =>
        list.push({
          id: `rd_${l.id}`,
          date: l.logDate,
          time: extractLocalHHMM(l.updatedAt, tz),
          category: 'Reading',
          title: `Reading session (${l.value || 10} pages)`,
          detail: l.note || (l.status === 'completed' ? 'Daily reading completed' : 'Partial reading'),
        }),
      );
    data.books
      .filter((b) => b.finishDate)
      .forEach((b) =>
        list.push({
          id: `b_${b.id}`,
          date: b.finishDate!,
          category: 'Reading',
          title: `Finished book: ${b.title}`,
          detail: b.author || 'Completed book',
          badge: 'Completed',
        }),
      );

    // 6. Content creation
    data.contentItems
      .filter((c) => c.publishedDate || c.scheduledDate)
      .forEach((c) =>
        list.push({
          id: `cnt_${c.id}`,
          date: c.publishedDate || c.scheduledDate!,
          time: extractLocalHHMM(c.updatedAt, tz),
          category: 'Content',
          title: `${c.stage === 'Published' ? 'Published' : 'Scheduled'}: ${c.title}`,
          detail: `${c.platform} · ${c.format} · ${c.stage}`,
        }),
      );

    // 7. Client activities
    data.clients.forEach((c) =>
      list.push({
        id: `c_${c.id}`,
        date: c.contactedDate || c.createdAt.slice(0, 10),
        time: extractLocalHHMM(c.updatedAt || c.createdAt, tz),
        category: 'Client',
        title: `Client: ${c.name}`,
        detail: `${c.stage}${c.businessName ? ` · ${c.businessName}` : ''}`,
      }),
    );

    // 8. Income & Expenses
    data.transactions.forEach((t) =>
      list.push({
        id: `t_${t.id}`,
        date: t.txDate,
        time: extractLocalHHMM(t.createdAt, tz),
        category: 'Finance',
        title: `${t.txType.toUpperCase()}: ${formatINR(t.amountPaise, { hide: hideAmounts })}`,
        detail: `${t.category}${t.description ? ` · ${t.description}` : ''}`,
      }),
    );

    // 9. Diary entries & Notion Notes (respect privacy lock strictly!)
    data.diaryEntries.forEach((d) =>
      list.push({
        id: `d_${d.id}`,
        date: d.entryDate,
        time: extractLocalHHMM(d.createdAt, tz),
        durationMinutes: d.writingSeconds ? Math.round(d.writingSeconds / 60) : undefined,
        category: d.category === 'Notion Note' ? 'Note' : 'Diary',
        title: d.isLocked
          ? 'Private locked entry'
          : d.title || (d.category === 'Notion Note' ? 'Untitled note' : 'Untitled diary page'),
        detail: d.isLocked
          ? 'Hidden for your privacy'
          : `${d.category}${d.mood ? ` · ${d.mood}` : ''} · ${d.wordCount} words`,
      }),
    );

    // 10. Mood check-ins
    data.moodLogs.forEach((m) =>
      list.push({
        id: `mo_${m.id}`,
        date: m.logDate,
        time: extractLocalHHMM(m.updatedAt || m.createdAt, tz),
        category: 'Mood',
        title: `Mood check-in: ${m.mood}`,
        detail: m.gratitude ? `Grateful for: ${m.gratitude}` : `Energy ${m.energyLevel}/10 · Stress ${m.stressLevel}/10`,
      }),
    );

    // Goals achieved
    data.goals
      .filter((g) => g.completedAt)
      .forEach((g) =>
        list.push({
          id: `g_${g.id}`,
          date: g.completedAt!.slice(0, 10),
          time: extractLocalHHMM(g.completedAt, tz),
          category: 'Goal',
          title: `Achieved: ${g.title}`,
          detail: g.category,
          badge: 'Goal',
        }),
      );

    // Memories, Birthdays, Anniversaries & Events
    data.memories.forEach((m) => {
      const isBday = m.location === '__SOLEIL_BIRTHDAY__';
      const isAnniv = m.location === '__SOLEIL_ANNIVERSARY__';
      const isEvt = m.location === '__SOLEIL_EVENT__';
      list.push({
        id: `m_${m.id}`,
        date: m.memoryDate,
        category: 'Memory',
        title: isBday
          ? `🎂 Birthday: ${m.title}`
          : isAnniv
            ? `💛 Anniversary: ${m.title}`
            : isEvt
              ? `📅 Event: ${m.title}`
              : m.title,
        detail:
          isBday || isAnniv || isEvt
            ? m.people || m.story || 'Special Day'
            : [m.location, m.people].filter(Boolean).join(' · ') || 'Memory Jar',
      });
    });

    const filtered = list.filter(
      (e) =>
        (catFilter === 'All' || e.category === catFilter) &&
        (mode === 'all' || e.date === activeDate),
    );

    if (mode === 'day') {
      return filtered.sort((a, b) => {
        if (a.time && b.time) return a.time.localeCompare(b.time);
        if (a.time) return -1;
        if (b.time) return 1;
        return a.category.localeCompare(b.category);
      });
    }

    return filtered.sort((a, b) => {
      const cmp = b.date.localeCompare(a.date);
      if (cmp !== 0) return cmp;
      return (b.time || '').localeCompare(a.time || '');
    });
  }, [data, catFilter, mode, activeDate, hideAmounts, tz]);

  const grouped = useMemo(() => {
    const map = new Map<string, TimelineEvent[]>();
    events.forEach((ev) => {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    });
    return Array.from(map.entries());
  }, [events]);

  const dayTotalMins = useMemo(
    () => (mode === 'day' ? events.reduce((acc, e) => acc + (e.durationMinutes || 0), 0) : 0),
    [events, mode],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Chronological Archive"
        title="Personal Timeline"
        description="Everything you did on any day — tasks, unplanned wins, study, workouts, reading, content, clients, finance, diary, and mood."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'day' && (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => switchDate(addDaysISO(activeDate, -1))}
                  aria-label="Previous day"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Input
                  type="date"
                  value={activeDate}
                  onChange={(e) => e.target.value && switchDate(e.target.value)}
                  className="w-auto h-9"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => switchDate(addDaysISO(activeDate, 1))}
                  aria-label="Next day"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
                {activeDate !== todayISO && (
                  <Button variant="secondary" size="sm" onClick={() => switchDate(todayISO)}>
                    Today
                  </Button>
                )}
              </>
            )}
            {mode === 'all' && selectedDate && (
              <Button variant="ghost" size="sm" onClick={() => { setSelectedDate(''); }}>
                <X className="w-3.5 h-3.5" /> Clear date
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={mode}
          onChange={(v) => setMode(v as 'day' | 'all')}
          options={[
            { value: 'day', label: 'Daily Timeline' },
            { value: 'all', label: 'All History' },
          ]}
        />
        {mode === 'day' && dayTotalMins > 0 && (
          <Badge tone="accent">
            <Clock className="w-3 h-3" /> {formatDuration(dayTotalMins)} tracked
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCatFilter(c)}
            className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
              catFilter === c
                ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {grouped.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-5 h-5" />}
          title={mode === 'day' ? `Nothing logged on ${formatDisplayDate(activeDate)}` : 'No moments match this filter'}
          description="As you log tasks, accomplishments, study, workouts, reading, finance, diary entries, and mood, they weave together chronologically here."
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([date, list]) => (
            <div key={date} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-lg font-medium text-[var(--text)]">
                  {formatDisplayDate(date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
                </h3>
                <Badge tone="neutral">{list.length} item(s)</Badge>
              </div>
              <div className="border-l-2 border-[var(--border)] pl-4 space-y-2.5 ml-1">
                {list.map((ev) => {
                  const dur = formatDuration(ev.durationMinutes);
                  return (
                    <Card key={ev.id} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {ev.time && (
                            <span className="text-[11px] font-medium tabular-nums text-[var(--secondary)]">
                              {formatTimeDisplay(ev.time)}
                            </span>
                          )}
                          <p className="text-sm font-medium text-[var(--text)]">{ev.title}</p>
                          {ev.badge && <Badge tone="warm">{ev.badge}</Badge>}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">{ev.detail}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {dur && (
                          <Badge tone="neutral">
                            <Clock className="w-2.5 h-2.5" /> {dur}
                          </Badge>
                        )}
                        <Badge tone="accent">{ev.category}</Badge>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
