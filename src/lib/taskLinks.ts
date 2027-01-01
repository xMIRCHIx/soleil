import type { PageRoute, Task } from '../types/domain';

export interface TaskHookOption {
  route: PageRoute;
  label: string;
}

export const TASK_HOOK_OPTIONS: TaskHookOption[] = [
  { route: 'content', label: 'Content Studio' },
  { route: 'notes', label: 'Notes (Notion)' },
  { route: 'diary', label: 'Private Diary' },
  { route: 'crm', label: 'Client CRM' },
  { route: 'finance', label: 'Finance' },
  { route: 'books', label: 'Books & Learning' },
  { route: 'health', label: 'Fitness & Health' },
  { route: 'goals', label: 'Goals' },
  { route: 'habits', label: 'Habit Tracker' },
  { route: 'mood', label: 'Mood Check-In' },
  { route: 'dreams', label: 'Dreams & Memories' },
  { route: 'birthdays', label: 'Birthdays & Events' },
];

const HOOK_REGEX = /\[\[hook:([a-z-]+)\]\]/i;

export function encodeTaskHook(description: string, route: PageRoute | ''): string {
  const clean = (description || '').replace(HOOK_REGEX, '').trim();
  if (!route) return clean;
  return clean ? `${clean}\n[[hook:${route}]]` : `[[hook:${route}]]`;
}

export function stripTaskHook(description: string): string {
  return (description || '').replace(HOOK_REGEX, '').trim();
}

export function getTaskExplicitHook(description: string): PageRoute | null {
  const match = (description || '').match(HOOK_REGEX);
  if (!match) return null;
  const candidate = match[1].toLowerCase() as PageRoute;
  return TASK_HOOK_OPTIONS.some((o) => o.route === candidate) ? candidate : null;
}

/**
 * Returns the explicit hook if set, otherwise suggests a smart default
 * page based on the task title so default 2027 routines are immediately clickable.
 */
export function resolveTaskHook(task: Pick<Task, 'title' | 'description'>): TaskHookOption | null {
  const explicit = getTaskExplicitHook(task.description);
  if (explicit) {
    return TASK_HOOK_OPTIONS.find((o) => o.route === explicit) ?? null;
  }
  const t = (task.title || '').toLowerCase();
  if (/content|video|reel|script|shoot|youtube|instagram/.test(t)) {
    return { route: 'content', label: 'Content Studio' };
  }
  if (/client|outreach|lead|proposal|follow.?up/.test(t)) {
    return { route: 'crm', label: 'Client CRM' };
  }
  if (/book|read|study|skill|english|course|learn/.test(t)) {
    return { route: 'books', label: 'Books & Learning' };
  }
  if (/reflect|diary|journal/.test(t)) {
    return { route: 'diary', label: 'Private Diary' };
  }
  if (/exercise|workout|gym|sleep|diet|walk|run/.test(t)) {
    return { route: 'health', label: 'Fitness & Health' };
  }
  if (/write|note|draft|blog|idea/.test(t)) {
    return { route: 'notes', label: 'Notes (Notion)' };
  }
  if (/finance|invoice|payment|budget|expense|income/.test(t)) {
    return { route: 'finance', label: 'Finance' };
  }
  return null;
}
