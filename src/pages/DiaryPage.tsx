import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpenText,
  Clock,
  Feather,
  History,
  Lock,
  Mic,
  Paperclip,
  Plus,
  Printer,
  Save,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  Unlock,
} from 'lucide-react';
import { GuidedReflectionPanel } from '../components/daily/GuidedReflectionPanel';
import { DiaryEditor } from '../components/editors/DiaryEditor';
import { LockScreen } from '../components/layout/LockScreen';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Tabs,
  cn,
} from '../components/ui';
import { repository } from '../data';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import {
  combineDateAndTimeISO,
  extractTimeHHMM,
  formatTimeDisplay,
  getCurrentTimeHHMM,
  getTodayISO,
  uid,
} from '../lib/dates';
import { triggerPrintPDF } from '../lib/export';
import { DIARY_PROMPTS } from '../lib/seed';
import { useAppStore } from '../store/useAppStore';
import {
  DIARY_CATEGORIES,
  MOOD_OPTIONS,
  type AttachmentMeta,
  type DiaryEntry,
  type MoodOption,
  type SoleilDatabaseSnapshot,
} from '../types/domain';

const DRAFT_KEY_PREFIX = 'soleil_diary_draft_';

export const DiaryPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const user = useAppStore((s) => s.user);
  const diaryUnlocked = useAppStore((s) => s.diaryUnlocked);
  const setDiaryUnlocked = useAppStore((s) => s.setDiaryUnlocked);
  const diaryFont = useAppStore((s) => s.diaryFont);
  const setDiaryFont = useAppStore((s) => s.setDiaryFont);
  const pushToast = useAppStore((s) => s.pushToast);

  const upsertDiary = useUpsertItem('diaryEntries');
  const deleteDiary = useDeleteItem('diaryEntries');

  const tz = data.profile.timezone || 'Asia/Kolkata';
  const todayISO = getTodayISO(tz);

  const diaryOnly = useMemo(
    () => data.diaryEntries.filter((e) => e.category !== 'Notion Note'),
    [data.diaryEntries],
  );

  const [selectedId, setSelectedId] = useState<string | null>(diaryOnly[0]?.id ?? null);
  const [writeMode, setWriteMode] = useState<'free' | 'guided'>('free');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [readingMode, setReadingMode] = useState(false);
  const [showPrompts, setShowPrompts] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DiaryEntry | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [recording, setRecording] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const autosaveRef = useRef<number | null>(null);
  const dirtyRef = useRef<{ entry: DiaryEntry; patch: Partial<DiaryEntry> } | null>(null);
  const writingStartRef = useRef<number>(Date.now());

  // Active editor draft fields
  const activeEntry = useMemo(
    () => data.diaryEntries.find((e) => e.id === selectedId) ?? null,
    [data.diaryEntries, selectedId],
  );

  const [draftTitle, setDraftTitle] = useState('');
  const [draftHtml, setDraftHtml] = useState('');
  const [draftText, setDraftText] = useState('');
  const [draftWords, setDraftWords] = useState(0);
  const [draftDate, setDraftDate] = useState(todayISO);
  const [draftTime, setDraftTime] = useState(() => getCurrentTimeHHMM(tz));
  const [draftCategory, setDraftCategory] = useState<string>('Daily Journal');
  const [draftMood, setDraftMood] = useState<MoodOption | undefined>('Peaceful');
  const [draftTags, setDraftTags] = useState('');
  const [draftPrompt, setDraftPrompt] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!activeEntry) return;
    // Recover local unsaved draft if newer than stored entry
    let recovered: { title?: string; html?: string; text?: string; words?: number; ts?: number } | null = null;
    try {
      const raw = localStorage.getItem(`${DRAFT_KEY_PREFIX}${activeEntry.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.ts && parsed.ts > new Date(activeEntry.updatedAt).getTime()) {
          recovered = parsed;
        }
      }
    } catch {
      // ignore
    }
    setDraftTitle(recovered?.title ?? activeEntry.title);
    setDraftHtml(recovered?.html ?? activeEntry.contentHtml);
    setDraftText(recovered?.text ?? activeEntry.contentText);
    setDraftWords(recovered?.words ?? activeEntry.wordCount);
    setDraftDate(activeEntry.entryDate);
    setDraftTime(extractTimeHHMM(activeEntry.createdAt, tz));
    setDraftCategory(activeEntry.category);
    setDraftMood(activeEntry.mood);
    setDraftTags(activeEntry.tags.join(', '));
    setDraftPrompt(activeEntry.promptUsed);
    writingStartRef.current = Date.now();
    setSaveState('idle');
    return () => {
      if (autosaveRef.current) {
        window.clearTimeout(autosaveRef.current);
        autosaveRef.current = null;
      }
      // Flush pending unsaved diary changes instead of throwing them away on tab switch/unmount!
      if (dirtyRef.current) {
        const { entry, patch } = dirtyRef.current;
        dirtyRef.current = null;
        void upsertDiary.mutateAsync({ ...entry, ...patch, updatedAt: new Date().toISOString() });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEntry?.id]);

  // Keep ALL hooks above any conditional early return!
  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...diaryOnly]
      .filter((e) => {
        if (catFilter !== 'All' && e.category !== catFilter) return false;
        if (dateFilter && e.entryDate !== dateFilter) return false;
        if (q) {
          const hay = `${e.title} ${e.isLocked ? '' : e.contentText} ${e.tags.join(' ')} ${e.category}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => b.entryDate.localeCompare(a.entryDate) || b.createdAt.localeCompare(a.createdAt));
  }, [diaryOnly, search, catFilter, dateFilter]);

  // Separate diary privacy lock gate
  if (data.profile.diaryPinHash && !diaryUnlocked) {
    return (
      <LockScreen
        inline
        title="Private Diary is locked"
        subtitle="Enter your diary privacy PIN to open your journal pages."
        pinHash={data.profile.diaryPinHash}
        biometricEnabled={data.profile.biometricEnabled}
        onUnlock={() => setDiaryUnlocked(true)}
      />
    );
  }

  const persistEntry = async (
    entry: DiaryEntry,
    overrides?: Partial<DiaryEntry>,
    pushVersion = false,
  ) => {
    setSaveState('saving');
    dirtyRef.current = null;
    if (autosaveRef.current) {
      window.clearTimeout(autosaveRef.current);
      autosaveRef.current = null;
    }
    try {
      const elapsedSec = Math.max(0, Math.round((Date.now() - writingStartRef.current) / 1000));
      writingStartRef.current = Date.now();
      const now = new Date().toISOString();

      const nextTitle = overrides?.title ?? draftTitle;
      const nextHtml = overrides?.contentHtml ?? draftHtml;
      const nextText = overrides?.contentText ?? draftText;
      const nextWords = overrides?.wordCount ?? draftWords;
      const rawDate = overrides?.entryDate ?? draftDate;
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : entry.entryDate || todayISO;

      const history = pushVersion && entry.contentText.trim()
        ? [
            {
              savedAt: entry.updatedAt,
              title: entry.title,
              contentHtml: entry.contentHtml,
              wordCount: entry.wordCount,
            },
            ...entry.versionHistory,
          ].slice(0, 12)
        : entry.versionHistory;

      const updated: DiaryEntry = {
        ...entry,
        ...overrides,
        entryDate: safeDate,
        createdAt: overrides?.createdAt ?? combineDateAndTimeISO(safeDate, draftTime),
        title: nextTitle,
        contentHtml: nextHtml,
        contentText: nextText,
        wordCount: nextWords,
        category: overrides?.category ?? draftCategory,
        mood: overrides?.mood ?? draftMood,
        tags: (overrides?.tags ?? draftTags.split(',').map((t) => t.trim()).filter(Boolean)),
        promptUsed: overrides?.promptUsed ?? draftPrompt,
        writingSeconds: entry.writingSeconds + Math.min(elapsedSec, 600),
        versionHistory: history,
        updatedAt: now,
      };

      await upsertDiary.mutateAsync(updated);
      try {
        localStorage.removeItem(`${DRAFT_KEY_PREFIX}${entry.id}`);
      } catch {
        // ignore
      }
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  const scheduleAutosave = (html: string, text: string, words: number, nextTitle = draftTitle) => {
    if (!activeEntry) return;
    const patch: Partial<DiaryEntry> = {
      title: nextTitle,
      contentHtml: html,
      contentText: text,
      wordCount: words,
    };
    dirtyRef.current = { entry: activeEntry, patch };
    // Save local recovery draft immediately (never log content to console!)
    try {
      localStorage.setItem(
        `${DRAFT_KEY_PREFIX}${activeEntry.id}`,
        JSON.stringify({ title: nextTitle, html, text, words, ts: Date.now() }),
      );
    } catch {
      // ignore quota
    }
    if (autosaveRef.current) window.clearTimeout(autosaveRef.current);
    setSaveState('saving');
    autosaveRef.current = window.setTimeout(() => {
      void persistEntry(activeEntry, patch);
    }, 600);
  };

  const createNewEntry = async (promptUsed?: string) => {
    const nowDate = new Date();
    const detectedDate = getTodayISO(tz, nowDate);
    const detectedTime = getCurrentTimeHHMM(tz, nowDate);
    const nowIso = combineDateAndTimeISO(detectedDate, detectedTime);
    const fresh: DiaryEntry = {
      id: uid('dry'),
      entryDate: detectedDate,
      title: promptUsed ?? '',
      contentHtml: '<p></p>',
      contentText: '',
      category: 'Daily Journal',
      mood: 'Peaceful',
      tags: [],
      isFavorite: false,
      isLocked: false,
      wordCount: 0,
      writingSeconds: 0,
      attachments: [],
      promptUsed,
      versionHistory: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setDraftDate(detectedDate);
    setDraftTime(detectedTime);
    await upsertDiary.mutateAsync(fresh);
    setSelectedId(fresh.id);
    setReadingMode(false);
    setShowPrompts(false);
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeEntry || !user) return;
    try {
      const uploaded = await repository.uploadPrivateFile(user.id, 'diary', file);
      const att: AttachmentMeta = {
        id: uid('att'),
        name: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        storagePath: uploaded.path,
        dataUrl: uploaded.dataUrl,
        createdAt: new Date().toISOString(),
      };
      await persistEntry(activeEntry, { attachments: [...activeEntry.attachments, att] });
      pushToast({ message: 'Attachment added privately.', tone: 'success' });
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Upload failed.', tone: 'error' });
    }
    e.target.value = '';
  };

  const toggleVoiceNote = async () => {
    if (!activeEntry) return;
    if (recording && mediaRef.current) {
      mediaRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = async () => {
          await persistEntry(activeEntry, { voiceNoteDataUrl: String(reader.result) });
          pushToast({ message: 'Voice note saved to this entry.', tone: 'success' });
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      pushToast({ message: 'Microphone access unavailable in this browser.', tone: 'warning' });
    }
  };

  const formatDuration = (sec: number) => {
    if (sec < 60) return `${sec}s`;
    return `${Math.floor(sec / 60)}m ${sec % 60}s`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Private Notebook"
        title="Diary & Journal"
        description="A quiet, distraction-free space for honesty. Switch between Free Writing and Guided Reflection anytime."
        actions={
          <>
            {writeMode === 'free' && (
              <Button variant="outline" size="sm" onClick={() => setShowPrompts(true)}>
                <Sparkles className="w-3.5 h-3.5" /> Prompts
              </Button>
            )}
            {data.profile.diaryPinHash && (
              <Button variant="outline" size="sm" onClick={() => setDiaryUnlocked(false)}>
                <Lock className="w-3.5 h-3.5" /> Lock diary
              </Button>
            )}
            {writeMode === 'free' && (
              <Button variant="primary" size="sm" onClick={() => createNewEntry()}>
                <Plus className="w-4 h-4" /> New entry
              </Button>
            )}
          </>
        }
      />

      <Tabs
        value={writeMode}
        onChange={(v) => setWriteMode(v as 'free' | 'guided')}
        options={[
          { value: 'free', label: 'A. Free Writing', count: diaryOnly.length },
          { value: 'guided', label: 'B. Guided Reflection' },
        ]}
      />

      {writeMode === 'guided' ? (
        <GuidedReflectionPanel data={data} defaultDate={todayISO} />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sidebar list */}
        <Card className="lg:col-span-4 p-4 space-y-3 no-print">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entries, tags…"
              className="pl-9 h-9 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-9 text-xs">
              <option value="All">All categories</option>
              {DIARY_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
            <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="h-9 text-xs" />
          </div>

          <div className="max-h-[58vh] overflow-y-auto space-y-1.5 pr-1">
            {filteredEntries.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-8">No entries found.</p>
            ) : (
              filteredEntries.map((entry) => {
                const selected = entry.id === selectedId;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    className={cn(
                      'w-full text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1',
                      selected
                        ? 'bg-[var(--accent-soft)]/70 border-[var(--accent)]/40'
                        : 'bg-transparent border-transparent hover:bg-[var(--surface-2)]/70',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {entry.entryDate} · {formatTimeDisplay(extractTimeHHMM(entry.createdAt, tz))}
                      </span>
                      <div className="flex items-center gap-1">
                        {entry.isFavorite && <Star className="w-3 h-3 text-[var(--secondary)] fill-current" />}
                        {entry.isLocked && <Lock className="w-3 h-3 text-[var(--text-muted)]" />}
                      </div>
                    </div>
                    <p className="font-editorial text-[15px] font-medium text-[var(--text)] truncate">
                      {entry.title || 'Untitled page'}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{entry.category}</span>
                      {entry.mood && <span>{entry.mood}</span>}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Notebook Editor / Reading Mode */}
        <div className="lg:col-span-8">
          {!activeEntry ? (
            <EmptyState
              icon={<Feather className="w-5 h-5" />}
              title="Open a fresh page"
              description="Write without rules, or pick a gentle prompt to get started."
              action={
                <Button variant="primary" onClick={() => createNewEntry()}>
                  <Plus className="w-4 h-4" /> Write today’s entry
                </Button>
              }
            />
          ) : (
            <Card className={cn('p-6 sm:p-9 space-y-5', readingMode && 'max-w-2xl mx-auto')}>
              {/* Entry toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border)] no-print">
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                  <Badge tone={saveState === 'error' ? 'danger' : saveState === 'saving' ? 'warm' : 'accent'}>
                    {saveState === 'error'
                      ? 'Save failed — tap Save'
                      : saveState === 'saving'
                        ? 'Saving…'
                        : saveState === 'saved'
                          ? 'Saved ✓'
                          : 'Synced'}
                  </Badge>
                  <span>·</span>
                  <span>{draftWords} words</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {formatDuration(activeEntry.writingSeconds)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {!readingMode && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void persistEntry(activeEntry)}
                    >
                      <Save className="w-3.5 h-3.5" /> Save
                    </Button>
                  )}
                  <Button
                    variant={readingMode ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setReadingMode((r) => !r)}
                    title="Toggle reading mode"
                  >
                    <BookOpenText className="w-3.5 h-3.5" />
                    {readingMode ? 'Edit' : 'Read'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Favorite"
                    onClick={() => persistEntry(activeEntry, { isFavorite: !activeEntry.isFavorite })}
                  >
                    <Star className={cn('w-4 h-4', activeEntry.isFavorite && 'text-[var(--secondary)] fill-current')} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title={activeEntry.isLocked ? 'Unlock entry flag' : 'Mark entry private/locked'}
                    onClick={() => persistEntry(activeEntry, { isLocked: !activeEntry.isLocked })}
                  >
                    {activeEntry.isLocked ? <Lock className="w-4 h-4 text-[var(--accent)]" /> : <Unlock className="w-4 h-4" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title={recording ? 'Stop voice note' : 'Record voice note'}
                    onClick={toggleVoiceNote}
                  >
                    {recording ? <Square className="w-4 h-4 text-[var(--danger)]" /> : <Mic className="w-4 h-4" />}
                  </Button>
                  <label className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-2)] cursor-pointer" title="Attach image or file">
                    <Paperclip className="w-4 h-4" />
                    <input type="file" className="hidden" onChange={handleAttachFile} />
                  </label>
                  <Button variant="ghost" size="icon" title="Version history" onClick={() => setHistoryOpen(true)}>
                    <History className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" title="Save snapshot & Print/PDF" onClick={() => {
                    void persistEntry(activeEntry, undefined, true);
                    triggerPrintPDF();
                  }}>
                    <Printer className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" title="Delete entry" onClick={() => setDeleteTarget(activeEntry)}>
                    <Trash2 className="w-4 h-4 text-[var(--danger)]" />
                  </Button>
                </div>
              </div>

              {/* Notebook Header with easy-access date, font & metadata strip */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-handwriting text-2xl text-[var(--secondary)] leading-none">
                    {draftDate} · {formatTimeDisplay(draftTime)}
                  </p>
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-2)] no-print">
                    {([
                      ['serif', 'Serif'],
                      ['hand', 'Script'],
                      ['sans', 'Clean'],
                    ] as const).map(([fId, fLbl]) => (
                      <button
                        key={fId}
                        type="button"
                        onClick={() => setDiaryFont(fId)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-all',
                          diaryFont === fId
                            ? 'bg-[var(--surface-solid)] text-[var(--text)] shadow-sm'
                            : 'text-[var(--text-muted)]',
                        )}
                      >
                        {fLbl}
                      </button>
                    ))}
                  </div>
                </div>
                {readingMode ? (
                  <h2
                    className={cn(
                      'text-3xl sm:text-4xl font-medium text-[var(--text)] leading-tight',
                      diaryFont === 'hand' ? 'font-handwriting text-5xl' : diaryFont === 'sans' ? 'font-sans font-bold' : 'font-editorial',
                    )}
                  >
                    {draftTitle || 'Untitled page'}
                  </h2>
                ) : (
                  <input
                    value={draftTitle}
                    onChange={(e) => {
                      const v = e.target.value;
                      setDraftTitle(v);
                      scheduleAutosave(draftHtml, draftText, draftWords, v);
                    }}
                    placeholder="Title this page…"
                    className={cn(
                      'w-full bg-transparent text-3xl font-medium text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none',
                      diaryFont === 'hand' ? 'font-handwriting text-4xl' : diaryFont === 'sans' ? 'font-sans font-bold' : 'font-editorial',
                    )}
                  />
                )}

                {!readingMode ? (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1 no-print">
                    <Input
                      type="date"
                      value={draftDate}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        setDraftDate(nextDate);
                        void persistEntry(activeEntry, {
                          entryDate: nextDate,
                          createdAt: combineDateAndTimeISO(nextDate, draftTime),
                        });
                      }}
                      className="h-9 text-xs"
                    />
                    <Input
                      type="time"
                      value={draftTime}
                      aria-label="Entry time"
                      title="Time auto-detected — click to change"
                      onChange={(e) => {
                        const nextTime = e.target.value;
                        setDraftTime(nextTime);
                        void persistEntry(activeEntry, {
                          createdAt: combineDateAndTimeISO(draftDate, nextTime),
                        });
                      }}
                      className="h-9 text-xs tabular-nums"
                    />
                    <Select value={draftCategory} onChange={(e) => { setDraftCategory(e.target.value); void persistEntry(activeEntry, { category: e.target.value }); }} className="h-9 text-xs">
                      {DIARY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </Select>
                    <Select value={draftMood ?? ''} onChange={(e) => { const m = (e.target.value || undefined) as MoodOption | undefined; setDraftMood(m); void persistEntry(activeEntry, { mood: m }); }} className="h-9 text-xs">
                      <option value="">Mood (optional)</option>
                      {MOOD_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
                    </Select>
                    <Input
                      value={draftTags}
                      onChange={(e) => setDraftTags(e.target.value)}
                      onBlur={() => void persistEntry(activeEntry)}
                      placeholder="Tags: family, focus"
                      className="h-9 text-xs col-span-2 sm:col-span-1"
                    />
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="accent">{draftCategory}</Badge>
                    {draftMood && <Badge tone="warm">{draftMood}</Badge>}
                    {activeEntry.tags.map((t) => <Badge key={t} tone="outline">#{t}</Badge>)}
                  </div>
                )}

                {draftPrompt && (
                  <p className="text-xs italic text-[var(--text-muted)] border-l-2 border-[var(--secondary)] pl-3">
                    Prompt: {draftPrompt}
                  </p>
                )}
              </div>

              {/* Editor */}
              <div
                className={cn(
                  diaryFont === 'hand'
                    ? '[&_.tiptap]:font-[Caveat] [&_.tiptap]:text-2xl [&_.tiptap]:leading-[1.6]'
                    : diaryFont === 'serif'
                      ? '[&_.tiptap]:font-[Playfair_Display] [&_.tiptap]:text-[1.06rem]'
                      : '[&_.tiptap]:font-sans',
                )}
              >
                <DiaryEditor
                  contentHtml={draftHtml}
                  editable={!readingMode}
                  onChange={(html, text, words) => {
                    setDraftHtml(html);
                    setDraftText(text);
                    setDraftWords(words);
                    scheduleAutosave(html, text, words);
                  }}
                />
              </div>

              {/* Voice note & attachments */}
              {(activeEntry.voiceNoteDataUrl || activeEntry.attachments.length > 0) && (
                <div className="pt-4 border-t border-[var(--border)] space-y-3">
                  {activeEntry.voiceNoteDataUrl && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-[var(--text-secondary)]">Voice note</p>
                      <audio controls src={activeEntry.voiceNoteDataUrl} className="w-full h-9" />
                    </div>
                  )}
                  {activeEntry.attachments.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {activeEntry.attachments.map((att) =>
                        att.dataUrl && att.mimeType.startsWith('image/') ? (
                          <img key={att.id} src={att.dataUrl} alt={att.name} className="rounded-xl object-cover w-full h-32 border border-[var(--border)]" />
                        ) : (
                          <div key={att.id} className="p-2.5 rounded-xl bg-[var(--surface-2)] text-xs truncate">
                            {att.name}
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
      )}

      {/* Prompts modal */}
      <Modal open={showPrompts} onClose={() => setShowPrompts(false)} title="Gentle Writing Prompts" subtitle="Optional — leave them behind anytime and write freely.">
        <div className="space-y-2">
          {DIARY_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => createNewEntry(p)}
              className="w-full text-left px-4 py-3 rounded-xl bg-[var(--surface-2)]/60 hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] text-sm font-editorial transition-colors cursor-pointer"
            >
              {p}
            </button>
          ))}
        </div>
      </Modal>

      {/* Version history modal */}
      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Entry History">
        {!activeEntry || activeEntry.versionHistory.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No previous snapshots saved yet. Clicking Print/PDF saves a version snapshot.</p>
        ) : (
          <div className="space-y-2">
            {activeEntry.versionHistory.map((v, i) => (
              <div key={i} className="p-3 rounded-xl bg-[var(--surface-2)]/60 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium">{v.title || 'Untitled'}</p>
                  <p className="text-[var(--text-muted)]">{new Date(v.savedAt).toLocaleString()} · {v.wordCount} words</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDraftTitle(v.title);
                    setDraftHtml(v.contentHtml);
                    setHistoryOpen(false);
                    void persistEntry(activeEntry, { title: v.title, contentHtml: v.contentHtml, wordCount: v.wordCount });
                  }}
                >
                  Restore
                </Button>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete this diary entry?"
        description="This entry will be permanently removed from your notebook."
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) {
            deleteDiary.mutate(deleteTarget.id);
            if (selectedId === deleteTarget.id) setSelectedId(null);
            pushToast({ message: 'Diary entry removed.' });
          }
        }}
      />
    </div>
  );
};
