import React, { useMemo, useState } from 'react';
import { Heart } from 'lucide-react';
import {
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Textarea,
  cn,
} from '../components/ui';
import { useUpsertItem } from '../hooks/useSoleilData';
import { getDaysInMonth, getTodayISO, uid } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import { MOOD_OPTIONS, type MoodOption, type SoleilDatabaseSnapshot } from '../types/domain';

const MOOD_TONE: Record<string, string> = {
  Happy: 'bg-[#28594A]/20 text-[#28594A] dark:text-[#9BC5AF]',
  Peaceful: 'bg-[#28594A]/15 text-[#28594A] dark:text-[#9BC5AF]',
  Excited: 'bg-[#D59A60]/25 text-[#A66A2E] dark:text-[#E5B079]',
  Motivated: 'bg-[#28594A]/25 text-[#28594A] dark:text-[#9BC5AF]',
  Neutral: 'bg-[var(--surface-2)] text-[var(--text-secondary)]',
  Confused: 'bg-[var(--secondary-soft)] text-[var(--secondary)]',
  Anxious: 'bg-[#D59A60]/20 text-[#9C652D] dark:text-[#E5B079]',
  Overwhelmed: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  Sad: 'bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  Lonely: 'bg-slate-200/60 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  Angry: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  Exhausted: 'bg-[var(--surface-2)] text-[var(--text-muted)]',
};

export const MoodPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertMood = useUpsertItem('moodLogs');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [date, setDate] = useState(todayISO);
  const [monthKey, setMonthKey] = useState(todayISO.slice(0, 7));

  const existing = data.moodLogs.find((m) => m.logDate === date);
  const [mood, setMood] = useState<MoodOption>(existing?.mood ?? 'Peaceful');
  const [intensity, setIntensity] = useState(existing?.intensity ?? 6);
  const [stress, setStress] = useState(existing?.stressLevel ?? 4);
  const [energy, setEnergy] = useState(existing?.energyLevel ?? 6);
  const [gratitude, setGratitude] = useState(existing?.gratitude ?? '');
  const [whatHelped, setWhatHelped] = useState(existing?.whatHelped ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');

  const selectDate = (d: string) => {
    setDate(d);
    const m = data.moodLogs.find((x) => x.logDate === d);
    setMood(m?.mood ?? 'Peaceful');
    setIntensity(m?.intensity ?? 6);
    setStress(m?.stressLevel ?? 4);
    setEnergy(m?.energyLevel ?? 6);
    setGratitude(m?.gratitude ?? '');
    setWhatHelped(m?.whatHelped ?? '');
    setNotes(m?.notes ?? '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    await upsertMood.mutateAsync({
      id: existing?.id ?? uid('mood'),
      logDate: date,
      mood,
      intensity,
      stressLevel: stress,
      energyLevel: energy,
      gratitude: gratitude.trim(),
      whatHelped: whatHelped.trim(),
      notes: notes.trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    pushToast({ message: 'Thank you for checking in with yourself.', tone: 'success' });
  };

  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const days = Array.from({ length: getDaysInMonth(year, month) }, (_, i) => i + 1);

  const gentleInsight = useMemo(() => {
    const recent = data.moodLogs.filter((m) => m.logDate.startsWith(monthKey));
    if (recent.length === 0) return 'Whenever you feel like checking in, this space listens without judgment.';
    const freq = new Map<string, number>();
    recent.forEach((m) => freq.set(m.mood, (freq.get(m.mood) ?? 0) + 1));
    const top = Array.from(freq.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
    const avgSleep = data.healthLogs
      .filter((h) => h.logDate.startsWith(monthKey) && h.sleepHours > 0)
      .reduce((acc, h, _, arr) => acc + h.sleepHours / arr.length, 0);
    return `You checked in ${recent.length} day(s) this month. Most frequent feeling: ${top}.${avgSleep > 0 ? ` Average sleep logged: ${avgSleep.toFixed(1)} hrs.` : ''} Your worth is never measured by productivity.`;
  }, [data.moodLogs, data.healthLogs, monthKey]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Emotional Check-In"
        title="Mood & Mental Well-Being"
        description="A soft, non-judgmental space to notice how you feel. Rest and hard days are allowed here."
        actions={<Input type="date" value={date} onChange={(e) => selectDate(e.target.value)} className="w-auto h-9" />}
      />

      <Card className="p-5 bg-[var(--accent-soft)]/50 border-[var(--accent)]/20 flex items-start gap-3">
        <Heart className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{gentleInsight}</p>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-6">
          <form onSubmit={handleSave} className="space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-secondary)]">How are you feeling on {date}?</p>
              <div className="flex flex-wrap gap-2">
                {MOOD_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={cn(
                      'px-3.5 py-2 rounded-full text-xs font-medium border cursor-pointer transition-all',
                      mood === m
                        ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent shadow-sm'
                        : 'bg-[var(--surface-2)]/60 border-transparent text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1.5">
                <span className="flex justify-between"><span>Intensity</span><strong>{intensity}/10</strong></span>
                <input type="range" min="1" max="10" value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </label>
              <label className="space-y-1.5">
                <span className="flex justify-between"><span>Stress</span><strong>{stress}/10</strong></span>
                <input type="range" min="1" max="10" value={stress} onChange={(e) => setStress(Number(e.target.value))} className="w-full accent-[var(--secondary)]" />
              </label>
              <label className="space-y-1.5">
                <span className="flex justify-between"><span>Energy</span><strong>{energy}/10</strong></span>
                <input type="range" min="1" max="10" value={energy} onChange={(e) => setEnergy(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
              </label>
            </div>

            <Field label="Something I'm grateful for">
              <Input value={gratitude} onChange={(e) => setGratitude(e.target.value)} placeholder="Even something tiny…" />
            </Field>
            <Field label="What helped today?">
              <Input value={whatHelped} onChange={(e) => setWhatHelped(e.target.value)} placeholder="A walk, music, talking to family, quiet rest…" />
            </Field>
            <Field label="Personal notes">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" variant="primary">Save check-in</Button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-5 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-editorial text-lg font-medium">Mood Calendar</h3>
            <Input type="month" value={monthKey} onChange={(e) => setMonthKey(e.target.value)} className="w-auto h-8 text-xs" />
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const iso = `${monthKey}-${String(d).padStart(2, '0')}`;
              const log = data.moodLogs.find((m) => m.logDate === iso);
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => selectDate(iso)}
                  title={log ? `${iso}: ${log.mood}` : iso}
                  className={cn(
                    'aspect-square rounded-lg text-[11px] font-medium flex flex-col items-center justify-center border cursor-pointer transition-transform hover:scale-105',
                    log ? `${MOOD_TONE[log.mood] ?? 'bg-[var(--accent-soft)]'} border-transparent` : 'border-[var(--border)] text-[var(--text-muted)]',
                    date === iso && 'ring-2 ring-[var(--accent)]',
                  )}
                >
                  <span>{d}</span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};
