import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured } from '../lib/env';
import { getSupabaseClient } from '../lib/supabase';
import { useAppStore } from '../store/useAppStore';

const WATCHED_TABLES = [
  'year_plans',
  'goals',
  'tasks',
  'habits',
  'habit_logs',
  'diary_entries',
  'future_letters',
  'accounts',
  'clients',
  'receivables',
  'transactions',
  'budgets',
  'content_items',
  'follower_snapshots',
  'health_logs',
  'books',
  'learning_skills',
  'mood_logs',
  'letting_go_items',
  'dreams',
  'memories',
  'reviews',
  'daily_accomplishments',
  'daily_summaries',
];

/**
 * Live cross-device sync via Supabase Realtime (WebSocket).
 * Any change saved on PC immediately updates Phone (and vice versa)
 * strictly scoped to the currently logged-in user_id.
 */
export function useRealtimeSync() {
  const user = useAppStore((s) => s.user);
  const queryClient = useQueryClient();
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id || user.mode !== 'supabase') return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const scheduleSilentRefresh = () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: ['soleil', user.id],
          refetchType: 'active',
        });
      }, 450);
    };

    const channel = supabase.channel(`soleil-live-${user.id}`);

    // Profile row is keyed by id
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` },
      scheduleSilentRefresh,
    );

    // Every user-owned table is strictly filtered by user_id
    for (const table of WATCHED_TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `user_id=eq.${user.id}` },
        scheduleSilentRefresh,
      );
    }

    channel.subscribe();

    return () => {
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [user?.id, user?.mode, queryClient]);
}
