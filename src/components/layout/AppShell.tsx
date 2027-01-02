import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Feather,
  Home,
  Lock,
  LogOut,
  Menu,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  Search,
  StickyNote,
  Sun,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { repository } from '../../data';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { useScrollLock } from '../../hooks/useScrollLock';
import { useAppStore } from '../../store/useAppStore';
import type { Profile } from '../../types/domain';
import { cn } from '../ui';
import { AmbientBackdrop } from './AmbientBackdrop';
import { CommandPalette, NAV_ITEMS } from './CommandPalette';
import { InstallAppModal } from './InstallAppModal';
import { QuickAddModal } from './QuickAddModal';
import { SoleilLogo } from './SoleilLogo';
import { ThemeStudioModal } from './ThemeStudioModal';

const GROUPS = ['Core', 'Reflection', 'Work & Money', 'Growth', 'Life', 'System'];

export const AppShell: React.FC<{
  profile?: Profile;
  children: React.ReactNode;
}> = ({ profile, children }) => {
  const route = useAppStore((s) => s.route);
  const setRoute = useAppStore((s) => s.setRoute);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const mobileMenuOpen = useAppStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useAppStore((s) => s.setMobileMenuOpen);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setThemeStudioOpen = useAppStore((s) => s.setThemeStudioOpen);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const toggleHideAmounts = useAppStore((s) => s.toggleHideAmounts);
  const setAppLocked = useAppStore((s) => s.setAppLocked);
  const setUser = useAppStore((s) => s.setUser);
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const activeYear = useAppStore((s) => s.activeYear);
  const user = useAppStore((s) => s.user);
  const pushToast = useAppStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const { isInstalled } = usePwaInstall();

  // Interactive 120fps mobile swipe-to-open & reverse-swipe-to-close drawer refs
  const drawerWrapRef = useRef<HTMLDivElement | null>(null);
  const drawerScrimRef = useRef<HTMLDivElement | null>(null);
  const drawerAsideRef = useRef<HTMLElement | null>(null);
  const mobileOpenRef = useRef(mobileMenuOpen);
  mobileOpenRef.current = mobileMenuOpen;

  // Sync drawer DOM styles cleanly whenever mobileMenuOpen state settles
  useEffect(() => {
    const wrap = drawerWrapRef.current;
    const scrim = drawerScrimRef.current;
    const aside = drawerAsideRef.current;
    if (!wrap || !scrim || !aside) return;
    aside.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
    aside.style.transform = mobileMenuOpen ? 'translate3d(0,0,0)' : 'translate3d(-104%,0,0)';
    scrim.style.transition = 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)';
    scrim.style.opacity = mobileMenuOpen ? '1' : '0';
    wrap.style.pointerEvents = mobileMenuOpen ? 'auto' : 'none';
  }, [mobileMenuOpen]);

  // Native-feeling edge-swipe right to open & reverse-swipe left to close on phone
  useEffect(() => {
    const DRAWER_W = 286;
    let mode: 'open' | 'close' | null = null;
    let locked: 'h' | 'v' | null = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastX = 0;
    let progress = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (window.innerWidth >= 1024 || e.touches.length !== 1) return;
      const t = e.touches[0];
      const isOpen = mobileOpenRef.current;
      if (!isOpen) {
        // Left-edge swipe zone (44px) opens the sidebar smoothly without hijacking page swipes
        if (t.clientX > 44) return;
        mode = 'open';
      } else {
        mode = 'close';
      }
      locked = null;
      startX = t.clientX;
      startY = t.clientY;
      lastX = t.clientX;
      startTime = performance.now();
      progress = isOpen ? 1 : 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!mode || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      lastX = t.clientX;

      if (!locked) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.15) {
          locked = 'v';
          mode = null;
          return;
        }
        // Only lock horizontal if swiping in the valid direction
        if (mode === 'open' && dx <= 0) {
          mode = null;
          return;
        }
        if (mode === 'close' && dx >= 0) {
          mode = null;
          return;
        }
        locked = 'h';
      }

      if (locked !== 'h') return;
      const wrap = drawerWrapRef.current;
      const scrim = drawerScrimRef.current;
      const aside = drawerAsideRef.current;
      if (!wrap || !scrim || !aside) return;

      const width = aside.offsetWidth || DRAWER_W;
      if (mode === 'open') {
        progress = Math.max(0, Math.min(1, dx / width));
      } else {
        progress = Math.max(0, Math.min(1, 1 + dx / width));
      }

      wrap.style.pointerEvents = 'auto';
      aside.style.transition = 'none';
      aside.style.transform = `translate3d(${-width * (1 - progress)}px, 0, 0)`;
      scrim.style.transition = 'none';
      scrim.style.opacity = String(progress);
    };

    const onTouchEnd = () => {
      if (!mode || locked !== 'h') {
        mode = null;
        locked = null;
        return;
      }
      const dt = Math.max(16, performance.now() - startTime);
      const velocity = (lastX - startX) / dt; // px/ms
      const shouldOpen =
        mode === 'open'
          ? progress > 0.26 || velocity > 0.32
          : !(progress < 0.76 || velocity < -0.32);

      const wasOpen = mobileOpenRef.current;
      mode = null;
      locked = null;

      if (shouldOpen !== wasOpen) {
        setMobileMenuOpen(shouldOpen);
      } else {
        // Snap smoothly back to resting position
        const wrap = drawerWrapRef.current;
        const scrim = drawerScrimRef.current;
        const aside = drawerAsideRef.current;
        if (wrap && scrim && aside) {
          aside.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
          aside.style.transform = shouldOpen ? 'translate3d(0,0,0)' : 'translate3d(-104%,0,0)';
          scrim.style.transition = 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)';
          scrim.style.opacity = shouldOpen ? '1' : '0';
          wrap.style.pointerEvents = shouldOpen ? 'auto' : 'none';
        }
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [setMobileMenuOpen]);

  const handleManualSync = async () => {
    if (!user?.id || syncing) return;
    setSyncing(true);
    try {
      await queryClient.refetchQueries({ queryKey: ['soleil', user.id] });
      pushToast({ message: 'Synced latest data from cloud!', tone: 'success' });
    } finally {
      setSyncing(false);
    }
  };

  // Strictly lock background scrolling while mobile drawer is open!
  useScrollLock(mobileMenuOpen);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  const grouped = useMemo(
    () => GROUPS.map((group) => ({ group, items: NAV_ITEMS.filter((i) => i.group === group) })),
    [],
  );

  const handleSignOut = async () => {
    await repository.signOut();
    setUser(null);
  };

  const handleNavigate = (target: typeof route, fromMobileDrawer = false) => {
    if (fromMobileDrawer) {
      // Close drawer immediately on frame 1; swap heavy page on next tick so slide stays 60fps
      setMobileMenuOpen(false);
      window.setTimeout(() => {
        setRoute(target);
        window.scrollTo(0, 0);
      }, 45);
    } else {
      setRoute(target);
      window.scrollTo(0, 0);
    }
  };

  const navContent = (compact = false, isMobileDrawer = false) => (
    <nav
      className="flex-1 min-h-0 overflow-y-auto scroll-isolate px-2.5 py-3 space-y-4"
      aria-label="Primary"
    >
      {grouped.map(({ group, items }) => (
        <div key={group} className="space-y-0.5">
          {!compact && (
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {group}
            </p>
          )}
          {items.map((item) => {
            const Icon = item.icon;
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNavigate(item.route, isMobileDrawer)}
                title={compact ? item.label : undefined}
                className={cn(
                  'relative w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-[13px] font-medium cursor-pointer nav-item-spring',
                  compact && 'justify-center px-0',
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25 shadow-[0_2px_10px_var(--accent-glow)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-2)]/70 hover:text-[var(--text)] border border-transparent',
                )}
              >
                <Icon className="w-[17px] h-[17px] shrink-0" />
                {!compact && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="relative min-h-screen text-[var(--text)] flex">
      {/* Live graphical sky / stars / glass mesh backdrop */}
      <AmbientBackdrop />

      {/* Floating frosted glass desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 sticky top-3 h-[calc(100vh-1.5rem)] my-3 ml-3 rounded-3xl glass-panel transition-all duration-250 z-20 no-print overflow-hidden',
          sidebarCollapsed ? 'w-[74px]' : 'w-[250px]',
        )}
      >
        <div
          className={cn(
            'h-16 px-4 flex items-center border-b border-[var(--border-subtle)]',
            sidebarCollapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <button type="button" onClick={() => setRoute('dashboard')} className="cursor-pointer active:scale-95 transition-transform">
            <SoleilLogo
              size={30}
              showWordmark={!sidebarCollapsed}
              subtitle={sidebarCollapsed ? undefined : `${activeYear} Journey`}
            />
          </button>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {navContent(sidebarCollapsed)}

        <div className="p-2.5 border-t border-[var(--border-subtle)] space-y-1">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Expand sidebar"
              className="w-full flex justify-center py-2 rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-2)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setThemeStudioOpen(true)}
            title="Theme Studio"
            className={cn(
              'w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--secondary)] hover:bg-[var(--secondary-soft)] cursor-pointer transition-colors',
              sidebarCollapsed && 'justify-center px-0',
            )}
          >
            <Palette className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Theme Studio</span>}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className={cn(
              'w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] cursor-pointer transition-colors',
              sidebarCollapsed && 'justify-center px-0',
            )}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile full drawer — interactive 120fps swipe-right open & reverse-swipe-left close */}
      <div
        ref={drawerWrapRef}
        style={{ pointerEvents: mobileMenuOpen ? 'auto' : 'none' }}
        className="fixed inset-0 z-50 lg:hidden no-print scrim-lock"
        role="dialog"
        aria-modal={mobileMenuOpen}
        aria-hidden={!mobileMenuOpen}
        aria-label="Navigation menu"
      >
        <div
          ref={drawerScrimRef}
          onClick={() => setMobileMenuOpen(false)}
          onWheel={(e) => e.preventDefault()}
          style={{
            opacity: mobileMenuOpen ? 1 : 0,
            transition: 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'opacity',
          }}
          className="absolute inset-0 bg-black/50 scrim-lock"
        />
        <aside
          ref={drawerAsideRef}
          style={{
            transform: mobileMenuOpen ? 'translate3d(0,0,0)' : 'translate3d(-104%,0,0)',
            transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
          }}
          className="relative z-10 w-[286px] max-w-[84vw] h-full bg-[var(--surface-solid)] border-r border-[var(--border-subtle)] shadow-[var(--shadow-lg)] rounded-r-3xl flex flex-col overflow-hidden"
        >
          {/* Subtle tactile swipe-close grab pill on right edge */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-12 rounded-full bg-[var(--border-strong)]/60"
          />
          <div className="h-16 px-4 shrink-0 flex items-center justify-between border-b border-[var(--border-subtle)]">
            <SoleilLogo size={28} subtitle="Personal Life OS" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-2)] active:scale-95 transition-transform"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {navContent(false, true)}
          <div className="p-3 shrink-0 border-t border-[var(--border-subtle)] space-y-1">
            {!isInstalled && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setInstallModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-semibold text-[var(--accent)] bg-[var(--accent-soft)] hover:opacity-90 active:scale-[0.98] transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Install App (Shortcut)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setThemeStudioOpen(true);
              }}
              className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--secondary)] hover:bg-[var(--secondary-soft)] active:scale-[0.98] transition-all"
            >
              <Palette className="w-4 h-4" />
              <span>Theme Studio</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Main area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Solid top spacing + non-overlapping sticky frosted top bar */}
        <div className="sticky top-0 z-30 px-3 sm:px-5 lg:px-8 pt-2.5 pb-1.5 bg-[var(--bg)]/80 no-print">
          <header className="h-12 px-3 sm:px-4 rounded-2xl glass-dock flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-2)] active:scale-95 transition-transform"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="flex items-center gap-2 h-9 px-3 rounded-xl bg-[var(--surface-2)]/80 border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] transition-all cursor-pointer sm:w-64"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate hidden sm:inline">Search notes, goals, jump…</span>
              <span className="truncate sm:hidden">Search</span>
              <kbd className="ml-auto hidden sm:inline text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--surface)] text-[var(--text-muted)]">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            {!isInstalled && (
              <button
                type="button"
                onClick={() => setInstallModalOpen(true)}
                title="Install SOLEIL as an app shortcut"
                aria-label="Install App"
                className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-all cursor-pointer active:scale-95"
              >
                <Download className="w-4 h-4" />
                <span className="hidden xl:inline">Install App</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleManualSync}
              title="Sync latest data across Phone & PC"
              aria-label="Sync data"
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer active:scale-95"
            >
              <RefreshCw className={cn('w-4 h-4', syncing && 'animate-spin text-[var(--accent)]')} />
            </button>

            <button
              type="button"
              onClick={() => setThemeStudioOpen(true)}
              title="Open Theme Studio (Chand Sitare, Frosted Ice…)"
              aria-label="Theme Studio"
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl text-xs font-medium text-[var(--secondary)] hover:bg-[var(--secondary-soft)] transition-all cursor-pointer active:scale-95"
            >
              <Palette className="w-4 h-4" />
              <span className="hidden md:inline">Themes</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !hideAmounts;
                toggleHideAmounts();
                if (profile?.id) void repository.updateProfile(profile.id, { hideAmounts: next });
              }}
              title={hideAmounts ? 'Show financial amounts' : 'Hide financial amounts'}
              aria-label={hideAmounts ? 'Show financial amounts' : 'Hide financial amounts'}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer active:scale-95"
            >
              {hideAmounts ? <EyeOff className="w-4 h-4 text-[var(--secondary)]" /> : <Eye className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title="Quick toggle light/dark sky"
              aria-label="Toggle theme"
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer active:scale-95"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[var(--secondary)]" /> : <Moon className="w-4 h-4" />}
            </button>

            {profile?.appPinHash && (
              <button
                type="button"
                onClick={() => setAppLocked(true)}
                title="Lock SOLEIL now"
                aria-label="Lock app"
                className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer active:scale-95"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => openQuickAdd('task')}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[var(--accent)] text-[var(--accent-text)] text-xs font-semibold hover:bg-[var(--accent-hover)] transition-all cursor-pointer shadow-[0_6px_16px_var(--accent-glow)] active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Capture</span>
            </button>
          </div>
          </header>
        </div>

        {/* Page body — silky pure-GPU CSS entrance (zero JS blocking, zero lag) */}
        <main className="flex-1 px-3 sm:px-5 lg:px-8 py-4 lg:py-6 pb-28 lg:pb-12 max-w-[1380px] w-full mx-auto">
          <div key={route} className="page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Floating Apple VisionOS-inspired mobile bottom dock */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-3 inset-x-3 z-30 rounded-[26px] glass-dock px-2 py-1.5 flex items-center justify-around no-print"
      >
        {[
          { route: 'dashboard' as const, label: 'Home', icon: Home },
          { route: 'notes' as const, label: 'Notes', icon: StickyNote },
          { route: 'planner' as const, label: 'Today', icon: CheckSquare },
          { route: 'diary' as const, label: 'Diary', icon: Feather },
        ].map((item) => {
          const Icon = item.icon;
          const active = route === item.route;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => setRoute(item.route)}
              className={cn(
                'relative flex flex-col items-center gap-0.5 px-3.5 py-1.5 rounded-2xl text-[10px] font-semibold tap-spring',
                active ? 'text-[var(--accent)] bg-[var(--accent-soft)]' : 'text-[var(--text-muted)]',
              )}
            >
              <Icon className="w-[19px] h-[19px]" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-2xl text-[10px] font-semibold text-[var(--text-muted)] active:scale-95"
        >
          <Menu className="w-[19px] h-[19px]" />
          <span>More</span>
        </button>
      </nav>

      {/* Modals & Toasts */}
      <CommandPalette />
      <QuickAddModal />
      <ThemeStudioModal />
      <InstallAppModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />

      <div className="fixed bottom-24 lg:bottom-6 right-4 sm:right-6 z-[70] flex flex-col gap-2 max-w-sm no-print">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 460, damping: 30 }}
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl glass-dock text-xs text-[var(--text)]"
            >
              <span>{t.message}</span>
              <div className="flex items-center gap-2 shrink-0">
                {t.undoAction && (
                  <button
                    type="button"
                    onClick={() => {
                      t.undoAction?.();
                      dismissToast(t.id);
                    }}
                    className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Undo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                  aria-label="Dismiss"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
