import React, { useMemo, useState } from 'react';
import { Kanban, List, Plus, Trash2, Users } from 'lucide-react';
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
  Tabs,
  Textarea,
} from '../components/ui';
import { useDeleteItem, useUpsertItem } from '../hooks/useSoleilData';
import { calculateCrmMetrics } from '../lib/analytics';
import { getTodayISO, uid } from '../lib/dates';
import { formatINR, paiseToRupees, rupeesToPaise } from '../lib/money';
import { useAppStore } from '../store/useAppStore';
import { PIPELINE_STAGES, type Client, type PipelineStage, type SoleilDatabaseSnapshot } from '../types/domain';

export const CrmPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const activeYear = useAppStore((s) => s.activeYear);
  const pushToast = useAppStore((s) => s.pushToast);

  const upsertClient = useUpsertItem('clients');
  const deleteClient = useDeleteItem('clients');
  const upsertReceivable = useUpsertItem('receivables');

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [serviceRequired, setServiceRequired] = useState('');
  const [leadSource, setLeadSource] = useState('');
  const [stage, setStage] = useState<PipelineStage>('New Lead');
  const [expectedBudget, setExpectedBudget] = useState('');
  const [quotedPrice, setQuotedPrice] = useState('');
  const [projectValue, setProjectValue] = useState('');
  const [advance, setAdvance] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [projectDeadline, setProjectDeadline] = useState('');
  const [notes, setNotes] = useState('');

  const metrics = useMemo(() => calculateCrmMetrics(data.clients), [data.clients]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setBusinessName('');
    setPhone('');
    setEmail('');
    setCity('');
    setServiceRequired('');
    setLeadSource('');
    setStage('New Lead');
    setExpectedBudget('');
    setQuotedPrice('');
    setProjectValue('');
    setAdvance('');
    setFollowUpDate('');
    setProjectDeadline('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    setName(c.name);
    setBusinessName(c.businessName);
    setPhone(c.phone);
    setEmail(c.email);
    setCity(c.city);
    setServiceRequired(c.serviceRequired);
    setLeadSource(c.leadSource);
    setStage(c.stage);
    setExpectedBudget(String(paiseToRupees(c.expectedBudgetPaise) || ''));
    setQuotedPrice(String(paiseToRupees(c.quotedPricePaise) || ''));
    setProjectValue(String(paiseToRupees(c.projectValuePaise) || ''));
    setAdvance(String(paiseToRupees(c.advancePaise) || ''));
    setFollowUpDate(c.followUpDate ?? '');
    setProjectDeadline(c.projectDeadline ?? '');
    setNotes(c.notes);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date().toISOString();
    const record: Client = {
      id: editing?.id ?? uid('cli'),
      name: name.trim(),
      businessName: businessName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      city: city.trim(),
      serviceRequired: serviceRequired.trim(),
      leadSource: leadSource.trim(),
      stage,
      expectedBudgetPaise: rupeesToPaise(expectedBudget),
      quotedPricePaise: rupeesToPaise(quotedPrice),
      projectValuePaise: rupeesToPaise(projectValue),
      advancePaise: rupeesToPaise(advance),
      followUpDate: followUpDate || undefined,
      projectDeadline: projectDeadline || undefined,
      notes,
      attachments: editing?.attachments ?? [],
      contactedDate: editing?.contactedDate ?? (stage !== 'New Lead' ? todayISO : undefined),
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    await upsertClient.mutateAsync(record);
    setModalOpen(false);
    pushToast({ message: editing ? 'Client updated.' : 'Client added to pipeline.', tone: 'success' });
  };

  const syncToReceivable = async (c: Client) => {
    const existing = data.receivables.find((r) => r.clientId === c.id);
    if (existing) {
      pushToast({ message: 'A linked receivable already exists in Finance (no duplicate created).', tone: 'warning' });
      return;
    }
    const now = new Date().toISOString();
    await upsertReceivable.mutateAsync({
      id: uid('rec'),
      clientId: c.id,
      label: `${c.businessName || c.name} — ${c.serviceRequired || 'Project'}`,
      sourceType: 'project',
      totalAmountPaise: c.projectValuePaise || c.quotedPricePaise,
      receivedAmountPaise: 0,
      earnedYear: activeYear,
      expectedDate: c.projectDeadline,
      amountTbd: (c.projectValuePaise || c.quotedPricePaise) === 0,
      status: 'pending',
      notes: 'Linked from Client CRM',
      createdAt: now,
      updatedAt: now,
    });
    pushToast({ message: 'Pending payment linked to Finance module.', tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Business Pipeline"
        title="Client & Business CRM"
        description="Track daily outreach, leads, proposals, and project payments linked cleanly to Finance."
        actions={
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4" /> New client
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total leads', value: String(metrics.totalClients) },
          { label: 'Converted', value: `${metrics.convertedCount} / 10` },
          { label: 'Response rate', value: `${metrics.responseRate}%` },
          { label: 'Conversion rate', value: `${metrics.conversionRate}%` },
          { label: 'Pipeline value', value: formatINR(metrics.totalProjectValuePaise, { hide: hideAmounts }) },
        ].map((m) => (
          <Card key={m.label} className="p-4">
            <p className="text-[11px] text-[var(--text-muted)]">{m.label}</p>
            <p className="text-xl font-semibold tabular-nums mt-1">{m.value}</p>
          </Card>
        ))}
      </div>

      <Tabs
        value={view}
        onChange={(v) => setView(v as 'table' | 'kanban')}
        options={[
          { value: 'table', label: 'Table' },
          { value: 'kanban', label: 'Kanban' },
        ]}
      />

      {data.clients.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No clients in your pipeline yet"
          description="Keep approaching 5 potential clients a day. Every conversation compounds."
          action={<Button variant="primary" onClick={openCreate}><Plus className="w-4 h-4" /> Add first lead</Button>}
        />
      ) : view === 'table' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--surface-2)]/70 text-[var(--text-muted)]">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Client</th>
                  <th className="text-left px-4 py-3 font-medium">Service</th>
                  <th className="text-left px-4 py-3 font-medium">Stage</th>
                  <th className="text-right px-4 py-3 font-medium">Project Value</th>
                  <th className="text-left px-4 py-3 font-medium">Follow-up</th>
                  <th className="text-right px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.clients.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--surface-2)]/30">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => openEdit(c)} className="text-left hover:underline cursor-pointer">
                        <p className="font-medium text-[var(--text)]">{c.name}</p>
                        {c.businessName && <p className="text-[11px] text-[var(--text-muted)]">{c.businessName}</p>}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{c.serviceRequired || '—'}</td>
                    <td className="px-4 py-3">
                      <Select
                        value={c.stage}
                        onChange={(e) => upsertClient.mutate({ ...c, stage: e.target.value as PipelineStage })}
                        className="h-8 text-[11px] w-36"
                      >
                        {PIPELINE_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {formatINR(c.projectValuePaise || c.quotedPricePaise, { hide: hideAmounts })}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[var(--text-muted)]">{c.followUpDate ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="outline" size="sm" onClick={() => syncToReceivable(c)}>
                          Link payment
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteClient.mutate(c.id)}>
                          <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {PIPELINE_STAGES.map((st) => {
            const cols = data.clients.filter((c) => c.stage === st);
            return (
              <div key={st} className="w-64 shrink-0 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                    {view === 'kanban' ? <Kanban className="w-3 h-3" /> : <List className="w-3 h-3" />}
                    {st}
                  </span>
                  <Badge tone="neutral">{cols.length}</Badge>
                </div>
                <div className="space-y-2 min-h-[120px] p-2 rounded-2xl bg-[var(--surface-2)]/50 border border-[var(--border)]">
                  {cols.map((c) => (
                    <Card key={c.id} className="p-3.5 space-y-1.5" onClick={() => openEdit(c)}>
                      <p className="text-xs font-semibold">{c.name}</p>
                      {c.businessName && <p className="text-[11px] text-[var(--text-muted)]">{c.businessName}</p>}
                      <p className="text-[11px] text-[var(--accent)] tabular-nums font-medium">
                        {formatINR(c.projectValuePaise || c.quotedPricePaise, { hide: hideAmounts })}
                      </p>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Client' : 'Add Client'} width="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Client name"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
            <Field label="Business name"><Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} /></Field>
            <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
            <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Field label="City"><Input value={city} onChange={(e) => setCity(e.target.value)} /></Field>
            <Field label="Lead source"><Input value={leadSource} onChange={(e) => setLeadSource(e.target.value)} placeholder="Instagram, Referral, Cold DM" /></Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Service required"><Input value={serviceRequired} onChange={(e) => setServiceRequired(e.target.value)} /></Field>
            <Field label="Pipeline stage">
              <Select value={stage} onChange={(e) => setStage(e.target.value as PipelineStage)}>
                {PIPELINE_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Expected budget (₹)"><Input type="number" value={expectedBudget} onChange={(e) => setExpectedBudget(e.target.value)} /></Field>
            <Field label="Quoted price (₹)"><Input type="number" value={quotedPrice} onChange={(e) => setQuotedPrice(e.target.value)} /></Field>
            <Field label="Project value (₹)"><Input type="number" value={projectValue} onChange={(e) => setProjectValue(e.target.value)} /></Field>
            <Field label="Advance (₹)"><Input type="number" value={advance} onChange={(e) => setAdvance(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Follow-up date"><Input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} /></Field>
            <Field label="Project deadline"><Input type="date" value={projectDeadline} onChange={(e) => setProjectDeadline(e.target.value)} /></Field>
          </div>
          <Field label="Notes"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save client</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
