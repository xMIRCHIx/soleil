import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repository, type CollectionKey, type CollectionKeyMap } from '../data';
import { getTodayISO } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { HabitStatus, Profile, SoleilDatabaseSnapshot } from '../types/domain';

export function useSoleilSnapshot() {
  const user = useAppStore((s) => s.user);
  return useQuery<SoleilDatabaseSnapshot>({
    queryKey: ['soleil', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      if (!user) throw new Error('Not authenticated');
      const today = getTodayISO();
      await repository.ensureRecurringTasksForDate(user.id, today);
      return repository.loadSnapshot(user.id);
    },
    staleTime: 1000 * 30,
  });
}

export function useUpdateProfile() {
  const user = useAppStore((s) => s.user);
  const pushToast = useAppStore((s) => s.pushToast);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Profile>) => {
      if (!user) throw new Error('Not authenticated');
      return repository.updateProfile(user.id, patch);
    },
    onError: (err) => pushToast({ message: err instanceof Error ? err.message : 'Failed to save profile.', tone: 'error' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['soleil', user?.id] }),
  });
}

export function useUpsertItem<K extends CollectionKey>(collection: K) {
  const user = useAppStore((s) => s.user);
  const pushToast = useAppStore((s) => s.pushToast);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (item: CollectionKeyMap[K]) => {
      if (!user) throw new Error('Not authenticated');
      return repository.upsertItem(user.id, collection, item);
    },
    onError: (err) => pushToast({ message: err instanceof Error ? err.message : 'Could not save changes.', tone: 'error' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['soleil', user?.id] }),
  });
}

export function useDeleteItem<K extends CollectionKey>(collection: K) {
  const user = useAppStore((s) => s.user);
  const pushToast = useAppStore((s) => s.pushToast);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!user) throw new Error('Not authenticated');
      return repository.deleteItem(user.id, collection, id);
    },
    onError: (err) => pushToast({ message: err instanceof Error ? err.message : 'Could not delete item.', tone: 'error' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['soleil', user?.id] }),
  });
}

export function useToggleTaskSync() {
  const user = useAppStore((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ taskId, completed }: { taskId: string; completed: boolean }) => {
      if (!user) throw new Error('Not authenticated');
      return repository.toggleTaskWithHabitSync(user.id, taskId, completed);
    },
    // Instant 0ms optimistic UI update!
    onMutate: async ({ taskId, completed }) => {
      const key = ['soleil', user?.id];
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<SoleilDatabaseSnapshot>(key);
      if (prev) {
        const task = prev.tasks.find((t) => t.id === taskId);
        const now = new Date().toISOString();
        qc.setQueryData<SoleilDatabaseSnapshot>(key, {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, completed, completedAt: completed ? now : undefined } : t,
          ),
          habitLogs: task?.linkedHabitId
            ? (() => {
                const exists = prev.habitLogs.some(
                  (l) => l.habitId === task.linkedHabitId && l.logDate === task.dueDate,
                );
                if (exists) {
                  return prev.habitLogs.map((l) =>
                    l.habitId === task.linkedHabitId && l.logDate === task.dueDate
                      ? { ...l, status: completed ? 'completed' : 'missed' }
                      : l,
                  );
                }
                return [
                  ...prev.habitLogs,
                  {
                    id: `opt-${taskId}`,
                    habitId: task.linkedHabitId,
                    logDate: task.dueDate,
                    status: completed ? 'completed' : 'missed',
                    value: completed ? 1 : 0,
                    note: '',
                    createdAt: now,
                    updatedAt: now,
                  },
                ];
              })()
            : prev.habitLogs,
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(['soleil', user?.id], ctx.prev);
    },
    onSuccess: (next) => qc.setQueryData(['soleil', user?.id], next),
  });
}

export function useSetHabitLogSync() {
  const user = useAppStore((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      habitId: string;
      logDate: string;
      status: HabitStatus;
      value?: number;
      note?: string;
    }) => {
      if (!user) throw new Error('Not authenticated');
      return repository.setHabitLogWithTaskSync(
        user.id,
        params.habitId,
        params.logDate,
        params.status,
        params.value,
        params.note,
      );
    },
    // Instant 0ms optimistic UI update!
    onMutate: async (params) => {
      const key = ['soleil', user?.id];
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<SoleilDatabaseSnapshot>(key);
      if (prev) {
        const now = new Date().toISOString();
        const exists = prev.habitLogs.some(
          (l) => l.habitId === params.habitId && l.logDate === params.logDate,
        );
        qc.setQueryData<SoleilDatabaseSnapshot>(key, {
          ...prev,
          habitLogs: exists
            ? prev.habitLogs.map((l) =>
                l.habitId === params.habitId && l.logDate === params.logDate
                  ? { ...l, status: params.status }
                  : l,
              )
            : [
                ...prev.habitLogs,
                {
                  id: `opt-${params.habitId}-${params.logDate}`,
                  habitId: params.habitId,
                  logDate: params.logDate,
                  status: params.status,
                  value: params.value ?? 1,
                  note: params.note ?? '',
                  createdAt: now,
                  updatedAt: now,
                },
              ],
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(['soleil', user?.id], ctx.prev);
    },
    onSuccess: (next) => qc.setQueryData(['soleil', user?.id], next),
  });
}

export function useCollectPayment() {
  const user = useAppStore((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      receivableId: string;
      amountPaise: number;
      txDate: string;
      accountId?: string;
      note?: string;
    }) => {
      if (!user) throw new Error('Not authenticated');
      return repository.collectReceivablePayment(user.id, params);
    },
    onSuccess: (next) => qc.setQueryData(['soleil', user?.id], next),
  });
}

export function useRestoreBackup() {
  const user = useAppStore((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (snapshot: SoleilDatabaseSnapshot) => {
      if (!user) throw new Error('Not authenticated');
      return repository.restoreBackup(user.id, snapshot);
    },
    onSuccess: (next) => qc.setQueryData(['soleil', user?.id], next),
  });
}
