import React from 'react';
import { Check, Moon, Sparkles, Sun } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { DiaryFont, VisualTheme } from '../../types/domain';
import { Modal, Switch, cn } from '../ui';

export const THEME_PRESETS: Array<{
  id: VisualTheme;
  name: string;
  tagline: string;
  bg: string;
  accent: string;
  badge: string;
  icon: 'stars' | 'sun' | 'moon';
}> = [
  {
    id: 'ice-glass',
    name: 'Frosted Ice',
    tagline: 'Crisp Apple glass & luminous azure',
    bg: 'linear-gradient(135deg, #DCE8FF 0%, #F4F6FF 55%, #D9F2F0 100%)',
    accent: '#2563EB',
    badge: 'Glass',
    icon: 'sun',
  },
  {
    id: 'chand-sitare',
    name: 'Chand Sitare',
    tagline: 'Moonlit sky, twinkling stars & silver glass',
    bg: 'radial-gradient(circle at 78% 22%, #F6D88C 0%, #24366E 28%, #070B1A 80%)',
    accent: '#A5C4FF',
    badge: 'Celestial',
    icon: 'stars',
  },
  {
    id: 'sunrise',
    name: 'Sunrise Paper',
    tagline: 'Warm alabaster & calm pine green',
    bg: 'linear-gradient(135deg, #FBF1E6 0%, #F6F5F0 55%, #E3EEE9 100%)',
    accent: '#28594A',
    badge: 'Editorial',
    icon: 'sun',
  },
  {
    id: 'golden-dusk',
    name: 'Golden Dusk',
    tagline: 'Sunset peach, amber & soft rose glow',
    bg: 'linear-gradient(135deg, #FFD6A5 0%, #FAF1E6 55%, #F6CBD9 100%)',
    accent: '#C25E2E',
    badge: 'Warm',
    icon: 'sun',
  },
  {
    id: 'forest',
    name: 'Forest Dew',
    tagline: 'Fresh misty emerald & calm glass',
    bg: 'linear-gradient(135deg, #CBE8DC 0%, #ECF4F0 60%, #E7EBD8 100%)',
    accent: '#146C53',
    badge: 'Nature',
    icon: 'sun',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Dark',
    tagline: 'Stealth midnight matte & muted sage',
    bg: 'linear-gradient(135deg, #1E2326 0%, #0B0C0E 65%, #16211C 100%)',
    accent: '#9BC5AF',
    badge: 'Stealth',
    icon: 'moon',
  },
];

export const ThemeStudioModal: React.FC = () => {
  const open = useAppStore((s) => s.themeStudioOpen);
  const setOpen = useAppStore((s) => s.setThemeStudioOpen);
  const visualTheme = useAppStore((s) => s.visualTheme);
  const setVisualTheme = useAppStore((s) => s.setVisualTheme);
  const ambientEnabled = useAppStore((s) => s.ambientEnabled);
  const setAmbientEnabled = useAppStore((s) => s.setAmbientEnabled);
  const glassIntensity = useAppStore((s) => s.glassIntensity);
  const setGlassIntensity = useAppStore((s) => s.setGlassIntensity);
  const diaryFont = useAppStore((s) => s.diaryFont);
  const setDiaryFont = useAppStore((s) => s.setDiaryFont);

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Theme Studio"
      subtitle="Craft how SOLEIL feels — instant live switching with glassmorphism & ambient skies."
      width="lg"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {THEME_PRESETS.map((preset) => {
            const active = visualTheme === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setVisualTheme(preset.id)}
                className={cn(
                  'group relative text-left rounded-2xl overflow-hidden border transition-all cursor-pointer active:scale-[0.98]',
                  active
                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/35 shadow-[var(--shadow-md)]'
                    : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]',
                )}
              >
                <div className="h-24 relative p-3 flex flex-col justify-between" style={{ background: preset.bg }}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/80 text-slate-900 backdrop-blur-sm">
                      {preset.icon === 'stars' ? <Sparkles className="w-2.5 h-2.5" /> : preset.icon === 'moon' ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
                      {preset.badge}
                    </span>
                    {active && (
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-white shadow"
                        style={{ backgroundColor: preset.accent }}
                      >
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                  {/* Tiny preview glass bar */}
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-12 rounded-full bg-white/70 backdrop-blur-sm" />
                    <span className="h-2.5 w-5 rounded-full" style={{ backgroundColor: preset.accent }} />
                  </div>
                </div>
                <div className="p-3 bg-[var(--surface-solid)]/80">
                  <p className="text-sm font-semibold text-[var(--text)]">{preset.name}</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">{preset.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Fine controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--border-subtle)]">
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--surface-2)] cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-[var(--text)]">Live Sky &amp; Particles</p>
              <p className="text-[11px] text-[var(--text-muted)]">Twinkling stars, moon &amp; drifting glow</p>
            </div>
            <Switch checked={ambientEnabled} onChange={setAmbientEnabled} label="Toggle ambient sky" />
          </label>

          <div className="p-3.5 rounded-2xl bg-[var(--surface-2)] space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-[var(--text)]">Glass Opacity</span>
              <span className="tabular-nums text-[var(--text-muted)]">{Math.round(glassIntensity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.48"
              max="0.94"
              step="0.02"
              value={glassIntensity}
              onChange={(e) => setGlassIntensity(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        </div>

        {/* Diary Writing Font */}
        <div className="space-y-2 pt-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Diary &amp; Journal Writing Font</p>
          <div className="grid grid-cols-3 gap-2.5">
            {([
              { id: 'serif', label: 'Editorial', sample: 'Aa', cls: 'font-editorial' },
              { id: 'hand', label: 'Handwritten', sample: 'Aa', cls: 'font-handwriting text-2xl' },
              { id: 'sans', label: 'Clean Apple', sample: 'Aa', cls: 'font-sans' },
            ] as Array<{ id: DiaryFont; label: string; sample: string; cls: string }>).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDiaryFont(f.id)}
                className={cn(
                  'p-3 rounded-2xl border text-center cursor-pointer transition-all',
                  diaryFont === f.id
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)]/50 text-[var(--accent)]'
                    : 'bg-[var(--surface-2)] border-transparent text-[var(--text-secondary)]',
                )}
              >
                <span className={cn('block text-xl font-medium leading-none mb-1', f.cls)}>{f.sample}</span>
                <span className="text-[11px] font-medium">{f.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
};
