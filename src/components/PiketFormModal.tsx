import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, Search, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import {
  rpcAdmDaftarKaryawan,
  rpcAdmSimpanPiket,
  type AdminKaryawanItem,
} from '../lib/supabase';
import { formatTanggalPendekWib } from '../lib/waktu';
import { useHoldAdminModal } from './AdminLayout';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { useToast } from './Toast';

interface PiketFormModalProps {
  open: boolean;
  initialTanggal?: string;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Modal Tambah / Atur Petugas Piket Hari Libur atau Hari Minggu.
 */
export function PiketFormModal({
  open,
  initialTanggal = '',
  onClose,
  onSaved,
}: PiketFormModalProps) {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();
  useHoldPwaUpdate(open);
  useHoldAdminModal(open);

  const [tanggal, setTanggal] = useState('');
  const [jadwalMasuk, setJadwalMasuk] = useState('06:30');
  const [jadwalPulang, setJadwalPulang] = useState('15:00');
  const [keterangan, setKeterangan] = useState('');
  const [search, setSearch] = useState('');
  const [karyawanList, setKaryawanList] = useState<AdminKaryawanItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loadingKaryawan, setLoadingKaryawan] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTanggal(initialTanggal);
    setJadwalMasuk('06:30');
    setJadwalPulang('15:00');
    setKeterangan('');
    setSearch('');
    setSelectedIds([]);
    setErrorMsg(null);

    if (!token) return;
    let active = true;
    setLoadingKaryawan(true);
    void rpcAdmDaftarKaryawan({ token, status: 'AKTIF' }).then((res) => {
      if (!active) return;
      setLoadingKaryawan(false);
      if (!res.ok) {
        if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
          handleRpcAuthError(res.kode);
          return;
        }
        setErrorMsg(res.pesan);
        return;
      }
      setKaryawanList(res.data.daftar.filter((k) => k.peran === 'KARYAWAN'));
    });

    return () => {
      active = false;
    };
  }, [open, initialTanggal, token, handleRpcAuthError]);

  useEffect(() => {
    if (!open || submitting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  const filteredKaryawan = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return karyawanList;
    return karyawanList.filter(
      (k) =>
        k.nama.toLowerCase().includes(q) ||
        k.id_karyawan.toLowerCase().includes(q) ||
        k.bagian.toLowerCase().includes(q),
    );
  }, [karyawanList, search]);

  if (!open) return null;

  function toggleKaryawan(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setErrorMsg(null);

    if (!tanggal) {
      setErrorMsg('Tanggal piket (hari libur atau Minggu) wajib dipilih.');
      return;
    }
    if (selectedIds.length === 0) {
      setErrorMsg('Pilih minimal satu karyawan yang bertugas piket.');
      return;
    }
    if (!jadwalMasuk || !jadwalPulang || jadwalMasuk >= jadwalPulang) {
      setErrorMsg('Jam pulang piket harus lebih akhir dari jam masuk.');
      return;
    }

    setSubmitting(true);
    const res = await rpcAdmSimpanPiket({
      token,
      tanggal,
      karyawanIds: selectedIds,
      jadwalMasuk,
      jadwalPulang,
      keterangan: keterangan.trim() || null,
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

    showToast(
      `Jadwal piket ${res.data.jumlah} karyawan berhasil disimpan.`,
      'ok',
    );
    onSaved();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="piket-modal-title"
      onClick={(e) => {
        if (!submitting && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface border-t sm:border border-line rounded-t-lg sm:rounded-lg w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="piket-modal-title" className="text-base font-bold text-ink">
              Atur Petugas Piket Hari Libur
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Pilih tanggal libur atau Minggu, jam shift, dan pekerja piket.
            </p>
          </div>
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

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          <div>
            <label
              htmlFor="piket-tanggal"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Tanggal Libur / Minggu
            </label>
            <input
              id="piket-tanggal"
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
            {tanggal ? (
              <p className="text-xs text-muted mt-1">
                {formatTanggalPendekWib(tanggal)}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="piket-masuk"
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                Jam Masuk
              </label>
              <input
                id="piket-masuk"
                type="time"
                required
                value={jadwalMasuk}
                onChange={(e) => setJadwalMasuk(e.target.value)}
                className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              />
            </div>
            <div>
              <label
                htmlFor="piket-pulang"
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                Jam Pulang
              </label>
              <input
                id="piket-pulang"
                type="time"
                required
                value={jadwalPulang}
                onChange={(e) => setJadwalPulang(e.target.value)}
                className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="piket-keterangan"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Keterangan Piket (opsional)
            </label>
            <input
              id="piket-keterangan"
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Contoh: Piket Giling / Piket Kantor"
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="piket-cari"
                className="text-sm font-semibold text-ink"
              >
                Pilih Karyawan Piket ({selectedIds.length} dipilih)
              </label>
              {selectedIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-xs font-semibold text-muted hover:text-primary"
                >
                  Kosongkan
                </button>
              ) : null}
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="piket-cari"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, ID, atau bagian..."
                className="w-full min-h-[42px] rounded-md border border-line bg-surface pl-9 pr-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              />
            </div>

            <div className="border border-line rounded-md max-h-56 overflow-y-auto divide-y divide-line bg-canvas/30">
              {loadingKaryawan ? (
                <div className="p-4 text-center text-xs text-muted flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Memuat daftar karyawan aktif...
                </div>
              ) : filteredKaryawan.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted">
                  Tidak ada karyawan aktif yang cocok.
                </p>
              ) : (
                filteredKaryawan.map((k) => {
                  const checked = selectedIds.includes(k.id);
                  return (
                    <label
                      key={k.id}
                      className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                        checked ? 'bg-primary-subtle/60' : 'hover:bg-canvas'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleKaryawan(k.id)}
                        className="h-4 w-4 rounded border-line text-primary focus:ring-primary/30 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink truncate">
                          {k.nama}
                        </p>
                        <p className="text-xs text-muted truncate">
                          <span className="font-mono">{k.id_karyawan}</span>{' '}
                          &middot; {k.bagian}
                        </p>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {errorMsg ? (
            <div className="rounded-md border border-badge-danger-border bg-badge-danger-bg px-3.5 py-2.5 text-sm text-badge-danger-text flex items-start gap-2">
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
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
              Simpan Piket
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
