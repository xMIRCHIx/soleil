import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, KeyRound, ShieldCheck, Sparkles, Sun, Users } from 'lucide-react';
import { repository } from '../../data';
import { isSupabaseConfigured } from '../../lib/env';
import { useAppStore } from '../../store/useAppStore';
import { Button, Field, Input, cn } from '../ui';
import { AmbientBackdrop } from './AmbientBackdrop';
import { SoleilLogo } from './SoleilLogo';
import { THEME_PRESETS } from './ThemeStudioModal';

export const AuthScreen: React.FC = () => {
  const setUser = useAppStore((s) => s.setUser);
  const pushToast = useAppStore((s) => s.pushToast);
  const visualTheme = useAppStore((s) => s.visualTheme);
  const setVisualTheme = useAppStore((s) => s.setVisualTheme);

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'signin') {
        const res = await repository.signIn(email, password);
        if (!res.ok) setError(res.error ?? 'Could not sign in.');
        else if (res.user) {
          setUser(res.user);
          pushToast({ message: `Welcome back, ${res.user.displayName}.`, tone: 'success' });
        }
      } else if (mode === 'signup') {
        const res = await repository.signUp(email, password, fullName || 'Friend');
        if (!res.ok) setError(res.error ?? 'Could not create account.');
        else if (res.user) {
          setUser(res.user);
          pushToast({ message: 'Your private space is ready.', tone: 'success' });
        } else if (res.message) {
          setNotice(res.message);
        }
      } else {
        const res = await repository.requestPasswordReset(email);
        if (!res.ok) setError(res.error ?? 'Unable to send reset link.');
        else setNotice(res.message ?? 'Password reset link sent.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col lg:flex-row overflow-hidden">
      <AmbientBackdrop />

      {/* Left editorial glass panel */}
      <div className="relative z-10 hidden lg:flex lg:w-[50%] flex-col justify-between p-12">
        <div className="flex items-center justify-between">
          <SoleilLogo size={38} subtitle="Personal Life OS" />
          <div className="flex items-center gap-1.5 glass-panel px-2 py-1.5 rounded-full">
            {THEME_PRESETS.slice(0, 4).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setVisualTheme(p.id)}
                title={p.name}
                className={cn(
                  'w-5 h-5 rounded-full border transition-transform cursor-pointer hover:scale-115',
                  visualTheme === p.id ? 'border-[var(--text)] scale-110 ring-2 ring-[var(--accent)]/40' : 'border-white/60',
                )}
                style={{ background: p.bg }}
              />
            ))}
          </div>
        </div>

        <div className="max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 glass-panel px-3.5 py-1.5 rounded-full text-xs font-semibold text-[var(--accent)] tracking-[0.1em] uppercase">
            <Sun className="w-3.5 h-3.5" />
            <span>Private Multi-User Life OS</span>
          </div>
          <h1 className="font-editorial text-5xl xl:text-6xl leading-[1.08] text-[var(--text)] font-medium">
            A life I’m building, <span className="italic text-[var(--accent)]">one day at a time.</span>
          </h1>
          <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
            Anyone can create their own private ID &amp; password — every diary, note, goal, habit, and rupee stays 100% isolated under Row Level Security.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              { icon: Sparkles, label: '6 Live Themes', sub: 'Chand Sitare & Glass' },
              { icon: Users, label: 'Private Spaces', sub: 'Your own ID & data' },
              { icon: ShieldCheck, label: 'Encrypted RLS', sub: 'Zero shared data' },
            ].map((item) => (
              <div key={item.label} className="glass-panel rounded-2xl p-3.5 space-y-1">
                <item.icon className="w-4 h-4 text-[var(--accent)]" />
                <p className="text-xs font-semibold text-[var(--text)]">{item.label}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
          <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
          <span>
            {isSupabaseConfigured
              ? 'Live on Supabase Auth + PostgreSQL Row Level Security'
              : 'Local persistent mode active'}
          </span>
        </div>
      </div>

      {/* Right frosted auth card */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-5 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          className="w-full max-w-md glass-dock rounded-[32px] p-7 sm:p-9 space-y-6"
        >
          <div className="flex items-center justify-between lg:hidden">
            <SoleilLogo size={32} subtitle="Personal Life OS" />
            <div className="flex items-center gap-1">
              {THEME_PRESETS.slice(0, 3).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setVisualTheme(p.id)}
                  title={p.name}
                  className={cn(
                    'w-5 h-5 rounded-full border cursor-pointer',
                    visualTheme === p.id ? 'border-[var(--text)] scale-110' : 'border-white/50',
                  )}
                  style={{ background: p.bg }}
                />
              ))}
            </div>
          </div>

          <div>
            <h2 className="font-editorial text-3xl font-medium text-[var(--text)]">
              {mode === 'signin' ? 'Welcome home' : mode === 'signup' ? 'Create your private ID' : 'Reset password'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">
              {mode === 'signin'
                ? 'Sign in to enter your personal glass workspace.'
                : mode === 'signup'
                  ? 'Everyone gets their own completely isolated account, notes, diary & goals.'
                  : 'Enter your email to receive a password recovery link.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <Field label="Your name">
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aryan Kumar"
                  required
                  autoComplete="name"
                />
              </Field>
            )}
            <Field label="Email ID">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
              />
            </Field>
            {mode !== 'reset' && (
              <Field label="Password" hint={mode === 'signup' ? 'Min. 6 characters' : undefined}>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                />
              </Field>
            )}

            {error && (
              <div className="rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)] px-3.5 py-2.5 text-xs">
                {error}
              </div>
            )}
            {notice && (
              <div className="rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] px-3.5 py-2.5 text-xs">
                {notice}
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
              {mode === 'reset' ? <KeyRound className="w-4 h-4" /> : null}
              <span>
                {loading
                  ? 'Please wait…'
                  : mode === 'signin'
                    ? 'Enter SOLEIL'
                    : mode === 'signup'
                      ? 'Create private account'
                      : 'Send reset link'}
              </span>
              {!loading && mode !== 'reset' && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
            {mode === 'signin' ? (
              <>
                <button
                  type="button"
                  onClick={() => { setMode('signup'); setError(''); setNotice(''); }}
                  className="hover:text-[var(--text)] font-medium cursor-pointer"
                >
                  New here? Create account
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('reset'); setError(''); setNotice(''); }}
                  className="hover:text-[var(--text)] cursor-pointer"
                >
                  Forgot password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => { setMode('signin'); setError(''); setNotice(''); }}
                className="hover:text-[var(--text)] font-medium cursor-pointer"
              >
                Back to sign in
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
