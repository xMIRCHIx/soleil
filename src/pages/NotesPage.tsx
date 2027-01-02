import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Pin,
  Plus,
  Printer,
  Save,
  Search,
  StickyNote,
  Tag,
  Trash2,
} from 'lucide-react';
import { DiaryEditor } from '../components/editors/DiaryEditor';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  cn,
} from '../components/ui';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { getTodayISO, uid } from '../lib/dates';
import { triggerPrintPDF } from '../lib/export';
import { useAppStore } from '../store/useAppStore';
import type { DiaryEntry, SoleilDatabaseSnapshot } from '../types/domain';

export const NOTE_CATEGORY = 'Notion Note';
const FOLDERS = ['All', 'Pinned', 'Ideas', 'Work', 'Learning', 'Personal', 'Quick'] as const;

export const NotesPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertNote = useUpsertItem('diaryEntries');
  const deleteNote = useDeleteItem('diaryEntries');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');

  const allNotes = useMemo(
    () =>
      data.diaryEntries
        .filter((e) => e.category === NOTE_CATEGORY)
        .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || b.updatedAt.localeCompare(a.updatedAt)),
    [data.diaryEntries],
  );

  const [selectedId, setSelectedId] = useState<string | null>(allNotes[0]?.id ?? null);
  const [folder, setFolder] = useState<(typeof FOLDERS)[number]>('All');
  const [search, setSearch] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const timerRef = useRef<number | null>(null);
  const dirtyRef = useRef<{ note: DiaryEntry; patch: Partial<DiaryEntry> } | null>(null);

  const activeNote = allNotes.find((n) => n.id === selectedId) ?? null;

  const [title, setTitle] = useState('');
  const [html, setHtml] = useState('');
  const [text, setText] = useState('');
  const [words, setWords] = useState(0);
  const [date, setDate] = useState(todayISO);
  const [tags, setTags] = useState('');

  useEffect(() => {
    // Cancel any pending autosave from the previously open note to prevent cross-note races
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!activeNote) return;
    setTitle(activeNote.title);
    setHtml(activeNote.contentHtml);
    setText(activeNote.contentText);
    setWords(activeNote.wordCount);
    setDate(activeNote.entryDate);
    setTags(activeNote.tags.join(', '));
    setSaveState('idle');
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [activeNote?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allNotes.filter((n) => {
      if (folder === 'Pinned' && !n.isFavorite) return false;
      if (folder !== 'All' && folder !== 'Pinned') {
        const hasTag = n.tags.some((t) => t.toLowerCase() === folder.toLowerCase());
        if (!hasTag) return false;
      }
      if (q) {
        return `${n.title} ${n.contentText} ${n.tags.join(' ')}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [allNotes, folder, search]);

  const persist = async (note: DiaryEntry, patch?: Partial<DiaryEntry>) => {
    setSaveState('saving');
    dirtyRef.current = null;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      const nextTags = patch?.tags ?? tags.split(',').map((t) => t.trim()).filter(Boolean);
      const rawDate = patch?.entryDate ?? date;
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : note.entryDate || todayISO;
      await upsertNote.mutateAsync({
        ...note,
        title: patch?.title ?? title,
        contentHtml: patch?.contentHtml ?? html,
        contentText: patch?.contentText ?? text,
        wordCount: patch?.wordCount ?? words,
        entryDate: safeDate,
        tags: nextTags,
        isFavorite: patch?.isFavorite ?? note.isFavorite,
        updatedAt: new Date().toISOString(),
      });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  useEffect(() => {
    // Flush any unsaved changes instead of dropping them when switching notes or leaving the page!
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (dirtyRef.current) {
        const { note, patch } = dirtyRef.current;
        dirtyRef.current = null;
        void upsertNote.mutateAsync({ ...note, ...patch, updatedAt: new Date().toISOString() });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNote?.id]);

  const queueAutosave = (nextHtml: string, nextText: string, nextWords: number, nextTitle = title) => {
    if (!activeNote) return;
    const patch: Partial<DiaryEntry> = {
      title: nextTitle,
      contentHtml: nextHtml,
      contentText: nextText,
      wordCount: nextWords,
    };
    dirtyRef.current = { note: activeNote, patch };
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setSaveState('saving');
    timerRef.current = window.setTimeout(() => {
      void persist(activeNote, patch);
    }, 550);
  };

  const createNote = async (presetFolder?: string) => {
    const now = new Date().toISOString();
    const initialTag = presetFolder && presetFolder !== 'All' && presetFolder !== 'Pinned' ? [presetFolder] : [];
    const fresh: DiaryEntry = {
      id: uid('note'),
      entryDate: todayISO,
      title: '',
      contentHtml: '<p></p>',
      contentText: '',
      category: NOTE_CATEGORY,
      tags: initialTag,
      isFavorite: presetFolder === 'Pinned',
      isLocked: false,
      wordCount: 0,
      writingSeconds: 0,
      attachments: [],
      versionHistory: [],
      createdAt: now,
      updatedAt: now,
    };
    await upsertNote.mutateAsync(fresh);
    setSelectedId(fresh.id);
    pushToast({ message: 'New note page created.', tone: 'success' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Notion-Style Workspace"
        title="Notes & Pages"
        description="A fast, calm place to brainstorm, document ideas, build checklists, and organize everything effortlessly."
        actions={
          <Button variant="primary" size="sm" onClick={() => createNote(folder)}>
            <Plus className="w-4 h-4" /> New page
          </Button>
        }
      />

      {/* Quick folder pills */}
      <div className="flex flex-wrap items-center gap-1.5 no-print">
        {FOLDERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFolder(f)}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer active:scale-95',
              folder === f
                ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-[0_4px_14px_var(--accent-glow)]'
                : 'glass-panel text-[var(--text-secondary)] hover:text-[var(--text)]',
            )}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Pages sidebar */}
        <Card className="lg:col-span-4 p-4 space-y-3 no-print">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, tags…"
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="max-h-[60vh] overflow-y-auto space-y-1.5 pr-1">
            {filtered.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-xs text-[var(--text-muted)]">No pages in {folder}.</p>
                <Button variant="secondary" size="sm" onClick={() => createNote(folder)}>
                  <Plus className="w-3.5 h-3.5" /> Create one
                </Button>
              </div>
            ) : (
              filtered.map((n) => {
                const active = n.id === selectedId;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedId(n.id)}
                    className={cn(
                      'w-full text-left p-3 rounded-2xl border transition-all cursor-pointer space-y-1 active:scale-[0.99]',
                      active
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)]/35 shadow-sm'
                        : 'bg-transparent border-transparent hover:bg-[var(--surface-2)]/70',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text)] truncate">
                        <FileText className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                        {n.title || 'Untitled page'}
                      </span>
                      {n.isFavorite && <Pin className="w-3 h-3 text-[var(--secondary)] shrink-0 fill-current" />}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {n.contentText || 'Empty page — click to start typing…'}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] pt-0.5 tabular-nums">
                      <span>{n.entryDate}</span>
                      <span>{n.tags[0] ? `#${n.tags[0]}` : `${n.wordCount}w`}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Notion Editor Canvas */}
        <div className="lg:col-span-8">
          {!activeNote ? (
            <EmptyState
              icon={<StickyNote className="w-5 h-5" />}
              title="Start your first Notion-style page"
              description="Write specs, meeting notes, business ideas, quick checklists, or thoughts — autosaved straight to your private cloud."
              action={
                <Button variant="primary" onClick={() => createNote(folder)}>
                  <Plus className="w-4 h-4" /> Create first page
                </Button>
              }
            />
          ) : (
            <Card className="p-6 sm:p-8 space-y-4">
              {/* Easy-access Title / Date / Tag / Actions bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)] no-print">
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
                  <span>{words} words</span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void persist(activeNote)}
                  >
                    <Save className="w-3.5 h-3.5" /> Save
                  </Button>
                  <Button
                    variant={activeNote.isFavorite ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => persist(activeNote, { isFavorite: !activeNote.isFavorite })}
                  >
                    <Pin className={cn('w-3.5 h-3.5', activeNote.isFavorite && 'text-[var(--secondary)] fill-current')} />
                    {activeNote.isFavorite ? 'Pinned' : 'Pin'}
                  </Button>
                  <Button variant="ghost" size="icon" onClick={triggerPrintPDF} title="Print / PDF">
                    <Printer className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Delete page"
                    onClick={() => {
                      deleteNote.mutate(activeNote.id);
                      if (selectedId === activeNote.id) setSelectedId(null);
                      pushToast({ message: 'Note page deleted.' });
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-[var(--danger)]" />
                  </Button>
                </div>
              </div>

              <input
                value={title}
                onChange={(e) => {
                  const v = e.target.value;
                  setTitle(v);
                  queueAutosave(html, text, words, v);
                }}
                placeholder="Untitled page"
                className="w-full bg-transparent font-editorial text-3xl sm:text-4xl font-semibold text-[var(--text)] placeholder:text-[var(--text-muted)]/60 focus:outline-none"
              />

              {/* Easy-access Date & Tags strip — crisp single row on desktop */}
              <div className="grid grid-cols-1 sm:grid-cols-[165px_1fr] gap-2 pb-2 no-print">
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    void persist(activeNote, { entryDate: e.target.value });
                  }}
                  className="h-9 text-xs rounded-xl tabular-nums"
                />
                <div className="relative">
                  <Tag className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    onBlur={() => void persist(activeNote)}
                    placeholder="Tags: Ideas, Work, Learning"
                    className="h-9 pl-8 text-xs rounded-xl"
                  />
                </div>
              </div>

              <DiaryEditor
                contentHtml={html}
                placeholder="Start writing… use headings, bullet lists, quotes, or dividers."
                onChange={(nextHtml, nextText, nextWords) => {
                  setHtml(nextHtml);
                  setText(nextText);
                  setWords(nextWords);
                  queueAutosave(nextHtml, nextText, nextWords);
                }}
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
