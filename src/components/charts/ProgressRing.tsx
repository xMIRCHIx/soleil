import React from 'react';
import { motion } from 'framer-motion';

export const ProgressRing: React.FC<{
  value: number; // 0..100
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  tone?: 'accent' | 'secondary' | 'success';
}> = ({ value, size = 86, strokeWidth = 8, label, sublabel, tone = 'accent' }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const color =
    tone === 'secondary'
      ? 'var(--secondary)'
      : tone === 'success'
        ? 'var(--success, var(--accent))'
        : 'var(--accent)';

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--surface-2)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="text-base font-bold tabular-nums text-[var(--text)]">
          {label ?? `${Math.round(clamped)}%`}
        </span>
        {sublabel && <span className="text-[9px] text-[var(--text-muted)] mt-1">{sublabel}</span>}
      </div>
    </div>
  );
};
