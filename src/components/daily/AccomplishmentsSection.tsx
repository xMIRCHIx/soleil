import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Paperclip,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { repository } from '../../data';
import { useDeleteItem, useUpsertItem } from '../../hooks/useSoleilData';
import { formatDisplayDate, formatTimeDisplay, getCurrentTimeHHMM, uid } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import {
  ACCOMPLISHMENT_CATEGORIES,
  WIN_BADGES,
  type AccomplishmentCategory,
  type AttachmentMeta,
  type DailyAccomplishment,
  type SoleilDatabaseSnapshot,
  type WinBadge,
} from '../../types/domain';
import { Badge, Button, Card, Field, Input, Modal, Select, Textarea, cn } from '../ui';

const QUICK_EXAMPLES = [
  { title: 'Built my personal life management software', category: 'Development' as AccomplishmentCategory },
  { title: 'Developed lecture recording software for my brother', category: 'Helping Others' as AccomplishmentCategory },
  { title: 'Completed my first stadium workout', category: 'Fitness' as AccomplishmentCategory },
];

const formatDur = (m: number) => {
  if (!m) return '';
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? `${h}h ${rem}m` : `${h}h`;
  }
  return `${m}m`;
};

export const AccomplishmentsSection: React.FC<{
  data: SoleilDatabaseSnapshot;
  activeDate: string;
  compact?: boolean;
}> = ({ data, activeDate, compact = false }) => {
  const user = useAppStore((s) => s.user);
  const setRoute = useAppStore((s) => s.setRoute);
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertAcc = useUpsertItem('accomplishments');
  const deleteAcc = useDeleteItem('accomplishments');

  const tz = data.profile.timezone || 'Asia/Kolkata';

  const [view, setView] = useState<'today' | 'history'>('today');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'wins'>('all');
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);

  const allItems = useMemo(
    () =>
      [...(data.accomplishments ?? [])].sort((a, b) => {
        const dCmp = b.entryDate.localeCompare(a.entryDate);
        if (dCmp !== 0) return dCmp;
        return (b.entryTime || '').localeCompare(a.entryTime || '');
      }),
    [data.accomplishments],
  );

  const dayItems = useMemo(
    () =>
      (data.accomplishments ?? [])
        .filter((a) => a.entryDate === activeDate)
        .sort((a, b) => (a.entryTime || '').localeCompare(b.entryTime || '')),
    [data.accomplishments, activeDate],
  );

  const historyGroups = useMemo(() => {
    const filtered = historyFilter === 'wins' ? allItems.filter((a) => Boolean(a.winBadge)) : allItems;
    const map = new Map<string, DailyAccomplishment[]>();
    filtered.forEach((item) => {
      const list = map.get(item.entryDate) ?? [];
      list.push(item);
      map.set(item.entryDate, list);
    });
    return Array.from(map.entries());
  }, [allItems, historyFilter]);

  const plannedDone = useMemo(
    () => data.tasks.filter((t) => t.dueDate === activeDate && t.completed),
    [data.tasks, activeDate],
  );

  const totalUnplannedMinutes = dayItems.reduce((sum, a) => sum + (a.minutesSpent || 0), 0);
  const totalAllMinutes = allItems.reduce((sum, a) => sum + (a.minutesSpent || 0), 0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DailyAccomplishment | null>(null);
  const [busy, setBusy] = useState(false);

  // Form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [entryDate, setEntryDate] = useState(activeDate);
  const [entryTime, setEntryTime] = useState(() => getCurrentTimeHHMM(tz));
  const [minutesSpent, setMinutesSpent] = useState('');
  const [category, setCategory] = useState<AccomplishmentCategory>('Development');
  const [skillsText, setSkillsText] = useState('');
  const [importance, setImportance] = useState<DailyAccomplishment['importance']>('medium');
  const [satisfaction, setSatisfaction] = useState(4);
  const [goalId, setGoalId] = useState('');
  const [winBadge, setWinBadge] = useState<WinBadge | ''>('');
  const [attachments, setAttachments] = useState<AttachmentMeta[]>([]);

  const openCreate = (preset?: { title: string; category: AccomplishmentCategory }) => {
    setEditing(null);
    setTitle(preset?.title ?? '');
    setDescription('');
    setEntryDate(activeDate);
    setEntryTime(getCurrentTimeHHMM(tz));
    setMinutesSpent('');
    setCategory(preset?.category ?? 'Development');
    setSkillsText('');
    setImportance('medium');
    setSatisfaction(4);
    setGoalId('');
    setWinBadge('');
    setAttachments([]);
    setShowMoreFields(false);
    setModalOpen(true);
  };

  const openEdit = (a: DailyAccomplishment) => {
    setEditing(a);
    setTitle(a.title);
    setDescription(a.description);
    setEntryDate(a.entryDate);
    setEntryTime(a.entryTime || getCurrentTimeHHMM(tz));
    setMinutesSpent(a.minutesSpent > 0 ? String(a.minutesSpent) : '');
    setCategory(a.category);
    setSkillsText((a.skills ?? []).join(', '));
    setImportance(a.importance);
    setSatisfaction(a.satisfaction);
    setGoalId(a.goalId ?? '');
    setWinBadge(a.winBadge ?? '');
    setAttachments(a.attachments ?? []);
    setShowMoreFields(Boolean(a.description || a.skills?.length || a.goalId || a.attachments?.length || a.importance !== 'medium'));
    setModalOpen(true);
  };

  const handleAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    try {
      const up = await repository.uploadPrivateFile(user.id, 'accomplishments', file);
      setAttachments((prev) => [
        ...prev,
        {
          id: uid('att'),
          name: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          storagePath: up.path,
          dataUrl: up.dataUrl,
          createdAt: new Date().toISOString(),
        },
      ]);
      pushToast({ message: 'Attachment added.', tone: 'success' });
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Upload failed.', tone: 'error' });
    }
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || busy) return;

    const isDup = (data.accomplishments ?? []).some(
      (a) =>
        a.id !== editing?.id &&
        a.entryDate === entryDate &&
        a.title.trim().toLowerCase() === cleanTitle.toLowerCase(),
    );
    if (isDup) {
      pushToast({ message: 'This accomplishment is already logged for that date.', tone: 'warning' });
      return;
    }

    setBusy(true);
    try {
      const now = new Date().toISOString();
      const record: DailyAccomplishment = {
        id: editing?.id ?? uid('accp'),
        entryDate,
        entryTime,
        title: cleanTitle,
        description: description.trim(),
        minutesSpent: Math.max(0, Number(minutesSpent) || 0),
        category,
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        attachments,
        importance,
        satisfaction,
        goalId: goalId || undefined,
        winBadge: winBadge || undefined,
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      };
      await upsertAcc.mutateAsync(record);
      setModalOpen(false);
      pushToast({
        message: record.winBadge
          ? `Saved as a ${record.winBadge}! Visible in History & Memory Jar.`
          : editing
            ? 'Accomplishment updated.'
            : 'Added to What I Did Today!',
        tone: 'success',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean || quickBusy) return;
    const isDup = (data.accomplishments ?? []).some(
      (a) => a.entryDate === activeDate && a.title.trim().toLowerCase() === clean.toLowerCase(),
    );
    if (isDup) {
      pushToast({ message: 'Already logged for today.', tone: 'warning' });
      return;
    }
    setQuickBusy(true);
    try {
      const now = new Date().toISOString();
      await upsertAcc.mutateAsync({
        id: uid('accp'),
        entryDate: activeDate,
        entryTime: getCurrentTimeHHMM(tz),
        title: clean,
        description: '',
        minutesSpent: 0,
        category: 'Other',
        skills: [],
        attachments: [],
        importance: 'medium',
        satisfaction: 4,
        createdAt: now,
        updatedAt: now,
      });
      setQuickTitle('');
      pushToast({ message: 'Saved! Edit anytime to add details.', tone: 'success' });
    } finally {
      setQuickBusy(false);
    }
  };

  const renderCard = (item: DailyAccomplishment) => {
    const linkedGoal = item.goalId ? data.goals.find((g) => g.id === item.goalId) : undefined;
    return (
      <Card
        key={item.id}
        className={cn(
          'p-3 sm:p-3.5 space-y-2',
          item.winBadge && 'border-[var(--secondary)]/45 bg-[var(--secondary-soft)]/20',
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {item.category !== 'Other' && (
                <Badge tone="accent" className="text-[10px] py-0.5">{item.category}</Badge>
              )}
              {item.winBadge && (
                <Badge tone="warm" className="text-[10px] py-0.5">
                  <Award className="w-2.5 h-2.5" /> {item.winBadge}
                </Badge>
              )}
              {item.importance === 'critical' && (
                <Badge tone="danger" className="text-[10px] py-0.5">Critical</Badge>
              )}
            </div>
            <p className="text-sm font-semibold text-[var(--text)] leading-snug break-words">
              {item.title}
            </p>
            {item.description && (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed break-words">
                {item.description}
              </p>
            )}
          </div>
          <div className="flex items-center -mr-1 -mt-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => openEdit(item)}
              title="Edit"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Delete"
              onClick={() => {
                deleteAcc.mutate(item.id);
                pushToast({ message: 'Removed accomplishment.' });
              }}
            >
              <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1.5 border-t border-[var(--border)]/70 text-[11px] text-[var(--text-muted)] tabular-nums">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span>{formatTimeDisplay(item.entryTime)}</span>
            {item.minutesSpent > 0 && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> {formatDur(item.minutesSpent)}
              </span>
            )}
            {linkedGoal && (
              <span className="truncate max-w-[160px] text-[var(--text-secondary)]">
                → {linkedGoal.title}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-0.5 text-[var(--secondary)] shrink-0">
            {Array.from({ length: item.satisfaction }).map((_, i) => (
              <Star key={i} className="w-2.5 h-2.5 fill-current" />
            ))}
          </span>
        </div>

        {item.skills.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.skills.map((s) => (
              <span
                key={s}
                className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-2)] text-[var(--text-secondary)]"
              >
                {s}
              </span>
            ))}
          </div>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-3">
      {/* Crisp mobile-first header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-0.5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>What I Did Today</span>
            <span className="text-[var(--text-muted)] font-normal tabular-nums">({dayItems.length})</span>
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {view === 'today'
              ? `Unplanned wins · ${plannedDone.length} planned done${totalUnplannedMinutes > 0 ? ` · ${formatDur(totalUnplannedMinutes)}` : ''}`
              : `${allItems.length} logged across all days${totalAllMinutes > 0 ? ` · ${formatDur(totalAllMinutes)} total` : ''}`}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <div className="inline-flex rounded-xl p-0.5 bg-[var(--surface-2)]/80 border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setView('today')}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors',
                view === 'today'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)]',
              )}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setView('history')}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer inline-flex items-center gap-1 transition-colors',
                view === 'history'
                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)]',
              )}
            >
              <History className="w-3 h-3" /> History ({allItems.length})
            </button>
          </div>
          <Button variant="primary" size="sm" onClick={() => openCreate()} className="shrink-0">
            <Plus className="w-3.5 h-3.5" /> Log win
          </Button>
        </div>
      </div>

      {view === 'today' ? (
        <div className="space-y-2.5">
          {/* Ultra-fast 1-line short entry — zero clutter */}
          <form onSubmit={handleQuickAdd} className="flex items-center gap-2">
            <Input
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Write a short win… e.g. Stadium workout done"
              className="h-10 text-sm"
            />
            <Button type="submit" variant="primary" size="sm" disabled={quickBusy || !quickTitle.trim()} className="h-10 px-3.5 shrink-0">
              {quickBusy ? '…' : 'Add'}
            </Button>
          </form>

          {dayItems.length === 0 ? (
            !compact ? (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {QUICK_EXAMPLES.map((ex) => (
                  <button
                    key={ex.title}
                    type="button"
                    onClick={() => openCreate(ex)}
                    className="text-[11px] text-left px-2.5 py-1 rounded-full bg-[var(--surface-2)]/75 text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] cursor-pointer transition-colors"
                  >
                    + {ex.title}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)] px-0.5">
                Keep it short — just type one line & hit <strong>Add</strong>. Use <strong>+ Log win</strong> for full details.
              </p>
            )
          ) : (
            <div className="space-y-2">{dayItems.map(renderCard)}</div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(
                [
                  ['all', `All (${allItems.length})`],
                  ['wins', `Personal Wins (${allItems.filter((a) => Boolean(a.winBadge)).length})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setHistoryFilter(k)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition-colors',
                    historyFilter === k
                      ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRoute('timeline')}
              className="text-[11px] text-[var(--accent)] inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              Full Timeline <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {historyGroups.length === 0 ? (
            <Card className="p-4 border-dashed border-[var(--border-strong)] text-xs text-[var(--text-muted)] text-center">
              No accomplishments logged yet. Past days will automatically show up here grouped by date.
            </Card>
          ) : (
            <div className="space-y-4">
              {historyGroups.map(([date, list]) => (
                <div key={date} className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      {formatDisplayDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                    <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                      {list.length} item(s)
                      {list.reduce((s, x) => s + (x.minutesSpent || 0), 0) > 0
                        ? ` · ${formatDur(list.reduce((s, x) => s + (x.minutesSpent || 0), 0))}`
                        : ''}
                    </span>
                  </div>
                  <div className="space-y-2">{list.map(renderCard)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Clean mobile-first Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Accomplishment' : 'What I Did Today'}
        subtitle="Even unplanned progress counts."
        width="lg"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <Field label="What did you do?">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              placeholder="e.g. Built lecture recording app for my brother"
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value as AccomplishmentCategory)}>
                {ACCOMPLISHMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Win badge (optional · shows in Memory Jar)">
              <Select value={winBadge} onChange={(e) => setWinBadge(e.target.value as WinBadge | '')}>
                <option value="">Regular accomplishment</option>
                {WIN_BADGES.map((wb) => (
                  <option key={wb} value={wb}>{wb}</option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Date">
              <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
            </Field>
            <Field label="Time">
              <Input type="time" value={entryTime} onChange={(e) => setEntryTime(e.target.value)} className="tabular-nums" />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Time spent (minutes, optional)">
              <Input
                type="number"
                min="0"
                max="1440"
                value={minutesSpent}
                onChange={(e) => setMinutesSpent(e.target.value)}
                placeholder="e.g. 60"
              />
            </Field>
            <Field label={`Satisfaction (${satisfaction}/5)`}>
              <div className="flex items-center justify-between sm:justify-start gap-1 h-10 px-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSatisfaction(n)}
                    className="p-1.5 cursor-pointer tap-spring"
                    aria-label={`${n} stars`}
                  >
                    <Star
                      className={cn(
                        'w-6 h-6 sm:w-5 sm:h-5',
                        n <= satisfaction ? 'text-[var(--secondary)] fill-current' : 'text-[var(--border-strong)]',
                      )}
                    />
                  </button>
                ))}
              </div>
            </Field>
          </div>

          {/* Collapsible extra details so mobile form stays compact & fast */}
          <button
            type="button"
            onClick={() => setShowMoreFields((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--surface-2)]/70 border border-[var(--border)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
          >
            <span>More details (notes, skills, goal, attachment)</span>
            {showMoreFields ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showMoreFields && (
            <div className="space-y-3 pt-1">
              <Field label="Description (optional)">
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="What happened, what you solved, or why it mattered…"
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Skills used or learned" hint="Comma separated">
                  <Input
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="React, Focus, Design"
                  />
                </Field>
                <Field label="Importance">
                  <Select value={importance} onChange={(e) => setImportance(e.target.value as DailyAccomplishment['importance'])}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </Select>
                </Field>
              </div>
              <Field label="Related goal (optional)">
                <Select value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                  <option value="">None</option>
                  {data.goals.filter((g) => g.status !== 'archived').map((g) => (
                    <option key={g.id} value={g.id}>{g.title}</option>
                  ))}
                </Select>
              </Field>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--accent)] cursor-pointer hover:underline py-1">
                <Paperclip className="w-3.5 h-3.5" /> Add attachment ({attachments.length})
                <input type="file" className="hidden" onChange={handleAttach} />
              </label>
            </div>
          )}

          {/* Mobile-friendly full-width primary action */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy} className="w-full sm:w-auto">
              {busy ? 'Saving…' : editing ? 'Update' : 'Save accomplishment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
