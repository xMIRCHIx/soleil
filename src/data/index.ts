import { isSupabaseConfigured } from '../lib/env';
import { LocalSoleilRepository } from './localStore';
import type { SoleilRepository } from './repository';
import { SupabaseSoleilRepository } from './supabaseStore';

export const repository: SoleilRepository = isSupabaseConfigured
  ? new SupabaseSoleilRepository()
  : new LocalSoleilRepository();

export * from './repository';
