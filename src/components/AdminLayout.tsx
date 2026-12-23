import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  CalendarCheck,
  ChevronRight,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  ScrollText,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { ConfirmModal } from './ConfirmModal';
import { RunningTextBanner } from './RunningTextBanner';
import { useToast } from './Toast';

interface AdminShellContextValue {
  acquireAdminModal: () => () => void;
}

const AdminShellContext = createContext<AdminShellContextValue>({
  acquireAdminModal: () => () => undefined,
});

export function useHoldAdminModal(active: boolean): void {
  const { acquireAdminModal } = useContext(AdminShellContext);
  useEffect(() => {
    if (!active) return;
    return acquireAdminModal();
  }, [active, acquireAdminModal]);
}

const SIDEBAR_ITEMS = [
  { to: '/admin', label: 'Dashboard', Icon: LayoutDashboard, end: true },
  { to: '/admin/kehadiran', label: 'Kehadiran', Icon: CalendarCheck, end: false },
  { to: '/admin/karyawan', label: 'Karyawan', Icon: Users, end: false },
  { to: '/admin/rekap', label: 'Rekap & Laporan', Icon: FileSpreadsheet, end: false },
  { to: '/admin/pengaturan', label: 'Pengaturan', Icon: Settings, end: false },
  { to: '/admin/log', label: 'Log', Icon: ScrollText, end: false },
] as const;

const MORE_MENU_ITEMS = [
  { to: '/admin/rekap', label: 'Rekap & Laporan', Icon: FileSpreadsheet },
  { to: '/admin/pengaturan', label: 'Pengaturan', Icon: Settings },
  { to: '/admin/log', label: 'Log Aktivitas', Icon: ScrollText },
] as const;

/**
 * AdminLayout (PRD 8.2 & Wireframe V10/V25):
 * - Desktop (>= 1024px): Sidebar kiri 6 menu + profil Admin + Ganti PIN + Keluar.
 * - HP (< 1024px): Bottom Navigation 4 tombol (Dashboard, Kehadiran, Karyawan, Lainnya -> V25).
 */
export function AdminLayout({ children }: { children?: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const { profil, logout } = useAuth();

  const [modalCount, setModalCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const acquireAdminModal = useCallback(() => {
    setModalCount((c) => c + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setModalCount((c) => Math.max(0, c - 1));
    };
  }, []);

  const isMoreRouteActive =
    location.pathname.startsWith('/admin/rekap') ||
    location.pathname.startsWith('/admin/pengaturan') ||
    location.pathname.startsWith('/admin/log');

  const hideMobileNav = modalCount > 0 || moreOpen || confirmLogout;

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    setConfirmLogout(false);
    setMoreOpen(false);
    showToast('Sesi Admin telah berakhir.', 'info');
    navigate('/login', { replace: true });
  }

  return (
    <AdminShellContext.Provider value={{ acquireAdminModal }}>
      <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
        {/* Sidebar kiri khusus desktop (>= 1024px) */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 bg-surface border-r border-line lg:sticky lg:top-0 lg:h-screen">
          <div className="px-4 py-4 border-b border-line flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-primary text-white flex items-center justify-center font-bold text-xs tracking-wide shrink-0">
              LS
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink truncate">Absensi LS</p>
              <p className="text-xs text-muted truncate">Panel Admin SDM</p>
            </div>
          </div>

          <nav
            aria-label="Menu Admin"
            className="flex-1 p-3 space-y-1 overflow-y-auto"
          >
            {SIDEBAR_ITEMS.map(({ to, label, Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-semibold min-h-[44px] transition-colors ${
                    isActive
                      ? 'bg-primary-subtle text-primary'
                      : 'text-muted hover:text-ink hover:bg-canvas'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="p-3 border-t border-line space-y-2">
            <div className="px-2 py-1">
              <p className="text-sm font-semibold text-ink truncate">
                {profil?.nama} (ADMIN)
              </p>
              <p className="text-xs text-muted num-tabular truncate">
                {profil?.id_karyawan}
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary w-full justify-start"
              onClick={() =>
                navigate('/ganti-pin', {
                  state: { returnTo: location.pathname },
                })
              }
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              Ganti PIN
            </button>
            <button
              type="button"
              className="btn-secondary w-full justify-start text-badge-danger-text border-badge-danger-border hover:bg-badge-danger-bg"
              onClick={() => setConfirmLogout(true)}
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </aside>

        {/* Top bar ringkas khusus HP (< 1024px) */}
        <header className="lg:hidden bg-surface border-b border-line sticky top-0 z-20 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-md bg-primary text-white flex items-center justify-center font-bold text-xs shrink-0">
              LS
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink truncate">
                Absensi PG Lestari
              </p>
              <p className="text-[11px] text-muted truncate">
                {profil?.nama} ({profil?.id_karyawan})
              </p>
            </div>
          </div>
          <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-primary-subtle text-primary border-badge-ok-border shrink-0">
            ADMIN
          </span>
        </header>

        {/* Konten utama */}
        <div className="flex-1 min-w-0 flex flex-col">
          <RunningTextBanner />
          <main
            className={`flex-1 min-w-0 p-4 sm:p-6 ${
              hideMobileNav ? '' : 'pb-24 lg:pb-6'
            }`}
          >
            <div className="max-w-7xl mx-auto">{children ?? <Outlet />}</div>
          </main>
        </div>

        {/* Bottom Navigation 4 tombol khusus HP (< 1024px) */}
        {!hideMobileNav ? (
          <nav
            aria-label="Navigasi Admin HP"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface border-t border-line"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="grid grid-cols-4 h-16">
              <NavLink
                to="/admin"
                end
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-semibold transition-colors ${
                    isActive
                      ? 'text-primary bg-primary-subtle/50'
                      : 'text-muted hover:text-ink'
                  }`
                }
              >
                <LayoutDashboard className="w-5 h-5" aria-hidden="true" />
                <span>Dashboard</span>
              </NavLink>
              <NavLink
                to="/admin/kehadiran"
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-semibold transition-colors ${
                    isActive
                      ? 'text-primary bg-primary-subtle/50'
                      : 'text-muted hover:text-ink'
                  }`
                }
              >
                <CalendarCheck className="w-5 h-5" aria-hidden="true" />
                <span>Kehadiran</span>
              </NavLink>
              <NavLink
                to="/admin/karyawan"
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-semibold transition-colors ${
                    isActive
                      ? 'text-primary bg-primary-subtle/50'
                      : 'text-muted hover:text-ink'
                  }`
                }
              >
                <Users className="w-5 h-5" aria-hidden="true" />
                <span>Karyawan</span>
              </NavLink>
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-semibold transition-colors ${
                  isMoreRouteActive
                    ? 'text-primary bg-primary-subtle/50'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
                <span>Lainnya</span>
              </button>
            </div>
          </nav>
        ) : null}

        {/* V25 - Modal Menu Lainnya (Admin di HP) */}
        {moreOpen ? (
          <div
            className="lg:hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/45 p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="more-menu-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMoreOpen(false);
            }}
          >
            <div className="bg-surface border-t sm:border border-line rounded-t-lg sm:rounded-lg w-full max-w-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
                <h2
                  id="more-menu-title"
                  className="text-base font-bold text-ink"
                >
                  Lainnya
                </h2>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Tutup menu"
                  className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-canvas"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="divide-y divide-line">
                {MORE_MENU_ITEMS.map(({ to, label, Icon }) => (
                  <button
                    key={to}
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      navigate(to);
                    }}
                    className="w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-sm font-semibold text-ink hover:bg-canvas text-left"
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className="w-4 h-4 text-primary"
                        aria-hidden="true"
                      />
                      {label}
                    </span>
                    <ChevronRight
                      className="w-4 h-4 text-muted"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>

              <div className="border-t border-line bg-canvas/40 divide-y divide-line">
                <div className="px-5 py-3">
                  <p className="text-sm font-bold text-ink">
                    {profil?.nama} (ADMIN)
                  </p>
                  <p className="text-xs text-muted num-tabular">
                    {profil?.id_karyawan}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate('/ganti-pin', {
                      state: { returnTo: location.pathname },
                    });
                  }}
                  className="w-full px-5 py-3.5 min-h-[48px] flex items-center justify-between gap-3 text-sm font-semibold text-ink hover:bg-canvas text-left"
                >
                  <span className="flex items-center gap-3">
                    <KeyRound
                      className="w-4 h-4 text-muted"
                      aria-hidden="true"
                    />
                    Ganti PIN
                  </span>
                  <ChevronRight
                    className="w-4 h-4 text-muted"
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setConfirmLogout(true);
                  }}
                  className="w-full px-5 py-3.5 min-h-[48px] flex items-center gap-3 text-sm font-semibold text-badge-danger-text hover:bg-badge-danger-bg text-left"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Keluar
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <ConfirmModal
          open={confirmLogout}
          title="Keluar dari sesi Admin?"
          description="Anda perlu login kembali dengan ID Admin dan PIN untuk membuka panel Admin SDM."
          confirmLabel="Ya, keluar"
          variant="danger"
          loading={loggingOut}
          onCancel={() => setConfirmLogout(false)}
          onConfirm={() => void handleLogout()}
        />
      </div>
    </AdminShellContext.Provider>
  );
}
