import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../lib/auth';

/**
 * V28 - Akses Ditolak (Wireframe V28).
 */
export function AccessDeniedPage() {
  const navigate = useNavigate();
  const { profil } = useAuth();

  function handleBack() {
    if (!profil) {
      navigate('/login', { replace: true });
    } else if (profil.wajib_ganti_pin) {
      navigate('/ganti-pin', { replace: true });
    } else if (profil.peran === 'ADMIN') {
      navigate('/admin', { replace: true });
    } else {
      navigate('/absen', { replace: true });
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="card-industrial w-full max-w-sm p-6 text-center">
        <div className="mx-auto mb-4 h-12 w-12 rounded-md bg-badge-danger-bg border border-badge-danger-border text-badge-danger-text flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-bold text-ink mb-1.5">Akses ditolak</h1>
        <p className="text-sm text-muted mb-6">
          Anda tidak berhak membuka halaman ini.
        </p>
        <button
          type="button"
          className="btn-primary w-full"
          onClick={handleBack}
        >
          Kembali
        </button>
      </div>
    </div>
  );
}
