import React, { useEffect, useState } from 'react';
import { Clock, Lock, Mail, Plus, Printer, ShieldAlert, Trash2, Unlock } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  Modal,
  PageHeader,
  Textarea,
  cn,
} from '../components/ui';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { getCountdown, getTodayISO, uid } from '../lib/dates';
import { triggerPrintPDF } from '../lib/export';
import { useAppStore } from '../store/useAppStore';
import type { FutureLetter, FutureSnapshot, SoleilDatabaseSnapshot } from '../types/domain';

const SNAPSHOT_FIELDS: Array<{ key: keyof FutureSnapshot; label: string; placeholder: string; type?: 'number' | 'text' }> = [
  { key: 'currentSavings', label: 'Current savings', placeholder: 'e.g. ₹0 or ₹15,000' },
  { key: 'currentIncome', label: 'Current monthly income', placeholder: 'e.g. ₹5,000' },
  { key: 'currentWeight', label: 'Current weight', placeholder: 'e.g. 45 kg' },
  { key: 'currentSkills', label: 'Current skills', placeholder: 'e.g. React, TypeScript, sales' },
  { key: 'socialFollowers', label: 'Social media followers', placeholder: 'e.g. 200' },
  { key: 'happinessRating', label: 'Happiness rating (1–10)', placeholder: '6', type: 'number' },
  { key: 'biggestFear', label: 'Biggest fear', placeholder: 'Be honest with yourself…' },
  { key: 'biggestDream', label: 'Biggest dream', placeholder: 'What pulls you forward?' },
  { key: 'personIMissMost', label: 'Person I miss most', placeholder: 'Optional' },
  { key: 'currentStruggles', label: 'Current struggles', placeholder: 'What feels heavy today?' },
  { key: 'gratefulFor', label: 'Things I am grateful for', placeholder: 'Small or big…' },
  { key: 'wantToChange', label: 'Something I want to change', placeholder: 'One honest shift…' },
];

const emptySnapshot = (): FutureSnapshot => ({
  currentSavings: '',
  currentIncome: '',
  currentWeight: '45 kg',
  currentSkills: '',
  socialFollowers: '',
  biggestFear: '',
  biggestDream: '',
  personIMissMost: '',
  currentStruggles: '',
  gratefulFor: '',
  happinessRating: 6,
  wantToChange: '',
});

export const FutureLettersPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertLetter = useUpsertItem('futureLetters');
  const deleteLetter = useDeleteItem('futureLetters');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [selectedId, setSelectedId] = useState<string | null>(data.futureLetters[0]?.id ?? null);
  const [now, setNow] = useState(() => new Date());
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newOpenDate, setNewOpenDate] = useState('2028-01-01');

  // Only update countdown once every 30s unless opened (stops 1s full-page editor re-renders)
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const letter = data.futureLetters.find((l) => l.id === selectedId) ?? data.futureLetters[0] ?? null;
  const [body, setBody] = useState(letter?.body ?? '');
  const [startSnap, setStartSnap] = useState<FutureSnapshot>(letter?.snapshotStart ?? emptySnapshot());
  const [endSnap, setEndSnap] = useState<FutureSnapshot>(letter?.snapshotEnd ?? emptySnapshot());

  useEffect(() => {
    if (!letter) return;
    setBody(letter.body);
    setStartSnap(letter.snapshotStart ?? emptySnapshot());
    setEndSnap(letter.snapshotEnd ?? emptySnapshot());
  }, [letter?.id]);

  const createLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const nowIso = new Date().toISOString();
    const fresh: FutureLetter = {
      id: uid('ltr'),
      title: newTitle.trim(),
      writtenDate: todayISO,
      openAt: `${newOpenDate}T00:00:00+05:30`,
      body: '',
      isLocked: false,
      reminderEnabled: true,
      attachments: [],
      snapshotStart: emptySnapshot(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await upsertLetter.mutateAsync(fresh);
    setSelectedId(fresh.id);
    setNewTitle('');
    setCreateOpen(false);
    pushToast({ message: 'Time capsule created.', tone: 'success' });
  };

  const saveDraft = async (seal = false) => {
    if (!letter) return;
    await upsertLetter.mutateAsync({
      ...letter,
      body,
      snapshotStart: startSnap,
      snapshotEnd: letter.snapshotEnd ? endSnap : undefined,
      isLocked: seal ? true : letter.isLocked,
    });
    pushToast({
      message: seal ? 'Letter sealed until its opening date.' : 'Letter saved.',
      tone: 'success',
    });
  };

  const saveEndComparison = async () => {
    if (!letter) return;
    await upsertLetter.mutateAsync({
      ...letter,
      snapshotEnd: endSnap,
      openedAt: letter.openedAt ?? new Date().toISOString(),
    });
    pushToast({ message: 'Year-end comparison saved.', tone: 'success' });
  };

  const cd = letter ? getCountdown(letter.openAt, now) : null;
  const sealed = Boolean(letter && letter.isLocked && cd && !cd.unlocked);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Time Capsule"
        title="Letters to Future Self"
        description="Write to the person you are becoming. Seal a letter until December 31, 2027 and compare how far you have walked."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={triggerPrintPDF}>
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </Button>
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> New letter
            </Button>
          </>
        }
      />

      {/* Honest Time-Lock Notice */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
        <ShieldAlert className="w-4 h-4 text-[var(--secondary)] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[var(--text)]">About time-lock protection:</strong> In Supabase mode, locked letter content is gated server-side via the <code>get_future_letter_safe</code> RPC and <code>future_letters_meta</code> view until <code>open_at</code>. In Local mode, the repository masks the body until the date arrives. Note that a database owner or browser storage inspector always retains technical access to their own raw records.
        </p>
      </div>

      {/* Letter selector */}
      <div className="flex flex-wrap gap-2">
        {data.futureLetters.map((l) => {
          const lcd = getCountdown(l.openAt, now);
          const lockedNow = l.isLocked && !lcd.unlocked;
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => setSelectedId(l.id)}
              className={cn(
                'px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors',
                l.id === letter?.id
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]',
              )}
            >
              {lockedNow ? <Lock className="w-3.5 h-3.5" /> : <Mail className="w-3.5 h-3.5" />}
              <span>{l.title}</span>
            </button>
          );
        })}
      </div>

      {letter && cd && (
        <div className="space-y-6">
          {/* Countdown Banner */}
          <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--secondary-soft)]/35 border-[var(--secondary)]/35">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge tone={sealed ? 'warm' : 'accent'}>
                  {sealed ? <><Lock className="w-3 h-3" /> Sealed</> : cd.unlocked ? <><Unlock className="w-3 h-3" /> Ready to open</> : 'Draft'}
                </Badge>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  Written {letter.writtenDate} · Opens {letter.openAt.slice(0, 10)}
                </span>
              </div>
              <h2 className="font-editorial text-2xl font-medium text-[var(--text)]">{letter.title}</h2>
            </div>

            {!cd.unlocked ? (
              <div className="flex items-center gap-3 tabular-nums text-center">
                {[
                  ['Days', cd.days],
                  ['Hrs', cd.hours],
                  ['Min', cd.minutes],
                  ['Sec', cd.seconds],
                ].map(([lbl, val]) => (
                  <div key={String(lbl)} className="px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] min-w-[56px]">
                    <p className="text-lg font-semibold leading-none">{String(val).padStart(2, '0')}</p>
                    <p className="text-[10px] text-[var(--text-muted)] mt-1">{lbl}</p>
                  </div>
                ))}
              </div>
            ) : (
              <Badge tone="accent"><Clock className="w-3 h-3" /> Opened date reached</Badge>
            )}
          </Card>

          {sealed ? (
            <Card className="p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--secondary-soft)] text-[var(--secondary)] flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="font-editorial text-2xl font-medium">This envelope is sealed</h3>
              <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
                Your words from {letter.writtenDate} are safely waiting for you on {letter.openAt.slice(0, 10)}. Keep living the year honestly.
              </p>
            </Card>
          ) : (
            <>
              {/* Letter Body */}
              <Card className="p-6 sm:p-8 space-y-4">
                <p className="font-handwriting text-2xl text-[var(--secondary)]">My letter to future me,</p>
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={10}
                  placeholder="Write from the heart. Tell your future self what hurts today, what you hope for, and what you want them never to forget…"
                  className="font-editorial text-[16px] leading-relaxed"
                />
                <div className="flex flex-wrap justify-between gap-2 no-print">
                  <Button variant="ghost" size="sm" onClick={() => setDeleteOpen(true)}>
                    <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" /> Delete draft
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => saveDraft(false)}>Save draft</Button>
                    {!cd.unlocked && (
                      <Button variant="primary" onClick={() => saveDraft(true)}>
                        <Lock className="w-4 h-4" /> Seal until {letter.openAt.slice(0, 10)}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>

              {/* Personal Snapshot Form (Start vs End Side-by-Side Comparison) */}
              <Card className="p-6 space-y-5">
                <div>
                  <h3 className="font-editorial text-xl font-medium">Personal Snapshot</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Capture where you are starting on {letter.writtenDate}. When the year ends, answer again to see your transformation side-by-side.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {SNAPSHOT_FIELDS.map((f) => (
                    <Field key={f.key} label={f.label}>
                      <Input
                        type={f.type === 'number' ? 'number' : 'text'}
                        min={f.type === 'number' ? 1 : undefined}
                        max={f.type === 'number' ? 10 : undefined}
                        value={String(startSnap[f.key] ?? '')}
                        onChange={(e) =>
                          setStartSnap((s) => ({
                            ...s,
                            [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value,
                          }))
                        }
                        placeholder={f.placeholder}
                      />
                    </Field>
                  ))}
                </div>

                {cd.unlocked && (
                  <div className="pt-5 border-t border-[var(--border)] space-y-4">
                    <h4 className="font-editorial text-lg font-medium text-[var(--accent)]">
                      Year-End Comparison — Then vs. Now
                    </h4>
                    <div className="grid grid-cols-1 gap-3">
                      {SNAPSHOT_FIELDS.map((f) => (
                        <div key={f.key} className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center p-3 rounded-xl bg-[var(--surface-2)]/50">
                          <span className="text-xs font-medium text-[var(--text-secondary)]">{f.label}</span>
                          <span className="text-xs text-[var(--text-muted)]">Then: {String(startSnap[f.key] || '—')}</span>
                          <Input
                            type={f.type === 'number' ? 'number' : 'text'}
                            value={String(endSnap[f.key] ?? '')}
                            onChange={(e) =>
                              setEndSnap((s) => ({
                                ...s,
                                [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value,
                              }))
                            }
                            placeholder="Answer now…"
                            className="h-8 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                    <Button variant="primary" size="sm" onClick={saveEndComparison}>
                      Save year-end answers
                    </Button>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Time Capsule Letter" width="sm">
        <form onSubmit={createLetter} className="space-y-4">
          <Field label="Title">
            <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required placeholder="e.g. Dear Aryan in 2028" />
          </Field>
          <Field label="Opening date">
            <Input type="date" value={newOpenDate} onChange={(e) => setNewOpenDate(e.target.value)} required />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create letter</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this letter?"
        description="This time capsule letter will be permanently deleted."
        confirmLabel="Delete"
        onConfirm={() => {
          if (letter) {
            deleteLetter.mutate(letter.id);
            setSelectedId(data.futureLetters.find((l) => l.id !== letter.id)?.id ?? null);
            pushToast({ message: 'Letter deleted.' });
          }
        }}
      />
    </div>
  );
};
