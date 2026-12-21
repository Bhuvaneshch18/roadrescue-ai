import React, { useEffect, useRef } from 'react';
import { X, AlertTriangle } from 'lucide-react';

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'sos' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-[9px] transition-[background-color,border-color,color,transform] duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.97]';
  const sizes = {
    sm: 'min-h-[36px] px-3 text-[13px]',
    md: 'min-h-[44px] px-4 text-[14px]',
    lg: 'min-h-[48px] px-5 text-[15px]',
  }[size];
  const variants = {
    primary: 'bg-[var(--accent)] text-[var(--ink-on-accent)] hover:bg-[var(--accent-hover)] border border-transparent',
    secondary: 'bg-[var(--bg-raised)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)]',
    sos: 'bg-[var(--danger)] text-[var(--ink-on-danger)] hover:bg-[var(--danger-hover)] border border-transparent',
    ghost: 'bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-raised)] border border-transparent',
  }[variant];

  return (
    <button className={`${base} ${sizes} ${variants} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'amber' | 'safe' | 'ev' | 'sos';
  children: React.ReactNode;
}) {
  const dot = {
    neutral: 'var(--ink-muted)',
    amber: 'var(--warning-ink)',
    safe: 'var(--success-ink)',
    ev: 'var(--info-ink)',
    sos: 'var(--danger-ink)',
  }[tone];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-raised)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-primary)]">
      <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dot }} aria-hidden="true" />
      {children}
    </span>
  );
}

export function Card({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <div className={`surface-card p-5 ${className}`}>{children}</div>;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="surface-card flex flex-col items-start gap-3 p-6">
      <h3 className="m-0 text-[16px] font-semibold text-[var(--ink-primary)]">{title}</h3>
      <p className="m-0 max-w-md text-[14px] text-[var(--ink-secondary)]">{description}</p>
      {actionLabel && onAction && (
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorBanner({ title, message }: { title: string; message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-[10px] border border-[var(--danger-border)] bg-[var(--danger-soft)] p-4 text-[14px] text-[var(--ink-primary)]"
    >
      <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[var(--danger-ink)]" aria-hidden="true" />
      <div className="flex flex-col gap-0.5">
        <strong className="font-semibold">{title}</strong>
        <span className="text-[13px] text-[var(--ink-secondary)]">{message}</span>
      </div>
    </div>
  );
}

export function DialogModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="rr-dialog"
      aria-labelledby="rr-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
        <h2 id="rr-dialog-title" className="font-display m-0 text-[22px] font-medium text-[var(--ink-primary)]">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-[var(--ink-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[var(--ink-primary)]">
      <span>{label}</span>
      {children}
      {hint && <span className="text-[12px] font-normal text-[var(--ink-muted)]">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'min-h-[44px] w-full rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-sunken)] px-3 py-2 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)]';
