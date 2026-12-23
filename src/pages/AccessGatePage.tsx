import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Loader2,
  MoreVertical,
  Share,
  Smartphone,
} from 'lucide-react';
import { PinInput } from '../components/PinInput';
import { RunningTextBanner } from '../components/RunningTextBanner';
import { useAuth } from '../lib/auth';
import {
  canPromptInstall,
  detectMobilePlatform,
  getDeviceLabel,
  isInAppBrowser,
  isStandaloneMode,
  subscribeInstallPrompt,
  triggerInstallPrompt,
} from '../lib/pwa';
import { rpcLoginKaryawan, rpcPengaturanPublik } from '../lib/supabase';

/**
 * Gerbang Akses (Wireframe Bab 0):
 * - V1 Panduan Pasang Aplikasi (tab browser < 1024px saat wajib_standalone aktif)
 * - V2 Login umum (mode standalone atau wajib_standalone mati)
 * - V2 varian Login Admin SDM (tab browser >= 1024px saat wajib_standalone aktif, atau tautan dari V1)
 */
export function AccessGatePage() {
  const navigate = useNavigate();
  const { deviceId, sessionNotice, clearSessionNotice, establishSession } =
    useAuth();

  const [checkingConfig, setCheckingConfig] = useState(true);
  const [wajibStandalone, setWajibStandalone] = useState(true);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 1024px)').matches
      : false,
  );
  const [standalone, setStandalone] = useState(() => isStandaloneMode());
  const [manualAdminLogin, setManualAdminLogin] = useState(false);
  const [installReady, setInstallReady] = useState(() => canPromptInstall());
  const [installing, setInstalling] = useState(false);

  // State form Login V2
  const [idKaryawan, setIdKaryawan] = useState('');
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mobilePlatform = detectMobilePlatform();
  const inApp = isInAppBrowser();

  // Pantau lebar layar (batas 1024 px sesuai Wireframe Bab 0)
  useEffect(() => {
    const mqDesktop = window.matchMedia('(min-width: 1024px)');
    const onDesktopChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mqDesktop.addEventListener('change', onDesktopChange);
    return () => mqDesktop.removeEventListener('change', onDesktopChange);
  }, []);

  // Pantau perubahan mode standalone
  useEffect(() => {
    const mqStandalone = window.matchMedia('(display-mode: standalone)');
    const onStandaloneChange = () => {
      const next = isStandaloneMode();
      setStandalone(next);
      if (next) setManualAdminLogin(false);
    };
    mqStandalone.addEventListener('change', onStandaloneChange);
    return () => mqStandalone.removeEventListener('change', onStandaloneChange);
  }, []);

  // Pantau ketersediaan prompt install Chrome
  useEffect(() => {
    return subscribeInstallPrompt(() => {
      setInstallReady(canPromptInstall());
    });
  }, []);

  // Ambil wajib_standalone; bila server tidak terjangkau dianggap aktif (Wireframe Bab 0)
  useEffect(() => {
    let active = true;
    async function loadConfig() {
      const res = await rpcPengaturanPublik();
      if (!active) return;
      if (res.ok) {
        setWajibStandalone(Boolean(res.data.wajib_standalone));
      } else {
        setWajibStandalone(true);
      }
      setCheckingConfig(false);
    }
    void loadConfig();
    return () => {
      active = false;
    };
  }, []);

  const showGeneralLogin = standalone || !wajibStandalone;
  const showDesktopAdminLogin = !showGeneralLogin && isDesktop;
  const showMobileAdminLogin =
    !showGeneralLogin && !isDesktop && manualAdminLogin;
  const showInstallGuide = !showGeneralLogin && !isDesktop && !manualAdminLogin;
  const isAdminVariant = showDesktopAdminLogin || showMobileAdminLogin;

  async function handleInstallClick() {
    setInstalling(true);
    await triggerInstallPrompt();
    setInstallReady(canPromptInstall());
    setInstalling(false);
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    clearSessionNotice();

    const cleanId = idKaryawan.trim().toUpperCase();
    if (!cleanId) {
      setErrorMsg(
        isAdminVariant ? 'Masukkan ID Admin.' : 'Masukkan ID Karyawan.',
      );
      return;
    }
    if (pin.length !== 6) {
      setErrorMsg('PIN harus terdiri dari 6 angka.');
      return;
    }

    setSubmitting(true);
    const res = await rpcLoginKaryawan({
      idKaryawan: cleanId,
      pin,
      deviceId,
      deviceLabel: getDeviceLabel(),
      standalone: isStandaloneMode(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.pesan);
      return;
    }

    if (!res.data.ok) {
      setErrorMsg(res.data.pesan);
      if (res.data.kode === 'TERKUNCI') {
        setPin('');
      }
      return;
    }

    const profil = await establishSession(res.data.token, {
      id_karyawan: res.data.id_karyawan,
      nama: res.data.nama,
      peran: res.data.peran,
      wajib_ganti_pin: res.data.wajib_ganti_pin,
    });

    if (profil.wajib_ganti_pin) {
      navigate('/ganti-pin', { replace: true });
    } else if (profil.peran === 'ADMIN') {
      navigate('/admin', { replace: true });
    } else {
      navigate('/absen', { replace: true });
    }
  }

  if (checkingConfig) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
        <div className="card-industrial w-full max-w-sm p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-line animate-pulse shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-36 bg-line rounded animate-pulse" />
              <div className="h-3 w-44 bg-line/70 rounded animate-pulse" />
            </div>
          </div>
          <div className="h-11 w-full bg-line/70 rounded animate-pulse" />
          <div className="h-11 w-full bg-line/70 rounded animate-pulse" />
          <div className="h-11 w-full bg-line rounded animate-pulse" />
        </div>
      </div>
    );
  }

  // V1 - Panduan Pasang Aplikasi (tab browser HP saat wajib_standalone aktif)
  if (showInstallGuide) {
    const androidBlock = (
      <div
        key="android"
        className="border border-line rounded-md p-4 bg-canvas/50 space-y-3"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-ink">
          Android (Chrome)
        </p>
        {installReady ? (
          <button
            type="button"
            className="btn-primary w-full"
            disabled={installing}
            onClick={() => void handleInstallClick()}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            {installing ? 'Membuka...' : 'PASANG APLIKASI'}
          </button>
        ) : null}
        <p className="text-xs text-muted flex items-center gap-1.5">
          <MoreVertical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {installReady
              ? 'Atau lewat menu titik tiga:'
              : 'Lewat menu titik tiga Chrome:'}
          </span>
        </p>
        <ol className="text-sm text-ink space-y-1.5 pl-4 list-decimal">
          <li>
            Pilih &ldquo;Instal aplikasi&rdquo; atau &ldquo;Tambahkan ke layar
            utama&rdquo;
          </li>
          <li>Buka dari ikon Absensi di layar utama HP</li>
        </ol>
      </div>
    );

    const iosBlock = (
      <div
        key="ios"
        className="border border-line rounded-md p-4 bg-canvas/50 space-y-2.5"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-ink">
          iPhone (Safari)
        </p>
        <ol className="text-sm text-ink space-y-1.5 pl-4 list-decimal">
          <li className="flex items-start gap-1.5">
            <span>Ketuk tombol Bagikan</span>
            <Share
              className="w-4 h-4 text-muted shrink-0 mt-0.5"
              aria-hidden="true"
            />
          </li>
          <li>Pilih &ldquo;Tambah ke Layar Utama&rdquo;</li>
          <li>Buka dari ikon Absensi di layar utama HP</li>
        </ol>
      </div>
    );

    const orderedBlocks =
      mobilePlatform === 'ios'
        ? [iosBlock, androidBlock]
        : [androidBlock, iosBlock];

    return (
      <div className="min-h-screen bg-canvas flex flex-col">
        <RunningTextBanner />
        <div className="flex-1 flex flex-col items-center justify-center p-4 py-8">
        <div className="card-industrial w-full max-w-md overflow-hidden">
          <header className="px-5 py-4 border-b border-line bg-surface flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-primary text-white flex items-center justify-center font-bold text-sm tracking-wide shrink-0">
              LS
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-ink leading-tight">
                Absensi PG Lestari
              </h1>
              <p className="text-xs text-muted">PT Sinergi Gula Nusantara</p>
            </div>
          </header>

          <main className="p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-md bg-primary-subtle text-primary flex items-center justify-center shrink-0 mt-0.5">
                <Smartphone className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-ink">
                  Pasang dulu aplikasinya.
                </h2>
                <p className="text-sm text-muted mt-0.5 leading-snug">
                  Absen karyawan hanya bisa dari ikon di layar utama HP.
                </p>
              </div>
            </div>

            {orderedBlocks}

            <div
              className={
                inApp
                  ? 'border border-badge-late-border bg-badge-late-bg text-badge-late-text rounded-md p-3 text-xs font-medium leading-relaxed'
                  : 'border border-line bg-canvas text-muted rounded-md p-3 text-xs leading-relaxed'
              }
            >
              Terbuka dari WhatsApp? Pindahkan dulu ke Chrome atau Safari.
            </div>
          </main>

          <footer className="px-5 py-3 border-t border-line bg-canvas/40 text-center">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setManualAdminLogin(true);
              }}
              className="text-xs font-medium text-muted underline underline-offset-4 hover:text-primary min-h-[44px] px-3"
            >
              Login Admin SDM
            </button>
          </footer>
        </div>
        </div>
      </div>
    );
  }

  // V2 - Login (Umum atau Varian Login Admin SDM)
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <RunningTextBanner />
      <div className="flex-1 flex flex-col items-center justify-center p-4 py-8">
      <div
        className={`card-industrial w-full overflow-hidden ${
          isAdminVariant && isDesktop ? 'max-w-lg' : 'max-w-md'
        }`}
      >
        <header className="px-5 sm:px-6 py-5 border-b border-line bg-surface">
          {showMobileAdminLogin ? (
            <button
              type="button"
              onClick={() => {
                setManualAdminLogin(false);
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary mb-3 min-h-[44px] -ml-1 px-1"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Kembali ke panduan
            </button>
          ) : null}

          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-primary text-white flex items-center justify-center font-bold text-sm tracking-wide shrink-0">
              LS
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-ink leading-tight">
                {isAdminVariant
                  ? 'Absensi PG Lestari — Login Admin SDM'
                  : 'Absensi PG Lestari'}
              </h1>
              <p className="text-xs text-muted mt-0.5">
                PT Sinergi Gula Nusantara
              </p>
            </div>
          </div>
        </header>

        <form
          onSubmit={(e) => void handleLoginSubmit(e)}
          className="p-5 sm:p-6 space-y-4"
          noValidate
        >
          {sessionNotice ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-md border border-badge-late-border bg-badge-late-bg text-badge-late-text text-sm"
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{sessionNotice}</span>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="login-id"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              {isAdminVariant ? 'ID Admin' : 'ID Karyawan'}
            </label>
            <input
              id="login-id"
              name="id_karyawan"
              type="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="username"
              maxLength={40}
              disabled={submitting}
              value={idKaryawan}
              placeholder={isAdminVariant ? 'ADM-01' : 'LS-0123'}
              onChange={(e) => setIdKaryawan(e.target.value.toUpperCase())}
              className="min-h-[46px] w-full px-3.5 rounded-md border border-line bg-surface text-ink font-mono uppercase placeholder:text-muted/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas disabled:text-muted"
            />
          </div>

          <PinInput
            id="login-pin"
            label={isAdminVariant ? 'PIN' : 'PIN (6 angka)'}
            value={pin}
            onChange={setPin}
            disabled={submitting}
            autoComplete="current-password"
          />

          {errorMsg ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-md border border-badge-danger-border bg-badge-danger-bg text-badge-danger-text text-sm"
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full tracking-wide"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                MEMERIKSA...
              </>
            ) : (
              'MASUK'
            )}
          </button>

          {isAdminVariant ? (
            <p className="text-xs text-muted text-center pt-1">
              Karyawan: absen dilakukan dari aplikasi di HP.
            </p>
          ) : null}
        </form>
      </div>
      </div>
    </div>
  );
}
