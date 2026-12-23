import { useCallback, useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useToast } from './Toast';

interface PwaUpdateModalProps {
  /**
   * Ditahan selama ada absen/GPS yang sedang dikirim, modal konfirmasi V6/V7,
   * form modal Admin, atau modal PIN Sekali Tampil V17 (UiBusyProvider).
   */
  busy?: boolean;
}

const UPDATE_INTERVAL_MS = 15 * 60 * 1000; // 15 menit
const CHECK_THROTTLE_MS = 10 * 1000; // 10 detik
const RELOAD_COOLDOWN_MS = 30 * 1000; // 30 detik anti-loop reload
const RELOAD_GUARD_KEY = 'absensi_pwa_last_reload_at';
const PRE_RELOAD_TOAST_MS = 600;

/**
 * Pengelola pembaruan PWA otomatis (tanpa dialog klik manual).
 * - Mengecek Service Worker baru saat dibuka, kembali aktif, kembali online, dan tiap 15 menit.
 * - Menerapkan update otomatis hanya saat aplikasi tidak sibuk (busy === false).
 * - Tidak pernah menghapus localStorage / IndexedDB (sesi & ikatan HP tetap utuh).
 */
export function PwaUpdateModal({ busy = false }: PwaUpdateModalProps) {
  const { showToast } = useToast();
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const lastCheckAtRef = useRef(0);
  const updatingRef = useRef(false);
  const toastShownRef = useRef(false);

  const checkForUpdate = useCallback((force = false) => {
    const reg = registrationRef.current;
    if (!reg) return;
    if (updatingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (reg.installing) return;

    const now = Date.now();
    if (!force && now - lastCheckAtRef.current < CHECK_THROTTLE_MS) return;
    lastCheckAtRef.current = now;

    void reg.update().catch(() => undefined);
  }, []);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef.current = registration;
      // Cek pembaruan segera saat aplikasi dibuka
      checkForUpdate(true);
    },
  });

  // Pemicu cek update: kembali ke layar depan, kembali online, & berkala tiap 15 menit
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate(false);
      }
    };
    const onOnline = () => {
      checkForUpdate(false);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkForUpdate(true);
      }
    }, UPDATE_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
      window.clearInterval(intervalId);
    };
  }, [checkForUpdate]);

  // Terapkan pembaruan otomatis saat versi baru siap dan aplikasi tidak sibuk
  useEffect(() => {
    if (!needRefresh || busy || updatingRef.current) {
      return;
    }

    // Pengaman anti infinite reload loop menggunakan sessionStorage saja
    // (tidak menyentuh localStorage maupun IndexedDB sesi/perangkat).
    try {
      const lastReloadRaw = sessionStorage.getItem(RELOAD_GUARD_KEY);
      const lastReloadAt = lastReloadRaw ? Number(lastReloadRaw) : 0;
      if (
        Number.isFinite(lastReloadAt) &&
        lastReloadAt > 0 &&
        Date.now() - lastReloadAt < RELOAD_COOLDOWN_MS
      ) {
        return;
      }
    } catch {
      // Abaikan bila sessionStorage dibatasi browser
    }

    if (!toastShownRef.current) {
      toastShownRef.current = true;
      showToast('Memperbarui ke versi terbaru...', 'info');
    }

    const timer = window.setTimeout(() => {
      if (updatingRef.current) return;
      updatingRef.current = true;
      try {
        sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
      } catch {
        // Abaikan bila sessionStorage dibatasi browser
      }
      void updateServiceWorker(true);
    }, PRE_RELOAD_TOAST_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [needRefresh, busy, showToast, updateServiceWorker]);

  return null;
}
