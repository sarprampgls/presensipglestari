import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  CalendarOff,
  CheckCircle2,
  Clock,
  Home,
  Lock,
  RefreshCw,
  Stethoscope,
  WifiOff,
} from 'lucide-react';
import { useHoldPwaUpdate, useUiBusy } from '../components/EmployeeLayout';
import { NonWfoConfirmModal } from '../components/NonWfoConfirmModal';
import { useToast } from '../components/Toast';
import { useAuth } from '../lib/auth';
import { createClientUuid } from '../lib/pwa';
import {
  rpcAbsenTipeLain,
  rpcStatusHariIni,
  type StatusHariIniRespons,
  type TipeAbsenLain,
} from '../lib/supabase';
import {
  formatTanggalPendekWib,
  formatTitikJam,
  normalizeJamMenit,
  useSyncedClock,
} from '../lib/waktu';

const NON_WFO_ITEMS: Array<{
  tipe: TipeAbsenLain;
  label: string;
  sublabel: string;
  Icon: typeof Briefcase;
}> = [
  {
    tipe: 'DINAS',
    label: 'Dinas',
    sublabel: 'Tugas luar pabrik',
    Icon: Briefcase,
  },
  {
    tipe: 'WFH',
    label: 'WFH',
    sublabel: 'Kerja dari rumah',
    Icon: Home,
  },
  {
    tipe: 'SAKIT',
    label: 'Sakit',
    sublabel: 'Izin sakit',
    Icon: Stethoscope,
  },
  {
    tipe: 'CUTI',
    label: 'Cuti',
    sublabel: 'Cuti resmi',
    Icon: CalendarOff,
  },
];

function badgeStyleTipe(tipe: TipeAbsenLain): string {
  switch (tipe) {
    case 'DINAS':
    case 'WFH':
      return 'bg-badge-info-bg text-badge-info-text border-badge-info-border';
    case 'SAKIT':
      return 'bg-badge-sick-bg text-badge-sick-text border-badge-sick-border';
    case 'CUTI':
      return 'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border';
  }
}

/**
 * V4 - Beranda Absen (PRD 5.1 K3/K6 & Wireframe V4).
 * Tidak ada tombol Batal di layar karyawan mana pun.
 */
export function EmployeeHomePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { token, profil, deviceId, handleRpcAuthError } = useAuth();
  const { setBusy } = useUiBusy();
  const clock = useSyncedClock();

  const [statusData, setStatusData] = useState<StatusHariIniRespons | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  // State modal konfirmasi V7 untuk Dinas/WFH/Sakit/Cuti
  const [pendingNonWfo, setPendingNonWfo] = useState<{
    tipe: TipeAbsenLain;
    idKlien: string;
  } | null>(null);
  const [submittingNonWfo, setSubmittingNonWfo] = useState(false);
  const [nonWfoError, setNonWfoError] = useState<string | null>(null);
  useHoldPwaUpdate(pendingNonWfo !== null);

  const fetchStatus = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError(null);
    const res = await rpcStatusHariIni(token, deviceId);
    setLoading(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'WAJIB_GANTI_PIN') {
        handleRpcAuthError(res.kode);
        return;
      }
      setLoadError(res.pesan);
      return;
    }

    setStatusData(res.data);
    clock.syncFromServer(res.data.waktu_server);
  }, [token, deviceId, handleRpcAuthError, clock.syncFromServer]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void fetchStatus();
    };
    const onOffline = () => setOnline(false);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void fetchStatus();
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchStatus]);

  // Bila hari WIB berganti saat layar dibiarkan terbuka, segarkan status
  useEffect(() => {
    if (statusData && clock.synced && clock.tanggalIsoWib !== statusData.tanggal) {
      void fetchStatus();
    }
  }, [clock.tanggalIsoWib, clock.synced, statusData, fetchStatus]);

  const jadwal = statusData?.jadwal ?? null;
  const presensi = statusData?.presensi ?? null;
  const jamBuka = normalizeJamMenit(statusData?.jam_buka_absen, '04:30');
  const jamBukaTitik = formatTitikJam(jamBuka);

  const isOfflineBlocked = !online || (!statusData && Boolean(loadError));
  const isLibur = Boolean(jadwal && jadwal.libur && !presensi);
  const isPiket = Boolean(jadwal && !jadwal.libur && jadwal.piket);
  const isBeforeOpen = Boolean(
    !presensi &&
      jadwal &&
      !jadwal.libur &&
      clock.jamWib < `${jamBuka}:00`,
  );
  const isAfterClose = Boolean(
    !presensi &&
      jadwal &&
      !jadwal.libur &&
      clock.jamWib > `${jadwal.pulang}:00`,
  );

  // Aturan aktif/terkunci 5 kotak sesuai tabel Wireframe V4
  const isWfoMasuk = presensi?.tipe_absen === 'WFO' && presensi.status === 'MASUK';
  const isWfoSelesai =
    presensi?.tipe_absen === 'WFO' && presensi.status === 'SELESAI';
  const isNonWfoRecorded = Boolean(presensi && presensi.tipe_absen !== 'WFO');

  const wfoEnabled =
    Boolean(statusData) &&
    !loading &&
    !isOfflineBlocked &&
    !isLibur &&
    !isWfoSelesai &&
    !isNonWfoRecorded &&
    !isAfterClose;

  const nonWfoEnabled =
    Boolean(statusData) &&
    !loading &&
    !isOfflineBlocked &&
    !isLibur &&
    !isWfoMasuk &&
    !isWfoSelesai &&
    !isNonWfoRecorded;

  function openNonWfoModal(tipe: TipeAbsenLain) {
    if (!nonWfoEnabled) return;
    setNonWfoError(null);
    setPendingNonWfo({ tipe, idKlien: createClientUuid() });
  }

  async function handleConfirmNonWfo() {
    if (!pendingNonWfo || !token) return;
    setSubmittingNonWfo(true);
    setBusy(true);
    setNonWfoError(null);

    const res = await rpcAbsenTipeLain({
      token,
      deviceId,
      idKlien: pendingNonWfo.idKlien,
      tipe: pendingNonWfo.tipe,
    });

    setSubmittingNonWfo(false);
    setBusy(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'WAJIB_GANTI_PIN') {
        setPendingNonWfo(null);
        handleRpcAuthError(res.kode);
        return;
      }
      setNonWfoError(res.pesan);
      return;
    }

    if (!res.data.ok) {
      if (res.data.presensi) {
        setStatusData((prev) =>
          prev
            ? { ...prev, presensi: res.data.presensi ?? null, dibatalkan_admin: false }
            : prev,
        );
        setPendingNonWfo(null);
        showToast(res.data.pesan, 'info');
        return;
      }
      setNonWfoError(res.data.pesan);
      return;
    }

    const nextPresensi = res.data.presensi;
    setStatusData((prev) =>
      prev
        ? { ...prev, presensi: nextPresensi, dibatalkan_admin: false }
        : prev,
    );
    showToast(`Kehadiran ${nextPresensi.tipe_absen} tercatat.`, 'ok');
    setPendingNonWfo(null);
  }

  const tanggalTampil = statusData
    ? formatTanggalPendekWib(statusData.tanggal)
    : clock.tanggalHariWib;

  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-surface border-b border-line sticky top-0 z-20">
        <div className="max-w-md mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-ink truncate">
              Presensi PG Lestari
            </h1>
            <p className="text-xs text-muted truncate">
              {profil?.nama} -{' '}
              <span className="font-mono">{profil?.id_karyawan}</span>
            </p>
          </div>
          <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-primary-subtle text-primary border-badge-ok-border shrink-0">
            KARYAWAN
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-4 space-y-4">
        {/* Kartu Jam Server WIB */}
        <section className="card-industrial p-5 text-center">
          <p className="text-4xl font-bold text-ink num-tabular tracking-tight">
            {clock.jamWib}
          </p>
          <p className="text-xs font-medium text-muted mt-1.5">
            {tanggalTampil} WIB
          </p>
          <p className="text-xs font-semibold text-ink mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-line bg-canvas num-tabular">
            <Clock className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            {loading && !statusData
              ? 'Memuat jadwal...'
              : !jadwal
                ? 'Jadwal belum tersedia'
                : jadwal.libur
                  ? jadwal.keterangan
                  : isPiket
                    ? `Piket: ${jadwal.masuk} - ${jadwal.pulang}`
                    : `Jadwal: ${jadwal.masuk} - ${jadwal.pulang}`}
          </p>
          {isPiket && jadwal && !jadwal.libur ? (
            <div className="mt-2 flex flex-col items-center gap-1">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded border text-xs font-semibold bg-badge-info-bg text-badge-info-text border-badge-info-border">
                Tugas Piket Hari Libur
              </span>
              {jadwal.keterangan_piket || jadwal.keterangan_libur ? (
                <p className="text-xs text-muted">
                  {[jadwal.keterangan_libur, jadwal.keterangan_piket]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Kartu Status Hari Ini */}
        <section className="card-industrial p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              Status Hari Ini
            </h2>
            {!isOfflineBlocked && !loading ? (
              <button
                type="button"
                onClick={() => void fetchStatus()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-primary min-h-[32px] px-1.5 -mr-1.5"
                aria-label="Segarkan status"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Segarkan
              </button>
            ) : null}
          </div>

          {loading && !statusData ? (
            <div className="space-y-2 py-1">
              <div className="h-5 w-40 bg-line rounded animate-pulse" />
              <div className="h-4 w-56 bg-line/70 rounded animate-pulse" />
            </div>
          ) : isOfflineBlocked ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 p-3 rounded-md border border-badge-danger-border bg-badge-danger-bg text-badge-danger-text text-sm">
                <WifiOff
                  className="w-4 h-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{loadError || 'Butuh internet untuk absen.'}</span>
              </div>
              <button
                type="button"
                onClick={() => void fetchStatus()}
                className="btn-secondary w-full"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Coba Lagi
              </button>
            </div>
          ) : isLibur && jadwal && jadwal.libur ? (
            <div className="space-y-1">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                Libur
              </span>
              <p className="text-sm font-semibold text-ink">
                Hari ini libur
              </p>
              <p className="text-xs text-muted">{jadwal.keterangan}</p>
            </div>
          ) : isWfoMasuk && presensi ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-primary-subtle text-primary border-badge-ok-border">
                  WFO
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${
                    presensi.status_masuk === 'TERLAMBAT'
                      ? 'bg-badge-late-bg text-badge-late-text border-badge-late-border'
                      : 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border'
                  }`}
                >
                  {presensi.status_masuk === 'TERLAMBAT'
                    ? `Terlambat ${presensi.menit_terlambat} menit`
                    : 'Tepat Waktu'}
                </span>
                {presensi.dikoreksi_admin ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                    Dikoreksi Admin
                  </span>
                ) : null}
              </div>
              <p className="text-sm font-semibold text-ink num-tabular">
                Masuk {presensi.jam_masuk} WIB — Belum absen pulang
              </p>
              <p className="text-xs text-muted">
                Ketuk kotak WFO di bawah untuk mencatat Absen Pulang.
              </p>
            </div>
          ) : isWfoSelesai && presensi ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold bg-badge-ok-bg text-badge-ok-text border-badge-ok-border">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  WFO Selesai
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${
                    presensi.status_masuk === 'TERLAMBAT'
                      ? 'bg-badge-late-bg text-badge-late-text border-badge-late-border'
                      : 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border'
                  }`}
                >
                  {presensi.status_masuk === 'TERLAMBAT'
                    ? `Terlambat ${presensi.menit_terlambat} menit`
                    : 'Tepat Waktu'}
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${
                    presensi.status_pulang === 'PULANG_CEPAT'
                      ? 'bg-badge-early-bg text-badge-early-text border-badge-early-border'
                      : 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border'
                  }`}
                >
                  {presensi.status_pulang === 'PULANG_CEPAT'
                    ? `Pulang Cepat ${presensi.menit_pulang_cepat} menit`
                    : 'Pulang Normal'}
                </span>
                {presensi.dikoreksi_admin ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                    Dikoreksi Admin
                  </span>
                ) : null}
              </div>
              <p className="text-sm font-semibold text-ink num-tabular">
                {presensi.jam_masuk} — {presensi.jam_pulang} WIB
              </p>
              <p className="text-xs text-muted flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Terkunci — hubungi Admin SDM bila salah.
              </p>
            </div>
          ) : isNonWfoRecorded && presensi ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded border text-xs font-bold ${badgeStyleTipe(
                    presensi.tipe_absen as TipeAbsenLain,
                  )}`}
                >
                  {presensi.tipe_absen}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  Terkunci
                </span>
                {presensi.dikoreksi_admin ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                    Dikoreksi Admin
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-muted">
                Terkunci — hubungi Admin SDM bila salah.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {statusData?.dibatalkan_admin ? (
                <div className="p-2.5 rounded-md border border-badge-late-border bg-badge-late-bg text-badge-late-text text-xs font-medium">
                  Catatan dibatalkan Admin SDM. Silakan catat ulang.
                </div>
              ) : null}
              {isBeforeOpen ? (
                <p className="text-sm font-semibold text-ink">
                  Absen masuk dibuka pukul {jamBukaTitik} WIB.
                </p>
              ) : isAfterClose ? (
                <p className="text-sm font-semibold text-ink">
                  Absen masuk WFO sudah ditutup.
                </p>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                    Belum Absen
                  </span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 5 Kotak Tipe Absen: WFO besar di atas, 4 tipe lain grid 2x2 di bawah */}
        <section className="space-y-3" aria-label="Pilih Tipe Absen">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted px-0.5">
            Pilih Tipe Absen
          </h2>

          <button
            type="button"
            disabled={!wfoEnabled}
            onClick={() => navigate('/absen/wfo')}
            className={`w-full min-h-[96px] p-5 rounded-lg border text-center transition-colors flex flex-col items-center justify-center gap-1.5 ${
              wfoEnabled
                ? 'bg-primary border-primary text-white hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-primary/30'
                : 'bg-surface border-line text-muted/60 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5" aria-hidden="true" />
              <span className="text-lg font-bold tracking-wide">
                {isWfoMasuk ? 'Absen Pulang (WFO)' : 'WFO'}
              </span>
            </div>
            <span
              className={`text-xs ${
                wfoEnabled ? 'text-white/85' : 'text-muted/60'
              }`}
            >
              {isWfoMasuk
                ? 'Catat jam pulang di area pabrik'
                : isBeforeOpen
                  ? `Absen masuk dibuka pukul ${jamBukaTitik} WIB`
                  : isAfterClose
                    ? 'Absen masuk WFO sudah ditutup'
                    : 'Absen di area pabrik'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            {NON_WFO_ITEMS.map(({ tipe, label, sublabel, Icon }) => (
              <button
                key={tipe}
                type="button"
                disabled={!nonWfoEnabled}
                onClick={() => openNonWfoModal(tipe)}
                className={`min-h-[88px] p-4 rounded-lg border text-center transition-colors flex flex-col items-center justify-center gap-1.5 ${
                  nonWfoEnabled
                    ? 'bg-surface border-line text-ink hover:border-primary hover:bg-primary-subtle/40 focus:outline-none focus:ring-2 focus:ring-primary/20'
                    : 'bg-surface border-line text-muted/60 cursor-not-allowed'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    nonWfoEnabled ? 'text-primary' : 'text-muted/50'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-sm font-bold">{label}</span>
                <span className="text-[11px] text-muted">{sublabel}</span>
              </button>
            ))}
          </div>
        </section>
      </main>

      <NonWfoConfirmModal
        open={Boolean(pendingNonWfo)}
        tipe={pendingNonWfo?.tipe ?? null}
        tanggalLabel={tanggalTampil}
        submitting={submittingNonWfo}
        errorMsg={nonWfoError}
        onCancel={() => {
          if (!submittingNonWfo) {
            setPendingNonWfo(null);
            setNonWfoError(null);
          }
        }}
        onConfirm={() => void handleConfirmNonWfo()}
      />
    </div>
  );
}
