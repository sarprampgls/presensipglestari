import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { CalendarDays, MapPin, User } from 'lucide-react';
import { RunningTextBanner } from './RunningTextBanner';

interface UiBusyContextValue {
  isBusy: boolean;
  setBusy: (busy: boolean) => void;
  acquireBusy: () => () => void;
}

const UiBusyContext = createContext<UiBusyContextValue>({
  isBusy: false,
  setBusy: () => undefined,
  acquireBusy: () => () => undefined,
});

export function UiBusyProvider({ children }: { children: ReactNode }) {
  const [manualBusy, setManualBusy] = useState(false);
  const [holdCount, setHoldCount] = useState(0);

  const acquireBusy = useCallback(() => {
    setHoldCount((c) => c + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setHoldCount((c) => Math.max(0, c - 1));
    };
  }, []);

  return (
    <UiBusyContext.Provider
      value={{
        isBusy: manualBusy || holdCount > 0,
        setBusy: setManualBusy,
        acquireBusy,
      }}
    >
      {children}
    </UiBusyContext.Provider>
  );
}

export function useUiBusy(): UiBusyContextValue {
  return useContext(UiBusyContext);
}

/**
 * Tahan modal pembaruan PWA (V27) selama active === true (mis. form modal V12/V13 terbuka).
 */
export function useHoldPwaUpdate(active: boolean): void {
  const { acquireBusy } = useUiBusy();
  useEffect(() => {
    if (!active) return;
    return acquireBusy();
  }, [active, acquireBusy]);
}

interface EmployeeShellContextValue {
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
}

const EmployeeShellContext = createContext<EmployeeShellContextValue>({
  modalOpen: false,
  setModalOpen: () => undefined,
});

export function useEmployeeShell(): EmployeeShellContextValue {
  return useContext(EmployeeShellContext);
}

const NAV_ITEMS = [
  { to: '/absen', label: 'Absen', Icon: MapPin, end: true },
  { to: '/riwayat', label: 'Riwayat', Icon: CalendarDays, end: false },
  { to: '/profil', label: 'Profil', Icon: User, end: false },
] as const;

/**
 * Shell Karyawan (HP mobile-first) dengan Bottom Navigation 3 menu:
 * Absen (V4), Riwayat (V8), Profil (V9).
 * Otomatis disembunyikan saat modal terbuka (PRD 8.2 & Wireframe 2.2).
 */
export function EmployeeLayout() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <EmployeeShellContext.Provider value={{ modalOpen, setModalOpen }}>
      <div className="min-h-screen bg-canvas flex flex-col">
        <RunningTextBanner />
        <div className={`flex-1 ${modalOpen ? '' : 'pb-20'}`}>
          <Outlet />
        </div>

        {!modalOpen ? (
          <nav
            aria-label="Navigasi Karyawan"
            className="fixed bottom-0 left-0 right-0 z-30 bg-surface border-t border-line"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="max-w-md mx-auto grid grid-cols-3 h-16">
              {NAV_ITEMS.map(({ to, label, Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-1 min-h-[44px] text-xs font-semibold transition-colors ${
                      isActive
                        ? 'text-primary bg-primary-subtle/50'
                        : 'text-muted hover:text-ink'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </nav>
        ) : null}
      </div>
    </EmployeeShellContext.Provider>
  );
}
