import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Lock, Trash2, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import {
  rpcAdmEditRekap,
  rpcAdmHapusRekap,
  rpcAdmTutupRekap,
  type PenandatanganLaporan,
} from '../lib/supabase';
import { useHoldAdminModal } from './AdminLayout';
import { ConfirmModal } from './ConfirmModal';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { useToast } from './Toast';

interface RekapActionModalProps {
  open: boolean;
  mode: 'tutup' | 'edit';
  periode: string;
  labelPeriode: string;
  rekapId: string | null;
  jumlahKaryawan: number;
  jumlahHariKerja: number;
  initialCatatan: string | null;
  initialPenandatangan: PenandatanganLaporan | null;
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * V21 - Modal Tutup, Edit, dan Hapus Rekap (PRD 5.2 A4 & Wireframe V21).
 */
export function RekapActionModal({
  open,
  mode,
  periode,
  labelPeriode,
  rekapId,
  jumlahKaryawan,
  jumlahHariKerja,
  initialCatatan,
  initialPenandatangan,
  onClose,
  onSuccess,
}: RekapActionModalProps) {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();
  useHoldPwaUpdate(open);
  useHoldAdminModal(open);

  const [catatan, setCatatan] = useState('');
  const [dibuatNama, setDibuatNama] = useState('');
  const [dibuatJabatan, setDibuatJabatan] = useState('');
  const [mengetahuiNama, setMengetahuiNama] = useState('');
  const [mengetahuiJabatan, setMengetahuiJabatan] = useState('');
  const [alasanHapus, setAlasanHapus] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmHapusOpen, setConfirmHapusOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setDeleteError(null);
    setConfirmHapusOpen(false);
    setAlasanHapus('');
    setCatatan(initialCatatan ?? '');
    setDibuatNama(initialPenandatangan?.dibuat_oleh?.nama ?? '');
    setDibuatJabatan(
      initialPenandatangan?.dibuat_oleh?.jabatan ?? 'Admin HRD/SDM',
    );
    setMengetahuiNama(initialPenandatangan?.mengetahui?.nama ?? '');
    setMengetahuiJabatan(
      initialPenandatangan?.mengetahui?.jabatan ?? 'Pejabat SDM',
    );
  }, [open, initialCatatan, initialPenandatangan, mode]);

  useEffect(() => {
    if (!open || submitting || deleting || confirmHapusOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, deleting, confirmHapusOpen, onClose]);

  if (!open) return null;

  async function handleTutup(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setErrorMsg(null);

    const res = await rpcAdmTutupRekap({
      token,
      periode,
      catatan: catatan.trim() || null,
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

    showToast(`Rekap ${labelPeriode} berhasil ditutup dan dikunci.`, 'ok');
    onSuccess();
  }

  async function handleEdit(e: FormEvent) {
    e.preventDefault();
    if (!token || !rekapId) return;
    setSubmitting(true);
    setErrorMsg(null);

    const penandatangan: PenandatanganLaporan = {
      dibuat_oleh: {
        nama: dibuatNama.trim(),
        jabatan: dibuatJabatan.trim() || 'Admin HRD/SDM',
      },
      mengetahui: {
        nama: mengetahuiNama.trim(),
        jabatan: mengetahuiJabatan.trim() || 'Pejabat SDM',
      },
    };

    const res = await rpcAdmEditRekap({
      token,
      rekapId,
      catatan: catatan.trim(),
      penandatangan,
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

    showToast(`Perubahan rekap ${labelPeriode} tersimpan.`, 'ok');
    onSuccess();
  }

  function handleRequestHapus() {
    setDeleteError(null);
    if (!alasanHapus.trim()) {
      setDeleteError('Alasan wajib diisi sebelum menghapus rekap.');
      return;
    }
    setConfirmHapusOpen(true);
  }

  async function handleConfirmHapus() {
    if (!token || !rekapId) return;
    setDeleting(true);
    setDeleteError(null);

    const res = await rpcAdmHapusRekap({
      token,
      rekapId,
      alasan: alasanHapus.trim(),
    });
    setDeleting(false);

    if (!res.ok) {
      setConfirmHapusOpen(false);
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      setDeleteError(res.pesan);
      return;
    }

    if (!res.data.ok) {
      setConfirmHapusOpen(false);
      setDeleteError(res.data.pesan);
      return;
    }

    setConfirmHapusOpen(false);
    showToast(
      `Rekap ${labelPeriode} dihapus (kunci bulan dibuka kembali).`,
      'ok',
    );
    onSuccess();
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/50 p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rekap-modal-title"
        onClick={(e) => {
          if (!submitting && !deleting && e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div className="bg-surface border-t sm:border border-line rounded-t-lg sm:rounded-lg w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {mode === 'tutup' ? (
                <Lock className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              ) : null}
              <h2
                id="rekap-modal-title"
                className="text-base font-bold text-ink truncate"
              >
                {mode === 'tutup'
                  ? `Tutup rekap ${labelPeriode}?`
                  : `Edit Rekap ${labelPeriode}`}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting || deleting}
              aria-label="Tutup"
              className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-canvas disabled:opacity-50"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-y-auto p-5 space-y-5">
            {mode === 'tutup' ? (
              <form onSubmit={handleTutup} className="space-y-4">
                <div className="rounded-md border border-badge-warn-border bg-badge-warn-bg px-4 py-3 text-sm text-badge-warn-text space-y-1.5">
                  <p className="font-semibold num-tabular">
                    {jumlahKaryawan} karyawan - {jumlahHariKerja} hari kerja
                  </p>
                  <p className="leading-relaxed">
                    Setelah ditutup, absen dan hari libur bulan ini tidak bisa
                    diubah oleh siapa pun.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="rekap-catatan-tutup"
                    className="block text-sm font-semibold text-ink mb-1.5"
                  >
                    Catatan (opsional)
                  </label>
                  <textarea
                    id="rekap-catatan-tutup"
                    rows={3}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Contoh: Rekap telah diverifikasi bersama bagian terkait."
                    className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  />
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
                    ) : (
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    )}
                    Ya, tutup rekap
                  </button>
                </div>
              </form>
            ) : (
              <>
                <form onSubmit={handleEdit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="rekap-catatan-edit"
                      className="block text-sm font-semibold text-ink mb-1.5"
                    >
                      Catatan
                    </label>
                    <textarea
                      id="rekap-catatan-edit"
                      rows={2}
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Kosongkan bila tidak ada catatan"
                      className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-ink">Dibuat oleh</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="rekap-dibuat-nama"
                          className="block text-xs font-medium text-muted mb-1"
                        >
                          Nama
                        </label>
                        <input
                          id="rekap-dibuat-nama"
                          type="text"
                          value={dibuatNama}
                          onChange={(e) => setDibuatNama(e.target.value)}
                          placeholder="Nama penandatangan"
                          className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="rekap-dibuat-jabatan"
                          className="block text-xs font-medium text-muted mb-1"
                        >
                          Jabatan
                        </label>
                        <input
                          id="rekap-dibuat-jabatan"
                          type="text"
                          value={dibuatJabatan}
                          onChange={(e) => setDibuatJabatan(e.target.value)}
                          placeholder="Admin HRD/SDM"
                          className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-ink">Mengetahui</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="rekap-mengetahui-nama"
                          className="block text-xs font-medium text-muted mb-1"
                        >
                          Nama
                        </label>
                        <input
                          id="rekap-mengetahui-nama"
                          type="text"
                          value={mengetahuiNama}
                          onChange={(e) => setMengetahuiNama(e.target.value)}
                          placeholder="Nama pejabat SDM"
                          className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="rekap-mengetahui-jabatan"
                          className="block text-xs font-medium text-muted mb-1"
                        >
                          Jabatan
                        </label>
                        <input
                          id="rekap-mengetahui-jabatan"
                          type="text"
                          value={mengetahuiJabatan}
                          onChange={(e) => setMengetahuiJabatan(e.target.value)}
                          placeholder="Pejabat SDM"
                          className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                        />
                      </div>
                    </div>
                  </div>

                  {errorMsg ? (
                    <div className="rounded-md border border-badge-danger-border bg-badge-danger-bg px-3.5 py-2.5 text-sm text-badge-danger-text flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  ) : null}

                  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      className="btn-secondary w-full sm:w-auto"
                      disabled={submitting || deleting}
                      onClick={onClose}
                    >
                      Kembali
                    </button>
                    <button
                      type="submit"
                      className="btn-primary w-full sm:w-auto"
                      disabled={submitting || deleting}
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : null}
                      Simpan
                    </button>
                  </div>
                </form>

                {/* Bagian bawah khusus Hapus Rekap (Wireframe V21) */}
                <div className="border-t border-line pt-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-badge-danger-text">
                      Hapus rekap ini (membuka kunci bulan)
                    </h3>
                    <p className="text-xs text-muted mt-0.5">
                      Rekap akan ditandai DIHAPUS (soft-delete) dan absen/hari
                      libur bulan ini dapat diubah kembali.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="rekap-alasan-hapus"
                      className="block text-sm font-semibold text-ink mb-1.5"
                    >
                      Alasan (wajib)
                    </label>
                    <input
                      id="rekap-alasan-hapus"
                      type="text"
                      value={alasanHapus}
                      onChange={(e) => {
                        setAlasanHapus(e.target.value);
                        if (deleteError) setDeleteError(null);
                      }}
                      placeholder="Contoh: Ada koreksi presensi yang belum masuk"
                      className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-badge-danger-text/25 focus:border-badge-danger-text"
                    />
                  </div>

                  {deleteError ? (
                    <div className="rounded-md border border-badge-danger-border bg-badge-danger-bg px-3.5 py-2.5 text-sm text-badge-danger-text flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{deleteError}</span>
                    </div>
                  ) : null}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={submitting || deleting}
                      onClick={handleRequestHapus}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-md border border-badge-danger-border bg-badge-danger-bg text-badge-danger-text text-sm font-semibold hover:opacity-90 disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      Hapus Rekap
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmHapusOpen}
        title={`Hapus rekap ${labelPeriode}?`}
        description={`Kunci bulan ini akan dibuka kembali dan data rekap ditandai DIHAPUS dalam log audit. Alasan: "${alasanHapus.trim()}"`}
        confirmLabel="Ya, hapus rekap"
        variant="danger"
        loading={deleting}
        onCancel={() => setConfirmHapusOpen(false)}
        onConfirm={() => void handleConfirmHapus()}
      />
    </>
  );
}
