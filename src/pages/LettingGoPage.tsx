import React, { useState } from 'react';
import { Plus, Trash2, Wind } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  Textarea,
} from '../components/ui';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { getTodayISO, uid } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { LettingGoItem, SoleilDatabaseSnapshot } from '../types/domain';

export const LettingGoPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertItem = useUpsertItem('lettingGoItems');
  const deleteItem = useDeleteItem('lettingGoItems');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [addOpen, setAddOpen] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCat, setNewCat] = useState('Mindset');
  const [reflectTarget, setReflectTarget] = useState<LettingGoItem | null>(null);
  const [reflectionText, setReflectionText] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    const now = new Date().toISOString();
    await upsertItem.mutateAsync({
      id: uid('let'),
      commitment: newText.trim(),
      category: newCat.trim() || 'Mindset',
      reflections: [],
      archived: false,
      createdAt: now,
      updatedAt: now,
    });
    setNewText('');
    setAddOpen(false);
    pushToast({ message: 'Commitment added with kindness.', tone: 'success' });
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
        description="No shame scoring. No red streaks. Just gentle awareness of the habits and beliefs you are outgrowing."
        actions={
          <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4" /> Add commitment
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.lettingGoItems.map((item) => (
          <Card key={item.id} className="p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <Badge tone="neutral"><Wind className="w-3 h-3" /> {item.category}</Badge>
              <Button variant="ghost" size="icon" onClick={() => deleteItem.mutate(item.id)}>
                <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)] hover:text-[var(--danger)]" />
              </Button>
            </div>
            <p className="font-editorial text-lg font-medium leading-snug text-[var(--text)]">
              {item.commitment}
            </p>
            {item.reflections[0] && (
              <p className="text-xs italic text-[var(--text-secondary)] border-l-2 border-[var(--secondary)] pl-2.5 line-clamp-2">
                {item.reflections[0].date}: {item.reflections[0].note}
              </p>
            )}
            <div className="mt-auto pt-2 flex items-center justify-between">
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {item.reflections.length} reflection(s)
              </span>
              <Button variant="outline" size="sm" onClick={() => setReflectTarget(item)}>
                Reflect
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Commitment" width="sm">
        <form onSubmit={handleAdd} className="space-y-4">
          <Field label="What do I want to leave behind?"><Input value={newText} onChange={(e) => setNewText(e.target.value)} required autoFocus /></Field>
          <Field label="Theme"><Input value={newCat} onChange={(e) => setNewCat(e.target.value)} /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button><Button type="submit" variant="primary">Save</Button></div>
        </form>
      </Modal>

      <Modal open={Boolean(reflectTarget)} onClose={() => setReflectTarget(null)} title="Weekly Reflection" subtitle={reflectTarget?.commitment} width="sm">
        <form onSubmit={saveReflection} className="space-y-4">
          <Field label="How did this feel lately? (No judgment)">
            <Textarea value={reflectionText} onChange={(e) => setReflectionText(e.target.value)} rows={4} required autoFocus />
          </Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setReflectTarget(null)}>Cancel</Button><Button type="submit" variant="primary">Save reflection</Button></div>
        </form>
      </Modal>
    </div>
  );
};
