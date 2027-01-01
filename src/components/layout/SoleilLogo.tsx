import React from 'react';
import { cn } from '../ui';

export const SoleilLogo: React.FC<{
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}> = ({ size = 32, showWordmark = true, subtitle, className }) => (
  <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="16" fill="var(--accent)" />
      <path d="M15 41H49" stroke="var(--accent-text)" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M20.5 41C20.5 34.65 25.65 29.5 32 29.5C38.35 29.5 43.5 34.65 43.5 41"
        fill="#D59A60"
      />
      <path d="M32 16.5V22" stroke="var(--accent-text)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M21 22L24.5 25.5" stroke="var(--accent-text)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M43 22L39.5 25.5" stroke="var(--accent-text)" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M22 47H42"
        stroke="var(--accent-text)"
        strokeOpacity="0.5"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
    {showWordmark && (
      <div className="leading-none">
        <span className="font-editorial text-lg font-semibold tracking-[0.14em] text-[var(--text)]">
          SOLEIL
        </span>
        {subtitle && (
          <p className="text-[10px] text-[var(--text-muted)] tracking-wide mt-0.5">{subtitle}</p>
        )}
      </div>
    )}
  </div>
);
