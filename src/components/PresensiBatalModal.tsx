import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { rpcAdmBatalPresensi, type TipeAbsen } from '../lib/supabase';
import { formatDdMmYyyy } from '../lib/waktu';
import { useHoldAdminModal } from './AdminLayout';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { useToast } from './Toast';

export interface BatalTarget {
  presensiId: string;
  idKaryawan: string;
  nama: string;
  tanggal: string;
  tipeAbsen: TipeAbsen;
  jamMasuk: string | null;
}

interface PresensiBatalModalProps {
  open: boolean;
  target: BatalTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * V13 - Modal Batalkan Absen (PRD 5.2 A2, 5.4 & Wireframe V13).
 * Menahan modal update PWA (V27) selama terbuka.
 */
export function PresensiBatalModal({
  open,
  target,
  onClose,
  onSaved,
}: PresensiBatalModalProps) {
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
  }, [open, target]);

  useEffect(() => {
    if (!open || submitting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open || !target) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token || !target) return;
    setErrorMsg(null);

    const cleanAlasan = alasan.trim();
    if (!cleanAlasan) {
      setErrorMsg('Alasan pembatalan wajib diisi.');
      return;
    }

    setSubmitting(true);
    const res = await rpcAdmBatalPresensi({
      token,
      presensiId: target.presensiId,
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

    showToast('Catatan absen berhasil dibatalkan.', 'ok');
    onSaved();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="batal-modal-title"
      onClick={(e) => {
        if (!submitting && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card-industrial w-full max-w-md overflow-hidden">
        <header className="px-5 py-4 border-b border-line flex items-start justify-between gap-3">
          <div>
            <h2
              id="batal-modal-title"
              className="text-base font-bold text-ink"
            >
              Batalkan catatan ini?
            </h2>
            <p className="text-xs text-muted mt-0.5 num-tabular">
              {target.nama} ({target.idKaryawan}) — {target.tipeAbsen} —{' '}
              {formatDdMmYyyy(target.tanggal)}
              {target.jamMasuk ? ` — masuk ${target.jamMasuk}` : ''}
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
          className="p-5 space-y-4"
          noValidate
        >
          <div className="p-3 rounded-md border border-badge-late-border bg-badge-late-bg text-badge-late-text text-xs leading-relaxed space-y-1">
            <p className="font-semibold">
              Kalau hanya salah jam atau tipe, lebih baik gunakan Koreksi.
            </p>
            <p>Hari ini: karyawan mencatat ulang dengan jam saat itu.</p>
            <p>
              Hari lalu: menjadi Alfa kecuali Admin membuat Catat Susulan.
            </p>
          </div>

          <div>
            <label
              htmlFor="batal-alasan"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Alasan (wajib)
            </label>
            <textarea
              id="batal-alasan"
              rows={3}
              required
              disabled={submitting}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Tuliskan alasan pembatalan catatan ini"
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

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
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
                  Membatalkan...
                </>
              ) : (
                'Ya, batalkan'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
