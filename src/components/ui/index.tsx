import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useScrollLock } from '../../hooks/useScrollLock';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className,
  type = 'button',
  ...props
}) => {
  const variants = {
    primary:
      'bg-[var(--accent)] text-[var(--accent-text)] hover:bg-[var(--accent-hover)] border border-transparent shadow-[0_6px_18px_var(--accent-glow)]',
    secondary:
      'bg-[var(--surface-2)] text-[var(--text)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] backdrop-blur-md',
    outline:
      'bg-[var(--surface)]/50 text-[var(--text)] hover:bg-[var(--surface)] border border-[var(--border-strong)] backdrop-blur-md',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] border border-transparent',
    danger: 'bg-[var(--danger)] text-white hover:opacity-90 border border-transparent shadow-sm',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs rounded-xl gap-1.5',
    md: 'h-9.5 px-4 text-sm rounded-2xl gap-2',
    lg: 'h-11 px-5 text-sm rounded-2xl gap-2',
    icon: 'h-9 w-9 rounded-xl justify-center',
  };
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap active:scale-[0.95] hover:-translate-y-[0.5px]',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className, onClick }) => (
  <div
    onClick={onClick}
    className={cn(
      'glass-panel rounded-3xl print-surface transition-all duration-200',
      onClick && 'cursor-pointer hover:border-[var(--border-strong)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] active:scale-[0.99]',
      className,
    )}
  >
    {children}
  </div>
);

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'warm' | 'danger' | 'outline';
  className?: string;
}> = ({ children, tone = 'neutral', className }) => {
  const tones = {
    neutral: 'bg-[var(--surface-2)] text-[var(--text-secondary)]',
    accent: 'bg-[var(--accent-soft)] text-[var(--accent)]',
    warm: 'bg-[var(--secondary-soft)] text-[var(--secondary)]',
    danger: 'bg-[var(--danger-soft)] text-[var(--danger)]',
    outline: 'bg-transparent border border-[var(--border)] text-[var(--text-muted)]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
};

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full h-10 px-3.5 rounded-xl bg-[var(--surface-2)]/65 border border-[var(--border-subtle)] text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_var(--accent-soft)] transition-all',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full min-h-[88px] px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)]/65 border border-[var(--border-subtle)] text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_var(--accent-soft)] transition-all resize-y',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className,
  children,
  ...props
}) => (
  <select
    className={cn(
      'w-full h-10 px-3 rounded-xl bg-[var(--surface-2)]/65 border border-[var(--border-subtle)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_var(--accent-soft)] transition-all',
      className,
    )}
    {...props}
  >
    {children}
  </select>
);

export const Field: React.FC<{
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}> = ({ label, hint, error, children }) => (
  <label className="block space-y-1.5">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      {hint && <span className="text-[11px] text-[var(--text-muted)]">{hint}</span>}
    </div>
    {children}
    {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
  </label>
);

export const ProgressBar: React.FC<{
  value: number; // 0..100
  tone?: 'accent' | 'warm' | 'muted';
  height?: 'sm' | 'md';
  className?: string;
}> = ({ value, tone = 'accent', height = 'sm', className }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const fill =
    tone === 'warm'
      ? 'bg-[var(--secondary)]'
      : tone === 'muted'
        ? 'bg-[var(--text-muted)]'
        : 'bg-[var(--accent)]';
  return (
    <div
      className={cn(
        'w-full rounded-full bg-[var(--surface-2)] overflow-hidden',
        height === 'sm' ? 'h-1.5' : 'h-2.5',
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-300 ease-out', fill)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  width?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, width = 'md', children }) => {
  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  const modalTree = (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 no-print scrim-lock"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            onWheel={(e) => e.preventDefault()}
            className="absolute inset-0 bg-black/55 scrim-lock"
          />
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'relative z-10 w-full max-h-[88vh] overflow-y-auto scroll-isolate rounded-3xl bg-[var(--surface-solid)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)]',
              widths[width],
            )}
          >
            {(title || subtitle) && (
              <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-solid)]/95">
                <div>
                  {title && <h2 className="font-editorial text-xl font-medium text-[var(--text)]">{title}</h2>}
                  {subtitle && <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>}
                </div>
                <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
            <div className="p-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalTree, document.body);
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
}> = ({ open, onClose, onConfirm, title, description, confirmLabel = 'Confirm', danger = true }) => (
  <Modal open={open} onClose={onClose} title={title} width="sm">
    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{description}</p>
    <div className="flex justify-end gap-2 mt-6">
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button
        variant={danger ? 'danger' : 'primary'}
        onClick={() => {
          onConfirm();
          onClose();
        }}
      >
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/50">
    <div className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="font-editorial text-lg font-medium text-[var(--text)]">{title}</h3>
    <p className="text-sm text-[var(--text-muted)] max-w-sm mt-1 leading-relaxed">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const Tabs: React.FC<{
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string; count?: number }>;
  className?: string;
}> = ({ value, onChange, options, className }) => (
  <div className={cn('inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-2)] overflow-x-auto max-w-full', className)}>
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            'px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5',
            active
              ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]',
          )}
        >
          <span>{opt.label}</span>
          {opt.count !== undefined && (
            <span className={cn('text-[10px] px-1.5 py-0.2 rounded-full tabular-nums', active ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'bg-[var(--surface)]/60')}>
              {opt.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

export const PageHeader: React.FC<{
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}> = ({ eyebrow, title, description, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7 no-print">
    <div>
      {eyebrow && (
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--secondary)] mb-1.5">
          {eyebrow}
        </p>
      )}
      <h1 className="font-editorial text-3xl sm:text-[2.15rem] font-medium tracking-tight text-[var(--text)] leading-tight">
        {title}
      </h1>
      {description && (
        <p className="text-sm text-[var(--text-muted)] mt-1.5 max-w-2xl leading-relaxed">
          {description}
        </p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const Switch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={cn(
      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
      checked ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]',
    )}
  >
    <span
      className={cn(
        'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform',
        checked ? 'translate-x-5' : 'translate-x-0',
      )}
    />
  </button>
);
