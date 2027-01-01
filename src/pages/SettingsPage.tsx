import React, { useState } from 'react';
import {
  Cloud,
  Download,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Select,
  Switch,
} from '../components/ui';
import { repository } from '../data';
import { InstallAppModal } from '../components/layout/InstallAppModal';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { useRestoreBackup, useUpdateProfile, useUpsertItem } from '../hooks/useSoleilData';
import { hashPin, isBiometricAvailable } from '../lib/crypto';
import { uid } from '../lib/dates';
import { isSupabaseConfigured } from '../lib/env';
import {
  exportDiaryCSV,
  exportSnapshotJSON,
  exportTransactionsCSV,
  parseAndValidateBackupJSON,
} from '../lib/export';
import { paiseToRupees, rupeesToPaise } from '../lib/money';
import { useAppStore } from '../store/useAppStore';
import type { SoleilDatabaseSnapshot, ThemeMode } from '../types/domain';

export const SettingsPage: React.FC<{ data: SoleilDatabaseSnapshot }> = ({ data }) => {
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const setThemeStudioOpen = useAppStore((s) => s.setThemeStudioOpen);
  const activeYear = useAppStore((s) => s.activeYear);
  const setActiveYear = useAppStore((s) => s.setActiveYear);
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const setHideAmounts = useAppStore((s) => s.setHideAmounts);
  const pushToast = useAppStore((s) => s.pushToast);

  const updateProfile = useUpdateProfile();
  const upsertYearPlan = useUpsertItem('yearPlans');
  const restoreBackup = useRestoreBackup();

  const [displayName, setDisplayName] = useState(data.profile.displayName);
  const [fullName, setFullName] = useState(data.profile.fullName);
  const [birthday, setBirthday] = useState(data.profile.birthday ?? '');
  const [timezone, setTimezone] = useState(data.profile.timezone || 'Asia/Kolkata');
  const [lockMinutes, setLockMinutes] = useState(String(data.profile.inactivityLockMinutes ?? 15));

  const [appPin, setAppPin] = useState('');
  const [diaryPin, setDiaryPin] = useState('');
  const [newYearInput, setNewYearInput] = useState(String(activeYear + 1));
  const [incomeTargetRupees, setIncomeTargetRupees] = useState(
    String(paiseToRupees(data.yearPlans.find((y) => y.year === activeYear)?.incomeTargetPaise ?? 50000000)),
  );
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const { isInstalled } = usePwaInstall();

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile.mutateAsync({
      displayName: displayName.trim() || 'Aryan',
      fullName: fullName.trim() || 'Aryan Kumar',
      birthday: birthday || undefined,
      timezone,
      inactivityLockMinutes: Math.max(0, Number(lockMinutes) || 0),
    });
    pushToast({ message: 'Profile saved.', tone: 'success' });
  };

  const setOrClearPin = async (kind: 'app' | 'diary', value: string) => {
    if (!value) {
      await updateProfile.mutateAsync(kind === 'app' ? { appPinHash: undefined } : { diaryPinHash: undefined });
      pushToast({ message: `${kind === 'app' ? 'App' : 'Diary'} PIN removed.` });
      return;
    }
    if (value.length < 4) {
      pushToast({ message: 'PIN must be at least 4 digits.', tone: 'warning' });
      return;
    }
    const hashed = await hashPin(value);
    await updateProfile.mutateAsync(kind === 'app' ? { appPinHash: hashed } : { diaryPinHash: hashed });
    if (kind === 'app') setAppPin('');
    else setDiaryPin('');
    pushToast({ message: `${kind === 'app' ? 'App' : 'Diary'} privacy PIN updated securely.`, tone: 'success' });
  };

  const toggleBiometric = async (checked: boolean) => {
    if (checked) {
      const ok = await isBiometricAvailable();
      if (!ok) {
        pushToast({ message: 'Biometric authentication is not supported on this device/browser.', tone: 'warning' });
        return;
      }
    }
    await updateProfile.mutateAsync({ biometricEnabled: checked });
    pushToast({ message: checked ? 'Biometric prompt enabled.' : 'Biometric prompt disabled.' });
  };

  const createYearPlan = async () => {
    const yr = Number(newYearInput);
    if (!Number.isInteger(yr) || yr < 2024 || yr > 2100) return;
    if (data.yearPlans.some((p) => p.year === yr)) {
      setActiveYear(yr);
      pushToast({ message: `Switched to existing ${yr} plan.` });
      return;
    }
    const now = new Date().toISOString();
    await upsertYearPlan.mutateAsync({
      id: uid('yr'),
      year: yr,
      title: `${yr} Chapter`,
      themeWord: 'Steady',
      promiseText: 'I will work for the people I love, build the life I dream of, and never forget myself in the process.',
      incomeTargetPaise: rupeesToPaise(incomeTargetRupees) || 50000000,
      savingsTargetPaise: 15000000,
      booksTarget: 12,
      videosTarget: 52,
      clientsTarget: 10,
      dailyReadingPages: 10,
      dailyStudyMinutes: 60,
      weightStartKg: 52,
      weightTargetMinKg: 55,
      weightTargetMaxKg: 60,
      dietPreference: 'vegetarian',
      createdAt: now,
      updatedAt: now,
    });
    setActiveYear(yr);
    setNewYearInput(String(yr + 1));
    pushToast({ message: `Created ${yr} plan without losing historical data.`, tone: 'success' });
  };

  const updateAnnualIncomeTarget = async () => {
    const plan = data.yearPlans.find((y) => y.year === activeYear);
    if (!plan) return;
    await upsertYearPlan.mutateAsync({
      ...plan,
      incomeTargetPaise: rupeesToPaise(incomeTargetRupees),
    });
    pushToast({ message: `Updated ${activeYear} annual income target.`, tone: 'success' });
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const validated = parseAndValidateBackupJSON(text);
    if (!validated.ok) {
      pushToast({ message: validated.error, tone: 'error' });
      e.target.value = '';
      return;
    }
    await restoreBackup.mutateAsync(validated.data);
    pushToast({ message: 'Backup validated and restored cleanly.', tone: 'success' });
    e.target.value = '';
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    await repository.deleteAccountAndData(user.id);
    setUser(null);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        eyebrow="Ownership & Security"
        title="Settings & Backups"
        description="Your data belongs to you alone. Manage privacy locks, multi-year plans, exports, and backups."
      />

      {/* Storage / Backend Mode Status */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-medium">
              Backend mode: {isSupabaseConfigured ? 'Supabase Cloud (PostgreSQL + RLS)' : 'Local Persistent Mode'}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {isSupabaseConfigured
                ? 'Live authentication, Row Level Security, and private storage enabled.'
                : 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable cloud sync and email recovery.'}
            </p>
          </div>
        </div>
        <Badge tone={isSupabaseConfigured ? 'accent' : 'warm'}>
          {isSupabaseConfigured ? 'Cloud Connected' : 'Local Only'}
        </Badge>
      </Card>

      {/* Install App Shortcut */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold">Install SOLEIL App Shortcut</p>
          <p className="text-xs text-[var(--text-muted)]">
            {isInstalled
              ? 'Already installed on this device — running like a native app.'
              : 'Launch SOLEIL full-screen from your phone home screen or desktop dock.'}
          </p>
        </div>
        <Button variant={isInstalled ? 'secondary' : 'primary'} size="sm" onClick={() => setInstallOpen(true)}>
          <Download className="w-3.5 h-3.5" />
          {isInstalled ? 'Installed' : 'Install App'}
        </Button>
      </Card>

      {/* Profile */}
      <Card className="p-6">
        <form onSubmit={saveProfile} className="space-y-4">
          <h3 className="font-editorial text-xl font-medium">Profile &amp; Preferences</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Display name"><Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></Field>
            <Field label="Full name"><Input value={fullName} onChange={(e) => setFullName(e.target.value)} /></Field>
            <Field label="Birthday"><Input type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} /></Field>
            <Field label="Timezone">
              <Select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York</option>
                <option value="Europe/London">Europe/London</option>
              </Select>
            </Field>
            <Field label="Appearance">
              <div className="flex gap-2">
                <Select value={theme} onChange={(e) => setTheme(e.target.value as ThemeMode)} className="flex-1">
                  <option value="light">Light Glass</option>
                  <option value="dark">Chand Sitare (Dark)</option>
                  <option value="system">Match system</option>
                </Select>
                <Button variant="secondary" onClick={() => setThemeStudioOpen(true)}>Studio</Button>
              </div>
            </Field>
            <Field label="Auto-lock after inactivity (minutes)" hint="0 disables">
              <Input type="number" min="0" value={lockMinutes} onChange={(e) => setLockMinutes(e.target.value)} />
            </Field>
          </div>
          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-3 text-xs cursor-pointer">
              <Switch
                checked={hideAmounts}
                onChange={(val) => {
                  setHideAmounts(val);
                  void updateProfile.mutateAsync({ hideAmounts: val });
                }}
                label="Hide sensitive amounts"
              />
              <span>Hide sensitive financial amounts (₹•••••)</span>
            </label>
            <Button type="submit" variant="primary">Save profile</Button>
          </div>
        </form>
      </Card>

      {/* Multi-Year Continuity */}
      <Card className="p-6 space-y-4">
        <h3 className="font-editorial text-xl font-medium">Yearly Plans (2027 &amp; Beyond)</h3>
        <div className="flex flex-wrap gap-2">
          {data.yearPlans.sort((a, b) => a.year - b.year).map((yp) => (
            <Button
              key={yp.id}
              variant={activeYear === yp.year ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                setActiveYear(yp.year);
                setIncomeTargetRupees(String(paiseToRupees(yp.incomeTargetPaise)));
              }}
            >
              {yp.year}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="flex gap-2 items-end">
            <Field label={`Annual income target (${activeYear}, ₹)`}>
              <Input type="number" value={incomeTargetRupees} onChange={(e) => setIncomeTargetRupees(e.target.value)} />
            </Field>
            <Button variant="secondary" onClick={updateAnnualIncomeTarget}>Update</Button>
          </div>
          <div className="flex gap-2 items-end">
            <Field label="Create future year plan">
              <Input type="number" value={newYearInput} onChange={(e) => setNewYearInput(e.target.value)} />
            </Field>
            <Button variant="secondary" onClick={createYearPlan}><Plus className="w-4 h-4" /> Create</Button>
          </div>
        </div>
      </Card>

      {/* Security & Locks */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[var(--accent)]" />
          <h3 className="font-editorial text-xl font-medium">Security &amp; Privacy Locks</h3>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          PINs are hashed with salted PBKDF2 (100,000 iterations) using Web Crypto API — plaintext PINs are never stored.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Field label={`App Lock PIN ${data.profile.appPinHash ? '(Enabled)' : '(Not set)'}`}>
              <Input type="password" inputMode="numeric" value={appPin} onChange={(e) => setAppPin(e.target.value)} placeholder="4+ digit PIN" />
            </Field>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setOrClearPin('app', appPin)}><Lock className="w-3 h-3" /> Save App PIN</Button>
              {data.profile.appPinHash && <Button variant="ghost" size="sm" onClick={() => setOrClearPin('app', '')}>Remove</Button>}
            </div>
          </div>
          <div className="space-y-2">
            <Field label={`Separate Diary Lock PIN ${data.profile.diaryPinHash ? '(Enabled)' : '(Not set)'}`}>
              <Input type="password" inputMode="numeric" value={diaryPin} onChange={(e) => setDiaryPin(e.target.value)} placeholder="4+ digit PIN" />
            </Field>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setOrClearPin('diary', diaryPin)}><Lock className="w-3 h-3" /> Save Diary PIN</Button>
              {data.profile.diaryPinHash && <Button variant="ghost" size="sm" onClick={() => setOrClearPin('diary', '')}>Remove</Button>}
            </div>
          </div>
        </div>
        <label className="flex items-center gap-3 text-xs pt-2 cursor-pointer">
          <Switch checked={data.profile.biometricEnabled} onChange={toggleBiometric} label="Enable biometrics" />
          <span>Enable optional biometric unlock prompt where supported by device</span>
        </label>
      </Card>

      {/* Export, Backup & Restore */}
      <Card className="p-6 space-y-4">
        <h3 className="font-editorial text-xl font-medium">Data Export &amp; Recovery</h3>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="primary" size="sm" onClick={() => exportSnapshotJSON(data)}>
            <Download className="w-3.5 h-3.5" /> Full JSON Backup
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportTransactionsCSV(data.transactions)}>
            <Download className="w-3.5 h-3.5" /> Finance CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportDiaryCSV(data.diaryEntries)}>
            <Download className="w-3.5 h-3.5" /> Diary CSV
          </Button>
          <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border-strong)] text-xs font-medium cursor-pointer hover:bg-[var(--surface-2)]">
            <Upload className="w-3.5 h-3.5" /> Restore JSON Backup
            <input type="file" accept="application/json" className="hidden" onChange={handleImportJSON} />
          </label>
        </div>
      </Card>

      {/* Danger Zone */}
      <Card className="p-6 border-[var(--danger)]/35 space-y-3">
        <h3 className="font-editorial text-xl font-medium text-[var(--danger)]">Delete Account &amp; Data</h3>
        <p className="text-xs text-[var(--text-muted)]">
          Export a full JSON backup first. Deleting removes your profile and all local records permanently.
        </p>
        <Button variant="danger" size="sm" onClick={() => setDeleteConfirm(true)}>
          <Trash2 className="w-3.5 h-3.5" /> Delete my account
        </Button>
      </Card>

      <ConfirmDialog
        open={deleteConfirm}
        onClose={() => setDeleteConfirm(false)}
        title="Permanently delete account?"
        description="This action cannot be undone. Make sure you have downloaded a JSON backup before proceeding."
        confirmLabel="Yes, delete everything"
        onConfirm={handleDeleteAccount}
      />
      <InstallAppModal open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  );
};
