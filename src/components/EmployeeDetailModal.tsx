import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  Pencil,
  Smartphone,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import {
  rpcAdmResetPin,
  rpcAdmRiwayatResetHp,
  rpcAdmUbahStatusKaryawan,
  type AdminKaryawanItem,
  type PinAwalItem,
  type RiwayatResetHpItem,
} from '../lib/supabase';
import { formatDdMmYyyy, getIsoDateWib } from '../lib/waktu';
import { useHoldAdminModal } from './AdminLayout';
import { ConfirmModal } from './ConfirmModal';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { ResetHpModal } from './ResetHpModal';
import { useToast } from './Toast';

interface EmployeeDetailModalProps {
  open: boolean;
  karyawan: AdminKaryawanItem | null;
  onClose: () => void;
  onEdit: (item: AdminKaryawanItem) => void;
  onResetPinSuccess: (item: PinAwalItem) => void;
  onListChanged: (updated?: AdminKaryawanItem | null) => void;
}

function formatWibTimestamp(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(d)
    .replace(/\./g, ':');
}

function formatJamMenitWib(iso: string | null): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(d)
    .replace(/\./g, ':');
}

/**
 * V18 - Detail Karyawan (Wireframe V18 + V19 + V26).
 * Tampil lembar penuh di HP, modal tengah di desktop.
 */
export function EmployeeDetailModal({
  open,
  karyawan,
  onClose,
  onEdit,
  onResetPinSuccess,
  onListChanged,
}: EmployeeDetailModalProps) {
  const { showToast } = useToast();
  const { token, profil, handleRpcAuthError } = useAuth();
  useHoldPwaUpdate(open);
  useHoldAdminModal(open);

  const hariIniIso = useMemo(() => getIsoDateWib(Date.now()), []);

  const [riwayatHp, setRiwayatHp] = useState<RiwayatResetHpItem[]>([]);
  const [loadingRiwayat, setLoadingRiwayat] = useState(false);

  const [resetHpOpen, setResetHpOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    null | 'RESET_PIN' | 'NONAKTIF' | 'AKTIFKAN' | 'HAPUS'
  >(null);
  const [tanggalNonaktif, setTanggalNonaktif] = useState(hariIniIso);
  const [actionLoading, setActionLoading] = useState(false);

  const isSelf = Boolean(
    karyawan && profil && karyawan.id_karyawan === profil.id_karyawan,
  );

  const fetchRiwayatHp = useCallback(async () => {
    if (!open || !karyawan || !token || karyawan.peran === 'ADMIN') {
      setRiwayatHp([]);
      return;
    }
    setLoadingRiwayat(true);
    const res = await rpcAdmRiwayatResetHp({
      token,
      karyawanId: karyawan.id,
      limit: 30,
    });
    setLoadingRiwayat(false);
    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH') {
        handleRpcAuthError(res.kode);
      }
      return;
    }
    setRiwayatHp(res.data.daftar);
  }, [open, karyawan, token, handleRpcAuthError]);

  useEffect(() => {
    if (open) {
      setTanggalNonaktif(hariIniIso);
      setConfirmAction(null);
      setResetHpOpen(false);
      void fetchRiwayatHp();
    }
  }, [open, hariIniIso, fetchRiwayatHp]);

  useEffect(() => {
    if (!open || resetHpOpen || confirmAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, resetHpOpen, confirmAction, onClose]);

  if (!open || !karyawan) return null;

  async function runConfirmedAction() {
    if (!token || !karyawan || !confirmAction) return;
    setActionLoading(true);

    if (confirmAction === 'RESET_PIN') {
      const res = await rpcAdmResetPin(token, karyawan.id);
      setActionLoading(false);
      setConfirmAction(null);

      if (!res.ok) {
        if (res.kode === 'SESI_TIDAK_SAH') handleRpcAuthError(res.kode);
        else showToast(res.pesan, 'error');
        return;
      }
      if (!res.data.ok) {
        showToast(res.data.pesan, 'error');
        return;
      }

      onListChanged(null);
      onResetPinSuccess({
        id_karyawan: res.data.id_karyawan,
        nama: res.data.nama,
        bagian: karyawan.bagian,
        pin_awal: res.data.pin_awal,
      });
      return;
    }

    const statusBaru =
      confirmAction === 'NONAKTIF'
        ? 'NONAKTIF'
        : confirmAction === 'AKTIFKAN'
          ? 'AKTIF'
          : 'DIHAPUS';

    const res = await rpcAdmUbahStatusKaryawan({
      token,
      karyawanId: karyawan.id,
      statusBaru,
      tanggalNonaktif: confirmAction === 'NONAKTIF' ? tanggalNonaktif : null,
    });
    setActionLoading(false);
    setConfirmAction(null);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH') handleRpcAuthError(res.kode);
      else showToast(res.pesan, 'error');
      return;
    }
    if (!res.data.ok) {
      showToast(res.data.pesan, 'error');
      return;
    }

    if (statusBaru === 'DIHAPUS') {
      showToast('Data karyawan berhasil dihapus (soft-delete).', 'ok');
      onListChanged(null);
      onClose();
    } else if (statusBaru === 'NONAKTIF') {
      showToast('Karyawan dinonaktifkan dan sesi dicabut.', 'ok');
      onListChanged(res.data.karyawan);
    } else {
      showToast('Karyawan diaktifkan kembali.', 'ok');
      onListChanged(res.data.karyawan);
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-ink/50 sm:p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="emp-detail-title"
        onClick={(e) => {
          if (!resetHpOpen && !confirmAction && e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div className="bg-surface sm:border sm:border-line sm:rounded-lg w-full min-h-screen sm:min-h-0 sm:max-w-2xl flex flex-col">
          {/* Header */}
          <header className="px-5 py-4 border-b border-line flex items-start justify-between gap-3 sticky top-0 bg-surface z-10">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="emp-detail-title"
                  className="text-base font-bold text-ink"
                >
                  {karyawan.nama} —{' '}
                  <span className="font-mono">{karyawan.id_karyawan}</span>
                </h2>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${
                    karyawan.status === 'AKTIF'
                      ? 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border'
                      : 'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border'
                  }`}
                >
                  {karyawan.status === 'AKTIF' ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>
              <p className="text-xs text-muted mt-0.5">
                {karyawan.bagian}
                {karyawan.jabatan ? ` — ${karyawan.jabatan}` : ''} —{' '}
                {karyawan.peran === 'ADMIN' ? 'Admin' : 'Karyawan'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail"
              className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-canvas"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </header>

          {/* Isi */}
          <div className="flex-1 p-5 space-y-5 overflow-y-auto">
            {/* Ringkasan atribut (tanpa pin_hash) */}
            <section className="border border-line rounded-md divide-y divide-line text-sm bg-canvas/30">
              <div className="px-4 py-2.5 flex justify-between gap-3">
                <span className="text-muted">Aktif sejak</span>
                <span className="font-semibold text-ink num-tabular">
                  {formatDdMmYyyy(karyawan.tanggal_aktif)}
                </span>
              </div>
              {karyawan.status === 'NONAKTIF' && karyawan.tanggal_nonaktif ? (
                <div className="px-4 py-2.5 flex justify-between gap-3">
                  <span className="text-muted">Nonaktif sejak</span>
                  <span className="font-semibold text-ink num-tabular">
                    {formatDdMmYyyy(karyawan.tanggal_nonaktif)}
                  </span>
                </div>
              ) : null}
              <div className="px-4 py-2.5 flex justify-between gap-3">
                <span className="text-muted">HP terikat</span>
                <span className="font-semibold text-ink text-right">
                  {karyawan.peran === 'ADMIN'
                    ? '- (tidak diikat)'
                    : karyawan.device_terikat
                      ? `${karyawan.device_label || 'Terikat'}${
                          karyawan.device_terikat_pada
                            ? `, terikat ${formatWibTimestamp(karyawan.device_terikat_pada)}`
                            : ''
                        }`
                      : 'Belum terikat'}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-3">
                <span className="text-muted">Status login</span>
                <span
                  className={`font-semibold text-right ${
                    karyawan.terkunci_login
                      ? 'text-badge-danger-text'
                      : 'text-ink'
                  }`}
                >
                  {karyawan.terkunci_login && karyawan.terkunci_sampai
                    ? `Terkunci s.d. ${formatJamMenitWib(karyawan.terkunci_sampai)} WIB`
                    : karyawan.wajib_ganti_pin
                      ? 'Wajib ganti PIN awal'
                      : 'Normal'}
                </span>
              </div>
            </section>

            {/* Tombol aksi utama */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onEdit(karyawan)}
                className="btn-secondary w-full"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                Ubah Data
              </button>

              <button
                type="button"
                disabled={isSelf}
                title={isSelf ? 'Gunakan menu Ganti PIN untuk akun sendiri' : undefined}
                onClick={() => setConfirmAction('RESET_PIN')}
                className="btn-secondary w-full"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                Reset PIN
              </button>

              {karyawan.peran === 'KARYAWAN' ? (
                <button
                  type="button"
                  onClick={() => setResetHpOpen(true)}
                  className="btn-secondary w-full"
                >
                  <Smartphone className="w-4 h-4" aria-hidden="true" />
                  Reset HP
                </button>
              ) : null}
            </section>

            {isSelf ? (
              <p className="text-xs text-muted -mt-2">
                Akun Anda sendiri: Reset PIN, Nonaktifkan, dan Hapus
                dinonaktifkan. Gunakan menu Ganti PIN di sidebar.
              </p>
            ) : null}

            {/* Riwayat Reset HP */}
            {karyawan.peran === 'KARYAWAN' ? (
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Riwayat Reset HP
                </h3>
                {loadingRiwayat ? (
                  <div className="h-16 bg-line/60 rounded-md animate-pulse" />
                ) : riwayatHp.length === 0 ? (
                  <div className="border border-line rounded-md p-4 text-xs text-muted text-center">
                    Belum ada riwayat Reset HP.
                  </div>
                ) : (
                  <div className="border border-line rounded-md overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead className="bg-canvas border-b border-line text-muted uppercase">
                          <tr>
                            <th className="py-2 px-3">Waktu</th>
                            <th className="py-2 px-3">Admin</th>
                            <th className="py-2 px-3">HP lama</th>
                            <th className="py-2 px-3">Alasan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {riwayatHp.map((item) => (
                            <tr key={item.id}>
                              <td className="py-2 px-3 num-tabular whitespace-nowrap text-ink">
                                {item.waktu_wib}
                              </td>
                              <td className="py-2 px-3 font-mono text-ink whitespace-nowrap">
                                {item.admin_id}
                              </td>
                              <td className="py-2 px-3 text-muted">
                                {item.device_label_lama || '-'}
                              </td>
                              <td className="py-2 px-3 text-ink">
                                {item.alasan}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            ) : null}

            {/* Tindakan berisiko */}
            <section className="border-t border-line pt-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Tindakan Berisiko
              </h3>
              <div className="flex flex-col sm:flex-row gap-2.5">
                {karyawan.status === 'AKTIF' ? (
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => {
                      setTanggalNonaktif(hariIniIso);
                      setConfirmAction('NONAKTIF');
                    }}
                    className="btn-secondary flex-1 text-badge-early-text border-badge-early-border hover:bg-badge-early-bg"
                  >
                    Nonaktifkan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmAction('AKTIFKAN')}
                    className="btn-secondary flex-1 text-primary border-primary/40 hover:bg-primary-subtle/40"
                  >
                    Aktifkan Kembali
                  </button>
                )}

                <button
                  type="button"
                  disabled={isSelf}
                  onClick={() => setConfirmAction('HAPUS')}
                  className="btn-secondary flex-1 text-badge-danger-text border-badge-danger-border hover:bg-badge-danger-bg"
                >
                  Hapus (salah input)
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* V19 - Reset HP */}
      <ResetHpModal
        open={resetHpOpen}
        karyawan={karyawan}
        onClose={() => setResetHpOpen(false)}
        onSuccess={() => {
          setResetHpOpen(false);
          void fetchRiwayatHp();
          onListChanged({
            ...karyawan,
            device_terikat: false,
            device_label: null,
            device_terikat_pada: null,
          });
        }}
      />

      {/* V26 - Dialog Konfirmasi Aksi */}
      <ConfirmModal
        open={confirmAction === 'RESET_PIN'}
        title={`Reset PIN ${karyawan.nama}?`}
        description="PIN lama tidak berlaku, sesi dicabut, dan kunci percobaan 15 menit dibuka. PIN baru acak hanya tampil sekali."
        confirmLabel="Ya, reset PIN"
        variant="primary"
        loading={actionLoading}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void runConfirmedAction()}
      />

      <ConfirmModal
        open={confirmAction === 'NONAKTIF'}
        title={`Nonaktifkan ${karyawan.nama}?`}
        description="Tidak bisa login, sesi dicabut, dan hitungan Alfa berhenti setelah tanggal nonaktif."
        confirmLabel="Ya, nonaktifkan"
        variant="danger"
        loading={actionLoading}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void runConfirmedAction()}
      >
        <div>
          <label
            htmlFor="tgl-nonaktif"
            className="block text-sm font-semibold text-ink mb-1.5"
          >
            Tanggal nonaktif
          </label>
          <input
            id="tgl-nonaktif"
            type="date"
            disabled={actionLoading}
            value={tanggalNonaktif}
            onChange={(e) => setTanggalNonaktif(e.target.value)}
            className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm num-tabular focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </ConfirmModal>

      <ConfirmModal
        open={confirmAction === 'AKTIFKAN'}
        title={`Aktifkan kembali ${karyawan.nama}?`}
        description="Karyawan akan dapat login kembali dan kembali dihitung pada rekap kehadiran."
        confirmLabel="Ya, aktifkan"
        variant="primary"
        loading={actionLoading}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void runConfirmedAction()}
      />

      <ConfirmModal
        open={confirmAction === 'HAPUS'}
        title={`Hapus data ${karyawan.nama}?`}
        description="Untuk salah input. Data tetap tersimpan di database berstatus DIHAPUS dan seluruh sesi aktif dicabut."
        confirmLabel="Ya, hapus"
        variant="danger"
        loading={actionLoading}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void runConfirmedAction()}
      />
    </>
  );
}
