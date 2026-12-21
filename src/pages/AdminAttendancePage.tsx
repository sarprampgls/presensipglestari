import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Lock,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { AnomalyBadgePopover } from '../components/AnomalyBadgePopover';
import {
  PresensiBatalModal,
  type BatalTarget,
} from '../components/PresensiBatalModal';
import {
  PresensiKoreksiModal,
  type KoreksiTarget,
} from '../components/PresensiKoreksiModal';
import { useAuth } from '../lib/auth';
import {
  rpcAdmDaftarKaryawan,
  rpcAdmDaftarPresensi,
  type AdminPresensiRow,
} from '../lib/supabase';
import { formatDdMmYyyy, getIsoDateWib } from '../lib/waktu';

const PAGE_SIZE = 50;

/**
 * V11 - Kehadiran (PRD 5.2 A2 & Wireframe V11).
 */
export function AdminAttendancePage() {
  const { token, handleRpcAuthError } = useAuth();
  const hariIniIso = useMemo(() => getIsoDateWib(Date.now()), []);

  const [tglAwal, setTglAwal] = useState(hariIniIso);
  const [tglAkhir, setTglAkhir] = useState(hariIniIso);
  const [cariInput, setCariInput] = useState('');
  const [cari, setCari] = useState('');
  const [bagian, setBagian] = useState('');
  const [tipe, setTipe] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [daftarBagian, setDaftarBagian] = useState<string[]>([]);

  const [rows, setRows] = useState<AdminPresensiRow[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [koreksiTarget, setKoreksiTarget] = useState<KoreksiTarget | null>(
    null,
  );
  const [batalTarget, setBatalTarget] = useState<BatalTarget | null>(null);

  // Debounce pencarian nama/ID
  useEffect(() => {
    const id = window.setTimeout(() => setCari(cariInput.trim()), 300);
    return () => window.clearTimeout(id);
  }, [cariInput]);

  // Muat daftar bagian untuk filter
  useEffect(() => {
    if (!token) return;
    let active = true;
    void rpcAdmDaftarKaryawan({ token, status: 'SEMUA' }).then((res) => {
      if (!active || !res.ok) return;
      setDaftarBagian(res.data.daftar_bagian);
    });
    return () => {
      active = false;
    };
  }, [token]);

  const fetchPresensi = useCallback(
    async (offset: number, append: boolean) => {
      if (!token) return;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMsg(null);

      const res = await rpcAdmDaftarPresensi({
        token,
        tglAwal,
        tglAkhir,
        cari,
        bagian,
        tipe,
        statusFilter,
        sertakanBatal: true,
        limit: PAGE_SIZE,
        offset,
      });

      setLoading(false);
      setLoadingMore(false);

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

      const data = res.data;
      setTotal(data.total);
      setHasMore(data.has_more);
      setRows((prev) => (append ? [...prev, ...data.daftar] : data.daftar));
    },
    [token, tglAwal, tglAkhir, cari, bagian, tipe, statusFilter, handleRpcAuthError],
  );

  useEffect(() => {
    void fetchPresensi(0, false);
  }, [fetchPresensi]);

  const hasFilter =
    Boolean(cariInput) ||
    Boolean(bagian) ||
    Boolean(tipe) ||
    Boolean(statusFilter);

  function resetFilters() {
    setTglAwal(hariIniIso);
    setTglAkhir(hariIniIso);
    setCariInput('');
    setCari('');
    setBagian('');
    setTipe('');
    setStatusFilter('');
  }

  function openKoreksi(row: AdminPresensiRow) {
    setKoreksiTarget({
      kind: 'koreksi',
      presensiId: row.presensi_id,
      karyawanId: row.karyawan_id,
      idKaryawan: row.id_karyawan,
      nama: row.nama,
      bagian: row.bagian,
      tanggal: row.tanggal,
      tipeAbsen: row.tipe_absen,
      jamMasuk: row.jam_masuk,
      jamPulang: row.jam_pulang,
      jarakMasukM: row.jarak_masuk_m,
      akurasiMasukM: row.akurasi_masuk_m,
      jarakPulangM: row.jarak_pulang_m,
      akurasiPulangM: row.akurasi_pulang_m,
      dikoreksiAdmin: row.dikoreksi_admin,
      alasanSebelumnya: row.alasan_koreksi,
    });
  }

  function openBatal(row: AdminPresensiRow) {
    setBatalTarget({
      presensiId: row.presensi_id,
      idKaryawan: row.id_karyawan,
      nama: row.nama,
      tanggal: row.tanggal,
      tipeAbsen: row.tipe_absen,
      jamMasuk: row.jam_masuk,
    });
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-ink">Kehadiran</h1>
          <p className="text-xs text-muted mt-0.5 num-tabular">
            Menampilkan {rows.length} dari {total} catatan
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchPresensi(0, false)}
            className="btn-secondary"
            aria-label="Segarkan daftar kehadiran"
          >
            <RefreshCw
              className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Segarkan</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setKoreksiTarget({ kind: 'susulan', defaultTanggal: tglAwal })
            }
            className="btn-primary"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Catat Susulan
          </button>
        </div>
      </header>

      {/* Filter bar */}
      <section className="card-industrial p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-3">
            <label
              htmlFor="keh-awal"
              className="block text-xs font-semibold text-muted mb-1"
            >
              Tanggal awal
            </label>
            <input
              id="keh-awal"
              type="date"
              value={tglAwal}
              onChange={(e) => setTglAwal(e.target.value)}
              className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm num-tabular focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="keh-akhir"
              className="block text-xs font-semibold text-muted mb-1"
            >
              Tanggal akhir
            </label>
            <input
              id="keh-akhir"
              type="date"
              value={tglAkhir}
              onChange={(e) => setTglAkhir(e.target.value)}
              className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm num-tabular focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-6">
            <label
              htmlFor="keh-cari"
              className="block text-xs font-semibold text-muted mb-1"
            >
              Cari nama / ID
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="keh-cari"
                type="text"
                value={cariInput}
                onChange={(e) => setCariInput(e.target.value)}
                placeholder="Cari nama atau ID karyawan..."
                className="min-h-[44px] w-full pl-9 pr-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-4">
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

          <div className="lg:col-span-3">
            <select
              aria-label="Filter Tipe"
              value={tipe}
              onChange={(e) => setTipe(e.target.value)}
              className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="">Tipe: Semua</option>
              <option value="WFO">WFO</option>
              <option value="DINAS">Dinas</option>
              <option value="WFH">WFH</option>
              <option value="SAKIT">Sakit</option>
              <option value="CUTI">Cuti</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="Filter Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="">Status: Semua</option>
              <option value="TEPAT_WAKTU">Tepat Waktu</option>
              <option value="TERLAMBAT">Terlambat</option>
              <option value="PULANG_CEPAT">Pulang Cepat</option>
              <option value="TIDAK_ABSEN_PULANG">Tidak Absen Pulang</option>
              <option value="ANOMALI">Anomali GPS</option>
              <option value="DIKOREKSI">Dikoreksi Admin</option>
              <option value="DIBATALKAN">Dibatalkan</option>
            </select>
          </div>

          <div className="lg:col-span-2 flex items-center justify-end">
            {hasFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="btn-secondary w-full"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                Reset
              </button>
            ) : null}
          </div>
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

      {/* Tabel Desktop (>= 1024px) */}
      <section className="card-industrial hidden lg:block overflow-visible">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-canvas/60 text-xs font-bold uppercase tracking-wider text-muted">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-3">Nama / ID</th>
                <th className="py-3 px-3">Tipe</th>
                <th className="py-3 px-3">Masuk</th>
                <th className="py-3 px-2 text-right">Telat</th>
                <th className="py-3 px-3">Pulang</th>
                <th className="py-3 px-2 text-right">Cepat</th>
                <th className="py-3 px-3 text-right">Jarak (m)</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={9} className="p-4">
                      <div className="h-5 bg-line/70 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 px-4 text-center text-muted">
                    <p>Tidak ada data untuk saringan ini.</p>
                    {hasFilter ? (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="btn-secondary mt-3"
                      >
                        Hapus saringan
                      </button>
                    ) : null}
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isBatal = row.status === 'DIBATALKAN';
                  return (
                    <tr
                      key={row.presensi_id}
                      className={
                        isBatal
                          ? 'bg-canvas/70 text-muted'
                          : 'hover:bg-canvas/40'
                      }
                    >
                      <td
                        className={`py-3 px-4 num-tabular whitespace-nowrap ${
                          isBatal ? 'line-through' : 'text-ink'
                        }`}
                      >
                        {formatDdMmYyyy(row.tanggal)}
                      </td>
                      <td className="py-3 px-3">
                        <p
                          className={`font-semibold ${
                            isBatal ? 'line-through text-muted' : 'text-ink'
                          }`}
                        >
                          {row.nama}
                        </p>
                        <p className="text-xs text-muted">
                          <span className="font-mono">{row.id_karyawan}</span> ·{' '}
                          {row.bagian}
                        </p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {isBatal ? (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-semibold bg-badge-neutral-bg text-muted border-badge-neutral-border">
                              Dibatalkan
                            </span>
                          ) : (
                            <>
                              <AnomalyBadgePopover
                                anomali={row.penanda_anomali}
                              />
                              {row.dikoreksi_admin ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                                  Dikoreksi Admin
                                </span>
                              ) : null}
                              {row.tidak_absen_pulang ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-semibold bg-badge-early-bg text-badge-early-text border-badge-early-border">
                                  Tidak Absen Pulang
                                </span>
                              ) : null}
                            </>
                          )}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 font-semibold ${
                          isBatal ? 'line-through' : 'text-ink'
                        }`}
                      >
                        {row.tipe_absen}
                      </td>
                      <td
                        className={`py-3 px-3 num-tabular whitespace-nowrap ${
                          isBatal ? 'line-through' : 'text-ink'
                        }`}
                      >
                        {row.jam_masuk ?? '-'}
                      </td>
                      <td
                        className={`py-3 px-2 num-tabular text-right ${
                          isBatal
                            ? 'line-through'
                            : row.menit_terlambat > 0
                              ? 'font-semibold text-badge-late-text'
                              : 'text-muted'
                        }`}
                      >
                        {row.tipe_absen === 'WFO' ? row.menit_terlambat : '-'}
                      </td>
                      <td
                        className={`py-3 px-3 num-tabular whitespace-nowrap ${
                          isBatal ? 'line-through' : 'text-ink'
                        }`}
                      >
                        {row.jam_pulang ?? '-'}
                      </td>
                      <td
                        className={`py-3 px-2 num-tabular text-right ${
                          isBatal
                            ? 'line-through'
                            : row.menit_pulang_cepat > 0
                              ? 'font-semibold text-badge-early-text'
                              : 'text-muted'
                        }`}
                      >
                        {row.tipe_absen === 'WFO'
                          ? row.menit_pulang_cepat
                          : '-'}
                      </td>
                      <td
                        className={`py-3 px-3 num-tabular text-right whitespace-nowrap text-xs ${
                          isBatal ? 'line-through' : 'text-muted'
                        }`}
                      >
                        {row.tipe_absen === 'WFO'
                          ? `${row.jarak_masuk_m ?? '-'} / ${
                              row.jarak_pulang_m ?? '-'
                            }`
                          : '-'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isBatal ? (
                          <span className="text-xs text-muted">-</span>
                        ) : row.terkunci ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Terkunci
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openKoreksi(row)}
                              className="inline-flex items-center min-h-[36px] px-2.5 rounded-md border border-line bg-surface text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                            >
                              Koreksi
                            </button>
                            <button
                              type="button"
                              onClick={() => openBatal(row)}
                              className="inline-flex items-center min-h-[36px] px-2.5 rounded-md border border-badge-danger-border bg-surface text-xs font-semibold text-badge-danger-text hover:bg-badge-danger-bg"
                            >
                              Batal
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Kartu Responsif HP / Tablet (< 1024px) */}
      <section className="lg:hidden space-y-2.5">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="card-industrial p-4 h-28 animate-pulse bg-surface"
            />
          ))
        ) : rows.length === 0 ? (
          <div className="card-industrial p-6 text-center text-sm text-muted">
            <p>Tidak ada data untuk saringan ini.</p>
            {hasFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="btn-secondary mt-3 w-full"
              >
                Hapus saringan
              </button>
            ) : null}
          </div>
        ) : (
          rows.map((row) => {
            const isBatal = row.status === 'DIBATALKAN';
            return (
              <article
                key={row.presensi_id}
                className={`card-industrial p-4 space-y-2 ${
                  isBatal ? 'bg-canvas/70 opacity-80' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p
                      className={`text-sm font-bold ${
                        isBatal ? 'line-through text-muted' : 'text-ink'
                      }`}
                    >
                      {row.nama}
                    </p>
                    <p className="text-xs text-muted num-tabular">
                      {formatDdMmYyyy(row.tanggal)} · {row.id_karyawan} ·{' '}
                      {row.bagian}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      isBatal ? 'line-through text-muted' : 'text-ink'
                    }`}
                  >
                    {row.tipe_absen}
                  </span>
                </div>

                {row.tipe_absen === 'WFO' ? (
                  <p
                    className={`text-xs num-tabular ${
                      isBatal ? 'line-through text-muted' : 'text-ink'
                    }`}
                  >
                    Masuk {row.jam_masuk ?? '-'} (telat {row.menit_terlambat}{' '}
                    mnt) · Pulang {row.jam_pulang ?? '-'} (cepat{' '}
                    {row.menit_pulang_cepat} mnt)
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-1.5">
                  {isBatal ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-muted border-badge-neutral-border">
                      Dibatalkan
                    </span>
                  ) : (
                    <>
                      <AnomalyBadgePopover anomali={row.penanda_anomali} />
                      {row.dikoreksi_admin ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                          Dikoreksi Admin
                        </span>
                      ) : null}
                      {row.tidak_absen_pulang ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold bg-badge-early-bg text-badge-early-text border-badge-early-border">
                          Tidak Absen Pulang
                        </span>
                      ) : null}
                    </>
                  )}
                </div>

                {!isBatal ? (
                  <div className="pt-1">
                    {row.terkunci ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        Terkunci
                      </span>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openKoreksi(row)}
                          className="btn-secondary flex-1"
                        >
                          Koreksi
                        </button>
                        <button
                          type="button"
                          onClick={() => openBatal(row)}
                          className="btn-secondary flex-1 text-badge-danger-text border-badge-danger-border hover:bg-badge-danger-bg"
                        >
                          Batalkan
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </section>

      {hasMore ? (
        <div className="text-center pt-1">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void fetchPresensi(rows.length, true)}
            className="btn-secondary w-full sm:w-auto px-6"
          >
            {loadingMore ? 'Memuat...' : 'Muat lebih banyak'}
          </button>
        </div>
      ) : null}

      <PresensiKoreksiModal
        open={Boolean(koreksiTarget)}
        target={koreksiTarget}
        onClose={() => setKoreksiTarget(null)}
        onSaved={() => {
          setKoreksiTarget(null);
          void fetchPresensi(0, false);
        }}
      />

      <PresensiBatalModal
        open={Boolean(batalTarget)}
        target={batalTarget}
        onClose={() => setBatalTarget(null)}
        onSaved={() => {
          setBatalTarget(null);
          void fetchPresensi(0, false);
        }}
      />
    </div>
  );
}
