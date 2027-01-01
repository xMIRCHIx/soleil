import React, { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';

/**
 * Lightweight, GPU-accelerated celestial & atmospheric backdrop layer.
 * Adapts dynamically to the active VisualTheme (including Chand Sitare moon + twinkling stars).
 */
export const AmbientBackdrop: React.FC = () => {
  const visualTheme = useAppStore((s) => s.visualTheme);
  const ambientEnabled = useAppStore((s) => s.ambientEnabled);

  const stars = useMemo(() => {
    // Deterministic starfield so stars never flicker on re-render
    return Array.from({ length: 58 }).map((_, i) => {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 131) % 233280) / 233280;
      const r3 = ((seed * 13 + 733) % 233280) / 233280;
      return {
        id: i,
        top: `${(r1 * 88).toFixed(2)}%`,
        left: `${(r2 * 98).toFixed(2)}%`,
        size: i % 9 === 0 ? 3 : i % 3 === 0 ? 2 : 1.4,
        dur: `${(2.6 + r3 * 3.8).toFixed(2)}s`,
        delay: `${(r1 * 4).toFixed(2)}s`,
        gold: i % 7 === 0,
      };
    });
  }, []);

  if (!ambientEnabled) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 no-print"
    >
      {visualTheme === 'chand-sitare' && (
        <>
          {/* Glowing Crescent Moon */}
          <div className="absolute top-12 right-[8%] sm:right-[11%] animate-float-slow">
            <div className="relative w-24 h-24 sm:w-32 sm:h-32">
              <div
                className="absolute inset-0 rounded-full blur-3xl opacity-55"
                style={{ background: 'radial-gradient(circle, #FFE9B0 0%, rgba(165,196,255,0.2) 55%, transparent 75%)' }}
              />
              <svg viewBox="0 0 120 120" className="relative w-full h-full drop-shadow-[0_0_24px_rgba(255,233,176,0.55)]">
                <defs>
                  <linearGradient id="moonGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFF7DC" />
                    <stop offset="100%" stopColor="#EAC67A" />
                  </linearGradient>
                </defs>
                <path
                  d="M78 18A44 44 0 1 0 102 82A36 36 0 1 1 78 18Z"
                  fill="url(#moonGrad)"
                />
              </svg>
            </div>
          </div>

          {/* Twinkling Starfield */}
          {stars.map((s) => (
            <span
              key={s.id}
              className="absolute rounded-full animate-twinkle"
              style={
                {
                  top: s.top,
                  left: s.left,
                  width: `${s.size}px`,
                  height: `${s.size}px`,
                  backgroundColor: s.gold ? '#FFE4A3' : '#DCE7FF',
                  boxShadow: s.size > 2 ? '0 0 8px rgba(255,232,168,0.85)' : '0 0 4px rgba(220,231,255,0.55)',
                  '--tw-dur': s.dur,
                  '--tw-delay': s.delay,
                } as React.CSSProperties
              }
            />
          ))}

          {/* Occasional shooting star */}
          <span
            className="absolute top-[16%] right-[18%] w-28 h-[1.5px] rounded-full animate-shooting-star"
            style={{
              background: 'linear-gradient(90deg, rgba(255,244,210,0.95), rgba(165,196,255,0.2), transparent)',
            }}
          />
        </>
      )}

      {visualTheme === 'ice-glass' && (
        <>
          <div className="absolute -top-28 -left-24 w-[440px] h-[440px] rounded-full bg-blue-400/22 blur-[90px] animate-float-slow" />
          <div
            className="absolute top-[18%] -right-28 w-[420px] h-[420px] rounded-full bg-indigo-400/18 blur-[100px] animate-float-slow"
            style={{ animationDelay: '-4s' }}
          />
          <div
            className="absolute bottom-[-120px] left-[32%] w-[460px] h-[460px] rounded-full bg-cyan-300/18 blur-[110px] animate-float-slow"
            style={{ animationDelay: '-2s' }}
          />
        </>
      )}

      {visualTheme === 'golden-dusk' && (
        <>
          <div className="absolute -top-24 right-[10%] w-[420px] h-[420px] rounded-full bg-orange-300/32 blur-[95px] animate-float-slow" />
          <div
            className="absolute bottom-[-100px] -left-20 w-[400px] h-[400px] rounded-full bg-rose-300/24 blur-[100px] animate-float-slow"
            style={{ animationDelay: '-3s' }}
          />
        </>
      )}

      {visualTheme === 'forest' && (
        <>
          <div className="absolute -top-24 -left-16 w-[400px] h-[400px] rounded-full bg-emerald-400/18 blur-[95px] animate-float-slow" />
          <div
            className="absolute bottom-[-110px] right-[12%] w-[420px] h-[420px] rounded-full bg-teal-300/22 blur-[100px] animate-float-slow"
            style={{ animationDelay: '-4s' }}
          />
        </>
      )}

      {visualTheme === 'sunrise' && (
        <>
          <div className="absolute -top-24 right-[15%] w-[380px] h-[380px] rounded-full bg-amber-300/18 blur-[95px] animate-float-slow" />
          <div
            className="absolute bottom-[-120px] -left-16 w-[380px] h-[380px] rounded-full bg-emerald-700/10 blur-[100px] animate-float-slow"
            style={{ animationDelay: '-3s' }}
          />
        </>
      )}

      {visualTheme === 'obsidian' && (
        <div className="absolute top-[-120px] left-[25%] w-[460px] h-[460px] rounded-full bg-emerald-300/8 blur-[120px] animate-float-slow" />
      )}
    </div>
  );
};
