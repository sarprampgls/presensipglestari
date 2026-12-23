import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { useUiBusy } from '../components/EmployeeLayout';
import { useToast } from '../components/Toast';
import { useAuth } from '../lib/auth';
import { createClientUuid } from '../lib/pwa';
import {
  rpcAbsenMasukWfo,
  rpcAbsenPulangWfo,
  rpcStatusHariIni,
  type StatusHariIniRespons,
} from '../lib/supabase';
import {
  formatTanggalPendekWib,
  formatTitikJam,
  normalizeJamMenit,
  useSyncedClock,
} from '../lib/waktu';

interface CapturedCoords {
  lat: number;
  lng: number;
  akurasi: number;
  capturedAt: number;
}

interface EarlyCheckoutPrompt {
  jamServer: string;
  jadwalPulang: string;
  menitPulangCepat: number;
}

type GpsPhase = 'idle' | 'gps' | 'sending';

function ambilLokasiBrowser(): Promise<
  { ok: true; coords: CapturedCoords } | { ok: false; pesan: string }
> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        ok: false,
        pesan: 'Perangkat atau browser tidak mendukung layanan lokasi (GPS).',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          ok: true,
          coords: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            akurasi: pos.coords.accuracy,
            capturedAt: Date.now(),
          },
        });
      },
      (err) => {
        if (err.code === 1) {
          resolve({
            ok: false,
            pesan:
              'Izin lokasi ditolak. Android Chrome: ketuk ikon gembok di bilah alamat > Izin > Lokasi > Izinkan. iPhone Safari: Pengaturan > Privasi & Keamanan > Layanan Lokasi > Safari > Saat Menggunakan Aplikasi.',
          });
        } else if (err.code === 3) {
          resolve({
            ok: false,
            pesan:
              'Waktu pengambilan lokasi habis. Pindah ke area terbuka lalu coba lagi.',
          });
        } else {
          resolve({
            ok: false,
            pesan:
              'Sinyal GPS tidak terbaca. Pastikan GPS menyala lalu coba lagi.',
          });
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  });
}

/**
 * V5 - Absen WFO (tanpa Bottom Navigation) + V6 - Konfirmasi Pulang Cepat.
 * Mempertahankan id_klien saat Coba Lagi agar anti data ganda.
 */
export function EmployeeWfoPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { token, deviceId, handleRpcAuthError } = useAuth();
  const { setBusy } = useUiBusy();
  const clock = useSyncedClock();

  const [statusData, setStatusData] = useState<StatusHariIniRespons | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<GpsPhase>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [earlyPrompt, setEarlyPrompt] =
    useState<EarlyCheckoutPrompt | null>(null);
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  // UUID id_klien dipertahankan selama percobaan belum berhasil (anti data ganda)
  const idKlienRef = useRef<string>(createClientUuid());
  const lastCoordsRef = useRef<CapturedCoords | null>(null);
  const isSubmitting = phase !== 'idle';

  useEffect(() => {
    setBusy(isSubmitting || earlyPrompt !== null);
    return () => setBusy(false);
  }, [isSubmitting, earlyPrompt, setBusy]);

  const loadStatus = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const res = await rpcStatusHariIni(token, deviceId);
    setLoading(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'WAJIB_GANTI_PIN') {
        handleRpcAuthError(res.kode);
        return;
      }
      setErrorMsg(res.pesan);
      return;
    }

    setStatusData(res.data);
    clock.syncFromServer(res.data.waktu_server);
  }, [token, deviceId, handleRpcAuthError, clock.syncFromServer]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!earlyPrompt || isSubmitting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEarlyPrompt(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [earlyPrompt, isSubmitting]);

  const jadwal = statusData?.jadwal ?? null;
  const presensi = statusData?.presensi ?? null;
  const mode: 'MASUK' | 'PULANG' =
    presensi?.tipe_absen === 'WFO' && presensi.status === 'MASUK'
      ? 'PULANG'
      : 'MASUK';

  const jamBuka = normalizeJamMenit(statusData?.jam_buka_absen, '04:30');
  const jamBukaTitik = formatTitikJam(jamBuka);
  const isLibur = Boolean(jadwal && jadwal.libur);
  const isAlreadyDone = Boolean(
    presensi &&
      (presensi.status === 'SELESAI' || presensi.tipe_absen !== 'WFO'),
  );
  const isBeforeOpen = Boolean(
    mode === 'MASUK' &&
      !presensi &&
      jadwal &&
      !jadwal.libur &&
      clock.jamWib < `${jamBuka}:00`,
  );
  const isAfterClose = Boolean(
    mode === 'MASUK' &&
      !presensi &&
      jadwal &&
      !jadwal.libur &&
      clock.jamWib > `${jadwal.pulang}:00`,
  );

  const buttonBlockedReason = !online
    ? 'Butuh internet untuk absen.'
    : isLibur
      ? 'Hari ini libur.'
      : isAlreadyDone
        ? 'Hari ini sudah tercatat. Bila salah, hubungi Admin SDM.'
        : isBeforeOpen
          ? `Absen masuk dibuka pukul ${jamBukaTitik} WIB.`
          : isAfterClose
            ? 'Absen masuk WFO sudah ditutup.'
            : null;

  const submitWfo = async (konfirmasiPulangCepat = false) => {
    if (!token || !online) {
      setErrorMsg('Butuh internet untuk absen.');
      return;
    }

    setErrorMsg(null);
    let coords = lastCoordsRef.current;

    // Saat konfirmasi pulang cepat (V6), gunakan koordinat segar (< 60 dtk) bila masih valid
    const canReuseCoords =
      konfirmasiPulangCepat &&
      coords !== null &&
      Date.now() - coords.capturedAt < 60_000;

    if (!canReuseCoords) {
      setPhase('gps');
      const geo = await ambilLokasiBrowser();
      if (!geo.ok) {
        setPhase('idle');
        setEarlyPrompt(null);
        setErrorMsg(geo.pesan);
        return;
      }
      coords = geo.coords;
      lastCoordsRef.current = coords;
    }

    setPhase('sending');

    if (mode === 'MASUK') {
      const res = await rpcAbsenMasukWfo({
        token,
        deviceId,
        idKlien: idKlienRef.current,
        lat: coords!.lat,
        lng: coords!.lng,
        akurasi: coords!.akurasi,
      });
      setPhase('idle');

      if (!res.ok) {
        if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'WAJIB_GANTI_PIN') {
          handleRpcAuthError(res.kode);
          return;
        }
        setErrorMsg(res.pesan);
        return;
      }

      if (!res.data.ok) {
        if (res.data.presensi) {
          setStatusData((prev) =>
            prev ? { ...prev, presensi: res.data.presensi ?? null } : prev,
          );
        }
        setErrorMsg(res.data.pesan);
        return;
      }

      const p = res.data.presensi;
      idKlienRef.current = createClientUuid();
      lastCoordsRef.current = null;
      showToast(
        `Absen masuk tercatat ${p.jam_masuk ?? ''} WIB (${
          p.status_masuk === 'TERLAMBAT'
            ? `Terlambat ${p.menit_terlambat} menit`
            : 'Tepat Waktu'
        }).`,
        'ok',
      );
      navigate('/absen', { replace: true });
      return;
    }

    // Mode PULANG
    const res = await rpcAbsenPulangWfo({
      token,
      deviceId,
      idKlien: idKlienRef.current,
      lat: coords!.lat,
      lng: coords!.lng,
      akurasi: coords!.akurasi,
      konfirmasiPulangCepat,
    });
    setPhase('idle');

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'WAJIB_GANTI_PIN') {
        setEarlyPrompt(null);
        handleRpcAuthError(res.kode);
        return;
      }
      setEarlyPrompt(null);
      setErrorMsg(res.pesan);
      return;
    }

    if (!res.data.ok) {
      const failData = res.data;
      if (failData.kode === 'KONFIRMASI_PULANG_CEPAT' && 'jam_server' in failData) {
        setEarlyPrompt({
          jamServer: String(failData.jam_server).slice(0, 8),
          jadwalPulang: String(failData.jadwal_pulang).slice(0, 8),
          menitPulangCepat: Number(failData.menit_pulang_cepat),
        });
        return;
      }
      setEarlyPrompt(null);
      if ('presensi' in failData && failData.presensi) {
        const existing = failData.presensi;
        setStatusData((prev) =>
          prev ? { ...prev, presensi: existing } : prev,
        );
      }
      if ('pesan' in failData) {
        setErrorMsg(failData.pesan);
      } else {
        setErrorMsg('Absen pulang gagal diproses. Coba lagi.');
      }
      return;
    }

    const p = res.data.presensi;
    idKlienRef.current = createClientUuid();
    lastCoordsRef.current = null;
    setEarlyPrompt(null);
    showToast(`Absen pulang tercatat ${p.jam_pulang ?? ''} WIB.`, 'ok');
    navigate('/absen', { replace: true });
  };

  const tanggalTampil = statusData
    ? formatTanggalPendekWib(statusData.tanggal)
    : clock.tanggalHariWib;

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="bg-surface border-b border-line sticky top-0 z-20">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => navigate('/absen')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:text-primary min-h-[44px] -ml-1 px-1 disabled:opacity-50"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Kembali
          </button>
          <h1 className="text-sm font-bold text-ink">Absen WFO</h1>
          <span className="w-16" aria-hidden="true" />
        </div>
      </header>

      <main className="flex-1 max-w-md w-full mx-auto px-4 py-6 flex flex-col gap-4">
        <section className="card-industrial p-6 text-center">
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
                  : `Jadwal: ${jadwal.masuk} - ${jadwal.pulang}`}
          </p>
        </section>

        {mode === 'PULANG' && presensi ? (
          <section className="card-industrial p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Sudah Absen Masuk
              </p>
              <p className="text-sm font-bold text-ink num-tabular mt-0.5">
                {presensi.jam_masuk} WIB
              </p>
            </div>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded border text-xs font-semibold ${
                presensi.status_masuk === 'TERLAMBAT'
                  ? 'bg-badge-late-bg text-badge-late-text border-badge-late-border'
                  : 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border'
              }`}
            >
              {presensi.status_masuk === 'TERLAMBAT'
                ? `Terlambat ${presensi.menit_terlambat} mnt`
                : 'Tepat Waktu'}
            </span>
          </section>
        ) : null}

        <section className="card-industrial p-5 text-center space-y-2">
          <div className="mx-auto h-11 w-11 rounded-md bg-primary-subtle text-primary flex items-center justify-center">
            <MapPin className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-ink leading-relaxed">
            Pastikan Anda di area PG Lestari dan GPS menyala.
          </p>
        </section>

        {errorMsg ? (
          <section
            role="alert"
            className="card-industrial p-5 border-badge-danger-border space-y-3"
          >
            <div className="flex items-start gap-2.5 text-badge-danger-text">
              <AlertCircle
                className="w-5 h-5 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider">
                  Absen Ditolak
                </p>
                <p className="text-sm mt-1 leading-relaxed">{errorMsg}</p>
              </div>
            </div>
            {!buttonBlockedReason ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void submitWfo(false)}
                className="btn-secondary w-full"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                COBA LAGI
              </button>
            ) : null}
          </section>
        ) : null}

        {isAlreadyDone ? (
          <section className="card-industrial p-4 text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-semibold bg-badge-ok-bg text-badge-ok-text border-badge-ok-border">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Absen hari ini sudah tercatat
            </div>
            <button
              type="button"
              onClick={() => navigate('/absen', { replace: true })}
              className="btn-secondary w-full"
            >
              Kembali ke Beranda
            </button>
          </section>
        ) : (
          <div className="mt-auto space-y-2.5 pt-2">
            {buttonBlockedReason ? (
              <p className="text-xs font-medium text-muted text-center">
                {buttonBlockedReason}
              </p>
            ) : null}

            <button
              type="button"
              disabled={loading || Boolean(buttonBlockedReason) || isSubmitting}
              onClick={() => void submitWfo(false)}
              className="btn-primary w-full min-h-[52px] text-base tracking-wide"
            >
              {phase === 'gps' ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  Mengambil lokasi...
                </>
              ) : phase === 'sending' ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  Mengirim...
                </>
              ) : mode === 'PULANG' ? (
                'ABSEN PULANG'
              ) : (
                'ABSEN MASUK'
              )}
            </button>
          </div>
        )}
      </main>

      {/* V6 - Modal Konfirmasi Pulang Cepat */}
      {earlyPrompt ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="early-checkout-title"
          onClick={(e) => {
            if (!isSubmitting && e.target === e.currentTarget) {
              setEarlyPrompt(null);
            }
          }}
        >
          <div className="card-industrial w-full max-w-sm p-6 space-y-4">
            <h2
              id="early-checkout-title"
              className="text-lg font-bold text-center text-ink tracking-wide"
            >
              PULANG CEPAT?
            </h2>

            <div className="border border-line rounded-md bg-canvas/60 p-4 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-muted">Jam server</span>
                <span className="font-bold text-ink num-tabular">
                  {earlyPrompt.jamServer} WIB
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Jadwal pulang</span>
                <span className="font-bold text-ink num-tabular">
                  {earlyPrompt.jadwalPulang} WIB
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-line">
                <span className="text-muted">Lebih awal</span>
                <span className="font-bold text-badge-early-text num-tabular">
                  {earlyPrompt.menitPulangCepat} menit
                </span>
              </div>
            </div>

            <div className="p-3 rounded-md border border-badge-late-border bg-badge-late-bg text-badge-late-text text-xs font-medium text-center leading-relaxed">
              Tidak bisa dibatalkan sendiri. Bila salah, hubungi Admin SDM.
            </div>

            <div className="space-y-3 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void submitWfo(true)}
                className="btn-primary w-full"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                    Mengirim...
                  </>
                ) : (
                  'Ya, absen pulang'
                )}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setEarlyPrompt(null)}
                className="btn-secondary w-full"
              >
                Kembali
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
