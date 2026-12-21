import { useEffect, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  loading?: boolean;
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Dialog konfirmasi custom (Wireframe V26). Pengganti window.confirm().
 */
export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Kembali',
  variant = 'primary',
  loading = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open || loading) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (!loading && e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="card-industrial w-full max-w-md p-5 sm:p-6 space-y-4">
        <div>
          <h2
            id="confirm-modal-title"
            className="text-base font-bold text-ink mb-2"
          >
            {title}
          </h2>
          <p className="text-sm text-muted leading-relaxed">{description}</p>
        </div>
        {children ? <div>{children}</div> : null}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
          <button
            type="button"
            className="btn-secondary w-full sm:w-auto"
            disabled={loading}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={
              variant === 'danger'
                ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-md bg-badge-danger-text text-white text-sm font-semibold transition-colors hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-badge-danger-text/30 disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto'
                : 'btn-primary w-full sm:w-auto'
            }
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : null}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
