import type { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import {
  EmployeeLayout,
  UiBusyProvider,
  useUiBusy,
} from './components/EmployeeLayout';
import { PwaUpdateModal } from './components/PwaUpdateModal';
import { ToastProvider } from './components/Toast';
import { AuthProvider, useAuth } from './lib/auth';
import type { PeranPengguna } from './lib/supabase';
import { AccessDeniedPage } from './pages/AccessDeniedPage';
import { AccessGatePage } from './pages/AccessGatePage';
import { AdminAttendancePage } from './pages/AdminAttendancePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminEmployeesPage } from './pages/AdminEmployeesPage';
import { AdminLogsPage } from './pages/AdminLogsPage';
import { AdminRekapPage } from './pages/AdminRekapPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { ChangePinPage } from './pages/ChangePinPage';
import { EmployeeHistoryPage } from './pages/EmployeeHistoryPage';
import { EmployeeHomePage } from './pages/EmployeeHomePage';
import { EmployeeProfilePage } from './pages/EmployeeProfilePage';
import { EmployeeWfoPage } from './pages/EmployeeWfoPage';

export const APP_ROUTES = {
  ROOT: '/',
  LOGIN: '/login',
  GANTI_PIN: '/ganti-pin',
  ABSEN: '/absen',
  ABSEN_WFO: '/absen/wfo',
  RIWAYAT: '/riwayat',
  PROFIL: '/profil',
  ADMIN: '/admin',
  ADMIN_KEHADIRAN: '/admin/kehadiran',
  ADMIN_KARYAWAN: '/admin/karyawan',
  ADMIN_REKAP: '/admin/rekap',
  ADMIN_PENGATURAN: '/admin/pengaturan',
  ADMIN_LOG: '/admin/log',
  DITOLAK: '/ditolak',
} as const;

function BootLoader() {
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="card-industrial w-full max-w-xs p-5 text-center space-y-3">
        <div className="mx-auto h-10 w-10 rounded-md bg-primary text-white flex items-center justify-center font-bold text-sm">
          PGL
        </div>
        <p className="text-sm font-medium text-muted">Memeriksa sesi...</p>
      </div>
    </div>
  );
}

function RootRedirect() {
  const { loading, profil } = useAuth();
  if (loading) return <BootLoader />;
  if (!profil) return <Navigate to={APP_ROUTES.LOGIN} replace />;
  if (profil.wajib_ganti_pin) {
    return <Navigate to={APP_ROUTES.GANTI_PIN} replace />;
  }
  return (
    <Navigate
      to={profil.peran === 'ADMIN' ? APP_ROUTES.ADMIN : APP_ROUTES.ABSEN}
      replace
    />
  );
}

function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const { loading, profil } = useAuth();
  if (loading) return <BootLoader />;
  if (profil) {
    if (profil.wajib_ganti_pin) {
      return <Navigate to={APP_ROUTES.GANTI_PIN} replace />;
    }
    return (
      <Navigate
        to={profil.peran === 'ADMIN' ? APP_ROUTES.ADMIN : APP_ROUTES.ABSEN}
        replace
      />
    );
  }
  return <>{children}</>;
}

function RequireSessionRoute({ children }: { children: ReactNode }) {
  const { loading, profil } = useAuth();
  if (loading) return <BootLoader />;
  if (!profil) return <Navigate to={APP_ROUTES.LOGIN} replace />;
  return <>{children}</>;
}

function RequireRoleRoute({
  role,
  children,
}: {
  role: PeranPengguna;
  children: ReactNode;
}) {
  const { loading, profil } = useAuth();
  if (loading) return <BootLoader />;
  if (!profil) return <Navigate to={APP_ROUTES.LOGIN} replace />;
  if (profil.wajib_ganti_pin) {
    return <Navigate to={APP_ROUTES.GANTI_PIN} replace />;
  }
  if (profil.peran !== role) {
    return <AccessDeniedPage />;
  }
  return <>{children}</>;
}

function AppUpdateHost() {
  const { isBusy } = useUiBusy();
  return <PwaUpdateModal busy={isBusy} />;
}

export function App() {
  return (
    <ToastProvider>
      <UiBusyProvider>
        <AuthProvider>
          <HashRouter>
            <Routes>
              <Route path={APP_ROUTES.ROOT} element={<RootRedirect />} />
              <Route
                path={APP_ROUTES.LOGIN}
                element={
                  <GuestOnlyRoute>
                    <AccessGatePage />
                  </GuestOnlyRoute>
                }
              />
              <Route
                path={APP_ROUTES.GANTI_PIN}
                element={
                  <RequireSessionRoute>
                    <ChangePinPage />
                  </RequireSessionRoute>
                }
              />

              {/* V5 berdiri sendiri tanpa Bottom Navigation */}
              <Route
                path={APP_ROUTES.ABSEN_WFO}
                element={
                  <RequireRoleRoute role="KARYAWAN">
                    <EmployeeWfoPage />
                  </RequireRoleRoute>
                }
              />

              {/* V4, V8, V9 memakai Bottom Navigation 3 menu */}
              <Route
                element={
                  <RequireRoleRoute role="KARYAWAN">
                    <EmployeeLayout />
                  </RequireRoleRoute>
                }
              >
                <Route path={APP_ROUTES.ABSEN} element={<EmployeeHomePage />} />
                <Route
                  path={APP_ROUTES.RIWAYAT}
                  element={<EmployeeHistoryPage />}
                />
                <Route
                  path={APP_ROUTES.PROFIL}
                  element={<EmployeeProfilePage />}
                />
              </Route>

              {/* Panel Admin SDM (V10–V24 lengkap) */}
              <Route
                element={
                  <RequireRoleRoute role="ADMIN">
                    <AdminLayout />
                  </RequireRoleRoute>
                }
              >
                <Route path={APP_ROUTES.ADMIN} element={<AdminDashboardPage />} />
                <Route
                  path={APP_ROUTES.ADMIN_KEHADIRAN}
                  element={<AdminAttendancePage />}
                />
                <Route
                  path={APP_ROUTES.ADMIN_KARYAWAN}
                  element={<AdminEmployeesPage />}
                />
                <Route
                  path={APP_ROUTES.ADMIN_REKAP}
                  element={<AdminRekapPage />}
                />
                <Route
                  path={APP_ROUTES.ADMIN_PENGATURAN}
                  element={<AdminSettingsPage />}
                />
                <Route
                  path={APP_ROUTES.ADMIN_LOG}
                  element={<AdminLogsPage />}
                />
              </Route>

              <Route path={APP_ROUTES.DITOLAK} element={<AccessDeniedPage />} />
              <Route
                path="*"
                element={<Navigate to={APP_ROUTES.ROOT} replace />}
              />
            </Routes>
          </HashRouter>
          <AppUpdateHost />
        </AuthProvider>
      </UiBusyProvider>
    </ToastProvider>
  );
}

export default App;
