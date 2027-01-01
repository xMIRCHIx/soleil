import React, { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';

/**
 * Ultra-lightweight, zero-lag GPU backdrop layer.
 * Uses pure static radial-gradient meshes (no heavy CSS filter:blur repaints on scroll)
 * + subtle opacity-only twinkling stars for Chand Sitare.
 */
export const AmbientBackdrop: React.FC = () => {
  const visualTheme = useAppStore((s) => s.visualTheme);
  const ambientEnabled = useAppStore((s) => s.ambientEnabled);

  const stars = useMemo(() => {
    return Array.from({ length: 42 }).map((_, i) => {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 131) % 233280) / 233280;
      const r3 = ((seed * 13 + 733) % 233280) / 233280;
      return {
        id: i,
        top: `${(r1 * 88).toFixed(2)}%`,
        left: `${(r2 * 98).toFixed(2)}%`,
        size: i % 8 === 0 ? 3 : i % 3 === 0 ? 2 : 1.5,
        dur: `${(3.2 + r3 * 4).toFixed(2)}s`,
        delay: `${(r1 * 4).toFixed(2)}s`,
        gold: i % 7 === 0,
      };
    });
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 no-print"
      style={{
        backgroundImage: 'var(--bg-mesh)',
        transform: 'translateZ(0)',
      }}
    >
      {ambientEnabled && visualTheme === 'chand-sitare' && (
        <>
          {/* Crisp Glowing Crescent Moon (gradient halo, zero filter:blur cost) */}
          <div className="absolute top-12 right-[7%] sm:right-[10%] animate-float-slow">
            <div className="relative w-24 h-24 sm:w-32 sm:h-32 flex items-center justify-center">
              <div
                className="absolute -inset-8 rounded-full pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,233,176,0.34) 0%, rgba(165,196,255,0.12) 45%, transparent 72%)',
                }}
              />
              <svg viewBox="0 0 120 120" className="relative w-full h-full">
                <defs>
                  <linearGradient id="moonGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFF7DC" />
                    <stop offset="100%" stopColor="#EAC67A" />
                  </linearGradient>
                </defs>
                <path d="M78 18A44 44 0 1 0 102 82A36 36 0 1 1 78 18Z" fill="url(#moonGrad)" />
              </svg>
            </div>
          </div>

          {/* Twinkling Starfield (compositor opacity-only) */}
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
                  '--tw-dur': s.dur,
                  '--tw-delay': s.delay,
                } as React.CSSProperties
              }
            />
          ))}

          {/* Subtle shooting star */}
          <span
            className="absolute top-[16%] right-[18%] w-28 h-[1.5px] rounded-full animate-shooting-star"
            style={{
              background: 'linear-gradient(90deg, rgba(255,244,210,0.9), rgba(165,196,255,0.15), transparent)',
            }}
          />
        </>
      )}
    </div>
  );
};
