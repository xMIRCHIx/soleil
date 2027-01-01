import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  IndianRupee,
  Plus,
  Printer,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
  cn,
} from '../components/ui';
import {
  useCollectPayment,
  useDeleteItem,
  useUpdateProfile,
  useUpsertItem,
} from '../hooks/useSoleilData';
import { calculateFinanceSummary } from '../lib/analytics';
import { getTodayISO, uid } from '../lib/dates';
import { exportTransactionsCSV, triggerPrintPDF } from '../lib/export';
import { formatINR, paiseToRupees, rupeesToPaise } from '../lib/money';
import { FINANCE_ONBOARDING_SUGGESTIONS } from '../lib/seed';
import { useAppStore } from '../store/useAppStore';
import type {
  Account,
  OnboardingSuggestion,
  Receivable,
  SoleilDatabaseSnapshot,
  Transaction,
  TransactionType,
} from '../types/domain';

const PIE_COLORS = ['#28594A', '#D59A60', '#4A7C6A', '#8A9A5B', '#B87A4B', '#71717A'];

export const FinancePage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const activeYear = useAppStore((s) => s.activeYear);
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const pushToast = useAppStore((s) => s.pushToast);

  const upsertTx = useUpsertItem('transactions');
  const deleteTx = useDeleteItem('transactions');
  const upsertRec = useUpsertItem('receivables');
  const deleteRec = useDeleteItem('receivables');
  const upsertAccount = useUpsertItem('accounts');
  const upsertBudget = useUpsertItem('budgets');
  const collectPayment = useCollectPayment();
  const updateProfile = useUpdateProfile();

  const todayISO = getTodayISO(data.profile.timezone || 'Asia/Kolkata');
  const yearPlan = data.yearPlans.find((y) => y.year === activeYear) ?? {
    year: activeYear,
    incomeTargetPaise: 50000000,
  };

  const summary = useMemo(
    () => calculateFinanceSummary(data.transactions, data.receivables, data.accounts, yearPlan, todayISO),
    [data.transactions, data.receivables, data.accounts, yearPlan, todayISO],
  );

  const [tab, setTab] = useState<'overview' | 'ledger' | 'receivables' | 'accounts' | 'budgets'>('overview');
  const [txModal, setTxModal] = useState(false);
  const [recModal, setRecModal] = useState(false);
  const [collectTarget, setCollectTarget] = useState<Receivable | null>(null);
  const [confirmSug, setConfirmSug] = useState<OnboardingSuggestion | null>(null);

  // Transaction form
  const [txType, setTxType] = useState<TransactionType>('income');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(todayISO);
  const [earnedYear, setEarnedYear] = useState(String(activeYear));
  const [txCategory, setTxCategory] = useState('Client Project');
  const [txScope, setTxScope] = useState<'personal' | 'business' | 'family'>('business');
  const [txAccountId, setTxAccountId] = useState(data.accounts[0]?.id ?? '');
  const [txDesc, setTxDesc] = useState('');

  // Receivable form
  const [recLabel, setRecLabel] = useState('');
  const [recSource, setRecSource] = useState<Receivable['sourceType']>('project');
  const [recTotal, setRecTotal] = useState('');
  const [recReceived, setRecReceived] = useState('0');
  const [recEarnedYear, setRecEarnedYear] = useState(String(activeYear));
  const [recExpected, setRecExpected] = useState('');
  const [recTbd, setRecTbd] = useState(false);
  const [recNotes, setRecNotes] = useState('');

  // Collect partial payment
  const [collectAmount, setCollectAmount] = useState('');
  const [collectDate, setCollectDate] = useState(todayISO);
  const [collectNote, setCollectNote] = useState('');

  // Onboarding suggestion confirmation editable state
  const [sugTotal, setSugTotal] = useState('');
  const [sugReceived, setSugReceived] = useState('0');
  const [sugEarnedYear, setSugEarnedYear] = useState('2026');
  const [sugExpected, setSugExpected] = useState('');
  const [sugTbd, setSugTbd] = useState(false);

  // Account & Budget quick add
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<Account['accountType']>('bank');
  const [accOpenBal, setAccOpenBal] = useState('0');
  const [budgetCat, setBudgetCat] = useState('Food & Health');
  const [budgetLimit, setBudgetLimit] = useState('');

  const dismissed = new Set(data.profile.onboardingSuggestionsDismissed ?? []);
  const pendingSuggestions = FINANCE_ONBOARDING_SUGGESTIONS.filter((s) => !dismissed.has(s.id));

  const openSuggestionModal = (s: OnboardingSuggestion) => {
    setConfirmSug(s);
    setSugTotal(s.totalRupees !== null ? String(s.totalRupees) : '');
    setSugReceived(String(s.receivedRupees));
    setSugEarnedYear(String(s.earnedYear));
    setSugExpected(s.expectedDate ?? '');
    setSugTbd(s.totalRupees === null);
  };

  const confirmInsertSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmSug) return;
    const now = new Date().toISOString();
    const totalPaise = sugTbd ? 0 : rupeesToPaise(sugTotal);
    const receivedPaise = sugTbd ? 0 : Math.min(totalPaise, rupeesToPaise(sugReceived));
    const yr = Number(sugEarnedYear) || activeYear;

    const rec: Receivable = {
      id: uid('rec'),
      label: confirmSug.label,
      sourceType: confirmSug.sourceType,
      totalAmountPaise: totalPaise,
      receivedAmountPaise: receivedPaise,
      earnedYear: yr,
      expectedDate: sugExpected || undefined,
      amountTbd: sugTbd,
      status: !sugTbd && totalPaise > 0 && receivedPaise >= totalPaise ? 'paid' : receivedPaise > 0 ? 'partial' : 'pending',
      notes: confirmSug.note,
      createdAt: now,
      updatedAt: now,
    };
    await upsertRec.mutateAsync(rec);

    if (receivedPaise > 0) {
      await upsertTx.mutateAsync({
        id: uid('tx'),
        txType: 'income',
        amountPaise: receivedPaise,
        txDate: `${yr}-12-28`.startsWith(`${activeYear}-`) ? todayISO : `${yr}-12-28`,
        earnedYear: yr,
        category: confirmSug.sourceType === 'salary' ? 'Salary' : 'Client Project',
        scope: 'business',
        accountId: data.accounts[0]?.id,
        receivableId: rec.id,
        description: `Initial received portion: ${confirmSug.label}`,
        isRecurring: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    await updateProfile.mutateAsync({
      onboardingSuggestionsDismissed: [...Array.from(dismissed), confirmSug.id],
    });
    setConfirmSug(null);
    pushToast({ message: `Added "${confirmSug.label}" to your confirmed records.`, tone: 'success' });
  };

  const dismissSuggestion = async (id: string) => {
    await updateProfile.mutateAsync({
      onboardingSuggestionsDismissed: [...Array.from(dismissed), id],
    });
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = rupeesToPaise(txAmount);
    if (paise <= 0) return;
    const now = new Date().toISOString();
    await upsertTx.mutateAsync({
      id: uid('tx'),
      txType,
      amountPaise: paise,
      txDate,
      earnedYear: Number(earnedYear) || Number(txDate.slice(0, 4)),
      category: txCategory,
      scope: txScope,
      accountId: txAccountId || undefined,
      description: txDesc.trim(),
      isRecurring: false,
      createdAt: now,
      updatedAt: now,
    });
    setTxAmount('');
    setTxDesc('');
    setTxModal(false);
    pushToast({ message: 'Transaction recorded.', tone: 'success' });
  };

  const handleSaveRec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recLabel.trim()) return;
    const totalPaise = recTbd ? 0 : rupeesToPaise(recTotal);
    const recvPaise = recTbd ? 0 : Math.min(totalPaise, rupeesToPaise(recReceived));
    const now = new Date().toISOString();
    await upsertRec.mutateAsync({
      id: uid('rec'),
      label: recLabel.trim(),
      sourceType: recSource,
      totalAmountPaise: totalPaise,
      receivedAmountPaise: recvPaise,
      earnedYear: Number(recEarnedYear) || activeYear,
      expectedDate: recExpected || undefined,
      amountTbd: recTbd,
      status: !recTbd && totalPaise > 0 && recvPaise >= totalPaise ? 'paid' : recvPaise > 0 ? 'partial' : 'pending',
      notes: recNotes.trim(),
      createdAt: now,
      updatedAt: now,
    });
    setRecLabel('');
    setRecTotal('');
    setRecReceived('0');
    setRecNotes('');
    setRecModal(false);
    pushToast({ message: 'Receivable added (not counted as collected income).', tone: 'success' });
  };

  const handleCollectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    const paise = rupeesToPaise(collectAmount);
    if (paise <= 0) return;
    try {
      await collectPayment.mutateAsync({
        receivableId: collectTarget.id,
        amountPaise: paise,
        txDate: collectDate,
        accountId: data.accounts[0]?.id,
        note: collectNote,
      });
      setCollectTarget(null);
      setCollectAmount('');
      setCollectNote('');
      pushToast({ message: 'Partial/full payment collected cleanly without double-counting.', tone: 'success' });
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Collection failed.', tone: 'error' });
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const now = new Date().toISOString();
    await upsertAccount.mutateAsync({
      id: uid('acc'),
      name: accName.trim(),
      accountType: accType,
      openingBalancePaise: rupeesToPaise(accOpenBal),
      currency: 'INR',
      createdAt: now,
      updatedAt: now,
    });
    setAccName('');
    setAccOpenBal('0');
    pushToast({ message: 'Account saved.', tone: 'success' });
  };

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const limitPaise = rupeesToPaise(budgetLimit);
    if (limitPaise <= 0) return;
    const m = Number(todayISO.slice(5, 7));
    const existing = data.budgets.find((b) => b.year === activeYear && b.month === m && b.category === budgetCat);
    const now = new Date().toISOString();
    await upsertBudget.mutateAsync({
      id: existing?.id ?? uid('bgt'),
      year: activeYear,
      month: m,
      category: budgetCat,
      limitPaise,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    setBudgetLimit('');
    pushToast({ message: existing ? 'Monthly budget updated.' : 'Monthly budget saved.', tone: 'success' });
  };

  const currentMonth = Number(todayISO.slice(5, 7));
  const currentMonthBudgets = data.budgets.filter((b) => b.year === activeYear && b.month === currentMonth);

  const chartSeries = summary.monthlySeries.map((m) => ({
    month: m.month,
    Income: paiseToRupees(m.income),
    Expense: paiseToRupees(m.expense),
    Savings: paiseToRupees(m.savings),
  }));

  const yearTx = useMemo(
    () => [...data.transactions].filter((t) => t.txDate.startsWith(`${activeYear}-`)).sort((a, b) => b.txDate.localeCompare(a.txDate)),
    [data.transactions, activeYear],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="INR Exact-Paise Ledger"
        title="Finance Management"
        description={`Annual target: ${formatINR(summary.annualTargetPaise, { hide: hideAmounts })} (${formatINR(Math.round(summary.annualTargetPaise / 12), { hide: hideAmounts })}/month). Pending payments, refunds, and transfers never inflate income.`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => exportTransactionsCSV(data.transactions, activeYear)}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={triggerPrintPDF}>
              <Printer className="w-3.5 h-3.5" /> PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setRecModal(true)}>
              <Plus className="w-3.5 h-3.5" /> Receivable
            </Button>
            <Button variant="primary" size="sm" onClick={() => setTxModal(true)}>
              <IndianRupee className="w-3.5 h-3.5" /> Record transaction
            </Button>
          </>
        }
      />

      {/* Editable Onboarding Suggestions (must be confirmed!) */}
      {pendingSuggestions.length > 0 && (
        <Card className="p-5 border-[var(--secondary)]/40 bg-[var(--secondary-soft)]/35 space-y-3 no-print">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--secondary)]">
                Onboarding Suggestions · Confirmation Required
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                These initial items are <strong>not</strong> in your ledger yet. Review, edit if needed, and confirm before inserting.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {pendingSuggestions.map((s) => (
              <div key={s.id} className="p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] flex flex-col justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[var(--text)]">{s.label}</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-relaxed">{s.note}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="primary" size="sm" className="flex-1" onClick={() => openSuggestionModal(s)}>
                    <Check className="w-3 h-3" /> Review &amp; Add
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => dismissSuggestion(s.id)} title="Dismiss">
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Total collected', value: summary.totalCollectedThisYearPaise, sub: `${summary.annualTargetPct}% of target`, accent: true },
          { label: 'Total earned', value: summary.totalEarnedThisYearPaise, sub: 'Includes pending this year' },
          { label: 'Total spent', value: summary.totalSpentThisYearPaise, sub: `Refunds: ${formatINR(summary.totalRefundsPaise, { hide: hideAmounts })}` },
          { label: 'Net cash flow', value: summary.netCashFlowPaise, sub: `Savings rate ${summary.savingsPct}%` },
          { label: 'Available balance', value: summary.availableBalancePaise, sub: `${data.accounts.length} account(s)` },
          { label: 'Outstanding payments', value: summary.totalOutstandingPaise, sub: 'Pending — not counted as income', warm: true },
          { label: 'Required / month', value: summary.requiredMonthlyAvgPaise, sub: `Remaining: ${formatINR(summary.annualTargetRemainingPaise, { hide: hideAmounts })}` },
          { label: 'Required / day', value: summary.requiredDailyAvgPaise, sub: `Prior-yr collected: ${formatINR(summary.priorYearCollectedThisYearPaise, { hide: hideAmounts })}` },
        ].map((k) => (
          <Card key={k.label} className="p-4 space-y-1.5">
            <p className="text-[11px] text-[var(--text-muted)]">{k.label}</p>
            <p
              className={cn(
                'text-xl font-semibold tabular-nums',
                k.accent && 'text-[var(--accent)]',
                k.warm && 'text-[var(--secondary)]',
              )}
            >
              {formatINR(k.value, { hide: hideAmounts })}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">{k.sub}</p>
          </Card>
        ))}
      </div>

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
        options={[
          { value: 'overview', label: 'Overview & Charts' },
          { value: 'ledger', label: 'Transactions', count: yearTx.length },
          { value: 'receivables', label: 'Pending Payments', count: data.receivables.filter((r) => r.status === 'pending' || r.status === 'partial').length },
          { value: 'accounts', label: 'Accounts' },
          { value: 'budgets', label: 'Budgets' },
        ]}
      />

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="lg:col-span-2 p-6 space-y-4">
            <h3 className="font-editorial text-lg font-medium">Monthly Cash Flow ({activeYear})</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartSeries}>
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={45} />
                  <Tooltip
                    formatter={(v) => (hideAmounts ? '₹•••••' : `₹${Number(v).toLocaleString('en-IN')}`)}
                    contentStyle={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Bar dataKey="Income" fill="var(--accent)" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="Expense" fill="var(--secondary)" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="font-editorial text-lg font-medium">Income Sources</h3>
            {summary.incomeByCategory.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-12 text-center">No income collected yet in {activeYear}.</p>
            ) : (
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.incomeByCategory.map((c) => ({ name: c.category, value: paiseToRupees(c.amountPaise) }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {summary.incomeByCategory.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => (hideAmounts ? '₹•••••' : `₹${Number(v).toLocaleString('en-IN')}`)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
            <ul className="space-y-1.5 text-xs">
              {summary.incomeByCategory.map((c, i) => (
                <li key={c.category} className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                    {c.category}
                  </span>
                  <span className="tabular-nums font-medium">{formatINR(c.amountPaise, { hide: hideAmounts })}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === 'ledger' && (
        yearTx.length === 0 ? (
          <EmptyState
            icon={<IndianRupee className="w-5 h-5" />}
            title="No transactions recorded yet"
            description="Record income, expenses, savings transfers, or refunds with exact INR precision."
            action={<Button variant="primary" onClick={() => setTxModal(true)}>Record transaction</Button>}
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[var(--surface-2)]/70 text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">Date</th>
                    <th className="text-left px-4 py-3 font-medium">Type</th>
                    <th className="text-left px-4 py-3 font-medium">Category</th>
                    <th className="text-left px-4 py-3 font-medium">Description</th>
                    <th className="text-left px-4 py-3 font-medium">Earned Yr</th>
                    <th className="text-right px-4 py-3 font-medium">Amount</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {yearTx.map((t: Transaction) => (
                    <tr key={t.id} className="hover:bg-[var(--surface-2)]/40">
                      <td className="px-4 py-3 tabular-nums whitespace-nowrap">{t.txDate}</td>
                      <td className="px-4 py-3 capitalize">
                        <Badge tone={t.txType === 'income' ? 'accent' : t.txType === 'expense' ? 'warm' : 'outline'}>
                          {t.txType}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">{t.category}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)] max-w-[240px] truncate">{t.description || '—'}</td>
                      <td className="px-4 py-3 tabular-nums text-[var(--text-muted)]">{t.earnedYear}</td>
                      <td className={cn('px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap', t.txType === 'income' ? 'text-[var(--accent)]' : t.txType === 'expense' ? 'text-[var(--danger)]' : 'text-[var(--text)]')}>
                        {t.txType === 'expense' ? '−' : t.txType === 'income' ? '+' : ''}
                        {formatINR(t.amountPaise, { hide: hideAmounts })}
                      </td>
                      <td className="px-2">
                        <Button variant="ghost" size="icon" onClick={() => deleteTx.mutate(t.id)} title="Delete">
                          <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)] hover:text-[var(--danger)]" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      )}

      {tab === 'receivables' && (
        <div className="space-y-3">
          {data.receivables.length === 0 ? (
            <EmptyState
              icon={<Wallet className="w-5 h-5" />}
              title="No pending payments tracked"
              description="Track salaries, retainers, and client balances. Partial collections update atomically without double-counting."
              action={<Button variant="primary" onClick={() => setRecModal(true)}>Add receivable</Button>}
            />
          ) : (
            data.receivables.map((r) => {
              const pending = r.amountTbd ? 0 : Math.max(0, r.totalAmountPaise - r.receivedAmountPaise);
              return (
                <Card key={r.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-medium text-sm">{r.label}</h3>
                      <Badge tone={r.status === 'paid' ? 'accent' : r.status === 'partial' ? 'warm' : 'outline'}>
                        {r.status}
                      </Badge>
                      <Badge tone="neutral">Earned {r.earnedYear}</Badge>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {r.amountTbd
                        ? 'Amount to be confirmed (TBD)'
                        : `Total ${formatINR(r.totalAmountPaise, { hide: hideAmounts })} · Received ${formatINR(r.receivedAmountPaise, { hide: hideAmounts })} · Pending ${formatINR(pending, { hide: hideAmounts })}`}
                      {r.expectedDate ? ` · Expected ${r.expectedDate}` : ''}
                    </p>
                    {!r.amountTbd && r.totalAmountPaise > 0 && (
                      <ProgressBar value={(r.receivedAmountPaise / r.totalAmountPaise) * 100} className="max-w-xs" />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {r.status !== 'paid' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setCollectTarget(r);
                          setCollectAmount(r.amountTbd ? '' : String(paiseToRupees(pending)));
                        }}
                      >
                        Collect payment
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" onClick={() => deleteRec.mutate(r.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {tab === 'accounts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.accounts.map((acc) => {
            const delta = data.transactions
              .filter((t) => t.accountId === acc.id)
              .reduce((sum, t) => sum + (t.txType === 'income' || t.txType === 'refund' ? t.amountPaise : t.txType === 'expense' ? -t.amountPaise : 0), 0);
            return (
              <Card key={acc.id} className="p-5 flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">{acc.name}</p>
                  <p className="text-xs text-[var(--text-muted)] capitalize">{acc.accountType}</p>
                </div>
                <p className="text-lg font-semibold tabular-nums">
                  {formatINR(acc.openingBalancePaise + delta, { hide: hideAmounts })}
                </p>
              </Card>
            );
          })}
          <Card className="p-5 md:col-span-2">
            <form onSubmit={handleAddAccount} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <Field label="Account name"><Input value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="e.g. HDFC Savings" required /></Field>
              <Field label="Type">
                <Select value={accType} onChange={(e) => setAccType(e.target.value as Account['accountType'])}>
                  <option value="bank">Bank</option>
                  <option value="cash">Cash</option>
                  <option value="savings">Savings</option>
                  <option value="emergency">Emergency Fund</option>
                  <option value="wallet">Wallet</option>
                </Select>
              </Field>
              <Field label="Opening balance (₹)"><Input type="number" step="0.01" value={accOpenBal} onChange={(e) => setAccOpenBal(e.target.value)} /></Field>
              <Button type="submit" variant="primary">Add account</Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'budgets' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {currentMonthBudgets.map((b) => {
              const spent = data.transactions
                .filter((t) => t.txType === 'expense' && t.category === b.category && t.txDate.startsWith(todayISO.slice(0, 7)))
                .reduce((acc, t) => acc + t.amountPaise, 0);
              const pct = b.limitPaise > 0 ? Math.round((spent / b.limitPaise) * 100) : 0;
              return (
                <Card key={b.id} className="p-5 space-y-2.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{b.category}</span>
                    <span className="tabular-nums text-xs text-[var(--text-muted)]">
                      {formatINR(spent, { hide: hideAmounts })} / {formatINR(b.limitPaise, { hide: hideAmounts })}
                    </span>
                  </div>
                  <ProgressBar value={pct} tone={pct > 100 ? 'warm' : 'accent'} />
                </Card>
              );
            })}
          </div>
          <Card className="p-5">
            <form onSubmit={handleAddBudget} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <Field label="Category">
                <Select value={budgetCat} onChange={(e) => setBudgetCat(e.target.value)}>
                  {data.profile.customCategories.expense.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Monthly limit (₹)"><Input type="number" step="0.01" value={budgetLimit} onChange={(e) => setBudgetLimit(e.target.value)} required placeholder="5000" /></Field>
              <Button type="submit" variant="primary">Set budget</Button>
            </form>
          </Card>
        </div>
      )}

      {/* Record Transaction Modal */}
      <Modal open={txModal} onClose={() => setTxModal(false)} title="Record Transaction">
        <form onSubmit={handleSaveTx} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type">
              <Select value={txType} onChange={(e) => setTxType(e.target.value as TransactionType)}>
                <option value="income">Income (collected)</option>
                <option value="expense">Expense</option>
                <option value="savings">Savings transfer</option>
                <option value="transfer">Internal transfer</option>
                <option value="refund">Refund (reduces expense)</option>
              </Select>
            </Field>
            <Field label="Amount (INR ₹)">
              <Input type="number" step="0.01" min="0.01" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} required autoFocus />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Transaction date"><Input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} /></Field>
            <Field label="Earned year" hint="For prior-yr income"><Input type="number" value={earnedYear} onChange={(e) => setEarnedYear(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Category">
              <Input value={txCategory} onChange={(e) => setTxCategory(e.target.value)} placeholder="Client Project" />
            </Field>
            <Field label="Scope">
              <Select value={txScope} onChange={(e) => setTxScope(e.target.value as typeof txScope)}>
                <option value="business">Business</option>
                <option value="personal">Personal</option>
                <option value="family">Family</option>
              </Select>
            </Field>
            <Field label="Account">
              <Select value={txAccountId} onChange={(e) => setTxAccountId(e.target.value)}>
                {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Description"><Input value={txDesc} onChange={(e) => setTxDesc(e.target.value)} placeholder="Short note" /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setTxModal(false)}>Cancel</Button><Button type="submit" variant="primary">Save</Button></div>
        </form>
      </Modal>

      {/* Add Receivable Modal */}
      <Modal open={recModal} onClose={() => setRecModal(false)} title="Add Pending Receivable">
        <form onSubmit={handleSaveRec} className="space-y-4">
          <Field label="Label"><Input value={recLabel} onChange={(e) => setRecLabel(e.target.value)} required placeholder="e.g. Client website milestone" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Source">
              <Select value={recSource} onChange={(e) => setRecSource(e.target.value as Receivable['sourceType'])}>
                <option value="project">Project</option>
                <option value="salary">Salary</option>
                <option value="retainer">Retainer</option>
                <option value="freelance">Freelance</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label="Earned year"><Input type="number" value={recEarnedYear} onChange={(e) => setRecEarnedYear(e.target.value)} /></Field>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={recTbd} onChange={(e) => setRecTbd(e.target.checked)} className="accent-[var(--accent)]" />
            Amount to be confirmed (TBD)
          </label>
          {!recTbd && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Total amount (₹)"><Input type="number" step="0.01" value={recTotal} onChange={(e) => setRecTotal(e.target.value)} required /></Field>
              <Field label="Already received (₹)"><Input type="number" step="0.01" value={recReceived} onChange={(e) => setRecReceived(e.target.value)} /></Field>
            </div>
          )}
          <Field label="Expected date"><Input type="date" value={recExpected} onChange={(e) => setRecExpected(e.target.value)} /></Field>
          <Field label="Notes"><Textarea value={recNotes} onChange={(e) => setRecNotes(e.target.value)} rows={2} /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setRecModal(false)}>Cancel</Button><Button type="submit" variant="primary">Save receivable</Button></div>
        </form>
      </Modal>

      {/* Collect Partial Payment Modal */}
      <Modal open={Boolean(collectTarget)} onClose={() => setCollectTarget(null)} title={`Collect: ${collectTarget?.label ?? ''}`} width="sm">
        <form onSubmit={handleCollectSubmit} className="space-y-4">
          <Field label="Amount received now (₹)">
            <Input type="number" step="0.01" min="0.01" value={collectAmount} onChange={(e) => setCollectAmount(e.target.value)} required autoFocus />
          </Field>
          <Field label="Date collected"><Input type="date" value={collectDate} onChange={(e) => setCollectDate(e.target.value)} /></Field>
          <Field label="Note"><Input value={collectNote} onChange={(e) => setCollectNote(e.target.value)} placeholder="UPI / Bank transfer reference" /></Field>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setCollectTarget(null)}>Cancel</Button><Button type="submit" variant="primary">Record collection</Button></div>
        </form>
      </Modal>

      {/* Confirm Onboarding Suggestion Modal */}
      <Modal open={Boolean(confirmSug)} onClose={() => setConfirmSug(null)} title={`Confirm: ${confirmSug?.label ?? ''}`} subtitle="Edit any field before inserting into your live financial records." width="sm">
        <form onSubmit={confirmInsertSuggestion} className="space-y-4">
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={sugTbd} onChange={(e) => setSugTbd(e.target.checked)} className="accent-[var(--accent)]" />
            Amount to be confirmed (TBD)
          </label>
          {!sugTbd && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Total (₹)"><Input type="number" step="0.01" value={sugTotal} onChange={(e) => setSugTotal(e.target.value)} required /></Field>
              <Field label="Already received (₹)"><Input type="number" step="0.01" value={sugReceived} onChange={(e) => setSugReceived(e.target.value)} /></Field>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Earned year"><Input type="number" value={sugEarnedYear} onChange={(e) => setSugEarnedYear(e.target.value)} /></Field>
            <Field label="Expected date"><Input type="date" value={sugExpected} onChange={(e) => setSugExpected(e.target.value)} /></Field>
          </div>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setConfirmSug(null)}>Cancel</Button><Button type="submit" variant="primary">Confirm &amp; Insert</Button></div>
        </form>
      </Modal>
    </div>
  );
};
