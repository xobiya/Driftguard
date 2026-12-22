'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { cn } from './cn';

export function ConfirmationDialog({
  open,
  title,
  description,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  loading = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [loading, onClose, open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.14 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          onClick={() => !loading && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dg-dialog-title"
            initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0 : 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="dg-modal w-full max-w-md p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {tone === 'danger' && (
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--status-critical-bg)] text-[var(--status-critical-text)]">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                )}
                <div>
                  <h2 id="dg-dialog-title" className="text-base font-semibold text-ink">
                    {title}
                  </h2>
                  {description && <p className="mt-1 text-[13px] text-secondary">{description}</p>}
                </div>
              </div>
              <button
                ref={cancelRef}
                type="button"
                onClick={onClose}
                disabled={loading}
                aria-label="Close dialog"
                className="focus-ring rounded p-1 text-muted hover:bg-hover hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {children && <div className="mt-4">{children}</div>}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="focus-ring h-8 rounded-md border border-hairline px-3 text-xs font-medium text-secondary hover:bg-hover hover:text-ink"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={loading}
                className={cn(
                  'focus-ring h-8 rounded-md px-3 text-xs font-semibold text-white disabled:opacity-60',
                  tone === 'danger'
                    ? 'bg-[var(--status-critical)] hover:opacity-90'
                    : 'bg-brand-primary hover:bg-[var(--brand-primary-hover)]',
                )}
              >
                {loading ? 'Working…' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
