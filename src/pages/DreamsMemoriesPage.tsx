import React, { useMemo, useState } from 'react';
import { Award, CalendarHeart, MapPin, Plus, Shuffle, Sparkles, Star, Trash2, Users } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Tabs,
  Textarea,
  cn,
} from '../components/ui';
import { repository } from '../data';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { getTodayISO, uid } from '../lib/dates';
import { formatINR, paiseToRupees, rupeesToPaise } from '../lib/money';
import { useAppStore } from '../store/useAppStore';
import type { Dream, MemoryItem, SoleilDatabaseSnapshot } from '../types/domain';

export const DreamsMemoriesPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const user = useAppStore((s) => s.user);
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const pushToast = useAppStore((s) => s.pushToast);

  const upsertDream = useUpsertItem('dreams');
  const deleteDream = useDeleteItem('dreams');
  const upsertMemory = useUpsertItem('memories');
  const deleteMemory = useDeleteItem('memories');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [tab, setTab] = useState<'dreams' | 'memories'>('dreams');
  const [jarFilter, setJarFilter] = useState<'all' | 'memories' | 'wins'>('all');
  const [dreamModal, setDreamModal] = useState(false);
  const [editingDream, setEditingDream] = useState<Dream | null>(null);
  const [memModal, setMemModal] = useState(false);
  const [randomMem, setRandomMem] = useState<MemoryItem | null>(null);

  // Dream form
  const [dTitle, setDTitle] = useState('');
  const [dDesc, setDDesc] = useState('');
  const [dImg, setDImg] = useState('');
  const [dBudget, setDBudget] = useState('0');
  const [dSaved, setDSaved] = useState('0');
  const [dTarget, setDTarget] = useState('');
  const [dRefl, setDRefl] = useState('');

  // Memory form
  const [mTitle, setMTitle] = useState('');
  const [mDate, setMDate] = useState(todayISO);
  const [mStory, setMStory] = useState('');
  const [mLoc, setMLoc] = useState('');
  const [mPeople, setMPeople] = useState('');
  const [mPhoto, setMPhoto] = useState<string | undefined>(undefined);

  const pureMemories = useMemo(
    () =>
      data.memories.filter(
        (m) =>
          m.location !== '__SOLEIL_BIRTHDAY__' &&
          m.location !== '__SOLEIL_ANNIVERSARY__' &&
          m.location !== '__SOLEIL_EVENT__',
      ),
    [data.memories],
  );

  const personalWins = useMemo(
    () =>
      (data.accomplishments ?? [])
        .filter((a) => Boolean(a.winBadge))
        .sort((a, b) => b.entryDate.localeCompare(a.entryDate)),
    [data.accomplishments],
  );

  const onThisDay = useMemo(
    () => pureMemories.filter((m) => m.memoryDate.slice(5) === todayISO.slice(5)),
    [pureMemories, todayISO],
  );

  const openDream = (d?: Dream) => {
    setEditingDream(d ?? null);
    setDTitle(d?.title ?? '');
    setDDesc(d?.description ?? '');
    setDImg(d?.imageUrl ?? '');
    setDBudget(String(paiseToRupees(d?.estimatedBudgetPaise ?? 0)));
    setDSaved(String(paiseToRupees(d?.savedPaise ?? 0)));
    setDTarget(d?.targetDate ?? '');
    setDRefl(d?.reflection ?? '');
    setDreamModal(true);
  };

  const saveDream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dTitle.trim()) return;
    const now = new Date().toISOString();
    await upsertDream.mutateAsync({
      id: editingDream?.id ?? uid('drm'),
      title: dTitle.trim(),
      description: dDesc.trim(),
      imageUrl: dImg.trim(),
      estimatedBudgetPaise: rupeesToPaise(dBudget),
      savedPaise: rupeesToPaise(dSaved),
      targetDate: dTarget || undefined,
      milestones: editingDream?.milestones ?? [],
      achievedDate: editingDream?.achievedDate,
      reflection: dRefl.trim(),
      createdAt: editingDream?.createdAt ?? now,
      updatedAt: now,
    });
    setDreamModal(false);
    pushToast({ message: 'Dream saved.', tone: 'success' });
  };

  const uploadMemPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    try {
      const up = await repository.uploadPrivateFile(user.id, 'memories', file);
      setMPhoto(up.dataUrl);
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Upload failed.', tone: 'error' });
    }
    e.target.value = '';
  };

  const saveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    const now = new Date().toISOString();
    await upsertMemory.mutateAsync({
      id: uid('mem'),
      title: mTitle.trim(),
      memoryDate: mDate,
      story: mStory.trim(),
      location: mLoc.trim(),
      people: mPeople.trim(),
      isFavorite: false,
      photoDataUrl: mPhoto,
      createdAt: now,
      updatedAt: now,
    });
    setMTitle('');
    setMStory('');
    setMLoc('');
    setMPeople('');
    setMPhoto(undefined);
    setMemModal(false);
    pushToast({ message: 'Memory saved to your jar.', tone: 'success' });
  };

  const pickRandom = () => {
    if (pureMemories.length === 0) return;
    const r = pureMemories[Math.floor(Math.random() * pureMemories.length)];
    setRandomMem(r);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Life Worth Remembering"
        title="Dreams & Memory Jar"
        description="Hold the future you are building alongside the small moments already worth treasuring."
        actions={
          <>
            {tab === 'memories' && pureMemories.length > 0 && (
              <Button variant="outline" size="sm" onClick={pickRandom}>
                <Shuffle className="w-3.5 h-3.5" /> Random memory
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={() => (tab === 'dreams' ? openDream() : setMemModal(true))}>
              <Plus className="w-4 h-4" /> {tab === 'dreams' ? 'New dream' : 'Save memory'}
            </Button>
          </>
        }
      />

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as 'dreams' | 'memories')}
        options={[
          { value: 'dreams', label: 'Dream Board', count: data.dreams.length },
          { value: 'memories', label: 'Memory Jar', count: pureMemories.length + personalWins.length },
        ]}
      />

      {tab === 'dreams' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.dreams.map((d) => {
            const pct = d.estimatedBudgetPaise > 0 ? Math.min(100, Math.round((d.savedPaise / d.estimatedBudgetPaise) * 100)) : d.achievedDate ? 100 : 0;
            return (
              <Card key={d.id} className="overflow-hidden flex flex-col">
                {d.imageUrl && (
                  <img src={d.imageUrl} alt={d.title} className="w-full h-36 object-cover" />
                )}
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => openDream(d)} className="text-left font-editorial text-lg font-medium hover:underline cursor-pointer">
                      {d.title}
                    </button>
                    <Button variant="ghost" size="icon" onClick={() => deleteDream.mutate(d.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)] hover:text-[var(--danger)]" />
                    </Button>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{d.description}</p>
                  {d.estimatedBudgetPaise > 0 && (
                    <div className="space-y-1.5 mt-auto pt-2">
                      <div className="flex justify-between text-[11px] tabular-nums text-[var(--text-muted)]">
                        <span>Saved {formatINR(d.savedPaise, { hide: hideAmounts })}</span>
                        <span>Goal {formatINR(d.estimatedBudgetPaise, { hide: hideAmounts })}</span>
                      </div>
                      <ProgressBar value={pct} tone="warm" />
                    </div>
                  )}
                  {d.targetDate && (
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">Target: {d.targetDate}</p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `All (${pureMemories.length + personalWins.length})`],
                ['memories', `Memories (${pureMemories.length})`],
                ['wins', `Personal Wins (${personalWins.length})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setJarFilter(val)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors',
                  jarFilter === val
                    ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {onThisDay.length > 0 && jarFilter !== 'wins' && (
            <Card className="p-5 bg-[var(--secondary-soft)]/40 border-[var(--secondary)]/30 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--secondary)] flex items-center gap-1.5">
                <CalendarHeart className="w-3.5 h-3.5" /> On This Day
              </p>
              {onThisDay.map((m) => (
                <p key={m.id} className="text-sm font-editorial">{m.memoryDate}: {m.title}</p>
              ))}
            </Card>
          )}

          {(jarFilter === 'all' ? pureMemories.length + personalWins.length : jarFilter === 'memories' ? pureMemories.length : personalWins.length) === 0 ? (
            <EmptyState
              icon={<Sparkles className="w-5 h-5" />}
              title={jarFilter === 'wins' ? 'No Personal Wins marked yet' : 'Your Memory Jar is waiting'}
              description={
                jarFilter === 'wins'
                  ? 'Mark any entry in “What I Did Today” as a Small Win, Major Achievement, Milestone, Beautiful Memory, or First Time Experience.'
                  : 'Save a quiet laugh, a trip, a proud evening, or a moment with family.'
              }
              action={
                jarFilter !== 'wins' ? (
                  <Button variant="primary" onClick={() => setMemModal(true)}>
                    <Plus className="w-4 h-4" /> Add first memory
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-6">
              {jarFilter !== 'memories' && personalWins.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--secondary)] flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" /> Personal Wins & Milestones
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {personalWins.map((w) => (
                      <Card key={w.id} className="p-5 space-y-2.5 flex flex-col border-[var(--secondary)]/30">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-handwriting text-lg text-[var(--secondary)]">{w.entryDate}</span>
                          <Badge tone="warm">{w.winBadge}</Badge>
                        </div>
                        <h3 className="font-editorial text-lg font-medium">{w.title}</h3>
                        {w.description && (
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{w.description}</p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-2 text-[11px] text-[var(--text-muted)]">
                          <Badge tone="outline">{w.category}</Badge>
                          <span className="inline-flex items-center gap-0.5 text-[var(--secondary)]">
                            {Array.from({ length: w.satisfaction }).map((_, i) => (
                              <Star key={i} className="w-3 h-3 fill-current" />
                            ))}
                          </span>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {jarFilter !== 'wins' && pureMemories.length > 0 && (
                <div className="space-y-3">
                  {jarFilter === 'all' && personalWins.length > 0 && (
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Saved Memories
                    </p>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...pureMemories].sort((a, b) => b.memoryDate.localeCompare(a.memoryDate)).map((m) => (
                      <Card key={m.id} className="overflow-hidden flex flex-col">
                        {m.photoDataUrl && (
                          <img src={m.photoDataUrl} alt={m.title} className="w-full h-44 object-cover" />
                        )}
                        <div className="p-5 space-y-2.5 flex-1 flex flex-col">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-handwriting text-lg text-[var(--secondary)]">{m.memoryDate}</span>
                            <div className="flex gap-1">
                              <Button variant="ghost" size="icon" onClick={() => upsertMemory.mutate({ ...m, isFavorite: !m.isFavorite })}>
                                <Star className={cn('w-3.5 h-3.5', m.isFavorite && 'text-[var(--secondary)] fill-current')} />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => deleteMemory.mutate(m.id)}>
                                <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                              </Button>
                            </div>
                          </div>
                          <h3 className="font-editorial text-lg font-medium">{m.title}</h3>
                          {m.story && <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{m.story}</p>}
                          <div className="flex flex-wrap gap-2 mt-auto pt-2 text-[11px] text-[var(--text-muted)]">
                            {m.location && <Badge tone="outline"><MapPin className="w-2.5 h-2.5" /> {m.location}</Badge>}
                            {m.people && <Badge tone="outline"><Users className="w-2.5 h-2.5" /> {m.people}</Badge>}
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Dream Modal */}
      <Modal open={dreamModal} onClose={() => setDreamModal(false)} title={editingDream ? 'Edit Dream' : 'New Dream'}>
        <form onSubmit={saveDream} className="space-y-4">
          <Field label="Title"><Input value={dTitle} onChange={(e) => setDTitle(e.target.value)} required /></Field>
          <Field label="Description"><Textarea value={dDesc} onChange={(e) => setDDesc(e.target.value)} rows={2} /></Field>
          <Field label="Inspiration image URL (optional)"><Input value={dImg} onChange={(e) => setDImg(e.target.value)} placeholder="https://…" /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Budget (₹)"><Input type="number" value={dBudget} onChange={(e) => setDBudget(e.target.value)} /></Field>
            <Field label="Saved (₹)"><Input type="number" value={dSaved} onChange={(e) => setDSaved(e.target.value)} /></Field>
            <Field label="Target date"><Input type="date" value={dTarget} onChange={(e) => setDTarget(e.target.value)} /></Field>
          </div>
          <Field label="Reflection"><Textarea value={dRefl} onChange={(e) => setDRefl(e.target.value)} rows={2} /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setDreamModal(false)}>Cancel</Button><Button type="submit" variant="primary">Save dream</Button></div>
        </form>
      </Modal>

      {/* Memory Modal */}
      <Modal open={memModal} onClose={() => setMemModal(false)} title="Place a Memory in the Jar">
        <form onSubmit={saveMemory} className="space-y-4">
          <Field label="Title"><Input value={mTitle} onChange={(e) => setMTitle(e.target.value)} required autoFocus /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><Input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} /></Field>
            <Field label="Location"><Input value={mLoc} onChange={(e) => setMLoc(e.target.value)} placeholder="City or place" /></Field>
          </div>
          <Field label="People involved"><Input value={mPeople} onChange={(e) => setMPeople(e.target.value)} placeholder="Family, friends, solo…" /></Field>
          <Field label="Story"><Textarea value={mStory} onChange={(e) => setMStory(e.target.value)} rows={3} /></Field>
          <Field label="Photo (optional)">
            <input type="file" accept="image/*" onChange={uploadMemPhoto} className="text-xs text-[var(--text-muted)]" />
          </Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setMemModal(false)}>Cancel</Button><Button type="submit" variant="primary">Save memory</Button></div>
        </form>
      </Modal>

      {/* Random Memory Modal */}
      <Modal open={Boolean(randomMem)} onClose={() => setRandomMem(null)} title="A Memory From Your Jar" width="sm">
        {randomMem && (
          <div className="space-y-3 text-center">
            {randomMem.photoDataUrl && <img src={randomMem.photoDataUrl} alt={randomMem.title} className="w-full h-48 object-cover rounded-xl" />}
            <p className="font-handwriting text-xl text-[var(--secondary)]">{randomMem.memoryDate}</p>
            <h3 className="font-editorial text-2xl font-medium">{randomMem.title}</h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{randomMem.story}</p>
          </div>
        )}
      </Modal>
    </div>
  );
};
