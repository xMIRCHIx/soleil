import type { SoleilDatabaseSnapshot, Transaction } from '../types/domain';
import { paiseToRupees } from './money';
import { backupSnapshotSchema } from './validation';

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportSnapshotJSON(snapshot: SoleilDatabaseSnapshot) {
  const date = new Date().toISOString().slice(0, 10);
  downloadTextFile(
    `soleil-backup-${date}.json`,
    JSON.stringify(snapshot, null, 2),
    'application/json;charset=utf-8',
  );
}

export function parseAndValidateBackupJSON(raw: string): {
  ok: true;
  data: SoleilDatabaseSnapshot;
} | {
  ok: false;
  error: string;
} {
  try {
    const parsed = JSON.parse(raw);
    const result = backupSnapshotSchema.safeParse(parsed);
    if (!result.success) {
      return { ok: false, error: `Invalid backup structure: ${result.error.issues[0]?.message ?? 'schema mismatch'}` };
    }
    return { ok: true, data: result.data as unknown as SoleilDatabaseSnapshot };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unable to parse JSON backup.' };
  }
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsCSV(transactions: Transaction[], year?: number) {
  const rows = year ? transactions.filter((t) => t.txDate.startsWith(`${year}-`)) : transactions;
  const header = ['Date', 'Type', 'Amount (INR)', 'Earned Year', 'Category', 'Scope', 'Description'];
  const lines = [
    header.join(','),
    ...rows.map((t) =>
      [
        t.txDate,
        t.txType,
        paiseToRupees(t.amountPaise).toFixed(2),
        t.earnedYear,
        t.category,
        t.scope,
        t.description,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  downloadTextFile(`soleil-finance-${year ?? 'all'}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
}

export function exportDiaryCSV(entries: SoleilDatabaseSnapshot['diaryEntries']) {
  const header = ['Date', 'Title', 'Category', 'Mood', 'Tags', 'Word Count', 'Locked', 'Content'];
  const lines = [
    header.join(','),
    ...entries.map((e) =>
      [
        e.entryDate,
        e.title,
        e.category,
        e.mood ?? '',
        e.tags.join('; '),
        e.wordCount,
        e.isLocked ? 'Yes' : 'No',
        e.isLocked ? '[LOCKED]' : e.contentText,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  downloadTextFile(`soleil-diary-${new Date().toISOString().slice(0, 10)}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
}

export function triggerPrintPDF() {
  window.print();
}
