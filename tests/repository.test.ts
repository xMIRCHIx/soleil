import { beforeEach, describe, expect, it } from 'vitest';
import { LocalSoleilRepository } from '../src/data/localStore';
import { parseAndValidateBackupJSON } from '../src/lib/export';
import { uid } from '../src/lib/dates';

describe('LocalSoleilRepository (isolation, deduplication, atomic partial payments, time lock)', () => {
  let repo: LocalSoleilRepository;

  beforeEach(() => {
    localStorage.clear();
    repo = new LocalSoleilRepository();
  });

  it('isolates separate users completely and supports backup validation roundtrip', async () => {
    const a = await repo.signUp('aryan@example.com', 'secret123', 'Aryan Kumar');
    const b = await repo.signUp('other@example.com', 'secret456', 'Other User');
    expect(a.ok && b.ok).toBe(true);

    const aId = a.user!.id;
    const bId = b.user!.id;

    await repo.upsertItem(aId, 'diaryEntries', {
      id: uid('dry'),
      entryDate: '2027-01-01',
      title: 'Private page',
      contentHtml: '<p>Hello 2027</p>',
      contentText: 'Hello 2027',
      category: 'Daily Journal',
      tags: [],
      isFavorite: false,
      isLocked: false,
      wordCount: 2,
      writingSeconds: 10,
      attachments: [],
      versionHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const snapA = await repo.loadSnapshot(aId);
    const snapB = await repo.loadSnapshot(bId);
    expect(snapA.diaryEntries.length).toBe(1);
    expect(snapB.diaryEntries.length).toBe(0);

    // Backup roundtrip validation
    const validated = parseAndValidateBackupJSON(JSON.stringify(snapA));
    expect(validated.ok).toBe(true);
  });

  it('deduplicates recurring tasks and collects partial payments without double-counting', async () => {
    const u = await repo.signUp('test@example.com', 'secret123', 'Aryan Kumar');
    const userId = u.user!.id;

    const first = await repo.ensureRecurringTasksForDate(userId, '2027-01-02');
    const second = await repo.ensureRecurringTasksForDate(userId, '2027-01-02');
    expect(first.filter((t) => t.dueDate === '2027-01-02').length).toBe(
      second.filter((t) => t.dueDate === '2027-01-02').length,
    );

    const recId = uid('rec');
    await repo.upsertItem(userId, 'receivables', {
      id: recId,
      label: 'Client milestone',
      sourceType: 'project',
      totalAmountPaise: 500_000,
      receivedAmountPaise: 0,
      earnedYear: 2027,
      amountTbd: false,
      status: 'pending',
      notes: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const afterPart = await repo.collectReceivablePayment(userId, {
      receivableId: recId,
      amountPaise: 200_000,
      txDate: '2027-01-05',
    });
    expect(afterPart.receivables.find((r) => r.id === recId)?.status).toBe('partial');
    expect(afterPart.transactions.filter((t) => t.receivableId === recId).length).toBe(1);

    await expect(
      repo.collectReceivablePayment(userId, {
        receivableId: recId,
        amountPaise: 400_000, // exceeds ₹3,000 remaining
        txDate: '2027-01-06',
      }),
    ).rejects.toThrow();
  });

  it('masks sealed future letter body before opening date', async () => {
    const u = await repo.signUp('lock@example.com', 'secret123', 'Aryan Kumar');
    const userId = u.user!.id;
    const snap = await repo.loadSnapshot(userId);
    const letter = snap.futureLetters[0];

    await repo.upsertItem(userId, 'futureLetters', {
      ...letter,
      body: 'Top secret future promise',
      openAt: '2099-12-31T00:00:00+05:30',
      isLocked: true,
    });

    const reloaded = await repo.loadSnapshot(userId);
    expect(reloaded.futureLetters[0].body).toBe('');
  });
});
