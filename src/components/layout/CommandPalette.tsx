import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Cake,
  CalendarDays,
  CheckSquare,
  Clock,
  Feather,
  Film,
  Heart,
  Home,
  IndianRupee,
  ListTodo,
  Mail,
  Moon,
  Palette,
  Plus,
  Repeat,
  Search,
  Settings,
  Sparkles,
  StickyNote,
  Sun,
  Target,
  Users,
  Wind,
  Activity,
  BarChart3,
} from 'lucide-react';
import type { PageRoute } from '../../types/domain';
import { useScrollLock } from '../../hooks/useScrollLock';
import { useAppStore } from '../../store/useAppStore';

export const NAV_ITEMS: Array<{
  route: PageRoute;
  label: string;
  group: string;
  icon: React.FC<{ className?: string }>;
  keywords: string;
}> = [
  { route: 'dashboard', label: 'Home Dashboard', group: 'Core', icon: Home, keywords: 'overview today summary heatmap' },
  { route: 'notes', label: 'Notes (Notion)', group: 'Core', icon: StickyNote, keywords: 'notion wiki docs ideas pages checklist scratchpad' },
  { route: 'goals', label: 'Goals & Resolutions', group: 'Core', icon: Target, keywords: '2027 vision crore targets custom' },
  { route: 'planner', label: 'Daily Planner & To-Do', group: 'Core', icon: CheckSquare, keywords: 'tasks routine pomodoro focus' },
  { route: 'extra-work', label: 'Extra & Pending Work', group: 'Core', icon: ListTodo, keywords: 'extra pending backlog adhoc daily work incomplete todo' },
  { route: 'habits', label: 'Habit Tracker', group: 'Core', icon: Repeat, keywords: 'streaks consistency grid rest' },
  { route: 'diary', label: 'Private Diary & Journal', group: 'Reflection', icon: Feather, keywords: 'journal writing prompts entries' },
  { route: 'letters', label: 'Future Letters', group: 'Reflection', icon: Mail, keywords: 'time capsule dec 31 snapshot' },
  { route: 'mood', label: 'Mood & Well-Being', group: 'Reflection', icon: Heart, keywords: 'feelings stress gratitude energy' },
  { route: 'letting-go', label: 'Letting Go', group: 'Reflection', icon: Wind, keywords: 'leave behind commitments' },
  { route: 'finance', label: 'Finance Management', group: 'Work & Money', icon: IndianRupee, keywords: 'income expense budget savings pending' },
  { route: 'crm', label: 'Client & Business CRM', group: 'Work & Money', icon: Users, keywords: 'leads pipeline outreach projects' },
  { route: 'content', label: 'Content Studio', group: 'Work & Money', icon: Film, keywords: 'videos 52 scripts hooks instagram youtube' },
  { route: 'health', label: 'Fitness & Health', group: 'Growth', icon: Activity, keywords: 'weight 45 workout sleep vegetarian meals' },
  { route: 'books', label: 'Books & Learning', group: 'Growth', icon: BookOpen, keywords: 'reading 12 books skills study timer' },
  { route: 'dreams', label: 'Dreams & Memories', group: 'Life', icon: Sparkles, keywords: 'bucket list jar travel bike home' },
  { route: 'birthdays', label: 'Birthdays & Events', group: 'Life', icon: Cake, keywords: 'birthday anniversary reminder calendar notification' },
  { route: 'reviews', label: 'Reviews & 2027 Wrapped', group: 'Life', icon: BarChart3, keywords: 'weekly monthly yearly recap pdf' },
  { route: 'timeline', label: 'Personal Timeline', group: 'Life', icon: Clock, keywords: 'calendar history events' },
  { route: 'settings', label: 'Settings & Backups', group: 'System', icon: Settings, keywords: 'export import json csv pin theme' },
];

export const CommandPalette: React.FC = () => {
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setRoute = useAppStore((s) => s.setRoute);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const setThemeStudioOpen = useAppStore((s) => s.setThemeStudioOpen);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const [query, setQuery] = useState('');
  useScrollLock(open);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = NAV_ITEMS.filter(
      (n) => !q || n.label.toLowerCase().includes(q) || n.keywords.includes(q) || n.group.toLowerCase().includes(q),
    );
    const actions = [
      { id: 'qa-note', label: 'Quick Add: Notion Note', icon: StickyNote, run: () => openQuickAdd('note') },
      { id: 'qa-task', label: 'Quick Add: New Task', icon: Plus, run: () => openQuickAdd('task') },
      { id: 'qa-diary', label: 'Quick Add: Diary Entry', icon: Feather, run: () => openQuickAdd('diary') },
      { id: 'qa-income', label: 'Quick Add: Record Income', icon: IndianRupee, run: () => openQuickAdd('income') },
      { id: 'qa-expense', label: 'Quick Add: Record Expense', icon: IndianRupee, run: () => openQuickAdd('expense') },
      { id: 'qa-mood', label: 'Quick Add: Mood Check-In', icon: Heart, run: () => openQuickAdd('mood') },
      { id: 'qa-themes', label: 'Open Theme Studio (Chand Sitare, Ice Glass…)', icon: Palette, run: () => setThemeStudioOpen(true) },
      { id: 'qa-cal', label: 'Jump to Today in Timeline', icon: CalendarDays, run: () => setRoute('timeline') },
      {
        id: 'qa-theme',
        label: theme === 'dark' ? 'Switch to Light Glass Mode' : 'Switch to Chand Sitare Dark Mode',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
      },
    ].filter((a) => !q || a.label.toLowerCase().includes(q));
    return { pages, actions };
  }, [query, theme, openQuickAdd, setRoute, setTheme, setThemeStudioOpen]);

  const paletteTree = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[105] flex items-start justify-center pt-[12vh] px-4 no-print scrim-lock">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setOpen(false)}
            onWheel={(e) => e.preventDefault()}
            className="absolute inset-0 bg-black/55 scrim-lock"
          />
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-xl rounded-3xl bg-[var(--surface-solid)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
              <Search className="w-4 h-4 text-[var(--text-muted)]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a space or run a quick action…"
                className="flex-1 bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--text-muted)]">
                ESC
              </kbd>
            </div>
            <div className="max-h-[55vh] overflow-y-auto scroll-isolate p-2 space-y-3">
              {results.actions.length > 0 && (
                <div>
                  <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Actions
                  </p>
                  {results.actions.map((a) => {
                    const Icon = a.icon;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          setQuery('');
                          a.run();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-[var(--text)] hover:bg-[var(--surface-2)] cursor-pointer text-left"
                      >
                        <Icon className="w-4 h-4 text-[var(--accent)]" />
                        <span>{a.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div>
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Navigate
                </p>
                {results.pages.map((p) => {
                  const Icon = p.icon;
                  return (
                    <button
                      key={p.route}
                      type="button"
                      onClick={() => {
                        setRoute(p.route);
                        setOpen(false);
                        setQuery('');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm text-[var(--text)] hover:bg-[var(--surface-2)] cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-[var(--text-muted)]" />
                        {p.label}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">{p.group}</span>
                    </button>
                  );
                })}
                {results.pages.length === 0 && results.actions.length === 0 && (
                  <p className="text-center text-xs text-[var(--text-muted)] py-8">No matching spaces or actions.</p>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(paletteTree, document.body);
};
