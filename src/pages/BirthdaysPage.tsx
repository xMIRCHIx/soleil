import React, { useMemo, useState } from 'react';
import { Bell, BellOff, Cake, CalendarHeart, Gift, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  cn,
} from '../components/ui';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { diffDaysISO, getDaysInMonth, getTodayISO, uid } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { MemoryItem, SoleilDatabaseSnapshot } from '../types/domain';

export const EVENT_MARKERS = {
  birthday: '__SOLEIL_BIRTHDAY__',
  anniversary: '__SOLEIL_ANNIVERSARY__',
  event: '__SOLEIL_EVENT__',
} as const;

export type EventKind = keyof typeof EVENT_MARKERS;

export function getEventKind(m: MemoryItem): EventKind | null {
  if (m.location === EVENT_MARKERS.birthday) return 'birthday';
  if (m.location === EVENT_MARKERS.anniversary) return 'anniversary';
  if (m.location === EVENT_MARKERS.event) return 'event';
  return null;
}

export function getNextOccurrence(dateISO: string, todayISO: string, repeatYearly: boolean): {
  nextDate: string;
  daysUntil: number;
  turningAge: number | null;
} {
  const birthYear = Number(dateISO.slice(0, 4));
  const mmdd = dateISO.slice(5, 10);
  const currentYear = Number(todayISO.slice(0, 4));

  if (!repeatYearly) {
    return {
      nextDate: dateISO,
      daysUntil: diffDaysISO(dateISO, todayISO),
      turningAge: null,
    };
  }

  let candidate = `${currentYear}-${mmdd}`;
  // Handle Feb 29 safely on non-leap years
  if (mmdd === '02-29') {
    const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    if (!isLeap(currentYear)) candidate = `${currentYear}-02-28`;
  }
  let daysUntil = diffDaysISO(candidate, todayISO);
  let targetYear = currentYear;
  if (daysUntil < 0) {
    targetYear = currentYear + 1;
    candidate = `${targetYear}-${mmdd}`;
    if (mmdd === '02-29') {
      const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      if (!isLeap(targetYear)) candidate = `${targetYear}-02-28`;
    }
    daysUntil = diffDaysISO(candidate, todayISO);
  }
  const turningAge = birthYear >= 1900 && birthYear < targetYear ? targetYear - birthYear : null;
  return { nextDate: candidate, daysUntil, turningAge };
}

export const BirthdaysPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const pushToast = useAppStore((s) => s.pushToast);
  const upsertMemory = useUpsertItem('memories');
  const deleteMemory = useDeleteItem('memories');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [monthKey, setMonthKey] = useState(todayISO.slice(0, 7));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MemoryItem | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  // Form
  const [name, setName] = useState('');
  const [kind, setKind] = useState<EventKind>('birthday');
  const [date, setDate] = useState(todayISO);
  const [relation, setRelation] = useState('Friend');
  const [notes, setNotes] = useState('');

  const events = useMemo(() => {
    return data.memories
      .map((m) => ({ item: m, kind: getEventKind(m) }))
      .filter((x): x is { item: MemoryItem; kind: EventKind } => x.kind !== null)
      .map((x) => {
        const repeatYearly = x.kind === 'birthday' || x.kind === 'anniversary';
        const occ = getNextOccurrence(x.item.memoryDate, todayISO, repeatYearly);
        return { ...x, ...occ, repeatYearly };
      })
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }, [data.memories, todayISO]);

  const todayEvents = events.filter((e) => e.daysUntil === 0);
  const upcomingSoon = events.filter((e) => e.daysUntil > 0 && e.daysUntil <= 30);

  const openCreate = (presetDate?: string) => {
    setEditing(null);
    setName('');
    setKind('birthday');
    setDate(presetDate ?? todayISO);
    setRelation('Friend');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (m: MemoryItem, k: EventKind) => {
    setEditing(m);
    setName(m.title);
    setKind(k);
    setDate(m.memoryDate);
    setRelation(m.people || 'Friend');
    setNotes(m.story || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date().toISOString();
    await upsertMemory.mutateAsync({
      id: editing?.id ?? uid('bday'),
      title: name.trim(),
      memoryDate: date,
      story: notes.trim(),
      location: EVENT_MARKERS[kind],
      people: relation.trim(),
      isFavorite: editing?.isFavorite ?? false,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    setModalOpen(false);
    pushToast({
      message: `${kind === 'birthday' ? 'Birthday' : kind === 'anniversary' ? 'Anniversary' : 'Event'} saved with reminders.`,
      tone: 'success',
    });
  };

  const enableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      pushToast({ message: 'Browser notifications are not supported on this device.', tone: 'warning' });
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      new Notification('SOLEIL Reminders Active', {
        body: 'You will get a gentle heads-up whenever a birthday or special event arrives.',
        icon: '/pwa-192x192.png',
      });
      pushToast({ message: 'Notifications enabled!', tone: 'success' });
    } else {
      pushToast({ message: 'Notification permission blocked in browser settings.', tone: 'warning' });
    }
  };

  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const daysInMonth = getDaysInMonth(year, month);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People & Special Days"
        title="Birthdays & Events"
        description="Save birthdays, anniversaries, and important dates — get automatic reminders the moment you open SOLEIL."
        actions={
          <>
            <Button
              variant={notifPerm === 'granted' ? 'secondary' : 'outline'}
              size="sm"
              onClick={enableNotifications}
            >
              {notifPerm === 'granted' ? <Bell className="w-3.5 h-3.5 text-[var(--accent)]" /> : <BellOff className="w-3.5 h-3.5" />}
              {notifPerm === 'granted' ? 'Notifications On' : 'Enable Alerts'}
            </Button>
            <Button variant="primary" size="sm" onClick={() => openCreate()}>
              <Plus className="w-4 h-4" /> Add birthday / event
            </Button>
          </>
        }
      />

      {/* Today's Celebrations */}
      {todayEvents.length > 0 && (
        <Card className="p-6 bg-[var(--secondary-soft)]/55 border-[var(--secondary)]/45 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--secondary)] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" /> Happening Today!
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {todayEvents.map((e) => (
              <div key={e.item.id} className="p-4 rounded-2xl bg-[var(--surface-solid)]/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--secondary-soft)] text-[var(--secondary)] flex items-center justify-center">
                    {e.kind === 'birthday' ? <Cake className="w-5 h-5" /> : <CalendarHeart className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="font-editorial text-lg font-medium">{e.item.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {e.kind === 'birthday'
                        ? `Birthday today${e.turningAge ? ` · turning ${e.turningAge}` : ''}`
                        : e.kind === 'anniversary'
                          ? `Anniversary today${e.turningAge ? ` · ${e.turningAge} yrs` : ''}`
                          : 'Event today'}
                      {e.item.people ? ` · ${e.item.people}` : ''}
                    </p>
                  </div>
                </div>
                <Badge tone="warm">Today</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly Calendar Grid */}
        <Card className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-editorial text-lg font-medium">Calendar — {monthKey}</h3>
            <Input type="month" value={monthKey} onChange={(e) => setMonthKey(e.target.value)} className="w-auto h-8 text-xs" />
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const iso = `${monthKey}-${String(d).padStart(2, '0')}`;
              const mmdd = iso.slice(5);
              const dayEvents = events.filter((e) =>
                e.repeatYearly ? e.item.memoryDate.slice(5) === mmdd : e.item.memoryDate === iso,
              );
              const isToday = iso === todayISO;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => (dayEvents[0] ? openEdit(dayEvents[0].item, dayEvents[0].kind) : openCreate(iso))}
                  title={dayEvents.length ? dayEvents.map((e) => e.item.title).join(', ') : `Add event on ${iso}`}
                  className={cn(
                    'aspect-square rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors hover:border-[var(--accent)]',
                    dayEvents.length > 0
                      ? 'bg-[var(--secondary-soft)] border-[var(--secondary)]/45 text-[var(--text)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]',
                    isToday && 'ring-2 ring-[var(--accent)]',
                  )}
                >
                  <span className="tabular-nums">{d}</span>
                  {dayEvents.length > 0 && (
                    <span className="flex gap-0.5">
                      {dayEvents.slice(0, 3).map((de) => (
                        <span
                          key={de.item.id}
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: de.kind === 'birthday' ? 'var(--secondary)' : 'var(--accent)' }}
                        />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Click any date to add a birthday or event. Highlighted dates open directly for editing.
          </p>
        </Card>

        {/* Upcoming List */}
        <Card className="lg:col-span-5 p-6 space-y-4">
          <h3 className="font-editorial text-lg font-medium">
            Coming Up ({upcomingSoon.length} in next 30d)
          </h3>
          {events.length === 0 ? (
            <EmptyState
              icon={<Cake className="w-5 h-5" />}
              title="No birthdays saved yet"
              description="Add family, friends, or important dates so you never miss wishing someone special."
              action={<Button variant="primary" size="sm" onClick={() => openCreate()}><Plus className="w-3.5 h-3.5" /> Add first birthday</Button>}
            />
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto scroll-isolate pr-1">
              {events.map((e) => (
                <div
                  key={e.item.id}
                  className="p-3.5 rounded-2xl bg-[var(--surface-2)]/70 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {e.kind === 'birthday' ? (
                        <Cake className="w-3.5 h-3.5 text-[var(--secondary)] shrink-0" />
                      ) : (
                        <Gift className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      )}
                      <span className="text-sm font-semibold truncate">{e.item.title}</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      {e.nextDate} · {e.item.people || e.kind}
                      {e.turningAge ? ` · turning ${e.turningAge}` : ''}
                    </p>
                    {e.item.story && (
                      <p className="text-[11px] text-[var(--text-secondary)] mt-1 line-clamp-1">{e.item.story}</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Badge tone={e.daysUntil === 0 ? 'warm' : e.daysUntil <= 7 && e.daysUntil > 0 ? 'accent' : 'neutral'}>
                      {e.daysUntil === 0 ? 'Today!' : e.daysUntil < 0 ? `${Math.abs(e.daysUntil)}d ago` : `In ${e.daysUntil}d`}
                    </Badge>
                    <div className="flex items-center">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(e.item, e.kind)} title="Edit">
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteMemory.mutate(e.item.id)} title="Delete">
                        <Trash2 className="w-3 h-3 text-[var(--danger)]" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Birthday / Event' : 'Add Birthday / Event'}
        width="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Type">
            <Select value={kind} onChange={(e) => setKind(e.target.value as EventKind)}>
              <option value="birthday">Birthday (repeats yearly)</option>
              <option value="anniversary">Anniversary (repeats yearly)</option>
              <option value="event">Special Event (one-time)</option>
            </Select>
          </Field>
          <Field label={kind === 'birthday' ? "Person's name" : 'Event title'}>
            <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus placeholder={kind === 'birthday' ? 'e.g. Mom, Rahul…' : 'e.g. College Exam, Launch Day'} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </Field>
            <Field label="Group / Relation">
              <Input value={relation} onChange={(e) => setRelation(e.target.value)} placeholder="Family, Friend…" />
            </Field>
          </div>
          <Field label="Gift idea / notes (optional)">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Something thoughtful to remember…" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
