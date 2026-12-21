import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

interface PwaUpdateModalProps {
  /**
   * Ditahan selama ada absen yang sedang dikirim atau form Admin yang sedang diisi (Wireframe V27).
   */
  busy?: boolean;
}

export function PwaUpdateModal({ busy = false }: PwaUpdateModalProps) {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh || busy) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-update-title"
    >
      <div className="card-industrial w-full max-w-sm p-6 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-md bg-primary-subtle text-primary">
          <RefreshCw className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2
          id="pwa-update-title"
          className="text-base font-semibold text-ink mb-1"
        >
          Versi baru tersedia
        </h2>
        <p className="text-sm text-muted mb-5">
          Muat ulang aplikasi agar seluruh perangkat memakai versi terbaru.
        </p>
        <button
          type="button"
          className="btn-primary w-full"
          onClick={() => updateServiceWorker(true)}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Muat ulang
        </button>
      </div>
    </div>
  );
}
