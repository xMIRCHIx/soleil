import React, { useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { AuthScreen } from './components/layout/AuthScreen';
import { BirthdayReminderBanner } from './components/layout/BirthdayReminderBanner';
import { LockScreen } from './components/layout/LockScreen';
import { repository } from './data';
import { useInactivityLock } from './hooks/useInactivityLock';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { useSoleilSnapshot, writeSoleilCache } from './hooks/useSoleilData';
import { BirthdaysPage } from './pages/BirthdaysPage';
import { BooksLearningPage } from './pages/BooksLearningPage';
import { ContentPage } from './pages/ContentPage';
import { CrmPage } from './pages/CrmPage';
import { DashboardPage } from './pages/DashboardPage';
import { DiaryPage } from './pages/DiaryPage';
import { DreamsMemoriesPage } from './pages/DreamsMemoriesPage';
import { ExtraWorkPage } from './pages/ExtraWorkPage';
import { FinancePage } from './pages/FinancePage';
import { FutureLettersPage } from './pages/FutureLettersPage';
import { GoalsPage } from './pages/GoalsPage';
import { HabitsPage } from './pages/HabitsPage';
import { HealthPage } from './pages/HealthPage';
import { LettingGoPage } from './pages/LettingGoPage';
import { MoodPage } from './pages/MoodPage';
import { NotesPage } from './pages/NotesPage';
import { PlannerPage } from './pages/PlannerPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TimelinePage } from './pages/TimelinePage';
import { applyThemeToDOM, useAppStore } from './store/useAppStore';

export const App: React.FC = () => {
  const user = useAppStore((s) => s.user);
  const authLoading = useAppStore((s) => s.authLoading);
  const setUser = useAppStore((s) => s.setUser);
  const setAuthLoading = useAppStore((s) => s.setAuthLoading);
  const route = useAppStore((s) => s.route);
  const setRoute = useAppStore((s) => s.setRoute);
  const visualTheme = useAppStore((s) => s.visualTheme);
  const glassIntensity = useAppStore((s) => s.glassIntensity);
  const appLocked = useAppStore((s) => s.appLocked);
  const setAppLocked = useAppStore((s) => s.setAppLocked);
  const setHideAmounts = useAppStore((s) => s.setHideAmounts);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const open = params.get('open');
    if (open === 'notes' || open === 'diary' || open === 'planner' || open === 'finance' || open === 'goals') {
      setRoute(open);
    }
  }, [setRoute]);

  useEffect(() => {
    applyThemeToDOM(visualTheme, glassIntensity);
  }, [visualTheme, glassIntensity]);

  useEffect(() => {
    let mounted = true;
    repository.getSession().then((sessionUser) => {
      if (!mounted) return;
      setUser(sessionUser);
      setAuthLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [setUser, setAuthLoading]);

  const { data, isLoading, error } = useSoleilSnapshot();
  useRealtimeSync();

  useEffect(() => {
    if (data?.profile) {
      setHideAmounts(Boolean(data.profile.hideAmounts));
    }
  }, [data?.profile?.id, setHideAmounts]);

  // Keep instant local SWR cache fresh without blocking UI
  useEffect(() => {
    if (!user?.id || !data) return;
    const id = window.setTimeout(() => writeSoleilCache(user.id, data), 600);
    return () => window.clearTimeout(id);
  }, [user?.id, data]);

  useInactivityLock(Boolean(data?.profile.appPinHash), data?.profile.inactivityLockMinutes ?? 15);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <p className="font-editorial text-xl text-[var(--text-muted)] animate-pulse">Opening SOLEIL…</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (isLoading || !data) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <p className="font-editorial text-xl text-[var(--text-muted)] animate-pulse">Preparing your space…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-2">
          <h1 className="font-editorial text-2xl">Could not load your data</h1>
          <p className="text-sm text-[var(--text-muted)]">{error instanceof Error ? error.message : 'Unexpected error'}</p>
        </div>
      </div>
    );
  }

  if (data.profile.appPinHash && appLocked) {
    return (
      <LockScreen
        pinHash={data.profile.appPinHash}
        biometricEnabled={data.profile.biometricEnabled}
        onUnlock={() => setAppLocked(false)}
      />
    );
  }

  const renderPage = () => {
    switch (route) {
      case 'dashboard': return <DashboardPage data={data} />;
      case 'notes': return <NotesPage data={data} />;
      case 'goals': return <GoalsPage data={data} />;
      case 'planner': return <PlannerPage data={data} />;
      case 'extra-work': return <ExtraWorkPage data={data} />;
      case 'habits': return <HabitsPage data={data} />;
      case 'diary': return <DiaryPage data={data} />;
      case 'letters': return <FutureLettersPage data={data} />;
      case 'finance': return <FinancePage data={data} />;
      case 'crm': return <CrmPage data={data} />;
      case 'content': return <ContentPage data={data} />;
      case 'health': return <HealthPage data={data} />;
      case 'books': return <BooksLearningPage data={data} />;
      case 'mood': return <MoodPage data={data} />;
      case 'letting-go': return <LettingGoPage data={data} />;
      case 'dreams': return <DreamsMemoriesPage data={data} />;
      case 'birthdays': return <BirthdaysPage data={data} />;
      case 'reviews': return <ReviewsPage data={data} />;
      case 'timeline': return <TimelinePage data={data} />;
      case 'settings': return <SettingsPage data={data} />;
      default: return <DashboardPage data={data} />;
    }
  };

  return (
    <AppShell profile={data.profile}>
      <BirthdayReminderBanner data={data} />
      {renderPage()}
    </AppShell>
  );
};

export default App;
