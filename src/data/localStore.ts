import type {
  HabitLog,
  HabitStatus,
  Profile,
  SoleilDatabaseSnapshot,
  Task,
  Transaction,
} from '../types/domain';
import { hashPin, verifyPin } from '../lib/crypto';
import { getWeekdayIndex, parseISODate, uid } from '../lib/dates';
import { createInitialSeedSnapshot } from '../lib/seed';
import type { AuthResult, AuthUser, CollectionKey, CollectionKeyMap, SoleilRepository } from './repository';

const USERS_KEY = 'soleil_local_users_v1';
const SESSION_KEY = 'soleil_local_session_v1';
const DB_PREFIX = 'soleil_local_db_v1_';

interface StoredLocalUser {
  id: string;
  email: string;
  displayName: string;
  fullName: string;
  passwordHash: string;
  createdAt: string;
}

function readUsers(): StoredLocalUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredLocalUser[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredLocalUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function dbKey(userId: string) {
  return `${DB_PREFIX}${userId}`;
}

function readDb(userId: string, email?: string): SoleilDatabaseSnapshot {
  try {
    const raw = localStorage.getItem(dbKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw) as SoleilDatabaseSnapshot;
      return {
        ...parsed,
        accomplishments: Array.isArray(parsed.accomplishments) ? parsed.accomplishments : [],
        dailySummaries: Array.isArray(parsed.dailySummaries) ? parsed.dailySummaries : [],
      };
    }
  } catch {
    // fall through to seed
  }
  const seeded = createInitialSeedSnapshot(userId, email);
  writeDb(userId, seeded);
  return seeded;
}

function writeDb(userId: string, snapshot: SoleilDatabaseSnapshot) {
  localStorage.setItem(dbKey(userId), JSON.stringify(snapshot));
}

function shouldRecurOnDate(task: Task, targetDate: string): boolean {
  if (!task.recurrenceRule || task.recurrenceParentId) return false;
  if (targetDate <= task.dueDate) return false;
  const weekday = getWeekdayIndex(targetDate);
  if (task.recurrenceRule === 'daily') return true;
  if (task.recurrenceRule === 'weekdays') return weekday >= 1 && weekday <= 5;
  if (task.recurrenceRule === 'weekly') return weekday === getWeekdayIndex(task.dueDate);
  if (task.recurrenceRule === 'monthly') {
    return parseISODate(targetDate).getUTCDate() === parseISODate(task.dueDate).getUTCDate();
  }
  return false;
}

function maskLockedLetters(snapshot: SoleilDatabaseSnapshot): SoleilDatabaseSnapshot {
  const now = Date.now();
  return {
    ...snapshot,
    futureLetters: snapshot.futureLetters.map((letter) => {
      const canOpen = !letter.isLocked || now >= new Date(letter.openAt).getTime();
      if (canOpen) return letter;
      // Do not leak body/snapshot contents to UI layer while locked
      return {
        ...letter,
        body: '',
      };
    }),
  };
}

export class LocalSoleilRepository implements SoleilRepository {
  readonly mode = 'local' as const;

  async getSession(): Promise<AuthUser | null> {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }

  async signUp(email: string, password: string, fullName: string): Promise<AuthResult> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) return { ok: false, error: 'Please enter a valid email address.' };
    if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };

    const users = readUsers();
    if (users.some((u) => u.email === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists on this device.' };
    }

    const displayName = (fullName.trim().split(' ')[0] || 'Aryan').slice(0, 40);
    const id = uid('usr');
    const passwordHash = await hashPin(password);
    const stored: StoredLocalUser = {
      id,
      email: cleanEmail,
      displayName,
      fullName: fullName.trim() || 'Aryan Kumar',
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    writeUsers([...users, stored]);

    const snapshot = createInitialSeedSnapshot(id, cleanEmail);
    snapshot.profile.displayName = displayName;
    snapshot.profile.fullName = stored.fullName;
    snapshot.profile.email = cleanEmail;
    writeDb(id, snapshot);

    const user: AuthUser = { id, email: cleanEmail, displayName, mode: 'local' };
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    return { ok: true, user };
  }

  async signIn(email: string, password: string): Promise<AuthResult> {
    const cleanEmail = email.trim().toLowerCase();
    const users = readUsers();
    const found = users.find((u) => u.email === cleanEmail);
    if (!found) return { ok: false, error: 'No account found with that email on this device.' };
    const valid = await verifyPin(password, found.passwordHash);
    if (!valid) return { ok: false, error: 'Incorrect password.' };

    const user: AuthUser = {
      id: found.id,
      email: found.email,
      displayName: found.displayName,
      mode: 'local',
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    return { ok: true, user };
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(SESSION_KEY);
  }

  async requestPasswordReset(_email: string): Promise<AuthResult> {
    return {
      ok: false,
      error:
        'Password reset emails require Supabase mode. Connect your Supabase URL and Anon Key in .env to enable cloud email recovery.',
    };
  }

  async loadSnapshot(userId: string): Promise<SoleilDatabaseSnapshot> {
    const db = readDb(userId);
    return maskLockedLetters(db);
  }

  async updateProfile(userId: string, patch: Partial<Profile>): Promise<Profile> {
    const db = readDb(userId);
    db.profile = {
      ...db.profile,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    writeDb(userId, db);
    return db.profile;
  }

  async upsertItem<K extends CollectionKey>(
    userId: string,
    collection: K,
    item: CollectionKeyMap[K],
  ): Promise<CollectionKeyMap[K]> {
    const db = readDb(userId);
    const list = db[collection] as Array<{ id: string; updatedAt?: string }>;
    const now = new Date().toISOString();

    let nextItem = { ...(item as unknown as Record<string, unknown>), updatedAt: now } as unknown as CollectionKeyMap[K];

    // Preserve locked future letter body if UI sends empty body while locked
    if (collection === 'futureLetters') {
      const existing = db.futureLetters.find((l) => l.id === item.id);
      const incoming = item as CollectionKeyMap['futureLetters'];
      if (
        existing &&
        existing.isLocked &&
        Date.now() < new Date(existing.openAt).getTime() &&
        incoming.body === ''
      ) {
        nextItem = {
          ...incoming,
          body: existing.body,
          snapshotStart: existing.snapshotStart,
          updatedAt: now,
        } as unknown as CollectionKeyMap[K];
      }
    }

    const idx = list.findIndex((x) => x.id === item.id);
    if (idx >= 0) {
      list[idx] = nextItem as unknown as { id: string; updatedAt?: string };
    } else {
      list.unshift(nextItem as unknown as { id: string; updatedAt?: string });
    }
    writeDb(userId, db);
    return nextItem;
  }

  async deleteItem<K extends CollectionKey>(userId: string, collection: K, id: string): Promise<void> {
    const db = readDb(userId);
    const list = db[collection] as Array<{ id: string }>;
    db[collection] = list.filter((x) => x.id !== id) as SoleilDatabaseSnapshot[K];
    if (collection === 'habits') {
      db.habitLogs = db.habitLogs.filter((l) => l.habitId !== id);
    }
    writeDb(userId, db);
  }

  async ensureRecurringTasksForDate(userId: string, targetDate: string): Promise<Task[]> {
    const db = readDb(userId);
    const now = new Date().toISOString();
    const existingKeys = new Set(
      db.tasks
        .filter((t) => t.recurrenceParentId && t.recurrenceInstanceDate)
        .map((t) => `${t.recurrenceParentId}|${t.recurrenceInstanceDate}`),
    );
    const existingTitlesOnDate = new Set(
      db.tasks
        .filter((t) => t.dueDate === targetDate)
        .map((t) => t.title.trim().toLowerCase()),
    );
    let added = false;

    const templates = db.tasks.filter((t) => t.recurrenceRule && !t.recurrenceParentId);
    for (const tpl of templates) {
      if (!shouldRecurOnDate(tpl, targetDate)) continue;
      const key = `${tpl.id}|${targetDate}`;
      const normTitle = tpl.title.trim().toLowerCase();
      if (existingKeys.has(key) || existingTitlesOnDate.has(normTitle)) continue;

      const clone: Task = {
        ...tpl,
        id: uid('task'),
        dueDate: targetDate,
        completed: false,
        completedAt: undefined,
        recurrenceParentId: tpl.id,
        recurrenceInstanceDate: targetDate,
        subtasks: tpl.subtasks.map((s) => ({ ...s, completed: false })),
        createdAt: now,
        updatedAt: now,
      };
      db.tasks.push(clone);
      existingKeys.add(key);
      added = true;
    }

    if (added) writeDb(userId, db);
    return db.tasks;
  }

  async toggleTaskWithHabitSync(userId: string, taskId: string, completed: boolean): Promise<SoleilDatabaseSnapshot> {
    const db = readDb(userId);
    const now = new Date().toISOString();
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) return maskLockedLetters(db);

    task.completed = completed;
    task.completedAt = completed ? now : undefined;
    task.updatedAt = now;

    // Sync linked habit without creating duplicate logs
    if (task.linkedHabitId) {
      const habit = db.habits.find((h) => h.id === task.linkedHabitId);
      if (habit) {
        const existing = db.habitLogs.find(
          (l) => l.habitId === habit.id && l.logDate === task.dueDate,
        );
        const nextStatus: HabitStatus = completed ? 'completed' : 'missed';
        const nextVal = completed ? habit.targetValue : 0;
        if (existing) {
          existing.status = nextStatus;
          existing.value = nextVal;
          existing.updatedAt = now;
        } else {
          db.habitLogs.push({
            id: uid('hlog'),
            habitId: habit.id,
            logDate: task.dueDate,
            status: nextStatus,
            value: nextVal,
            note: 'Synced with daily task',
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }

    writeDb(userId, db);
    return maskLockedLetters(db);
  }

  async setHabitLogWithTaskSync(
    userId: string,
    habitId: string,
    logDate: string,
    status: HabitStatus,
    value?: number,
    note = '',
  ): Promise<SoleilDatabaseSnapshot> {
    const db = readDb(userId);
    const now = new Date().toISOString();
    const habit = db.habits.find((h) => h.id === habitId);
    if (!habit) return maskLockedLetters(db);

    const resolvedVal = value ?? (status === 'completed' ? habit.targetValue : 0);
    const existing = db.habitLogs.find((l) => l.habitId === habitId && l.logDate === logDate);
    if (existing) {
      existing.status = status;
      existing.value = resolvedVal;
      existing.note = note || existing.note;
      existing.updatedAt = now;
    } else {
      const entry: HabitLog = {
        id: uid('hlog'),
        habitId,
        logDate,
        status,
        value: resolvedVal,
        note,
        createdAt: now,
        updatedAt: now,
      };
      db.habitLogs.push(entry);
    }

    // Mirror status back to linked task on that same date (prevents double-counting)
    if (status === 'completed' || status === 'missed') {
      const linkedTask = db.tasks.find((t) => t.linkedHabitId === habitId && t.dueDate === logDate);
      if (linkedTask) {
        linkedTask.completed = status === 'completed';
        linkedTask.completedAt = status === 'completed' ? now : undefined;
        linkedTask.updatedAt = now;
      }
    }

    writeDb(userId, db);
    return maskLockedLetters(db);
  }

  async collectReceivablePayment(
    userId: string,
    params: {
      receivableId: string;
      amountPaise: number;
      txDate: string;
      accountId?: string;
      note?: string;
    },
  ): Promise<SoleilDatabaseSnapshot> {
    if (params.amountPaise <= 0) {
      throw new Error('Collection amount must be greater than zero.');
    }
    const db = readDb(userId);
    const rec = db.receivables.find((r) => r.id === params.receivableId);
    if (!rec) throw new Error('Receivable not found.');
    if (rec.status === 'cancelled') throw new Error('Cannot collect on a cancelled receivable.');

    const nextReceived = rec.receivedAmountPaise + Math.round(params.amountPaise);
    if (!rec.amountTbd && nextReceived > rec.totalAmountPaise) {
      throw new Error('Payment exceeds the remaining pending balance.');
    }

    const now = new Date().toISOString();
    rec.receivedAmountPaise = nextReceived;
    rec.status = !rec.amountTbd && nextReceived >= rec.totalAmountPaise ? 'paid' : 'partial';
    rec.updatedAt = now;

    const tx: Transaction = {
      id: uid('tx'),
      txType: 'income',
      amountPaise: Math.round(params.amountPaise),
      txDate: params.txDate,
      earnedYear: rec.earnedYear,
      category:
        rec.sourceType === 'salary'
          ? 'Salary'
          : rec.sourceType === 'retainer'
            ? 'Retainer'
            : rec.sourceType === 'freelance'
              ? 'Freelance'
              : 'Client Project',
      scope: 'business',
      accountId: params.accountId,
      clientId: rec.clientId,
      receivableId: rec.id,
      description: params.note?.trim() || `Payment collected: ${rec.label}`,
      isRecurring: false,
      createdAt: now,
      updatedAt: now,
    };
    db.transactions.unshift(tx);

    // Update linked client stage if fully paid
    if (rec.clientId && rec.status === 'paid') {
      const client = db.clients.find((c) => c.id === rec.clientId);
      if (client && client.stage === 'Payment Pending') {
        client.stage = 'Completed';
        client.updatedAt = now;
      }
    }

    writeDb(userId, db);
    return maskLockedLetters(db);
  }

  async restoreBackup(userId: string, snapshot: SoleilDatabaseSnapshot): Promise<SoleilDatabaseSnapshot> {
    const normalized: SoleilDatabaseSnapshot = {
      ...snapshot,
      profile: {
        ...snapshot.profile,
        id: userId,
        updatedAt: new Date().toISOString(),
      },
    };
    writeDb(userId, normalized);
    return maskLockedLetters(normalized);
  }

  async deleteAccountAndData(userId: string): Promise<void> {
    localStorage.removeItem(dbKey(userId));
    const users = readUsers().filter((u) => u.id !== userId);
    writeUsers(users);
    localStorage.removeItem(SESSION_KEY);
  }

  async uploadPrivateFile(_userId: string, _folder: string, file: File): Promise<{ dataUrl?: string }> {
    if (file.size > 3 * 1024 * 1024) {
      throw new Error('Local storage attachments are limited to 3 MB. Connect Supabase Storage for up to 15 MB.');
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ dataUrl: String(reader.result) });
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(file);
    });
  }
}
