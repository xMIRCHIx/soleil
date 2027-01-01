import React, { useMemo, useState } from 'react';
import { Clock, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, PageHeader } from '../components/ui';
import { formatDisplayDate } from '../lib/dates';
import { formatINR } from '../lib/money';
import { useAppStore } from '../store/useAppStore';
import type { SoleilDatabaseSnapshot } from '../types/domain';

type TimelineEvent = {
  id: string;
  date: string;
  category: 'Diary' | 'Note' | 'Finance' | 'Goal' | 'Workout' | 'Book' | 'Memory' | 'Mood' | 'Client';
  title: string;
  detail: string;
};

const CATEGORIES = ['All', 'Diary', 'Note', 'Finance', 'Goal', 'Workout', 'Book', 'Memory', 'Mood', 'Client'] as const;

export const TimelinePage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);

  const [catFilter, setCatFilter] = useState<(typeof CATEGORIES)[number]>('All');
  const [dateFilter, setDateFilter] = useState(selectedDate || '');

  const events = useMemo<TimelineEvent[]>(() => {
    const list: TimelineEvent[] = [];
    data.diaryEntries.forEach((d) =>
      list.push({
        id: `d_${d.id}`,
        date: d.entryDate,
        category: d.category === 'Notion Note' ? 'Note' : 'Diary',
        title: d.isLocked ? 'Private diary entry' : d.title || (d.category === 'Notion Note' ? 'Untitled note' : 'Untitled diary page'),
        detail: d.isLocked ? 'Locked' : `${d.category}${d.mood ? ` · ${d.mood}` : ''} · ${d.wordCount} words`,
      }),
    );
    data.transactions.forEach((t) =>
      list.push({
        id: `t_${t.id}`,
        date: t.txDate,
        category: 'Finance',
        title: `${t.txType.toUpperCase()}: ${formatINR(t.amountPaise, { hide: hideAmounts })}`,
        detail: `${t.category}${t.description ? ` · ${t.description}` : ''}`,
      }),
    );
    data.goals.filter((g) => g.completedAt).forEach((g) =>
      list.push({
        id: `g_${g.id}`,
        date: g.completedAt!.slice(0, 10),
        category: 'Goal',
        title: `Achieved: ${g.title}`,
        detail: g.category,
      }),
    );
    data.healthLogs.filter((h) => h.workout.length > 0).forEach((h) =>
      list.push({
        id: `w_${h.id}`,
        date: h.logDate,
        category: 'Workout',
        title: `Workout logged (${h.workout.length} exercises)`,
        detail: h.weightKg ? `Weight: ${h.weightKg} kg` : 'Strength & movement',
      }),
    );
    data.books.filter((b) => b.finishDate).forEach((b) =>
      list.push({
        id: `b_${b.id}`,
        date: b.finishDate!,
        category: 'Book',
        title: `Finished: ${b.title}`,
        detail: b.author || 'Completed book',
      }),
    );
    data.memories.forEach((m) => {
      const isBday = m.location === '__SOLEIL_BIRTHDAY__';
      const isAnniv = m.location === '__SOLEIL_ANNIVERSARY__';
      const isEvt = m.location === '__SOLEIL_EVENT__';
      list.push({
        id: `m_${m.id}`,
        date: m.memoryDate,
        category: 'Memory',
        title: isBday ? `🎂 Birthday: ${m.title}` : isAnniv ? `💛 Anniversary: ${m.title}` : isEvt ? `📅 Event: ${m.title}` : m.title,
        detail: isBday || isAnniv || isEvt ? m.people || m.story || 'Special Day' : [m.location, m.people].filter(Boolean).join(' · ') || 'Memory Jar',
      });
    });
    data.moodLogs.forEach((m) =>
      list.push({
        id: `mo_${m.id}`,
        date: m.logDate,
        category: 'Mood',
        title: `Felt ${m.mood}`,
        detail: m.gratitude ? `Grateful for: ${m.gratitude}` : `Energy ${m.energyLevel}/10`,
      }),
    );
    data.clients.forEach((c) =>
      list.push({
        id: `c_${c.id}`,
        date: c.contactedDate || c.createdAt.slice(0, 10),
        category: 'Client',
        title: `Client: ${c.name}`,
        detail: `${c.stage}${c.businessName ? ` · ${c.businessName}` : ''}`,
      }),
    );

    return list
      .filter((e) => (catFilter === 'All' || e.category === catFilter) && (!dateFilter || e.date === dateFilter))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data, catFilter, dateFilter, hideAmounts]);

  const grouped = useMemo(() => {
    const map = new Map<string, TimelineEvent[]>();
    events.forEach((ev) => {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    });
    return Array.from(map.entries());
  }, [events]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Chronological Archive"
        title="Personal Timeline"
        description="One calm river uniting your diary, achievements, transactions, workouts, books, clients, and memories."
        actions={
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setSelectedDate(e.target.value);
              }}
              className="w-auto h-9"
            />
            {dateFilter && (
              <Button variant="ghost" size="icon" onClick={() => { setDateFilter(''); setSelectedDate(''); }}>
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCatFilter(c)}
            className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
              catFilter === c
                ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {grouped.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-5 h-5" />}
          title="No moments match this filter"
          description="As you log your days across SOLEIL, they will gently weave together here."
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
                {list.map((ev) => (
                  <Card key={ev.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-[var(--text)]">{ev.title}</p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">{ev.detail}</p>
                    </div>
                    <Badge tone="accent">{ev.category}</Badge>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
