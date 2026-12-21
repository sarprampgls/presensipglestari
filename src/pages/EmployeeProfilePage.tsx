import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Smartphone, User } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useEmployeeShell } from '../components/EmployeeLayout';
import { useToast } from '../components/Toast';
import { useAuth } from '../lib/auth';

/**
 * V9 - Profil Karyawan (PRD 5.1 K8 & Wireframe V9).
 */
export function EmployeeProfilePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { profil, logout } = useAuth();
  const { setModalOpen } = useEmployeeShell();

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setModalOpen(confirmLogout);
    return () => setModalOpen(false);
  }, [confirmLogout, setModalOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    setConfirmLogout(false);
    showToast('Anda telah keluar. Ikatan HP tetap tersimpan.', 'info');
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-surface border-b border-line sticky top-0 z-20">
        <div className="max-w-md mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <h1 className="text-base font-bold text-ink">Profil</h1>
          <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-primary-subtle text-primary border-badge-ok-border">
            KARYAWAN
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-4 space-y-4">
        <section className="card-industrial divide-y divide-line text-sm">
          <div className="p-4 flex items-center gap-3">
            <div className="h-11 w-11 rounded-md bg-primary-subtle text-primary flex items-center justify-center shrink-0">
              <User className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-ink truncate">{profil?.nama}</p>
              <p className="text-xs text-muted num-tabular">
                {profil?.id_karyawan}
              </p>
            </div>
          </div>

          <div className="px-4 py-3 flex justify-between gap-3">
            <span className="text-muted">Nama</span>
            <span className="font-semibold text-ink text-right">
              {profil?.nama || '-'}
            </span>
          </div>
          <div className="px-4 py-3 flex justify-between gap-3">
            <span className="text-muted">ID</span>
            <span className="font-semibold text-ink num-tabular text-right">
              {profil?.id_karyawan || '-'}
            </span>
          </div>
          <div className="px-4 py-3 flex justify-between gap-3">
            <span className="text-muted">Bagian</span>
            <span className="font-semibold text-ink text-right">
              {profil?.bagian || '-'}
            </span>
          </div>
          {profil?.jabatan ? (
            <div className="px-4 py-3 flex justify-between gap-3">
              <span className="text-muted">Jabatan</span>
              <span className="font-semibold text-ink text-right">
                {profil.jabatan}
              </span>
            </div>
          ) : null}
          <div className="px-4 py-3 flex justify-between items-center gap-3">
            <span className="text-muted inline-flex items-center gap-1.5">
              <Smartphone className="w-4 h-4" aria-hidden="true" />
              HP
            </span>
            <span className="font-semibold text-ink text-right">
              {profil?.device_label || 'Belum terikat'}
            </span>
          </div>
        </section>

        <section className="space-y-2.5">
          <button
            type="button"
            className="btn-secondary w-full"
            onClick={() =>
              navigate('/ganti-pin', { state: { returnTo: '/profil' } })
            }
          >
            <KeyRound className="w-4 h-4" aria-hidden="true" />
            Ganti PIN
          </button>

          <button
            type="button"
            className="btn-secondary w-full text-badge-danger-text border-badge-danger-border hover:bg-badge-danger-bg"
            onClick={() => setConfirmLogout(true)}
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Keluar
          </button>

          <p className="text-xs text-muted text-center pt-1">
            Keluar tidak melepas ikatan HP.
          </p>
        </section>
      </main>

      <ConfirmModal
        open={confirmLogout}
        title="Keluar dari aplikasi?"
        description="Keluar tidak melepas ikatan HP pada akun Anda. Anda perlu login kembali dengan ID dan PIN."
        confirmLabel="Ya, keluar"
        variant="danger"
        loading={loggingOut}
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => void handleLogout()}
      />
    </div>
  );
}
