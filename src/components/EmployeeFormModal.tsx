import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import {
  rpcAdmSimpanKaryawan,
  type AdminKaryawanItem,
  type PeranPengguna,
} from '../lib/supabase';
import { getIsoDateWib } from '../lib/waktu';
import { useHoldAdminModal } from './AdminLayout';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { useToast } from './Toast';

interface EmployeeFormModalProps {
  open: boolean;
  editItem: AdminKaryawanItem | null;
  daftarBagian: string[];
  onClose: () => void;
  onSaved: (result: {
    baru: boolean;
    karyawan: AdminKaryawanItem;
    pinAwal?: string;
  }) => void;
}

/**
 * V15 - Tambah / Ubah Karyawan (Wireframe V15).
 * Tampil lembar penuh di HP, modal tengah di desktop.
 */
export function EmployeeFormModal({
  open,
  editItem,
  daftarBagian,
  onClose,
  onSaved,
}: EmployeeFormModalProps) {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();
  useHoldPwaUpdate(open);
  useHoldAdminModal(open);

  const hariIniIso = useMemo(() => getIsoDateWib(Date.now()), []);

  const [idKaryawan, setIdKaryawan] = useState('');
  const [nama, setNama] = useState('');
  const [bagian, setBagian] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [peran, setPeran] = useState<PeranPengguna>('KARYAWAN');
  const [tanggalAktif, setTanggalAktif] = useState(hariIniIso);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editItem) {
      setIdKaryawan(editItem.id_karyawan);
      setNama(editItem.nama);
      setBagian(editItem.bagian);
      setJabatan(editItem.jabatan ?? '');
      setPeran(editItem.peran);
      setTanggalAktif(editItem.tanggal_aktif || hariIniIso);
    } else {
      setIdKaryawan('');
      setNama('');
      setBagian('');
      setJabatan('');
      setPeran('KARYAWAN');
      setTanggalAktif(hariIniIso);
    }
  }, [open, editItem, hariIniIso]);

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

    const cleanId = idKaryawan.trim().toUpperCase();
    const cleanNama = nama.trim();
    const cleanBagian = bagian.trim();

    if (!cleanId) {
      setErrorMsg('ID Karyawan wajib diisi.');
      return;
    }
    if (!cleanNama) {
      setErrorMsg('Nama karyawan wajib diisi.');
      return;
    }
    if (!cleanBagian) {
      setErrorMsg('Bagian wajib diisi.');
      return;
    }

    setSubmitting(true);
    const res = await rpcAdmSimpanKaryawan({
      token,
      id: editItem?.id ?? null,
      idKaryawan: cleanId,
      nama: cleanNama,
      bagian: cleanBagian,
      jabatan: jabatan.trim() || null,
      peran,
      tanggalAktif: tanggalAktif || null,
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

    if (res.data.baru) {
      onSaved({
        baru: true,
        karyawan: res.data.karyawan,
        pinAwal: res.data.pin_awal,
      });
    } else {
      showToast('Data karyawan berhasil diperbarui.', 'ok');
      onSaved({ baru: false, karyawan: res.data.karyawan });
    }
  }

  return (
    <div
      className="fixed inset-0 z-[55] flex items-stretch sm:items-center justify-center bg-ink/50 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="emp-form-title"
      onClick={(e) => {
        if (!submitting && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface sm:border sm:border-line sm:rounded-lg w-full min-h-screen sm:min-h-0 sm:max-w-lg flex flex-col">
        <header className="px-5 py-4 border-b border-line flex items-center justify-between gap-3 sticky top-0 bg-surface z-10">
          <h2 id="emp-form-title" className="text-base font-bold text-ink">
            {editItem ? 'Ubah Data Karyawan' : 'Tambah Karyawan'}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal"
            className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-canvas disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 p-5 space-y-4 flex flex-col"
          noValidate
        >
          <div className="space-y-4">
            <div>
              <label
                htmlFor="emp-id"
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                ID Karyawan
              </label>
              <input
                id="emp-id"
                type="text"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                maxLength={40}
                disabled={submitting}
                value={idKaryawan}
                placeholder="PGL-0151"
                onChange={(e) => setIdKaryawan(e.target.value.toUpperCase())}
                className="min-h-[44px] w-full px-3.5 rounded-md border border-line bg-surface text-ink font-mono uppercase focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas"
              />
            </div>

            <div>
              <label
                htmlFor="emp-nama"
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                Nama
              </label>
              <input
                id="emp-nama"
                type="text"
                disabled={submitting}
                value={nama}
                placeholder="Nama lengkap karyawan"
                onChange={(e) => setNama(e.target.value)}
                className="min-h-[44px] w-full px-3.5 rounded-md border border-line bg-surface text-ink focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas"
              />
            </div>

            <div>
              <label
                htmlFor="emp-bagian"
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                Bagian
              </label>
              <input
                id="emp-bagian"
                type="text"
                list="daftar-bagian-opsi"
                disabled={submitting}
                value={bagian}
                placeholder="Contoh: Pabrikasi, Teknik, Tanaman"
                onChange={(e) => setBagian(e.target.value)}
                className="min-h-[44px] w-full px-3.5 rounded-md border border-line bg-surface text-ink focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas"
              />
              <datalist id="daftar-bagian-opsi">
                {daftarBagian.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="emp-jabatan"
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                Jabatan <span className="font-normal text-muted">(opsional)</span>
              </label>
              <input
                id="emp-jabatan"
                type="text"
                disabled={submitting}
                value={jabatan}
                placeholder="Contoh: Operator"
                onChange={(e) => setJabatan(e.target.value)}
                className="min-h-[44px] w-full px-3.5 rounded-md border border-line bg-surface text-ink focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="emp-peran"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  Peran
                </label>
                <select
                  id="emp-peran"
                  disabled={submitting}
                  value={peran}
                  onChange={(e) => setPeran(e.target.value as PeranPengguna)}
                  className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm font-semibold focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas"
                >
                  <option value="KARYAWAN">Karyawan</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="emp-tgl"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  Tanggal aktif
                </label>
                <input
                  id="emp-tgl"
                  type="date"
                  disabled={submitting}
                  value={tanggalAktif}
                  onChange={(e) => setTanggalAktif(e.target.value)}
                  className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm num-tabular focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas"
                />
              </div>
            </div>

            {peran === 'ADMIN' ? (
              <p className="text-xs text-muted p-3 rounded-md border border-line bg-canvas/60">
                Akun Admin tidak terikat perangkat HP. Admin yang juga wajib
                absen memakai ID Karyawan terpisah.
              </p>
            ) : null}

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
          </div>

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
              className="btn-primary w-full sm:w-auto"
            >
              {submitting ? (
                <>
                  <Loader2
                    className="w-4 h-4 animate-spin"
                    aria-hidden="true"
                  />
                  Menyimpan...
                </>
              ) : (
                'Simpan'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
