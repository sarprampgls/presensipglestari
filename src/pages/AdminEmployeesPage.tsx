import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { EmployeeDetailModal } from '../components/EmployeeDetailModal';
import { EmployeeFormModal } from '../components/EmployeeFormModal';
import { EmployeeImportModal } from '../components/EmployeeImportModal';
import {
  OneTimePinModal,
  type OneTimePinData,
} from '../components/OneTimePinModal';
import { useToast } from '../components/Toast';
import { useAuth } from '../lib/auth';
import { unduhTemplatImporKaryawan } from '../lib/excel';
import {
  rpcAdmDaftarKaryawan,
  type AdminKaryawanItem,
} from '../lib/supabase';

/**
 * V14 - Daftar Karyawan (PRD 5.2 A3 & Wireframe V14).
 */
export function AdminEmployeesPage() {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();

  const [cariInput, setCariInput] = useState('');
  const [cari, setCari] = useState('');
  const [bagian, setBagian] = useState('');
  const [status, setStatus] = useState<'AKTIF' | 'NONAKTIF' | 'SEMUA'>('AKTIF');
  const [daftarBagian, setDaftarBagian] = useState<string[]>([]);
  const [rows, setRows] = useState<AdminKaryawanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadingTpl, setDownloadingTpl] = useState(false);

  // State modal V15–V18
  const [formOpen, setFormOpen] = useState(false);
  const [editItem, setEditItem] = useState<AdminKaryawanItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<AdminKaryawanItem | null>(null);
  const [pinModalData, setPinModalData] = useState<OneTimePinData | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setCari(cariInput.trim()), 250);
    return () => window.clearTimeout(id);
  }, [cariInput]);

  const fetchList = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErrorMsg(null);
    const res = await rpcAdmDaftarKaryawan({ token, cari, bagian, status });
    setLoading(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      setErrorMsg(res.pesan);
      return;
    }

    setRows(res.data.daftar);
    setDaftarBagian(res.data.daftar_bagian);
    setDetailItem((prev) => {
      if (!prev) return null;
      const fresh = res.data.daftar.find((d) => d.id === prev.id);
      return fresh ?? prev;
    });
  }, [token, cari, bagian, status, handleRpcAuthError]);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  async function handleUnduhTemplat() {
    setDownloadingTpl(true);
    try {
      await unduhTemplatImporKaryawan();
      showToast('Templat impor Excel berhasil diunduh.', 'ok');
    } catch {
      showToast('Gagal mengunduh templat Excel.', 'error');
    } finally {
      setDownloadingTpl(false);
    }
  }

  const hasFilter = Boolean(cariInput) || Boolean(bagian) || status !== 'AKTIF';

  function resetFilters() {
    setCariInput('');
    setCari('');
    setBagian('');
    setStatus('AKTIF');
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-ink">Karyawan</h1>
          <p className="text-xs text-muted mt-0.5 num-tabular">
            {rows.length} data ditampilkan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloadingTpl}
            onClick={() => void handleUnduhTemplat()}
            className="btn-secondary flex-1 sm:flex-none"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Unduh Templat</span>
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="btn-secondary flex-1 sm:flex-none"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>Impor Excel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditItem(null);
              setFormOpen(true);
            }}
            className="btn-primary w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah</span>
          </button>
        </div>
      </header>

      {/* Filter bar */}
      <section className="card-industrial p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5 relative">
          <label htmlFor="kar-cari" className="sr-only">
            Cari nama atau ID karyawan
          </label>
          <Search
            className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="kar-cari"
            type="text"
            value={cariInput}
            onChange={(e) => setCariInput(e.target.value)}
            placeholder="Cari nama / ID..."
            className="min-h-[44px] w-full pl-9 pr-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            aria-label="Filter Bagian"
            value={bagian}
            onChange={(e) => setBagian(e.target.value)}
            className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="">Bagian: Semua</option>
            {daftarBagian.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            aria-label="Filter Status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as 'AKTIF' | 'NONAKTIF' | 'SEMUA')
            }
            className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="AKTIF">Status: Aktif</option>
            <option value="NONAKTIF">Status: Nonaktif</option>
            <option value="SEMUA">Status: Semua</option>
          </select>
        </div>

        <div className="sm:col-span-1 flex items-center justify-end">
          {hasFilter ? (
            <button
              type="button"
              onClick={resetFilters}
              aria-label="Hapus saringan"
              title="Hapus saringan"
              className="btn-secondary w-full sm:w-auto px-3"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span className="sm:hidden">Reset</span>
            </button>
          ) : null}
        </div>
      </section>

      {errorMsg ? (
        <div
          role="alert"
          className="card-industrial p-4 border-badge-danger-border flex items-start gap-2.5 text-sm text-badge-danger-text"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Tabel Desktop (>= 768px) */}
      <section className="card-industrial hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-canvas/60 text-xs font-bold uppercase tracking-wider text-muted">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-3">Nama</th>
                <th className="py-3 px-3">Bagian</th>
                <th className="py-3 px-3">Peran</th>
                <th className="py-3 px-3">HP terikat</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="p-4">
                      <div className="h-5 bg-line/70 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-muted">
                    <p>
                      {hasFilter
                        ? 'Tidak ada data untuk saringan ini.'
                        : 'Belum ada karyawan.'}
                    </p>
                    <div className="mt-3 flex justify-center gap-2">
                      {hasFilter ? (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="btn-secondary"
                        >
                          Hapus saringan
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setImportOpen(true)}
                          className="btn-secondary"
                        >
                          <FileSpreadsheet
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                          Impor Excel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-canvas/40 cursor-pointer"
                    onClick={() => setDetailItem(row)}
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-ink whitespace-nowrap">
                      {row.id_karyawan}
                    </td>
                    <td className="py-3 px-3 font-semibold text-ink">
                      {row.nama}
                    </td>
                    <td className="py-3 px-3 text-muted">
                      {row.bagian}
                      {row.jabatan ? ` · ${row.jabatan}` : ''}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${
                          row.peran === 'ADMIN'
                            ? 'bg-primary-subtle text-primary border-badge-ok-border'
                            : 'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border'
                        }`}
                      >
                        {row.peran === 'ADMIN' ? 'Admin' : 'Karyawan'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-muted text-xs">
                      {row.peran === 'ADMIN'
                        ? '- (tidak diikat)'
                        : row.device_terikat
                          ? row.device_label || 'Terikat'
                          : 'Belum terikat'}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${
                            row.status === 'AKTIF'
                              ? 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border'
                              : 'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border'
                          }`}
                        >
                          {row.status === 'AKTIF' ? 'Aktif' : 'Nonaktif'}
                        </span>
                        {row.terkunci_login ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-semibold bg-badge-danger-bg text-badge-danger-text border-badge-danger-border">
                            Terkunci
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailItem(row);
                        }}
                        className="inline-flex items-center min-h-[36px] px-3 rounded-md border border-line bg-surface text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Kartu Responsif HP (< 768px) */}
      <section className="md:hidden space-y-2.5">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="card-industrial p-4 h-24 animate-pulse bg-surface"
            />
          ))
        ) : rows.length === 0 ? (
          <div className="card-industrial p-6 text-center text-sm text-muted space-y-3">
            <p>
              {hasFilter
                ? 'Tidak ada data untuk saringan ini.'
                : 'Belum ada karyawan.'}
            </p>
            {hasFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="btn-secondary w-full"
              >
                Hapus saringan
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="btn-secondary w-full"
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                Impor Excel
              </button>
            )}
          </div>
        ) : (
          rows.map((row) => (
            <article key={row.id} className="card-industrial p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink truncate">
                    {row.nama}
                  </p>
                  <p className="text-xs text-muted">
                    <span className="font-mono">{row.id_karyawan}</span> ·{' '}
                    {row.bagian}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold shrink-0 ${
                    row.status === 'AKTIF'
                      ? 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border'
                      : 'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border'
                  }`}
                >
                  {row.status === 'AKTIF' ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                <span className="font-semibold text-ink">
                  {row.peran === 'ADMIN' ? 'Admin' : 'Karyawan'}
                </span>
                <span>·</span>
                <span>
                  {row.peran === 'ADMIN'
                    ? 'Tidak diikat HP'
                    : row.device_terikat
                      ? row.device_label || 'HP terikat'
                      : 'Belum terikat'}
                </span>
                {row.terkunci_login ? (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-semibold bg-badge-danger-bg text-badge-danger-text border-badge-danger-border">
                    Terkunci
                  </span>
                ) : null}
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setDetailItem(row)}
                  className="btn-secondary w-full"
                >
                  Detail
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* V15 - Tambah / Ubah */}
      <EmployeeFormModal
        open={formOpen}
        editItem={editItem}
        daftarBagian={daftarBagian}
        onClose={() => setFormOpen(false)}
        onSaved={(result) => {
          setFormOpen(false);
          if (result.baru && result.pinAwal) {
            setPinModalData({
              mode: 'single',
              title: 'Karyawan Baru Ditambahkan',
              item: {
                id_karyawan: result.karyawan.id_karyawan,
                nama: result.karyawan.nama,
                bagian: result.karyawan.bagian,
                pin_awal: result.pinAwal,
              },
            });
          } else if (detailItem && detailItem.id === result.karyawan.id) {
            setDetailItem(result.karyawan);
          }
          void fetchList();
        }}
      />

      {/* V16 - Impor Excel */}
      <EmployeeImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={({ pinItems, jmlBaru, jmlSudahAda }) => {
          setImportOpen(false);
          void fetchList();
          if (pinItems.length > 0) {
            setPinModalData({ mode: 'bulk', items: pinItems });
          } else {
            showToast(
              `Impor selesai (${jmlBaru} baru, ${jmlSudahAda} diperbarui tanpa ubah PIN).`,
              'ok',
            );
          }
        }}
      />

      {/* V18 - Detail Karyawan */}
      <EmployeeDetailModal
        open={Boolean(detailItem)}
        karyawan={detailItem}
        onClose={() => setDetailItem(null)}
        onEdit={(item) => {
          setEditItem(item);
          setFormOpen(true);
        }}
        onResetPinSuccess={(pinItem) => {
          setPinModalData({
            mode: 'single',
            title: 'PIN Berhasil Direset',
            item: pinItem,
          });
        }}
        onListChanged={(updated) => {
          if (updated) {
            setDetailItem(updated);
          }
          void fetchList();
        }}
      />

      {/* V17 - PIN Sekali Tampil */}
      <OneTimePinModal
        open={Boolean(pinModalData)}
        data={pinModalData}
        onClose={() => setPinModalData(null)}
      />
    </div>
  );
}
