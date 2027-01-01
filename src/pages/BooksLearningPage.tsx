import React, { useEffect, useState } from 'react';
import { BookOpen, Pause, Play, Plus, Star, Trash2 } from 'lucide-react';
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
  Select,
  Tabs,
  Textarea,
} from '../components/ui';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { getBookStats } from '../lib/analytics';
import { getTodayISO, uid } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { Book, LearningSkill, SoleilDatabaseSnapshot } from '../types/domain';

export const BooksLearningPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertBook = useUpsertItem('books');
  const deleteBook = useDeleteItem('books');
  const upsertSkill = useUpsertItem('learningSkills');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [tab, setTab] = useState<'books' | 'learning'>('books');
  const [bookModal, setBookModal] = useState(false);
  const [editing, setEditing] = useState<Book | null>(null);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalPages, setTotalPages] = useState('250');
  const [currentPage, setCurrentPage] = useState('0');
  const [status, setStatus] = useState<Book['status']>('Reading');
  const [rating, setRating] = useState('5');
  const [notes, setNotes] = useState('');
  const [lessons, setLessons] = useState('');
  const [quoteText, setQuoteText] = useState('');

  // Study timer for skills
  const [activeSkillId, setActiveSkillId] = useState<string | null>(null);
  const [sessionSec, setSessionSec] = useState(0);

  useEffect(() => {
    if (!activeSkillId) return;
    const id = window.setInterval(() => setSessionSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [activeSkillId]);

  const stats = getBookStats(data.books);

  const stopTimerAndLog = async (skill: LearningSkill) => {
    const mins = Math.max(1, Math.round(sessionSec / 60));
    await upsertSkill.mutateAsync({ ...skill, totalMinutes: skill.totalMinutes + mins });
    setActiveSkillId(null);
    setSessionSec(0);
    pushToast({ message: `Logged ${mins} min toward ${skill.name}.`, tone: 'success' });
  };

  const openBook = (b?: Book) => {
    setEditing(b ?? null);
    setTitle(b?.title ?? '');
    setAuthor(b?.author ?? '');
    setTotalPages(String(b?.totalPages ?? 250));
    setCurrentPage(String(b?.currentPage ?? 0));
    setStatus(b?.status ?? 'Reading');
    setRating(String(b?.rating ?? 5));
    setNotes(b?.notes ?? '');
    setLessons(b?.lessons ?? '');
    setQuoteText('');
    setBookModal(true);
  };

  const saveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const total = Math.max(1, Number(totalPages) || 1);
    const cur = Math.min(total, Math.max(0, Number(currentPage) || 0));
    const now = new Date().toISOString();
    const quotes = quoteText.trim()
      ? [...(editing?.quotes ?? []), { id: uid('qt'), text: quoteText.trim(), createdAt: now }]
      : editing?.quotes ?? [];
    await upsertBook.mutateAsync({
      id: editing?.id ?? uid('bk'),
      title: title.trim(),
      author: author.trim(),
      coverUrl: editing?.coverUrl ?? '',
      totalPages: total,
      currentPage: status === 'Completed' ? total : cur,
      status,
      startDate: editing?.startDate ?? (status === 'Reading' ? todayISO : undefined),
      finishDate: status === 'Completed' ? editing?.finishDate ?? todayISO : undefined,
      rating: status === 'Completed' ? Number(rating) || 5 : undefined,
      quotes,
      notes,
      lessons,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    setBookModal(false);
    pushToast({ message: 'Book saved to your shelf.', tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quiet Study"
        title="Books & Learning"
        description={`Annual reading target: ${stats.completed}/12 books · ${stats.pagesRead} pages read · 10 pages & 60 study minutes daily.`}
        actions={
          tab === 'books' ? (
            <Button variant="primary" size="sm" onClick={() => openBook()}>
              <Plus className="w-4 h-4" /> Add book
            </Button>
          ) : undefined
        }
      />

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as 'books' | 'learning')}
        options={[
          { value: 'books', label: 'Bookshelf', count: data.books.length },
          { value: 'learning', label: 'Learning & Skills', count: data.learningSkills.length },
        ]}
      />

      {tab === 'books' ? (
        data.books.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-5 h-5" />}
            title="Your bookshelf is ready"
            description="Add the first of your 12 books for 2027. Save favorite quotes and lessons along the way."
            action={<Button variant="primary" onClick={() => openBook()}><Plus className="w-4 h-4" /> Add your first book</Button>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.books.map((b) => {
              const pct = Math.round((b.currentPage / Math.max(1, b.totalPages)) * 100);
              return (
                <Card key={b.id} className="p-5 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <Badge tone={b.status === 'Completed' ? 'accent' : b.status === 'Reading' ? 'warm' : 'outline'}>
                        {b.status}
                      </Badge>
                      <button type="button" onClick={() => openBook(b)} className="text-left font-editorial text-lg font-medium block hover:underline cursor-pointer">
                        {b.title}
                      </button>
                      {b.author && <p className="text-xs text-[var(--text-muted)]">{b.author}</p>}
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => deleteBook.mutate(b.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                    </Button>
                  </div>
                  <ProgressBar value={pct} />
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)] tabular-nums">
                    <span>{b.currentPage} / {b.totalPages} pages ({pct}%)</span>
                    {b.rating && (
                      <span className="inline-flex items-center gap-0.5 text-[var(--secondary)]">
                        <Star className="w-3 h-3 fill-current" /> {b.rating}
                      </span>
                    )}
                  </div>
                  {b.quotes.length > 0 && (
                    <p className="text-xs italic text-[var(--text-secondary)] border-l-2 border-[var(--secondary)] pl-2.5 line-clamp-2">
                      “{b.quotes[b.quotes.length - 1].text}”
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.learningSkills.map((sk) => {
            const running = activeSkillId === sk.id;
            return (
              <Card key={sk.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-editorial text-lg font-medium">{sk.name}</h3>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {(sk.totalMinutes / 60).toFixed(1)} hours studied · {sk.progressPct}% mastery
                    </p>
                  </div>
                  <Button
                    variant={running ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => {
                      if (running) void stopTimerAndLog(sk);
                      else {
                        setActiveSkillId(sk.id);
                        setSessionSec(0);
                      }
                    }}
                  >
                    {running ? <><Pause className="w-3.5 h-3.5" /> {Math.floor(sessionSec / 60)}:{String(sessionSec % 60).padStart(2, '0')}</> : <><Play className="w-3.5 h-3.5" /> Study</>}
                  </Button>
                </div>
                <ProgressBar value={sk.progressPct} />
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sk.progressPct}
                  onChange={(e) => upsertSkill.mutate({ ...sk, progressPct: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)]"
                  aria-label={`${sk.name} progress`}
                />
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={bookModal} onClose={() => setBookModal(false)} title={editing ? 'Edit Book' : 'Add Book'} width="lg">
        <form onSubmit={saveBook} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></Field>
            <Field label="Author"><Input value={author} onChange={(e) => setAuthor(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as Book['status'])}>
                <option value="Want to Read">Want to Read</option>
                <option value="Reading">Reading</option>
                <option value="Completed">Completed</option>
                <option value="Paused">Paused</option>
              </Select>
            </Field>
            <Field label="Current page"><Input type="number" min="0" value={currentPage} onChange={(e) => setCurrentPage(e.target.value)} /></Field>
            <Field label="Total pages"><Input type="number" min="1" value={totalPages} onChange={(e) => setTotalPages(e.target.value)} /></Field>
            <Field label="Rating (1–5)"><Input type="number" min="1" max="5" value={rating} onChange={(e) => setRating(e.target.value)} /></Field>
          </div>
          <Field label="Save a favorite quote"><Input value={quoteText} onChange={(e) => setQuoteText(e.target.value)} placeholder="A sentence worth keeping…" /></Field>
          <Field label="Personal notes"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} /></Field>
          <Field label="Lessons learned"><Textarea value={lessons} onChange={(e) => setLessons(e.target.value)} rows={2} /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setBookModal(false)}>Cancel</Button><Button type="submit" variant="primary">Save book</Button></div>
        </form>
      </Modal>
    </div>
  );
};
