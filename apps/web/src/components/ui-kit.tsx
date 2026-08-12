"use client";

import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";

export type ToastNotice = {
  type: "success" | "error";
  message: string;
};

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-[var(--radius-sm)] ${className}`} />;
}

export function Toast({
  notice,
  onDismiss
}: {
  notice: ToastNotice | null;
  onDismiss?: () => void;
}) {
  if (!notice) {
    return null;
  }

  const isSuccess = notice.type === "success";

  return (
    <div className="animate-enter fixed right-4 top-20 z-50 max-w-sm rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm shadow-[var(--shadow-soft)]">
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 ${isSuccess ? "text-[var(--success)]" : "text-[var(--danger)]"}`}
        >
          {isSuccess ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}
        </span>
        <p className="min-w-0 flex-1 text-[var(--text-primary)]">{notice.message}</p>
        {onDismiss ? (
          <button
            aria-label="Dismiss notification"
            className="focus-ring rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            onClick={onDismiss}
            type="button"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function Modal({
  children,
  description,
  onClose,
  open,
  title
}: {
  children: ReactNode;
  description?: string;
  onClose: () => void;
  open: boolean;
  title: string;
}) {
  if (!open) {
    return null;
  }

  return (
    <div
      aria-labelledby="modal-title"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
    >
      <button
        aria-label="Close modal"
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        type="button"
      />
      <section className="animate-rise relative w-full max-w-lg rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-[var(--text-primary)]">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">
                {description}
              </p>
            ) : null}
          </div>
          <button
            aria-label="Close modal"
            className="btn btn-ghost focus-ring min-h-9 px-2"
            onClick={onClose}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </section>
    </div>
  );
}

export function EmptyState({
  action,
  description,
  icon,
  title
}: {
  action?: ReactNode;
  description: string;
  icon?: ReactNode;
  title: string;
}) {
  return (
    <div className="grid min-h-56 place-items-center rounded-[var(--radius-md)] border border-dashed border-[var(--border-strong)] bg-[color-mix(in_srgb,var(--surface)_72%,transparent)] p-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto grid size-11 place-items-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]">
          {icon ?? <AlertTriangle className="size-5" />}
        </div>
        <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
          {description}
        </p>
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--danger)_26%,transparent)] bg-[color-mix(in_srgb,var(--danger)_9%,transparent)] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-5 text-[var(--danger)]" />
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Something went wrong
            </p>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{message}</p>
          </div>
        </div>
        <button className="btn btn-secondary focus-ring" onClick={onRetry} type="button">
          Retry
        </button>
      </div>
    </div>
  );
}

export function LoadingPill({ label = "Working" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
      <Loader2 className="size-3.5 animate-spin" />
      {label}
    </span>
  );
}
