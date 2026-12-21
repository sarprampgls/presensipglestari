import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { rpcAdmResetHp, type AdminKaryawanItem } from '../lib/supabase';
import { useHoldAdminModal } from './AdminLayout';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { useToast } from './Toast';

interface ResetHpModalProps {
  open: boolean;
  karyawan: AdminKaryawanItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * V19 - Modal Reset HP (PRD 3.4, 5.2 A3 & Wireframe V19).
 * Alasan wajib diisi; sesi aktif di HP lama langsung dicabut oleh server.
 */
export function ResetHpModal({
  open,
  karyawan,
  onClose,
  onSuccess,
}: ResetHpModalProps) {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();
  useHoldPwaUpdate(open);
  useHoldAdminModal(open);

  const [alasan, setAlasan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAlasan('');
      setErrorMsg(null);
    }
  }, [open, karyawan]);

  useEffect(() => {
    if (!open || submitting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open || !karyawan) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token || !karyawan) return;
    setErrorMsg(null);

    const cleanAlasan = alasan.trim();
    if (!cleanAlasan) {
      setErrorMsg('Alasan Reset HP wajib diisi.');
      return;
    }

    setSubmitting(true);
    const res = await rpcAdmResetHp({
      token,
      karyawanId: karyawan.id,
      alasan: cleanAlasan,
    });
    setSubmitting(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH') {
        onClose();
        handleRpcAuthError(res.kode);
        return;
      }
      setErrorMsg(res.pesan);
      return;
    }

    if (!res.data.ok) {
      setErrorMsg(res.data.pesan);
      return;
    }

    showToast(
      `Reset HP berhasil (${res.data.sesi_dicabut} sesi lama dicabut).`,
      'ok',
    );
    onSuccess();
  }

  return (
    <div
      className="fixed inset-0 z-[55] flex items-stretch sm:items-center justify-center bg-ink/50 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-hp-title"
      onClick={(e) => {
        if (!submitting && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface sm:border sm:border-line sm:rounded-lg w-full min-h-screen sm:min-h-0 sm:max-w-md flex flex-col">
        <header className="px-5 py-4 border-b border-line flex items-start justify-between gap-3">
          <div>
            <h2 id="reset-hp-title" className="text-base font-bold text-ink">
              Reset HP {karyawan.nama} ({karyawan.id_karyawan})?
            </h2>
            <p className="text-xs text-muted mt-0.5">
              HP lama: {karyawan.device_label || 'Belum terikat'}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-canvas disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 p-5 space-y-4 flex flex-col"
          noValidate
        >
          <div className="p-3 rounded-md border border-badge-late-border bg-badge-late-bg text-badge-late-text text-xs leading-relaxed">
            Sesi di HP lama langsung dicabut. Karyawan harus login ulang dari HP
            baru.
          </div>

          <div>
            <label
              htmlFor="reset-hp-alasan"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Alasan (wajib)
            </label>
            <textarea
              id="reset-hp-alasan"
              rows={3}
              required
              disabled={submitting}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Contoh: Ganti HP baru / HP lama rusak / pasang ulang aplikasi"
              className="w-full px-3 py-2.5 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas"
            />
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-md border border-badge-danger-border bg-badge-danger-bg text-badge-danger-text text-sm"
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <div className="mt-auto pt-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 border-t border-line">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="btn-secondary w-full sm:w-auto"
            >
              Kembali
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-md bg-badge-danger-text text-white text-sm font-semibold transition-colors hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-badge-danger-text/30 disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
            >
              {submitting ? (
                <>
                  <Loader2
                    className="w-4 h-4 animate-spin"
                    aria-hidden="true"
                  />
                  Mereset...
                </>
              ) : (
                'Ya, reset HP'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
