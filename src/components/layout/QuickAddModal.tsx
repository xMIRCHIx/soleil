import React, { useState } from 'react';
import { combineDateAndTimeISO, getCurrentTimeHHMM, getTodayISO, uid } from '../../lib/dates';
import { rupeesToPaise } from '../../lib/money';
import { TASK_HOOK_OPTIONS, encodeTaskHook } from '../../lib/taskLinks';
import { useUpsertItem } from '../../hooks/useSoleilData';
import { useAppStore } from '../../store/useAppStore';
import { MOOD_OPTIONS, type MoodOption, type PageRoute } from '../../types/domain';
import { Button, Field, Input, Modal, Select, Tabs, Textarea } from '../ui';

export const QuickAddModal: React.FC = () => {
  const open = useAppStore((s) => s.quickAddOpen);
  const tab = useAppStore((s) => s.quickAddTab);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const closeQuickAdd = useAppStore((s) => s.closeQuickAdd);
  const pushToast = useAppStore((s) => s.pushToast);

  const upsertTask = useUpsertItem('tasks');
  const upsertDiary = useUpsertItem('diaryEntries');
  const upsertTx = useUpsertItem('transactions');
  const upsertMood = useUpsertItem('moodLogs');
  const upsertMemory = useUpsertItem('memories');

  const today = getTodayISO();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('General');
  const [mood, setMood] = useState<MoodOption>('Peaceful');
  const [date, setDate] = useState(today);
  const [time, setTime] = useState(() => getCurrentTimeHHMM());
  const [taskHook, setTaskHook] = useState<PageRoute | ''>('');
  const [busy, setBusy] = useState(false);

  const resetAndClose = () => {
    setTitle('');
    setNotes('');
    setAmount('');
    setCategory('General');
    setDate(today);
    setTime(getCurrentTimeHHMM());
    setTaskHook('');
    closeQuickAdd();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const now = new Date().toISOString();
    try {
      if (tab === 'task') {
        if (!title.trim()) return;
        await upsertTask.mutateAsync({
          id: uid('task'),
          title: title.trim(),
          description: encodeTaskHook(notes.trim(), taskHook),
          category,
          priority: 'medium',
          dueDate: date,
          estimatedMinutes: 30,
          completed: false,
          isMit: false,
          isLightRoutine: false,
          sortOrder: Date.now(),
          recurrenceRule: null,
          subtasks: [],
          createdAt: now,
          updatedAt: now,
        });
        pushToast({ message: 'Task added to your planner.', tone: 'success' });
      } else if (tab === 'diary' || tab === 'note') {
        const text = notes.trim();
        await upsertDiary.mutateAsync({
          id: uid(tab === 'note' ? 'note' : 'dry'),
          entryDate: date,
          title: title.trim() || (tab === 'note' ? 'Untitled page' : 'Untitled reflection'),
          contentHtml: `<p>${text.replace(/\n/g, '</p><p>')}</p>`,
          contentText: text,
          category: tab === 'note' ? 'Notion Note' : 'Daily Journal',
          mood: tab === 'diary' ? mood : undefined,
          tags: tab === 'note' ? ['Quick'] : [],
          isFavorite: false,
          isLocked: false,
          wordCount: text ? text.split(/\s+/).length : 0,
          writingSeconds: 0,
          attachments: [],
          versionHistory: [],
          createdAt: tab === 'diary' ? combineDateAndTimeISO(date, time) : now,
          updatedAt: now,
        });
        pushToast({ message: tab === 'note' ? 'Note saved to workspace.' : 'Diary note saved privately.', tone: 'success' });
      } else if (tab === 'expense' || tab === 'income') {
        const paise = rupeesToPaise(amount);
        if (paise <= 0) return;
        await upsertTx.mutateAsync({
          id: uid('tx'),
          txType: tab,
          amountPaise: paise,
          txDate: date,
          earnedYear: Number(date.slice(0, 4)),
          category: category === 'General' ? (tab === 'income' ? 'Client Project' : 'Personal') : category,
          scope: tab === 'income' ? 'business' : 'personal',
          description: title.trim(),
          isRecurring: false,
          createdAt: now,
          updatedAt: now,
        });
        pushToast({ message: `${tab === 'income' ? 'Income' : 'Expense'} recorded.`, tone: 'success' });
      } else if (tab === 'mood') {
        await upsertMood.mutateAsync({
          id: uid('mood'),
          logDate: date,
          mood,
          intensity: 6,
          stressLevel: 4,
          energyLevel: 6,
          gratitude: title.trim(),
          whatHelped: '',
          notes: notes.trim(),
          createdAt: now,
          updatedAt: now,
        });
        pushToast({ message: 'Mood check-in saved gently.', tone: 'success' });
      } else if (tab === 'memory') {
        if (!title.trim()) return;
        await upsertMemory.mutateAsync({
          id: uid('mem'),
          title: title.trim(),
          memoryDate: date,
          story: notes.trim(),
          location: '',
          people: '',
          isFavorite: false,
          createdAt: now,
          updatedAt: now,
        });
        pushToast({ message: 'Moment placed in your Memory Jar.', tone: 'success' });
      }
      resetAndClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={resetAndClose} title="Quick Capture" subtitle="Capture a thought, task, or number without breaking your flow." width="md">
      <div className="mb-5">
        <Tabs
          value={tab}
          onChange={(v) => openQuickAdd(v as typeof tab)}
          options={[
            { value: 'note', label: 'Note' },
            { value: 'task', label: 'Task' },
            { value: 'diary', label: 'Diary' },
            { value: 'income', label: 'Income' },
            { value: 'expense', label: 'Expense' },
            { value: 'mood', label: 'Mood' },
            { value: 'memory', label: 'Memory' },
          ]}
        />
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {(tab === 'income' || tab === 'expense') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Amount (INR ₹)">
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 2500"
                required
                autoFocus
              />
            </Field>
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {(tab === 'income'
                  ? ['Client Project', 'Salary', 'Retainer', 'Freelance', 'Product', 'Other']
                  : ['Food & Health', 'Business', 'Family', 'Transport', 'Education', 'Personal', 'Rent & Bills']
                ).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        <Field
          label={
            tab === 'mood' ? 'One thing you are grateful for' : tab === 'expense' || tab === 'income' ? 'Description' : 'Title'
          }
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              tab === 'task'
                ? 'What needs your quiet focus?'
                : tab === 'diary'
                  ? 'Give this moment a title…'
                  : tab === 'memory'
                    ? 'A moment worth keeping…'
                    : 'Short note'
            }
            required={tab === 'task' || tab === 'memory'}
            autoFocus={tab !== 'income' && tab !== 'expense'}
          />
        </Field>

        {(tab === 'diary' || tab === 'mood') && (
          <Field label="How are you feeling?">
            <Select value={mood} onChange={(e) => setMood(e.target.value as MoodOption)}>
              {MOOD_OPTIONS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </Select>
          </Field>
        )}

        {(tab === 'diary' || tab === 'note' || tab === 'task' || tab === 'mood' || tab === 'memory') && (
          <Field label={tab === 'diary' ? 'Entry' : tab === 'note' ? 'Page content' : 'Notes'}>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                tab === 'diary'
                  ? 'Write honestly. No one else is reading.'
                  : tab === 'note'
                    ? 'Jot down an idea, outline, or checklist…'
                    : 'Optional details…'
              }
              rows={tab === 'diary' || tab === 'note' ? 4 : 2}
            />
          </Field>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {tab === 'diary' && (
            <Field label="Time" hint="Auto-detected">
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="tabular-nums" />
            </Field>
          )}
          {tab === 'task' && (
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {['General', 'Career', 'Education', 'Health', 'Brand', 'Communication', 'Family', 'Mindset'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
          )}
        </div>

        {tab === 'task' && (
          <Field label="Redirect hook (optional)" hint="Click task button to jump straight there">
            <Select value={taskHook} onChange={(e) => setTaskHook(e.target.value as PageRoute | '')}>
              <option value="">Auto-detect from task title</option>
              {TASK_HOOK_OPTIONS.map((opt) => (
                <option key={opt.route} value={opt.route}>{opt.label}</option>
              ))}
            </Select>
          </Field>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={resetAndClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
