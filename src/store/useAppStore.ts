import { create } from 'zustand';
import type { AuthUser } from '../data/repository';
import type { DiaryFont, PageRoute, ThemeMode, VisualTheme } from '../types/domain';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'default' | 'success' | 'warning' | 'error';
  undoAction?: () => void;
}

interface AppState {
  user: AuthUser | null;
  authLoading: boolean;
  route: PageRoute;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  commandPaletteOpen: boolean;
  themeStudioOpen: boolean;
  quickAddOpen: boolean;
  quickAddTab: 'task' | 'diary' | 'note' | 'expense' | 'income' | 'mood' | 'memory';
  theme: ThemeMode;
  visualTheme: VisualTheme;
  ambientEnabled: boolean;
  glassIntensity: number; // 0.5 .. 1.0
  diaryFont: DiaryFont;
  hideAmounts: boolean;
  activeYear: number;
  appLocked: boolean;
  diaryUnlocked: boolean;
  selectedDate: string;
  toasts: ToastItem[];

  setUser: (user: AuthUser | null) => void;
  setAuthLoading: (loading: boolean) => void;
  setRoute: (route: PageRoute) => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setThemeStudioOpen: (open: boolean) => void;
  openQuickAdd: (tab?: AppState['quickAddTab']) => void;
  closeQuickAdd: () => void;
  setTheme: (theme: ThemeMode) => void;
  setVisualTheme: (vt: VisualTheme) => void;
  setAmbientEnabled: (enabled: boolean) => void;
  setGlassIntensity: (val: number) => void;
  setDiaryFont: (font: DiaryFont) => void;
  toggleHideAmounts: () => void;
  setHideAmounts: (hide: boolean) => void;
  setActiveYear: (year: number) => void;
  setAppLocked: (locked: boolean) => void;
  setDiaryUnlocked: (unlocked: boolean) => void;
  setSelectedDate: (date: string) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const DARK_VISUAL_THEMES = new Set<VisualTheme>(['chand-sitare', 'obsidian']);

function readLS(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLS(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function getInitialVisualTheme(): VisualTheme {
  const saved = readLS('soleil_visual_theme') as VisualTheme | null;
  const valid: VisualTheme[] = ['ice-glass', 'chand-sitare', 'sunrise', 'golden-dusk', 'forest', 'obsidian'];
  if (saved && valid.includes(saved)) return saved;
  return 'ice-glass';
}

function getInitialDiaryFont(): DiaryFont {
  const saved = readLS('soleil_diary_font');
  if (saved === 'serif' || saved === 'hand' || saved === 'sans') return saved;
  return 'serif';
}

export function applyThemeToDOM(visualTheme: VisualTheme, glassIntensity = 0.78) {
  const isDark = DARK_VISUAL_THEMES.has(visualTheme);
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.setAttribute('data-theme', visualTheme);
  root.style.setProperty('--glass-alpha', String(Math.max(0.45, Math.min(0.95, glassIntensity))));
  root.style.setProperty('--glass-blur', `${Math.round(14 + glassIntensity * 16)}px`);

  const metaColors: Record<VisualTheme, string> = {
    'ice-glass': '#EBF1FF',
    'chand-sitare': '#080C1B',
    sunrise: '#F7F7F4',
    'golden-dusk': '#FBF3E8',
    forest: '#EFF5F2',
    obsidian: '#0E0F12',
  };
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', metaColors[visualTheme]);
}

export const useAppStore = create<AppState>((set, get) => ({
  user: null,
  authLoading: true,
  route: 'dashboard',
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  commandPaletteOpen: false,
  themeStudioOpen: false,
  quickAddOpen: false,
  quickAddTab: 'task',
  theme: DARK_VISUAL_THEMES.has(getInitialVisualTheme()) ? 'dark' : 'light',
  visualTheme: getInitialVisualTheme(),
  ambientEnabled: readLS('soleil_ambient') !== 'false',
  glassIntensity: Number(readLS('soleil_glass') || '0.74') || 0.74,
  diaryFont: getInitialDiaryFont(),
  hideAmounts: false,
  activeYear: 2027,
  appLocked: false,
  diaryUnlocked: false,
  selectedDate: '',
  toasts: [],

  setUser: (user) => set({ user }),
  setAuthLoading: (authLoading) => set({ authLoading }),
  setRoute: (route) => set({ route, mobileMenuOpen: false }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setThemeStudioOpen: (themeStudioOpen) => set({ themeStudioOpen }),
  openQuickAdd: (tab = 'task') => set({ quickAddOpen: true, quickAddTab: tab }),
  closeQuickAdd: () => set({ quickAddOpen: false }),
  setTheme: (theme) => {
    const nextVisual: VisualTheme =
      theme === 'dark'
        ? 'chand-sitare'
        : theme === 'light'
          ? 'ice-glass'
          : window.matchMedia?.('(prefers-color-scheme: dark)').matches
            ? 'chand-sitare'
            : 'ice-glass';
    writeLS('soleil_theme', theme);
    writeLS('soleil_visual_theme', nextVisual);
    applyThemeToDOM(nextVisual, get().glassIntensity);
    set({ theme, visualTheme: nextVisual });
  },
  setVisualTheme: (visualTheme) => {
    const mode: ThemeMode = DARK_VISUAL_THEMES.has(visualTheme) ? 'dark' : 'light';
    writeLS('soleil_visual_theme', visualTheme);
    writeLS('soleil_theme', mode);
    applyThemeToDOM(visualTheme, get().glassIntensity);
    set({ visualTheme, theme: mode });
  },
  setAmbientEnabled: (ambientEnabled) => {
    writeLS('soleil_ambient', String(ambientEnabled));
    set({ ambientEnabled });
  },
  setGlassIntensity: (glassIntensity) => {
    const clamped = Math.max(0.45, Math.min(0.95, glassIntensity));
    writeLS('soleil_glass', String(clamped));
    applyThemeToDOM(get().visualTheme, clamped);
    set({ glassIntensity: clamped });
  },
  setDiaryFont: (diaryFont) => {
    writeLS('soleil_diary_font', diaryFont);
    set({ diaryFont });
  },
  toggleHideAmounts: () => set((s) => ({ hideAmounts: !s.hideAmounts })),
  setHideAmounts: (hideAmounts) => set({ hideAmounts }),
  setActiveYear: (activeYear) => set({ activeYear }),
  setAppLocked: (appLocked) => set({ appLocked }),
  setDiaryUnlocked: (diaryUnlocked) => set({ diaryUnlocked }),
  setSelectedDate: (selectedDate) => set({ selectedDate }),
  pushToast: (toast) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
