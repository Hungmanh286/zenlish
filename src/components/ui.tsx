/** Các khối giao diện nhỏ dùng ở nhiều màn: nút, thanh tỉ lệ, đang tải, lỗi, khung trang. */
import React from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

const BUTTON_STYLE = {
  /** Việc chính của màn (mỗi màn nên chỉ có một). */
  primary: 'bg-brand text-white hover:bg-brand-deep',
  secondary: 'bg-surface text-ink border border-line hover:border-brand hover:text-brand',
  ghost: 'text-ink-2 hover:bg-brand-soft hover:text-brand',
  /** Dùng trên nền tối. */
  light: 'bg-white text-brand-deep hover:bg-brand-soft',
};

export function buttonClass(variant: keyof typeof BUTTON_STYLE = 'primary', extra = ''): string {
  return `inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-45 disabled:pointer-events-none ${BUTTON_STYLE[variant]} ${extra}`;
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: { variant?: keyof typeof BUTTON_STYLE; className?: string } & React.ComponentProps<'button'>) {
  return <button type="button" {...props} className={buttonClass(variant, className)} />;
}

/** Thanh ngang thể hiện tỉ lệ phần trăm (0–100). `color` là class nền, vd 'bg-lc'. */
export function Meter({ value, color = 'bg-brand', label }: { value: number; color?: string; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full rounded-full bg-line/70 overflow-hidden"
    >
      <div className={`h-full rounded-full transition-[width] duration-300 ${color}`} style={{ width: `${value}%` }} />
    </div>
  );
}

export function Loading({ text = 'Đang tải...' }: { text?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-20 text-sm text-ink-3">
      <Loader2 className="w-4 h-4 animate-spin" />
      <span>{text}</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg bg-bad-soft px-4 py-3 text-sm text-bad">
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="flex-1">{message}</div>
      {onRetry && (
        <button onClick={onRetry} className="font-semibold underline shrink-0">
          Thử lại
        </button>
      )}
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl bg-surface py-12 px-4 text-center text-sm text-ink-3">
      <Inbox className="w-6 h-6" />
      <span>{text}</span>
    </div>
  );
}

/** Khung chung của một trang: tiêu đề + nội dung, căn giữa, rộng tối đa. */
export function Page({
  title,
  subtitle,
  actions,
  children,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">{title}</h1>
          {subtitle && <div className="mt-2 text-ink-2">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
