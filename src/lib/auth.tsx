import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getOrCreateDeviceId } from './pwa';
import {
  rpcLogout,
  rpcProfilSaya,
  type ProfilPengguna,
} from './supabase';

const SESSION_STORAGE_KEY = 'absensi_pgl_session_v1';

interface StoredSession {
  token: string;
  profil: ProfilPengguna;
}

function readStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (
      typeof parsed.token !== 'string' ||
      !parsed.token ||
      !parsed.profil ||
      typeof parsed.profil.id_karyawan !== 'string' ||
      (parsed.profil.peran !== 'KARYAWAN' && parsed.profil.peran !== 'ADMIN')
    ) {
      return null;
    }
    return parsed as StoredSession;
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Abaikan bila penyimpanan dibatasi browser
  }
}

interface AuthContextValue {
  loading: boolean;
  token: string | null;
  profil: ProfilPengguna | null;
  deviceId: string | null;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  establishSession: (
    nextToken: string,
    fallback: Pick<
      ProfilPengguna,
      'id_karyawan' | 'nama' | 'peran' | 'wajib_ganti_pin'
    >,
  ) => Promise<ProfilPengguna>;
  refreshProfil: () => Promise<void>;
  markPinChanged: () => void;
  logout: () => Promise<void>;
  handleRpcAuthError: (kode: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [profil, setProfil] = useState<ProfilPengguna | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(null);
  const profilRef = useRef<ProfilPengguna | null>(null);
  const deviceIdRef = useRef<string | null>(null);
  const needsOnlineRevalidate = useRef(false);

  tokenRef.current = token;
  profilRef.current = profil;
  deviceIdRef.current = deviceId;

  const clearSessionState = useCallback((notice: string | null = null) => {
    writeStoredSession(null);
    setToken(null);
    setProfil(null);
    setSessionNotice(notice);
    needsOnlineRevalidate.current = false;
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const validateToken = useCallback(
    async (tok: string, devId: string, silentIfOffline: boolean) => {
      const res = await rpcProfilSaya(tok, devId);
      if (res.ok && res.data.ok) {
        const freshProfil: ProfilPengguna = {
          id_karyawan: res.data.id_karyawan,
          nama: res.data.nama,
          bagian: res.data.bagian,
          jabatan: res.data.jabatan ?? null,
          peran: res.data.peran,
          device_label: res.data.device_label ?? null,
          wajib_ganti_pin: Boolean(res.data.wajib_ganti_pin),
        };
        setToken(tok);
        setProfil(freshProfil);
        writeStoredSession({ token: tok, profil: freshProfil });
        needsOnlineRevalidate.current = false;
        return;
      }

      if (!res.ok && res.kode === 'SESI_TIDAK_SAH') {
        clearSessionState(
          'Sesi Anda telah berakhir atau dicabut. Silakan masuk kembali.',
        );
        return;
      }

      if (
        !res.ok &&
        (res.kode === 'OFFLINE' || res.kode === 'NETWORK_ERROR') &&
        silentIfOffline
      ) {
        needsOnlineRevalidate.current = true;
        return;
      }

      if (!res.ok) {
        clearSessionState(null);
      }
    },
    [clearSessionState],
  );

  // Boot: muat device_id & periksa sesi tersimpan lewat profil_saya()
  useEffect(() => {
    let active = true;

    async function init() {
      const devId = await getOrCreateDeviceId();
      if (!active) return;
      setDeviceId(devId);
      deviceIdRef.current = devId;

      const stored = readStoredSession();
      if (!stored) {
        setLoading(false);
        return;
      }

      // Isi state sementara agar saat offline cangkang aplikasi tetap bisa dibuka (PRD 7.4)
      setToken(stored.token);
      setProfil(stored.profil);

      await validateToken(stored.token, devId, true);
      if (active) setLoading(false);
    }

    void init();
    return () => {
      active = false;
    };
  }, [validateToken]);

  // Validasi ulang otomatis saat koneksi kembali online
  useEffect(() => {
    const onOnline = () => {
      if (
        needsOnlineRevalidate.current &&
        tokenRef.current &&
        deviceIdRef.current
      ) {
        void validateToken(tokenRef.current, deviceIdRef.current, true);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [validateToken]);

  const establishSession = useCallback(
    async (
      nextToken: string,
      fallback: Pick<
        ProfilPengguna,
        'id_karyawan' | 'nama' | 'peran' | 'wajib_ganti_pin'
      >,
    ): Promise<ProfilPengguna> => {
      const devId = deviceIdRef.current ?? (await getOrCreateDeviceId());
      if (!deviceIdRef.current) {
        setDeviceId(devId);
        deviceIdRef.current = devId;
      }

      let nextProfil: ProfilPengguna = {
        id_karyawan: fallback.id_karyawan,
        nama: fallback.nama,
        bagian: '',
        jabatan: null,
        peran: fallback.peran,
        device_label: null,
        wajib_ganti_pin: Boolean(fallback.wajib_ganti_pin),
      };

      const res = await rpcProfilSaya(nextToken, devId);
      if (res.ok && res.data.ok) {
        nextProfil = {
          id_karyawan: res.data.id_karyawan,
          nama: res.data.nama,
          bagian: res.data.bagian,
          jabatan: res.data.jabatan ?? null,
          peran: res.data.peran,
          device_label: res.data.device_label ?? null,
          wajib_ganti_pin: Boolean(res.data.wajib_ganti_pin),
        };
      }

      setSessionNotice(null);
      setToken(nextToken);
      setProfil(nextProfil);
      writeStoredSession({ token: nextToken, profil: nextProfil });
      needsOnlineRevalidate.current = false;
      return nextProfil;
    },
    [],
  );

  const refreshProfil = useCallback(async () => {
    const tok = tokenRef.current;
    const devId = deviceIdRef.current;
    if (!tok || !devId) return;
    await validateToken(tok, devId, true);
  }, [validateToken]);

  const markPinChanged = useCallback(() => {
    const tok = tokenRef.current;
    const current = profilRef.current;
    if (!tok || !current) return;
    const updated: ProfilPengguna = { ...current, wajib_ganti_pin: false };
    setProfil(updated);
    writeStoredSession({ token: tok, profil: updated });
    void refreshProfil();
  }, [refreshProfil]);

  const logout = useCallback(async () => {
    const tok = tokenRef.current;
    if (tok) {
      await rpcLogout(tok);
    }
    // Keluar TIDAK menghapus device_id agar ikatan perangkat tetap terjaga (PRD 5.1 K8)
    clearSessionState(null);
  }, [clearSessionState]);

  const handleRpcAuthError = useCallback(
    (kode: string) => {
      if (kode === 'SESI_TIDAK_SAH') {
        clearSessionState(
          'Sesi Anda telah berakhir atau dicabut. Silakan masuk kembali.',
        );
      } else if (kode === 'WAJIB_GANTI_PIN') {
        const tok = tokenRef.current;
        const current = profilRef.current;
        if (tok && current) {
          const updated: ProfilPengguna = { ...current, wajib_ganti_pin: true };
          setProfil(updated);
          writeStoredSession({ token: tok, profil: updated });
        }
      }
    },
    [clearSessionState],
  );

  return (
    <AuthContext.Provider
      value={{
        loading,
        token,
        profil,
        deviceId,
        sessionNotice,
        clearSessionNotice,
        establishSession,
        refreshProfil,
        markPinChanged,
        logout,
        handleRpcAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  }
  return ctx;
}
