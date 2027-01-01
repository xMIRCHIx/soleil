import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Pencil, Plus, Trash2, Wind } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Textarea,
  cn,
} from '../components/ui';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { getTodayISO, uid } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { LettingGoItem, SoleilDatabaseSnapshot } from '../types/domain';

const HONORED_TOKEN = '[HONORED]';

export const LettingGoPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertItem = useUpsertItem('lettingGoItems');
  const deleteItem = useDeleteItem('lettingGoItems');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LettingGoItem | null>(null);
  const [newText, setNewText] = useState('');
  const [newCat, setNewCat] = useState('Mindset');
  const [reflectTarget, setReflectTarget] = useState<LettingGoItem | null>(null);
  const [reflectionText, setReflectionText] = useState('');

  const activeItems = useMemo(
    () => data.lettingGoItems.filter((i) => !i.archived),
    [data.lettingGoItems],
  );

  const isHonoredToday = (item: LettingGoItem) =>
    item.reflections.some((r) => r.date === todayISO && r.note === HONORED_TOKEN);

  const honoredCount = (item: LettingGoItem) =>
    new Set(item.reflections.filter((r) => r.note === HONORED_TOKEN).map((r) => r.date)).size;

  const realReflections = (item: LettingGoItem) =>
    item.reflections.filter((r) => r.note !== HONORED_TOKEN);

  const honoredTodayTotal = activeItems.filter(isHonoredToday).length;
  const pctToday = activeItems.length > 0 ? Math.round((honoredTodayTotal / activeItems.length) * 100) : 0;

  const toggleHonoredToday = async (item: LettingGoItem) => {
    const already = isHonoredToday(item);
    const nextReflections = already
      ? item.reflections.filter((r) => !(r.date === todayISO && r.note === HONORED_TOKEN))
      : [{ id: uid('ref'), date: todayISO, note: HONORED_TOKEN }, ...item.reflections];

    await upsertItem.mutateAsync({
      ...item,
      reflections: nextReflections,
    });
    if (!already) {
      pushToast({ message: 'Gently honored today. Proud of your awareness.', tone: 'success' });
    }
  };

  const openCreate = () => {
    setEditing(null);
    setNewText('');
    setNewCat('Mindset');
    setModalOpen(true);
  };

  const openEdit = (item: LettingGoItem) => {
    setEditing(item);
    setNewText(item.commitment);
    setNewCat(item.category);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    const now = new Date().toISOString();
    await upsertItem.mutateAsync({
      id: editing?.id ?? uid('let'),
      commitment: newText.trim(),
      category: newCat.trim() || 'Mindset',
      reflections: editing?.reflections ?? [],
      archived: editing?.archived ?? false,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    setNewText('');
    setEditing(null);
    setModalOpen(false);
    pushToast({ message: editing ? 'Commitment updated.' : 'Commitment added with kindness.', tone: 'success' });
  };

  const saveReflection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reflectTarget || !reflectionText.trim()) return;
    await upsertItem.mutateAsync({
      ...reflectTarget,
      reflections: [
        { id: uid('ref'), date: todayISO, note: reflectionText.trim() },
        ...reflectTarget.reflections,
      ],
    });
    setReflectionText('');
    setReflectTarget(null);
    pushToast({ message: 'Reflection saved privately.', tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quiet Boundaries"
        title="Letting Go"
        description="No shame scoring. No red streaks. Gently mark the days you honored a boundary or pause to reflect."
        actions={
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4" /> Add commitment
          </Button>
        }
      />

      {/* Calm, positive-only daily awareness bar */}
      <Card className="p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[var(--text-secondary)]">
            <strong className="text-[var(--text)] tabular-nums">{honoredTodayTotal}</strong> of {activeItems.length} boundaries honored today ({todayISO})
          </span>
          <span className="text-[var(--accent)] font-medium">Zero shame · every small pause counts</span>
        </div>
        <ProgressBar value={pctToday} tone="accent" />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {activeItems.map((item) => {
          const marked = isHonoredToday(item);
          const daysHonored = honoredCount(item);
          const notes = realReflections(item);
          return (
            <Card
              key={item.id}
              className={cn(
                'p-5 flex flex-col gap-3 transition-colors',
                marked && 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/35',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <Badge tone={marked ? 'accent' : 'neutral'}>
                  <Wind className="w-3 h-3" /> {item.category}
                </Badge>
                <div className="flex items-center gap-0.5">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(item)} title="Edit commitment">
                    <Pencil className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteItem.mutate(item.id)} title="Delete">
                    <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)] hover:text-[var(--danger)]" />
                  </Button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => toggleHonoredToday(item)}
                className="flex items-start gap-2.5 text-left group cursor-pointer"
              >
                {marked ? (
                  <CheckCircle2 className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5 check-pop" />
                ) : (
                  <Circle className="w-5 h-5 text-[var(--border-strong)] group-hover:text-[var(--accent)] shrink-0 mt-0.5 transition-colors" />
                )}
                <p
                  className={cn(
                    'font-editorial text-lg font-medium leading-snug',
                    marked ? 'text-[var(--accent)]' : 'text-[var(--text)]',
                  )}
                >
                  {item.commitment}
                </p>
              </button>

              {notes[0] && (
                <p className="text-xs italic text-[var(--text-secondary)] border-l-2 border-[var(--secondary)] pl-2.5 line-clamp-2">
                  {notes[0].date}: {notes[0].note}
                </p>
              )}

              <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)]">
                <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {daysHonored > 0 ? `Kept ${daysHonored}d · ` : ''}
                  {notes.length} note(s)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant={marked ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => toggleHonoredToday(item)}
                  >
                    {marked ? '✓ Honored' : 'Mark today'}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setReflectTarget(item)}>
                    Reflect
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Commitment' : 'Add Commitment'} width="sm">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="What do I want to leave behind?">
            <Input value={newText} onChange={(e) => setNewText(e.target.value)} required autoFocus />
          </Field>
          <Field label="Theme">
            <Input value={newCat} onChange={(e) => setNewCat(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reflectTarget)}
        onClose={() => setReflectTarget(null)}
        title="Weekly Reflection"
        subtitle={reflectTarget?.commitment}
        width="sm"
      >
        <div className="space-y-4">
          <form onSubmit={saveReflection} className="space-y-4">
            <Field label="How did this feel lately? (No judgment)">
              <Textarea value={reflectionText} onChange={(e) => setReflectionText(e.target.value)} rows={4} required autoFocus />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setReflectTarget(null)}>Cancel</Button>
              <Button type="submit" variant="primary">Save reflection</Button>
            </div>
          </form>

          {reflectTarget && realReflections(reflectTarget).length > 0 && (
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2 max-h-40 overflow-y-auto scroll-isolate">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Past notes</p>
              {realReflections(reflectTarget).map((r) => (
                <div key={r.id} className="p-2.5 rounded-xl bg-[var(--surface-2)]/70 text-xs">
                  <p className="text-[10px] text-[var(--text-muted)]">{r.date}</p>
                  <p className="text-[var(--text-secondary)] mt-0.5">{r.note}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
