import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, Lock } from 'lucide-react';
import { PinInput } from '../components/PinInput';
import { useToast } from '../components/Toast';
import { useAuth } from '../lib/auth';
import { validasiPinBaru } from '../lib/pwa';
import { rpcGantiPin } from '../lib/supabase';

/**
 * V3 - Ganti PIN (Wireframe V3):
 * - Mode wajib (login pertama / habis Reset PIN): tanpa tombol kembali, tanpa menu, tanpa PIN lama.
 * - Mode sukarela: dengan tombol kembali dan kolom PIN lama.
 */
export function ChangePinPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const { token, profil, deviceId, markPinChanged, handleRpcAuthError } =
    useAuth();

  const isMandatory = Boolean(profil?.wajib_ganti_pin);
  const rawReturn = (location.state as { returnTo?: string } | null)?.returnTo;
  const safeReturnTo =
    rawReturn === '/profil' ||
    rawReturn === '/absen' ||
    rawReturn === '/admin' ||
    (typeof rawReturn === 'string' && rawReturn.startsWith('/admin/'))
      ? rawReturn
      : null;
  const homePath =
    !isMandatory && safeReturnTo
      ? safeReturnTo
      : profil?.peran === 'ADMIN'
        ? '/admin'
        : '/absen';

  const [pinLama, setPinLama] = useState('');
  const [pinBaru, setPinBaru] = useState('');
  const [ulangiPin, setUlangiPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!token || !profil) {
      navigate('/login', { replace: true });
      return;
    }

    if (!isMandatory && pinLama.length !== 6) {
      setErrorMsg('Masukkan PIN lama (6 angka).');
      return;
    }

    const strengthError = validasiPinBaru(pinBaru);
    if (strengthError) {
      setErrorMsg(strengthError);
      return;
    }

    if (!isMandatory && pinBaru === pinLama) {
      setErrorMsg('PIN baru harus berbeda dari PIN sekarang.');
      return;
    }

    if (ulangiPin !== pinBaru) {
      setErrorMsg('Ulangi PIN baru tidak cocok.');
      return;
    }

    setSubmitting(true);
    const res = await rpcGantiPin({
      token,
      deviceId,
      pinBaru,
      pinLama: isMandatory ? null : pinLama,
    });
    setSubmitting(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH') {
        handleRpcAuthError(res.kode);
        navigate('/login', { replace: true });
        return;
      }
      setErrorMsg(res.pesan);
      return;
    }

    if (!res.data.ok) {
      setErrorMsg(res.data.pesan);
      return;
    }

    markPinChanged();
    showToast('PIN baru berhasil disimpan.', 'ok');
    navigate(homePath, { replace: true });
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4 py-8">
      <div className="card-industrial w-full max-w-md overflow-hidden">
        <header className="px-5 sm:px-6 py-4 border-b border-line bg-surface">
          {!isMandatory ? (
            <button
              type="button"
              onClick={() => navigate(homePath)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary mb-2 min-h-[44px] -ml-1 px-1"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Kembali
            </button>
          ) : null}

          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-primary-subtle text-primary flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold text-ink">Ganti PIN</h1>
              <p className="text-xs text-muted num-tabular">
                {profil?.id_karyawan} — {profil?.nama}
              </p>
            </div>
          </div>
        </header>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="p-5 sm:p-6 space-y-4"
          noValidate
        >
          {isMandatory ? (
            <div className="p-3 rounded-md border border-badge-late-border bg-badge-late-bg text-badge-late-text text-sm font-medium">
              Anda wajib mengganti PIN awal sebelum menggunakan aplikasi.
            </div>
          ) : null}

          {!isMandatory ? (
            <PinInput
              id="pin-lama"
              label="PIN lama"
              value={pinLama}
              onChange={setPinLama}
              disabled={submitting}
              autoComplete="current-password"
            />
          ) : null}

          <PinInput
            id="pin-baru"
            label="PIN baru"
            value={pinBaru}
            onChange={setPinBaru}
            disabled={submitting}
            autoComplete="new-password"
          />

          <PinInput
            id="pin-ulangi"
            label="Ulangi PIN baru"
            value={ulangiPin}
            onChange={setUlangiPin}
            disabled={submitting}
            autoComplete="new-password"
            hint="Jangan angka kembar (111111) atau berurutan (123456)."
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
                MENYIMPAN...
              </>
            ) : (
              'SIMPAN PIN'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
