import React, { useMemo, useState } from 'react';
import { Film, Plus, Trash2 } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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
  Textarea,
} from '../components/ui';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { getContentStats } from '../lib/analytics';
import { getTodayISO, uid } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import { CONTENT_STAGES, type ContentItem, type ContentStage, type SoleilDatabaseSnapshot } from '../types/domain';

export const ContentPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const activeYear = useAppStore((s) => s.activeYear);
  const pushToast = useAppStore((s) => s.pushToast);

  const upsertContent = useUpsertItem('contentItems');
  const deleteContent = useDeleteItem('contentItems');
  const upsertFollower = useUpsertItem('followerSnapshots');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const target = data.yearPlans.find((y) => y.year === activeYear)?.videosTarget ?? 52;
  const stats = useMemo(() => getContentStats(data.contentItems, activeYear), [data.contentItems, activeYear]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContentItem | null>(null);
  const [stageFilter, setStageFilter] = useState<'All' | ContentStage>('All');

  const [title, setTitle] = useState('');
  const [stage, setStage] = useState<ContentStage>('Idea');
  const [platform, setPlatform] = useState<ContentItem['platform']>('Instagram');
  const [format, setFormat] = useState<ContentItem['format']>('reel');
  const [hook, setHook] = useState('');
  const [script, setScript] = useState('');
  const [shotList, setShotList] = useState('');
  const [brollPlan, setBrollPlan] = useState('');
  const [thumbnailIdea, setThumbnailIdea] = useState('');
  const [caption, setCaption] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [publishedDate, setPublishedDate] = useState('');
  const [views, setViews] = useState('0');
  const [likes, setLikes] = useState('0');
  const [comments, setComments] = useState('0');

  const [fPlatform, setFPlatform] = useState<ContentItem['platform']>('Instagram');
  const [fCount, setFCount] = useState('');

  const filtered = data.contentItems.filter((c) => stageFilter === 'All' || c.stage === stageFilter);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setStage('Idea');
    setPlatform('Instagram');
    setFormat('reel');
    setHook('');
    setScript('');
    setShotList('');
    setBrollPlan('');
    setThumbnailIdea('');
    setCaption('');
    setScheduledDate('');
    setPublishedDate('');
    setViews('0');
    setLikes('0');
    setComments('0');
    setModalOpen(true);
  };

  const openEdit = (c: ContentItem) => {
    setEditing(c);
    setTitle(c.title);
    setStage(c.stage);
    setPlatform(c.platform);
    setFormat(c.format);
    setHook(c.hook);
    setScript(c.script);
    setShotList(c.shotList);
    setBrollPlan(c.brollPlan);
    setThumbnailIdea(c.thumbnailIdea);
    setCaption(c.caption);
    setScheduledDate(c.scheduledDate ?? '');
    setPublishedDate(c.publishedDate ?? '');
    setViews(String(c.views));
    setLikes(String(c.likes));
    setComments(String(c.comments));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    await upsertContent.mutateAsync({
      id: editing?.id ?? uid('cnt'),
      title: title.trim(),
      stage,
      platform,
      format,
      hook,
      script,
      shotList,
      brollPlan,
      thumbnailIdea,
      caption,
      referenceLinks: editing?.referenceLinks ?? [],
      scheduledDate: scheduledDate || undefined,
      publishedDate: stage === 'Published' ? publishedDate || todayISO : publishedDate || undefined,
      views: Math.max(0, Number(views) || 0),
      likes: Math.max(0, Number(likes) || 0),
      comments: Math.max(0, Number(comments) || 0),
      shares: editing?.shares ?? 0,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    setModalOpen(false);
    pushToast({ message: 'Content piece saved.', tone: 'success' });
  };

  const logFollowers = async (e: React.FormEvent) => {
    e.preventDefault();
    const count = Number(fCount);
    if (!Number.isFinite(count) || count < 0) return;
    await upsertFollower.mutateAsync({
      id: uid('flw'),
      snapshotDate: todayISO,
      platform: fPlatform,
      followers: Math.round(count),
      createdAt: new Date().toISOString(),
    });
    setFCount('');
    pushToast({ message: 'Follower snapshot recorded.', tone: 'success' });
  };

  const followerData = useMemo(
    () =>
      [...data.followerSnapshots]
        .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate))
        .map((f) => ({ date: f.snapshotDate.slice(5), followers: f.followers, platform: f.platform })),
    [data.followerSnapshots],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal Brand"
        title="Content Creation Studio"
        description={`${stats.published} of ${target} videos published in ${activeYear}. Show up honestly, one story per week.`}
        actions={
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4" /> New idea / script
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 space-y-2.5">
          <p className="text-xs text-[var(--text-muted)]">Annual video target</p>
          <p className="text-2xl font-semibold tabular-nums">{stats.published} / {target}</p>
          <ProgressBar value={(stats.published / target) * 100} tone="warm" />
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Total views (manual)</p>
          <p className="text-2xl font-semibold tabular-nums">{stats.totalViews.toLocaleString('en-IN')}</p>
        </Card>
        <Card className="p-5 space-y-1">
          <p className="text-xs text-[var(--text-muted)]">Engagement</p>
          <p className="text-2xl font-semibold tabular-nums">{stats.totalEngagement.toLocaleString('en-IN')}</p>
        </Card>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['All', ...CONTENT_STAGES] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStageFilter(st)}
            className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
              stageFilter === st
                ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Film className="w-5 h-5" />}
          title="Idea bank is waiting"
          description="Capture a hook, build-in-public reflection, or script idea before you forget it."
          action={<Button variant="primary" onClick={openCreate}><Plus className="w-4 h-4" /> Add idea</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <Card key={item.id} className="p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={item.stage === 'Published' ? 'accent' : 'warm'}>{item.stage}</Badge>
                    <Badge tone="outline">{item.platform}</Badge>
                  </div>
                  <button type="button" onClick={() => openEdit(item)} className="text-left font-editorial text-lg font-medium hover:underline cursor-pointer block">
                    {item.title}
                  </button>
                </div>
                <Button variant="ghost" size="icon" onClick={() => deleteContent.mutate(item.id)}>
                  <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                </Button>
              </div>
              {item.hook && <p className="text-xs italic text-[var(--text-secondary)] line-clamp-2">“{item.hook}”</p>}
              <div className="mt-auto pt-2 border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
                <span>{item.publishedDate || item.scheduledDate || 'Unscheduled'}</span>
                <span>{item.views.toLocaleString('en-IN')} views</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Follower growth tracker */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h3 className="font-editorial text-lg font-medium">Follower Growth</h3>
            <p className="text-xs text-[var(--text-muted)]">Manual snapshots keep your data private and API-free.</p>
          </div>
          <form onSubmit={logFollowers} className="flex flex-wrap gap-2 items-end">
            <Select value={fPlatform} onChange={(e) => setFPlatform(e.target.value as ContentItem['platform'])} className="w-32 h-9 text-xs">
              <option value="Instagram">Instagram</option>
              <option value="YouTube">YouTube</option>
              <option value="LinkedIn">LinkedIn</option>
              <option value="Other">Other</option>
            </Select>
            <Input type="number" min="0" value={fCount} onChange={(e) => setFCount(e.target.value)} placeholder="Followers" className="w-28 h-9 text-xs" required />
            <Button type="submit" variant="secondary" size="sm">Log</Button>
          </form>
        </div>
        {followerData.length > 0 && (
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={followerData}>
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={40} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', fontSize: '12px' }} />
                <Line type="monotone" dataKey="followers" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Content Piece' : 'New Content Piece'} width="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Stage">
              <Select value={stage} onChange={(e) => setStage(e.target.value as ContentStage)}>
                {CONTENT_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
              </Select>
            </Field>
            <Field label="Platform">
              <Select value={platform} onChange={(e) => setPlatform(e.target.value as ContentItem['platform'])}>
                <option value="Instagram">Instagram</option>
                <option value="YouTube">YouTube</option>
                <option value="LinkedIn">LinkedIn</option>
                <option value="Other">Other</option>
              </Select>
            </Field>
            <Field label="Format">
              <Select value={format} onChange={(e) => setFormat(e.target.value as ContentItem['format'])}>
                <option value="reel">Reel</option>
                <option value="video">Long Video</option>
                <option value="short">Short</option>
                <option value="carousel">Carousel</option>
                <option value="post">Post</option>
                <option value="article">Article</option>
              </Select>
            </Field>
          </div>
          <Field label="Opening hook"><Input value={hook} onChange={(e) => setHook(e.target.value)} placeholder="First 3 seconds that stop the scroll…" /></Field>
          <Field label="Script"><Textarea value={script} onChange={(e) => setScript(e.target.value)} rows={5} /></Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Shot list"><Textarea value={shotList} onChange={(e) => setShotList(e.target.value)} rows={2} /></Field>
            <Field label="B-roll planning"><Textarea value={brollPlan} onChange={(e) => setBrollPlan(e.target.value)} rows={2} /></Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Thumbnail idea"><Input value={thumbnailIdea} onChange={(e) => setThumbnailIdea(e.target.value)} /></Field>
            <Field label="Caption"><Input value={caption} onChange={(e) => setCaption(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <Field label="Scheduled"><Input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} /></Field>
            <Field label="Published"><Input type="date" value={publishedDate} onChange={(e) => setPublishedDate(e.target.value)} /></Field>
            <Field label="Views"><Input type="number" min="0" value={views} onChange={(e) => setViews(e.target.value)} /></Field>
            <Field label="Likes"><Input type="number" min="0" value={likes} onChange={(e) => setLikes(e.target.value)} /></Field>
            <Field label="Comments"><Input type="number" min="0" value={comments} onChange={(e) => setComments(e.target.value)} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save content</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
