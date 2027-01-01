import React, { useMemo, useState } from 'react';
import {
  Award,
  Clock,
  Paperclip,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { repository } from '../../data';
import { useDeleteItem, useUpsertItem } from '../../hooks/useSoleilData';
import { formatTimeDisplay, getCurrentTimeHHMM, uid } from '../../lib/dates';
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

export const AccomplishmentsSection: React.FC<{
  data: SoleilDatabaseSnapshot;
  activeDate: string;
  compact?: boolean;
}> = ({ data, activeDate, compact = false }) => {
  const user = useAppStore((s) => s.user);
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertAcc = useUpsertItem('accomplishments');
  const deleteAcc = useDeleteItem('accomplishments');

  const tz = data.profile.timezone || 'Asia/Kolkata';

  const dayItems = useMemo(
    () =>
      (data.accomplishments ?? [])
        .filter((a) => a.entryDate === activeDate)
        .sort((a, b) => (a.entryTime || '').localeCompare(b.entryTime || '')),
    [data.accomplishments, activeDate],
  );

  const plannedDone = useMemo(
    () => data.tasks.filter((t) => t.dueDate === activeDate && t.completed),
    [data.tasks, activeDate],
  );

  const totalUnplannedMinutes = dayItems.reduce((sum, a) => sum + (a.minutesSpent || 0), 0);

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

    // Prevent duplicate entry on the same date (case-insensitive)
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
        message: record.winBadge ? `Saved as a ${record.winBadge}! Also visible in Memory Jar.` : editing ? 'Accomplishment updated.' : 'Added to What I Did Today!',
        tone: 'success',
      });
    } finally {
      setBusy(false);
    }
  };

  const formatDur = (m: number) => {
    if (!m) return '';
    if (m >= 60) {
      const h = Math.floor(m / 60);
      const rem = m % 60;
      return rem ? `${h}h ${rem}m` : `${h}h`;
    }
    return `${m}m`;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> What I Did Today ({dayItems.length})
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Unplanned productive work — separate from planned tasks ({plannedDone.length} done)
            {totalUnplannedMinutes > 0 ? ` · ${formatDur(totalUnplannedMinutes)} logged` : ''}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => openCreate()}>
          <Plus className="w-3.5 h-3.5" /> Log win
        </Button>
      </div>

      {dayItems.length === 0 ? (
        <Card className={cn('border-dashed border-[var(--border-strong)] space-y-3', compact ? 'p-4' : 'p-5')}>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Built something unexpected? Helped someone? Had a great workout? Record unplanned progress here so nothing meaningful goes unnoticed.
          </p>
          {!compact && (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_EXAMPLES.map((ex) => (
                <button
                  key={ex.title}
                  type="button"
                  onClick={() => openCreate(ex)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--surface-2)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] cursor-pointer transition-colors"
                >
                  + {ex.title}
                </button>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-2">
          {dayItems.map((item) => {
            const linkedGoal = item.goalId ? data.goals.find((g) => g.id === item.goalId) : undefined;
            return (
              <Card
                key={item.id}
                className={cn(
                  'p-3.5 flex items-start justify-between gap-3',
                  item.winBadge && 'border-[var(--secondary)]/45 bg-[var(--secondary-soft)]/25',
                )}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-[var(--text)]">{item.title}</span>
                    {item.winBadge && (
                      <Badge tone="warm">
                        <Award className="w-2.5 h-2.5" /> {item.winBadge}
                      </Badge>
                    )}
                    <Badge tone="accent">{item.category}</Badge>
                    {item.importance === 'critical' && <Badge tone="danger">Critical</Badge>}
                  </div>
                  {item.description && (
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                    <span>{formatTimeDisplay(item.entryTime)}</span>
                    {item.minutesSpent > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatDur(item.minutesSpent)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5 text-[var(--secondary)]">
                      {Array.from({ length: item.satisfaction }).map((_, i) => (
                        <Star key={i} className="w-2.5 h-2.5 fill-current" />
                      ))}
                    </span>
                    {linkedGoal && <span className="truncate max-w-[180px]">Goal: {linkedGoal.title}</span>}
                  </div>
                  {item.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {item.skills.map((s) => (
                        <span key={s} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-2)] text-[var(--text-secondary)]">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center shrink-0">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(item)} title="Edit">
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Delete"
                    onClick={() => {
                      deleteAcc.mutate(item.id);
                      pushToast({ message: 'Removed accomplishment.' });
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Accomplishment' : 'What I Did Today'}
        subtitle="Record productive work even if it wasn't on your original to-do list."
        width="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Title">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              placeholder="e.g. Developed lecture recording software for my brother"
            />
          </Field>
          <Field label="Description (optional)">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="What happened, what you solved, or why it mattered…"
            />
          </Field>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Field label="Date">
              <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
            </Field>
            <Field label="Time">
              <Input type="time" value={entryTime} onChange={(e) => setEntryTime(e.target.value)} className="tabular-nums" />
            </Field>
            <Field label="Time spent (min)" hint="Optional">
              <Input type="number" min="0" max="1440" value={minutesSpent} onChange={(e) => setMinutesSpent(e.target.value)} placeholder="e.g. 90" />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value as AccomplishmentCategory)}>
                {ACCOMPLISHMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Skills used or learned" hint="Comma separated">
              <Input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="React, Problem Solving, Video" />
            </Field>
            <Field label="Related goal (optional)">
              <Select value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                <option value="">None</option>
                {data.goals.filter((g) => g.status !== 'archived').map((g) => (
                  <option key={g.id} value={g.id}>{g.title}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Mark as Personal Win (shows in Memory Jar)">
              <Select value={winBadge} onChange={(e) => setWinBadge(e.target.value as WinBadge | '')}>
                <option value="">Regular accomplishment</option>
                {WIN_BADGES.map((wb) => (
                  <option key={wb} value={wb}>{wb}</option>
                ))}
              </Select>
            </Field>
            <Field label={`Personal satisfaction (${satisfaction}/5)`}>
              <div className="flex items-center gap-1.5 h-10">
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
                        'w-5 h-5',
                        n <= satisfaction ? 'text-[var(--secondary)] fill-current' : 'text-[var(--border-strong)]',
                      )}
                    />
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--accent)] cursor-pointer hover:underline">
              <Paperclip className="w-3.5 h-3.5" /> Add optional attachment ({attachments.length})
              <input type="file" className="hidden" onChange={handleAttach} />
            </label>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={busy}>
                {busy ? 'Saving…' : editing ? 'Update' : 'Save accomplishment'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
