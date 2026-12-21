import { useEffect } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import type { TipeAbsenLain } from '../lib/supabase';
import { useEmployeeShell } from './EmployeeLayout';

interface NonWfoConfirmModalProps {
  open: boolean;
  tipe: TipeAbsenLain | null;
  tanggalLabel: string;
  submitting: boolean;
  errorMsg: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * V7 - Modal Konfirmasi Dinas / WFH / Sakit / Cuti (Wireframe V7 & PRD 5.1 K6).
 * Menampilkan tipe dengan huruf besar dan peringatan tidak bisa dibatalkan sendiri.
 */
export function NonWfoConfirmModal({
  open,
  tipe,
  tanggalLabel,
  submitting,
  errorMsg,
  onConfirm,
  onCancel,
}: NonWfoConfirmModalProps) {
  const { setModalOpen } = useEmployeeShell();

  useEffect(() => {
    setModalOpen(open);
    return () => setModalOpen(false);
  }, [open, setModalOpen]);

  useEffect(() => {
    if (!open || submitting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onCancel]);

  if (!open || !tipe) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="non-wfo-modal-title"
      onClick={(e) => {
        if (!submitting && e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="card-industrial w-full max-w-sm p-6 text-center space-y-4">
        <div>
          <p
            id="non-wfo-modal-title"
            className="text-sm font-medium text-muted mb-3"
          >
            Catat hari ini sebagai
          </p>
          <div className="py-3.5 px-4 rounded-md bg-primary-subtle border border-badge-ok-border text-primary font-bold text-2xl tracking-[0.22em]">
            {tipe}
          </div>
          <p className="text-sm font-semibold text-ink mt-3 num-tabular">
            {tanggalLabel}
          </p>
        </div>

        <div className="p-3 rounded-md border border-badge-late-border bg-badge-late-bg text-badge-late-text text-xs font-medium leading-relaxed">
          Tidak bisa dibatalkan sendiri. Bila salah, hubungi Admin SDM.
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-md border border-badge-danger-border bg-badge-danger-bg text-badge-danger-text text-xs text-left"
          >
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {/* Tombol Ya dan Kembali diberi jarak aman agar tidak salah tekan */}
        <div className="space-y-3 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="btn-primary w-full"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Mengirim...
              </>
            ) : errorMsg ? (
              'Coba Lagi'
            ) : (
              'Ya, catat'
            )}
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="btn-secondary w-full"
          >
            Kembali
          </button>
        </div>
      </div>
    </div>
  );
}
