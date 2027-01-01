import React, { useMemo, useState } from 'react';
import { Flame, Plus, Trash2, Trophy } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  cn,
} from '../components/ui';
import { useDeleteItem, useSetHabitLogSync, useUpsertItem } from '../hooks/useSoleilData';
import { calculateHabitStats } from '../lib/analytics';
import { getDaysInMonth, getTodayISO, getWeekdayIndex, uid } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { HabitStatus, SoleilDatabaseSnapshot } from '../types/domain';

const STATUS_CYCLE: HabitStatus[] = ['completed', 'partial', 'rest', 'missed'];

export const HabitsPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertHabit = useUpsertItem('habits');
  const deleteHabit = useDeleteItem('habits');
  const setHabitLog = useSetHabitLogSync();

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [monthKey, setMonthKey] = useState(todayISO.slice(0, 7));
  const [addOpen, setAddOpen] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Health');
  const [habitType, setHabitType] = useState<'boolean' | 'numeric'>('boolean');
  const [targetValue, setTargetValue] = useState('1');
  const [unit, setUnit] = useState('done');

  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const totalDays = getDaysInMonth(year, month);
  const dayNumbers = Array.from({ length: totalDays }, (_, i) => i + 1);
  const activeHabits = useMemo(() => data.habits.filter((h) => !h.archived), [data.habits]);

  const cycleCell = async (habitId: string, logDate: string, current?: HabitStatus) => {
    const idx = current ? STATUS_CYCLE.indexOf(current) : -1;
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    await setHabitLog.mutateAsync({ habitId, logDate, status: next });
  };

  const consistencyChart = useMemo(() => {
    return dayNumbers.map((d) => {
      const date = `${monthKey}-${String(d).padStart(2, '0')}`;
      const wd = getWeekdayIndex(date);
      let eligible = 0;
      let earned = 0;
      for (const h of activeHabits) {
        const log = data.habitLogs.find((l) => l.habitId === h.id && l.logDate === date);
        if (log?.status === 'rest' || log?.status === 'not_scheduled' || (!h.scheduledDays.includes(wd) && !log)) continue;
        eligible++;
        if (log?.status === 'completed') earned += 1;
        else if (log?.status === 'partial') earned += 0.5;
      }
      return { day: d, pct: eligible > 0 ? Math.round((earned / eligible) * 100) : 0 };
    });
  }, [dayNumbers, monthKey, activeHabits, data.habitLogs]);

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date().toISOString();
    await upsertHabit.mutateAsync({
      id: uid('hab'),
      name: name.trim(),
      description: '',
      category,
      habitType,
      targetValue: Math.max(1, Number(targetValue) || 1),
      unit: unit.trim() || 'done',
      scheduledDays: [0, 1, 2, 3, 4, 5, 6],
      archived: false,
      createdAt: now,
      updatedAt: now,
    });
    setName('');
    setAddOpen(false);
    pushToast({ message: 'Habit added.', tone: 'success' });
  };

  const cellStyle = (status?: HabitStatus, scheduled = true) => {
    if (status === 'completed') return 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent';
    if (status === 'partial') return 'bg-[var(--secondary)]/70 text-white border-transparent';
    if (status === 'rest') return 'bg-[var(--accent-soft)] text-[var(--accent)] border-transparent';
    if (status === 'missed') return 'bg-[var(--danger-soft)] text-[var(--danger)] border-transparent';
    if (!scheduled) return 'bg-[var(--surface-2)]/40 text-[var(--text-muted)]/50 border-dashed border-[var(--border)]';
    return 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--accent)]';
  };

  const cellLabel = (status?: HabitStatus, scheduled = true) => {
    if (status === 'completed') return '✓';
    if (status === 'partial') return '½';
    if (status === 'rest') return 'R';
    if (status === 'missed') return '×';
    if (!scheduled) return '·';
    return '';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Consistency"
        title="Habit Tracker"
        description="Click any square to cycle: Completed (✓) → Partial (½) → Rest Day (R) → Missed (×). Rest days never break your streak."
        actions={
          <>
            <Input type="month" value={monthKey} onChange={(e) => setMonthKey(e.target.value)} className="w-auto h-9" />
            <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="w-4 h-4" /> New habit
            </Button>
          </>
        }
      />

      {/* Stats cards per habit */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {activeHabits.map((h) => {
          const stats = calculateHabitStats(h, data.habitLogs, todayISO);
          const todayLog = data.habitLogs.find((l) => l.habitId === h.id && l.logDate === todayISO);
          return (
            <Card key={h.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-medium text-sm text-[var(--text)]">{h.name}</h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {h.category} · {h.targetValue} {h.unit}
                  </p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => deleteHabit.mutate(h.id)} title="Delete habit">
                  <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)] hover:text-[var(--danger)]" />
                </Button>
              </div>
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="inline-flex items-center gap-1 text-[var(--secondary)] font-medium">
                  <Flame className="w-3.5 h-3.5" /> {stats.currentStreak}d streak
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <Trophy className="w-3.5 h-3.5" /> Best {stats.bestStreak}d
                </span>
                <Badge tone="accent">{stats.monthlyPct}% mo</Badge>
              </div>
              <div className="flex gap-1.5">
                {(['completed', 'partial', 'rest'] as HabitStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setHabitLog.mutate({ habitId: h.id, logDate: todayISO, status: st })}
                    className={cn(
                      'flex-1 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors capitalize',
                      todayLog?.status === st
                        ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                        : 'bg-[var(--surface-2)]/60 border-transparent text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Monthly grid */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-editorial text-lg font-medium">Monthly Grid — {monthKey}</h3>
          <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-[var(--accent)]" /> Done</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-[var(--secondary)]/70" /> Partial</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-[var(--accent-soft)]" /> Rest</span>
            <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-[var(--danger-soft)]" /> Missed</span>
          </div>
        </div>
        <div className="overflow-x-auto pb-2">
          <table className="w-full min-w-[780px] border-separate border-spacing-y-1.5">
            <thead>
              <tr>
                <th className="text-left text-[11px] font-medium text-[var(--text-muted)] pr-3 w-44">Habit</th>
                {dayNumbers.map((d) => (
                  <th key={d} className="text-[10px] font-medium text-[var(--text-muted)] tabular-nums w-6">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activeHabits.map((h) => (
                <tr key={h.id}>
                  <td className="text-xs font-medium text-[var(--text)] pr-3 truncate max-w-[175px]">{h.name}</td>
                  {dayNumbers.map((d) => {
                    const date = `${monthKey}-${String(d).padStart(2, '0')}`;
                    const scheduled = h.scheduledDays.includes(getWeekdayIndex(date));
                    const log = data.habitLogs.find((l) => l.habitId === h.id && l.logDate === date);
                    return (
                      <td key={d} className="text-center">
                        <button
                          type="button"
                          onClick={() => cycleCell(h.id, date, log?.status)}
                          title={`${h.name} · ${date} (${log?.status ?? (scheduled ? 'unlogged' : 'not scheduled')})`}
                          className={cn(
                            'w-[22px] h-[22px] rounded-md border text-[10px] font-semibold leading-none inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-110',
                            cellStyle(log?.status, scheduled),
                          )}
                        >
                          {cellLabel(log?.status, scheduled)}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Monthly consistency chart */}
      <Card className="p-6 space-y-3">
        <h3 className="font-editorial text-lg font-medium">Daily Consistency %</h3>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={consistencyChart}>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={28} />
              <Tooltip
                formatter={(v) => [`${v}%`, 'Consistency']}
                contentStyle={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', fontSize: '12px' }}
              />
              <Bar dataKey="pct" fill="var(--accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Create Habit" width="sm">
        <form onSubmit={handleAddHabit} className="space-y-4">
          <Field label="Habit name">
            <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus placeholder="e.g. Morning sunlight walk" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {['Health', 'Education', 'Career', 'Communication', 'Brand', 'Mindset', 'Family'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Type">
              <Select value={habitType} onChange={(e) => setHabitType(e.target.value as 'boolean' | 'numeric')}>
                <option value="boolean">Yes / No</option>
                <option value="numeric">Numeric</option>
              </Select>
            </Field>
          </div>
          {habitType === 'numeric' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Daily target">
                <Input type="number" min="1" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
              </Field>
              <Field label="Unit">
                <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pages, min" />
              </Field>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save habit</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
