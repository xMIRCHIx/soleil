import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Plus, Sparkles } from 'lucide-react';
import { useSetHabitLogSync, useUpsertItem } from '../../hooks/useSoleilData';
import { calculateDailySummaryMetrics } from '../../lib/analytics';
import { formatDisplayDate, uid } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import type { DailySummary, GuidedReflectionAnswers, SoleilDatabaseSnapshot } from '../../types/domain';
import { Badge, Button, Card, Input, Textarea, cn } from '../ui';

const REFLECTION_QUESTIONS: Array<{
  key: keyof GuidedReflectionAnswers;
  question: string;
  placeholder: string;
}> = [
  { key: 'accomplished', question: 'What did I accomplish today?', placeholder: 'Planned or unplanned — every honest step counts…' },
  { key: 'learned', question: 'What did I learn today?', placeholder: 'A skill, insight, mistake, or quiet realization…' },
  { key: 'feltAndWhy', question: 'How did I feel today and why?', placeholder: 'Check in gently without judgment…' },
  { key: 'madeHappy', question: 'What made me happy today?', placeholder: 'A laugh, a small win, a calm moment…' },
  { key: 'doneBetter', question: 'What could I have done better?', placeholder: 'Kind feedback for tomorrow…' },
  { key: 'gratefulFor', question: 'What am I grateful for?', placeholder: 'People, health, moments, lessons…' },
  { key: 'challenges', question: 'What challenges did I face?', placeholder: 'What felt heavy or tricky today?' },
  { key: 'selfCare', question: 'What did I do for myself today?', placeholder: 'Rest, food, water, boundaries, joy…' },
  { key: 'tomorrowPriorities', question: 'What are my three priorities for tomorrow?', placeholder: 'Write 1–3 calm, clear priorities…' },
];

const emptyAnswers = (): GuidedReflectionAnswers => ({
  accomplished: '',
  learned: '',
  feltAndWhy: '',
  madeHappy: '',
  doneBetter: '',
  gratefulFor: '',
  challenges: '',
  selfCare: '',
  tomorrowPriorities: '',
});

export const GuidedReflectionPanel: React.FC<{
  data: SoleilDatabaseSnapshot;
  defaultDate: string;
}> = ({ data, defaultDate }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertSummary = useUpsertItem('dailySummaries');
  const setHabitLog = useSetHabitLogSync();

  const [date, setDate] = useState(defaultDate);
  const [expanded, setExpanded] = useState<Set<keyof GuidedReflectionAnswers>>(
    () => new Set(['accomplished', 'learned', 'gratefulFor']),
  );

  const existing = useMemo(
    () => (data.dailySummaries ?? []).find((s) => s.summaryDate === date),
    [data.dailySummaries, date],
  );

  const [answers, setAnswers] = useState<GuidedReflectionAnswers>(emptyAnswers);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAnswers({
      ...emptyAnswers(),
      ...(existing?.reflectionAnswers ?? {}),
    });
  }, [date, existing?.id]);

  // Suggestions for Question 1 from REAL completed tasks + unplanned accomplishments
  const suggestions = useMemo(() => {
    const tasks = data.tasks.filter((t) => t.dueDate === date && t.completed).map((t) => t.title);
    const acc = (data.accomplishments ?? []).filter((a) => a.entryDate === date).map((a) => a.title);
    return Array.from(new Set([...acc, ...tasks]));
  }, [data.tasks, data.accomplishments, date]);

  const toggleExpand = (key: keyof GuidedReflectionAnswers) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const insertSuggestion = (text: string) => {
    setAnswers((prev) => {
      const cur = prev.accomplished.trim();
      if (cur.toLowerCase().includes(text.toLowerCase())) return prev;
      return {
        ...prev,
        accomplished: cur ? `${cur}\n• ${text}` : `• ${text}`,
      };
    });
    setExpanded((prev) => new Set(prev).add('accomplished'));
  };

  const persistReflection = async (markFinished: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const metrics = calculateDailySummaryMetrics(data, date);
      const prioLines = answers.tomorrowPriorities
        .split('\n')
        .map((l) => l.replace(/^[-•\d.)\s]+/, '').trim())
        .filter(Boolean)
        .slice(0, 3);

      const record: DailySummary = {
        id: existing?.id ?? uid('eod'),
        summaryDate: date,
        biggestAchievement: existing?.biggestAchievement ?? '',
        lessonsLearned: answers.learned.trim() || existing?.lessonsLearned || '',
        tomorrowPriorities: prioLines.length > 0 ? prioLines : existing?.tomorrowPriorities ?? [],
        prioritiesCommitted: existing?.prioritiesCommitted ?? false,
        metricsSnapshot: metrics,
        reflectionAnswers: answers,
        reflectionCompleted: markFinished || Boolean(existing?.reflectionCompleted),
        closedAt: existing?.closedAt,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await upsertSummary.mutateAsync(record);

      // Automatically complete the linked "Self-reflection" daily habit when manually finished!
      if (markFinished) {
        const reflHabit = data.habits.find((h) => /self.?reflection/i.test(h.name) && !h.archived);
        if (reflHabit) {
          await setHabitLog.mutateAsync({
            habitId: reflHabit.id,
            logDate: date,
            status: 'completed',
            value: reflHabit.targetValue,
            note: 'Completed via Guided Self-Reflection',
          });
        }
        pushToast({
          message: 'Reflection saved & Self-Reflection habit marked completed!',
          tone: 'success',
        });
      } else {
        pushToast({ message: 'Reflection draft saved — continue anytime.', tone: 'success' });
      }
    } finally {
      setSaving(false);
    }
  };

  const answeredCount = REFLECTION_QUESTIONS.filter((q) => answers[q.key].trim().length > 0).length;

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-editorial text-xl font-medium">Guided Self-Reflection</h2>
            {existing?.reflectionCompleted ? (
              <Badge tone="accent">
                <CheckCircle2 className="w-3 h-3" /> Completed
              </Badge>
            ) : (
              <Badge tone="neutral">{answeredCount}/9 answered (optional)</Badge>
            )}
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {formatDisplayDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · Answer only what speaks to you.
          </p>
        </div>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto h-9 text-xs" />
      </Card>

      <div className="space-y-2.5">
        {REFLECTION_QUESTIONS.map((q, idx) => {
          const isOpen = expanded.has(q.key);
          const hasText = answers[q.key].trim().length > 0;
          return (
            <Card key={q.key} className="overflow-hidden">
              <button
                type="button"
                onClick={() => toggleExpand(q.key)}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--surface-2)]/40 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'w-6 h-6 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 tabular-nums',
                      hasText ? 'bg-[var(--accent)] text-[var(--accent-text)]' : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
                    )}
                  >
                    {hasText ? '✓' : idx + 1}
                  </span>
                  <span className="font-editorial text-base sm:text-lg font-medium text-[var(--text)] leading-snug">
                    {q.question}
                  </span>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-4 sm:px-5 pb-4 space-y-2.5">
                  {q.key === 'accomplished' && suggestions.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-[var(--secondary)]" />
                        Tap to add from today’s completed tasks &amp; wins:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {suggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => insertSuggestion(s)}
                            className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-medium hover:opacity-85 cursor-pointer"
                          >
                            <Plus className="w-2.5 h-2.5" /> {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <Textarea
                    value={answers[q.key]}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))}
                    rows={3}
                    placeholder={q.placeholder}
                    className="font-editorial text-[15px]"
                  />
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <p className="text-[11px] text-[var(--text-muted)]">
          Finishing marks your daily <strong>Self-Reflection</strong> habit complete automatically.
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={saving} onClick={() => void persistReflection(false)}>
            Save Draft
          </Button>
          <Button variant="primary" disabled={saving} onClick={() => void persistReflection(true)}>
            <CheckCircle2 className="w-4 h-4" /> Finish Reflection
          </Button>
        </div>
      </div>
    </div>
  );
};
