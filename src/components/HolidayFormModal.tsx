import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import {
  rpcAdmSimpanHariLibur,
  type HariLiburItem,
  type JenisHariLibur,
} from '../lib/supabase';
import { useHoldAdminModal } from './AdminLayout';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { useToast } from './Toast';

interface HolidayFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (daftar: HariLiburItem[]) => void;
}

/**
 * V23 - Modal Tambah Hari Libur (Wireframe V23).
 */
export function HolidayFormModal({
  open,
  onClose,
  onSaved,
}: HolidayFormModalProps) {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();
  useHoldPwaUpdate(open);
  useHoldAdminModal(open);

  const [tanggal, setTanggal] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [jenis, setJenis] = useState<JenisHariLibur>('LIBUR_NASIONAL');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTanggal('');
    setKeterangan('');
    setJenis('LIBUR_NASIONAL');
    setErrorMsg(null);
  }, [open]);

  useEffect(() => {
    if (!open || submitting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setErrorMsg(null);

    if (!tanggal) {
      setErrorMsg('Tanggal hari libur wajib dipilih.');
      return;
    }
    if (!keterangan.trim()) {
      setErrorMsg('Keterangan hari libur wajib diisi.');
      return;
    }

    setSubmitting(true);
    const res = await rpcAdmSimpanHariLibur({
      token,
      tanggal,
      keterangan: keterangan.trim(),
      jenis,
    });
    setSubmitting(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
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

    showToast('Hari libur berhasil ditambahkan.', 'ok');
    onSaved(res.data.hari_libur);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="holiday-modal-title"
      onClick={(e) => {
        if (!submitting && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface border-t sm:border border-line rounded-t-lg sm:rounded-lg w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
          <h2 id="holiday-modal-title" className="text-base font-bold text-ink">
            Tambah Hari Libur
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup"
            className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-canvas disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="libur-tanggal"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Tanggal
            </label>
            <input
              id="libur-tanggal"
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>

          <div>
            <label
              htmlFor="libur-keterangan"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Keterangan
            </label>
            <input
              id="libur-keterangan"
              type="text"
              required
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Contoh: Tahun Baru Masehi"
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>

          <div>
            <label
              htmlFor="libur-jenis"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Jenis
            </label>
            <select
              id="libur-jenis"
              value={jenis}
              onChange={(e) => setJenis(e.target.value as JenisHariLibur)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            >
              <option value="LIBUR_NASIONAL">Libur Nasional</option>
              <option value="CUTI_BERSAMA">Cuti Bersama</option>
              <option value="LIBUR_PABRIK">Libur Pabrik</option>
            </select>
          </div>

          {errorMsg ? (
            <div className="rounded-md border border-badge-danger-border bg-badge-danger-bg px-3.5 py-2.5 text-sm text-badge-danger-text flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
            <button
              type="button"
              className="btn-secondary w-full sm:w-auto"
              disabled={submitting}
              onClick={onClose}
            >
              Kembali
            </button>
            <button
              type="submit"
              className="btn-primary w-full sm:w-auto"
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : null}
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
