import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  RefreshCw,
  Search,
  Users,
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
  rpcAdmDashboard,
  type AdminDashboardRow,
  type AdminRingkasanHariIni,
  type JadwalHari,
} from '../lib/supabase';
import { formatTanggalPendekWib, useSyncedClock } from '../lib/waktu';

type DashboardFilter =
  | 'SEMUA'
  | 'TEPAT_WAKTU'
  | 'TERLAMBAT'
  | 'DINAS'
  | 'WFH'
  | 'SAKIT'
  | 'CUTI'
  | 'BELUM_ABSEN'
  | 'ANOMALI';

function sortDashboardRows(rows: AdminDashboardRow[]): AdminDashboardRow[] {
  return [...rows].sort((a, b) => {
    if (a.prioritas !== b.prioritas) return a.prioritas - b.prioritas;
    if (b.penanda_anomali.length !== a.penanda_anomali.length) {
      return b.penanda_anomali.length - a.penanda_anomali.length;
    }
    if ((b.menit_terlambat ?? 0) !== (a.menit_terlambat ?? 0)) {
      return (b.menit_terlambat ?? 0) - (a.menit_terlambat ?? 0);
    }
    const namaCmp = a.nama.localeCompare(b.nama, 'id');
    if (namaCmp !== 0) return namaCmp;
    return a.id_karyawan.localeCompare(b.id_karyawan, 'id');
  });
}

function formatHhMmWib(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(/\./g, ':');
}

function statusBadgeInfo(row: AdminDashboardRow): {
  text: string;
  className: string;
} {
  if (!row.presensi_id) {
    if (row.label_status === 'LIBUR') {
      return {
        text: 'Libur',
        className:
          'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border',
      };
    }
    return {
      text: 'Belum Absen',
      className:
        'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border',
    };
  }
  if (row.tipe_absen === 'WFO') {
    if (row.status_masuk === 'TERLAMBAT') {
      return {
        text: `Terlambat ${row.menit_terlambat} mnt`,
        className:
          'bg-badge-late-bg text-badge-late-text border-badge-late-border',
      };
    }
    return {
      text: 'Tepat Waktu',
      className:
        'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border',
    };
  }
  switch (row.tipe_absen) {
    case 'DINAS':
    case 'WFH':
      return {
        text: row.tipe_absen,
        className:
          'bg-badge-info-bg text-badge-info-text border-badge-info-border',
      };
    case 'SAKIT':
      return {
        text: 'Sakit',
        className:
          'bg-badge-sick-bg text-badge-sick-text border-badge-sick-border',
      };
    default:
      return {
        text: 'Cuti',
        className:
          'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border',
      };
  }
}

const EMPTY_RINGKASAN: AdminRingkasanHariIni = {
  total_karyawan: 0,
  wfo_tepat_waktu: 0,
  wfo_terlambat: 0,
  dinas: 0,
  wfh: 0,
  sakit: 0,
  cuti: 0,
  belum_absen: 0,
  anomali_gps: 0,
};

const POLL_INTERVAL_MS = 15_000;

/**
 * V10 - Dashboard Hari Ini (PRD 5.2 A1, 5.7 & Wireframe V10).
 * Memakai polling selisih (p_sejak) tiap 15 detik HANYA saat tab terlihat.
 */
export function AdminDashboardPage() {
  const { token, handleRpcAuthError } = useAuth();
  const clock = useSyncedClock();

  const [tanggal, setTanggal] = useState<string>('');
  const [jadwal, setJadwal] = useState<JadwalHari | null>(null);
  const [ringkasan, setRingkasan] =
    useState<AdminRingkasanHariIni>(EMPTY_RINGKASAN);
  const [rows, setRows] = useState<AdminDashboardRow[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdatedIso, setLastUpdatedIso] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);

  const [cari, setCari] = useState('');
  const [bagianFilter, setBagianFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<DashboardFilter>('SEMUA');

  const [koreksiTarget, setKoreksiTarget] = useState<KoreksiTarget | null>(
    null,
  );
  const [batalTarget, setBatalTarget] = useState<BatalTarget | null>(null);

  const lastCursorRef = useRef<string | null>(null);
  const inFlightRef = useRef(false);

  const fetchDashboard = useCallback(
    async (forceFull: boolean) => {
      if (!token || inFlightRef.current) return;
      inFlightRef.current = true;
      if (forceFull) setRefreshing(true);

      const cursor = forceFull ? null : lastCursorRef.current;
      const res = await rpcAdmDashboard(token, cursor);

      inFlightRef.current = false;
      setInitialLoading(false);
      setRefreshing(false);

      if (!res.ok) {
        if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
          handleRpcAuthError(res.kode);
          return;
        }
        setPollError(res.pesan);
        return;
      }

      const data = res.data;
      setPollError(null);
      setTanggal(data.tanggal);
      setJadwal(data.jadwal);
      setRingkasan(data.ringkasan);
      setLastUpdatedIso(data.waktu_server);
      lastCursorRef.current = data.waktu_server;
      clock.syncFromServer(data.waktu_server);

      if (data.mode === 'PENUH') {
        setRows(sortDashboardRows(data.daftar));
      } else {
        setRows((prev) => {
          const map = new Map<string, AdminDashboardRow>();
          prev.forEach((item) => map.set(item.karyawan_id, item));
          data.dihapus_id.forEach((id) => map.delete(id));
          data.daftar.forEach((item) => map.set(item.karyawan_id, item));
          return sortDashboardRows(Array.from(map.values()));
        });
      }
    },
    [token, handleRpcAuthError, clock.syncFromServer],
  );

  // Muat penuh saat pertama kali dibuka
  useEffect(() => {
    void fetchDashboard(true);
  }, [fetchDashboard]);

  // Polling selisih tiap 15 detik HANYA saat tab terlihat
  useEffect(() => {
    let timerId: number | null = null;

    const startPolling = () => {
      if (timerId !== null) return;
      timerId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void fetchDashboard(false);
        }
      }, POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void fetchDashboard(false);
        startPolling();
      } else {
        stopPolling();
      }
    };

    if (document.visibilityState === 'visible') {
      startPolling();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [fetchDashboard]);

  const daftarBagian = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.bagian) set.add(r.bagian);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return rows.filter((r) => {
      if (
        q &&
        !r.nama.toLowerCase().includes(q) &&
        !r.id_karyawan.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (bagianFilter && r.bagian.toLowerCase() !== bagianFilter.toLowerCase()) {
        return false;
      }
      switch (statusFilter) {
        case 'TEPAT_WAKTU':
          return r.tipe_absen === 'WFO' && r.status_masuk === 'TEPAT_WAKTU';
        case 'TERLAMBAT':
          return r.tipe_absen === 'WFO' && r.status_masuk === 'TERLAMBAT';
        case 'DINAS':
          return r.tipe_absen === 'DINAS';
        case 'WFH':
          return r.tipe_absen === 'WFH';
        case 'SAKIT':
          return r.tipe_absen === 'SAKIT';
        case 'CUTI':
          return r.tipe_absen === 'CUTI';
        case 'BELUM_ABSEN':
          return !r.presensi_id && r.label_status === 'BELUM_ABSEN';
        case 'ANOMALI':
          return r.penanda_anomali.length > 0;
        default:
          return true;
      }
    });
  }, [rows, cari, bagianFilter, statusFilter]);

  const isLibur = Boolean(jadwal && jadwal.libur);

  const cards: Array<{
    key: DashboardFilter;
    label: string;
    value: number;
    accentClass: string;
  }> = [
    {
      key: 'TEPAT_WAKTU',
      label: 'WFO Tepat Waktu',
      value: ringkasan.wfo_tepat_waktu,
      accentClass: 'text-badge-ok-text',
    },
    {
      key: 'TERLAMBAT',
      label: 'WFO Terlambat',
      value: ringkasan.wfo_terlambat,
      accentClass: 'text-badge-late-text',
    },
    {
      key: 'DINAS',
      label: 'Dinas',
      value: ringkasan.dinas,
      accentClass: 'text-badge-info-text',
    },
    {
      key: 'WFH',
      label: 'WFH',
      value: ringkasan.wfh,
      accentClass: 'text-badge-info-text',
    },
    {
      key: 'SAKIT',
      label: 'Sakit',
      value: ringkasan.sakit,
      accentClass: 'text-badge-sick-text',
    },
    {
      key: 'CUTI',
      label: 'Cuti',
      value: ringkasan.cuti,
      accentClass: 'text-ink',
    },
    {
      key: 'BELUM_ABSEN',
      label: 'Belum Absen',
      value: ringkasan.belum_absen,
      accentClass: 'text-ink',
    },
    {
      key: 'ANOMALI',
      label: 'Anomali GPS',
      value: ringkasan.anomali_gps,
      accentClass:
        ringkasan.anomali_gps > 0 ? 'text-badge-early-text' : 'text-ink',
    },
  ];

  function toggleCardFilter(key: DashboardFilter) {
    setStatusFilter((prev) => (prev === key ? 'SEMUA' : key));
  }

  function resetFilters() {
    setCari('');
    setBagianFilter('');
    setStatusFilter('SEMUA');
  }

  function openCatat(row: AdminDashboardRow) {
    setKoreksiTarget({
      kind: 'catat_baris',
      karyawanId: row.karyawan_id,
      idKaryawan: row.id_karyawan,
      nama: row.nama,
      bagian: row.bagian,
      tanggal: tanggal || clock.tanggalIsoWib,
    });
  }

  function openKoreksi(row: AdminDashboardRow) {
    if (!row.presensi_id || !row.tipe_absen) return;
    setKoreksiTarget({
      kind: 'koreksi',
      presensiId: row.presensi_id,
      karyawanId: row.karyawan_id,
      idKaryawan: row.id_karyawan,
      nama: row.nama,
      bagian: row.bagian,
      tanggal: tanggal || clock.tanggalIsoWib,
      tipeAbsen: row.tipe_absen,
      jamMasuk: row.jam_masuk,
      jamPulang: row.jam_pulang,
      jarakMasukM: row.jarak_masuk_m,
      jarakPulangM: row.jarak_pulang_m,
      dikoreksiAdmin: row.dikoreksi_admin,
      alasanSebelumnya: row.alasan_koreksi,
    });
  }

  function openBatal(row: AdminDashboardRow) {
    if (!row.presensi_id || !row.tipe_absen) return;
    setBatalTarget({
      presensiId: row.presensi_id,
      idKaryawan: row.id_karyawan,
      nama: row.nama,
      tanggal: tanggal || clock.tanggalIsoWib,
      tipeAbsen: row.tipe_absen,
      jamMasuk: row.jam_masuk,
    });
  }

  const hasActiveFilter =
    Boolean(cari.trim()) || Boolean(bagianFilter) || statusFilter !== 'SEMUA';

  return (
    <div className="space-y-4">
      {/* Header Dashboard */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-ink">
            Dashboard —{' '}
            {tanggal ? formatTanggalPendekWib(tanggal) : clock.tanggalHariWib}
          </h1>
          <p className="text-xs text-muted mt-0.5 num-tabular flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1 font-semibold text-ink">
              <Clock className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              {clock.jamWib} WIB
            </span>
            <span>·</span>
            <span>Otomatis 15 dtk</span>
            <span>·</span>
            <span>
              Terakhir diperbarui{' '}
              {lastUpdatedIso ? formatHhMmWib(lastUpdatedIso) : '--:--'}
            </span>
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void fetchDashboard(true)}
          className="btn-secondary self-start md:self-auto"
        >
          <RefreshCw
            className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Segarkan
        </button>
      </header>

      {pollError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-md border border-badge-late-border bg-badge-late-bg text-badge-late-text text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>Pembaruan otomatis tertunda: {pollError}</span>
        </div>
      ) : null}

      {isLibur && jadwal && jadwal.libur ? (
        <div className="p-3 rounded-md border border-line bg-surface text-sm text-ink flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
              Hari Ini Libur
            </span>
            <span className="text-muted">{jadwal.keterangan}</span>
            {(ringkasan.jumlah_piket ?? 0) > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold bg-badge-info-bg text-badge-info-text border-badge-info-border">
                <Users className="w-3 h-3" aria-hidden="true" />
                {ringkasan.jumlah_piket} bertugas piket
              </span>
            ) : null}
          </div>
          <Link
            to="/admin/pengaturan"
            className="text-xs font-semibold text-primary underline underline-offset-4 hover:opacity-80"
          >
            Atur Piket
          </Link>
        </div>
      ) : null}

      {/* 8 Kartu Angka (klik untuk menyaring daftar) */}
      <section
        aria-label="Ringkasan Kehadiran Hari Ini"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3"
      >
        {initialLoading
          ? Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="card-industrial p-3.5 h-20 animate-pulse bg-surface"
              />
            ))
          : cards.map((card) => {
              const active = statusFilter === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => toggleCardFilter(card.key)}
                  aria-pressed={active}
                  className={`card-industrial p-3.5 text-left transition-colors min-h-[76px] flex flex-col justify-between ${
                    active
                      ? 'border-primary ring-2 ring-primary/20 bg-primary-subtle/30'
                      : 'hover:border-primary/50'
                  }`}
                >
                  <span className="text-xs font-semibold text-muted leading-tight">
                    {card.label}
                  </span>
                  <span
                    className={`text-2xl font-bold num-tabular mt-1 ${card.accentClass}`}
                  >
                    {card.value}
                  </span>
                </button>
              );
            })}
      </section>

      {/* Bar Pencarian & Saringan */}
      <section className="card-industrial p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5 relative">
          <label htmlFor="dash-cari" className="sr-only">
            Cari nama atau ID karyawan
          </label>
          <Search
            className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="dash-cari"
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama / ID karyawan..."
            className="min-h-[44px] w-full pl-9 pr-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="dash-bagian" className="sr-only">
            Filter Bagian
          </label>
          <select
            id="dash-bagian"
            value={bagianFilter}
            onChange={(e) => setBagianFilter(e.target.value)}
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
          <label htmlFor="dash-status" className="sr-only">
            Filter Status
          </label>
          <select
            id="dash-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as DashboardFilter)}
            className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="SEMUA">Status: Semua</option>
            <option value="BELUM_ABSEN">Belum Absen</option>
            <option value="ANOMALI">Anomali GPS</option>
            <option value="TERLAMBAT">WFO Terlambat</option>
            <option value="TEPAT_WAKTU">WFO Tepat Waktu</option>
            <option value="DINAS">Dinas</option>
            <option value="WFH">WFH</option>
            <option value="SAKIT">Sakit</option>
            <option value="CUTI">Cuti</option>
          </select>
        </div>

        <div className="sm:col-span-1 flex items-center justify-end">
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={resetFilters}
              title="Hapus saringan"
              aria-label="Hapus saringan"
              className="btn-secondary w-full sm:w-auto px-3"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span className="sm:hidden">Hapus saringan</span>
            </button>
          ) : null}
        </div>
      </section>

      {/* Tabel Desktop (>= 768px) */}
      <section className="card-industrial hidden md:block overflow-visible">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-canvas/60 text-xs font-bold uppercase tracking-wider text-muted">
                <th className="py-3 px-4">Nama / ID</th>
                <th className="py-3 px-3">Bagian</th>
                <th className="py-3 px-3">Tipe</th>
                <th className="py-3 px-3">Masuk</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Pulang</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {initialLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="p-4">
                      <div className="h-5 bg-line/70 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-muted">
                    <p className="text-sm">
                      {rows.length === 0
                        ? 'Belum ada karyawan aktif.'
                        : 'Tidak ada data untuk saringan ini.'}
                    </p>
                    {hasActiveFilter ? (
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
                filteredRows.map((row) => {
                  const badge = statusBadgeInfo(row);
                  return (
                    <tr
                      key={row.karyawan_id}
                      className="hover:bg-canvas/40 align-middle"
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold text-ink">{row.nama}</p>
                        <p className="text-xs text-muted font-mono">
                          {row.id_karyawan}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-muted">{row.bagian}</td>
                      <td className="py-3 px-3 font-semibold text-ink">
                        {row.tipe_absen ?? '-'}
                      </td>
                      <td className="py-3 px-3 num-tabular text-ink">
                        {row.jam_masuk ?? '-'}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${badge.className}`}
                          >
                            {badge.text}
                          </span>
                          {row.status_pulang === 'PULANG_CEPAT' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-early-bg text-badge-early-text border-badge-early-border">
                              P. Cepat {row.menit_pulang_cepat} mnt
                            </span>
                          ) : null}
                          {row.piket_libur ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-info-bg text-badge-info-text border-badge-info-border num-tabular">
                              Piket {row.piket_masuk}-{row.piket_pulang}
                            </span>
                          ) : null}
                          <AnomalyBadgePopover anomali={row.penanda_anomali} />
                          {row.dikoreksi_admin ? (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                              Dikoreksi
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 px-3 num-tabular text-ink">
                        {row.jam_pulang ?? '-'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {!row.presensi_id ? (
                          !isLibur || row.piket_libur ? (
                            <button
                              type="button"
                              onClick={() => openCatat(row)}
                              className="inline-flex items-center min-h-[36px] px-3 rounded-md border border-line bg-surface text-xs font-semibold text-primary hover:border-primary hover:bg-primary-subtle/40"
                            >
                              Catat
                            </button>
                          ) : (
                            <span className="text-xs text-muted">-</span>
                          )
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

      {/* Kartu Responsif HP (< 768px) */}
      <section className="md:hidden space-y-2.5" aria-label="Daftar Karyawan">
        {initialLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="card-industrial p-4 h-24 animate-pulse bg-surface"
            />
          ))
        ) : filteredRows.length === 0 ? (
          <div className="card-industrial p-6 text-center text-sm text-muted">
            <p>
              {rows.length === 0
                ? 'Belum ada karyawan aktif.'
                : 'Tidak ada data untuk saringan ini.'}
            </p>
            {hasActiveFilter ? (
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
          filteredRows.map((row) => {
            const badge = statusBadgeInfo(row);
            return (
              <article
                key={row.karyawan_id}
                className="card-industrial p-4 space-y-2.5"
              >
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
                  {row.tipe_absen ? (
                    <span className="text-xs font-bold text-ink shrink-0">
                      {row.tipe_absen}
                    </span>
                  ) : null}
                </div>

                {row.jam_masuk || row.jam_pulang ? (
                  <p className="text-xs font-medium text-ink num-tabular">
                    Masuk: {row.jam_masuk ?? '-'} · Pulang:{' '}
                    {row.jam_pulang ?? '-'}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${badge.className}`}
                  >
                    {badge.text}
                  </span>
                  {row.piket_libur ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-info-bg text-badge-info-text border-badge-info-border num-tabular">
                      Piket {row.piket_masuk}-{row.piket_pulang}
                    </span>
                  ) : null}
                  <AnomalyBadgePopover anomali={row.penanda_anomali} />
                  {row.dikoreksi_admin ? (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                      Dikoreksi
                    </span>
                  ) : null}
                </div>

                <div className="flex gap-2 pt-1">
                  {!row.presensi_id ? (
                    !isLibur || row.piket_libur ? (
                      <button
                        type="button"
                        onClick={() => openCatat(row)}
                        className="btn-secondary flex-1 text-primary border-primary/40"
                      >
                        Catat
                      </button>
                    ) : null
                  ) : (
                    <>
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
                    </>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      <PresensiKoreksiModal
        open={Boolean(koreksiTarget)}
        target={koreksiTarget}
        onClose={() => setKoreksiTarget(null)}
        onSaved={() => {
          setKoreksiTarget(null);
          void fetchDashboard(false);
        }}
      />

      <PresensiBatalModal
        open={Boolean(batalTarget)}
        target={batalTarget}
        onClose={() => setBatalTarget(null)}
        onSaved={() => {
          setBatalTarget(null);
          void fetchDashboard(false);
        }}
      />
    </div>
  );
}
