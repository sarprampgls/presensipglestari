const DEVICE_STORAGE_KEY = 'absensi_pgl_device_id';
const IDB_NAME = 'absensi_pgl_meta';
const IDB_STORE = 'kv';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<() => void>();

function notifyInstallListeners(): void {
  installListeners.forEach((cb) => cb());
}

// Tangkap beforeinstallprompt sedini mungkin agar event Chrome tidak terlewat saat memuat config
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyInstallListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifyInstallListeners();
  });
}

export function subscribeInstallPrompt(cb: () => void): () => void {
  installListeners.add(cb);
  return () => {
    installListeners.delete(cb);
  };
}

export function canPromptInstall(): boolean {
  return deferredPrompt !== null;
}

export async function triggerInstallPrompt(): Promise<
  'accepted' | 'dismissed' | 'unavailable'
> {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notifyInstallListeners();
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    return outcome;
  } catch {
    return 'unavailable';
  }
}

/**
 * Deteksi apakah aplikasi dibuka dari ikon layar utama (mode standalone PWA).
 */
export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const mqStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
    true;
  return mqStandalone || iosStandalone;
}

/**
 * Deteksi sistem operasi HP untuk mengurutkan panduan pasang (Wireframe V1).
 */
export function detectMobilePlatform(): 'ios' | 'android' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  if (
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
  ) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  return 'other';
}

/**
 * Deteksi browser internal aplikasi pesan/sosmed (WhatsApp, Instagram, Facebook, Line).
 */
export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /WhatsApp|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
}

/**
 * Label perangkat ringkas untuk tampilan Admin (bukan untuk keputusan keamanan).
 */
export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Tidak diketahui';
  const ua = navigator.userAgent;

  let os = 'Perangkat';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return `${os} - ${browser}`.slice(0, 80);
}

/**
 * Validasi kekuatan PIN baru (meniru privat.pin_kuat di database).
 * Mengembalikan pesan error dalam bahasa Indonesia, atau null bila sah.
 */
export function validasiPinBaru(pin: string): string | null {
  if (!/^[0-9]{6}$/.test(pin)) {
    return 'PIN baru harus terdiri dari 6 angka.';
  }
  if (pin === pin[0].repeat(6)) {
    return 'PIN tidak boleh angka kembar (contoh 111111).';
  }
  if ('01234567890'.includes(pin) || '09876543210'.includes(pin)) {
    return 'PIN tidak boleh angka berurutan (contoh 123456).';
  }
  return null;
}

export function createClientUuid(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function generateUuid(): string {
  return createClientUuid();
}

function openMetaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openMetaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () =>
        resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  const db = await openMetaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Mengambil atau membuat device_id acak yang disimpan ganda di localStorage + IndexedDB (PRD 3.4).
 */
export async function getOrCreateDeviceId(): Promise<string> {
  let lsValue: string | null = null;
  try {
    lsValue = localStorage.getItem(DEVICE_STORAGE_KEY);
  } catch {
    lsValue = null;
  }

  const idbValue = await idbGet(DEVICE_STORAGE_KEY);
  const existing = lsValue || idbValue;

  if (existing) {
    if (!lsValue) {
      try {
        localStorage.setItem(DEVICE_STORAGE_KEY, existing);
      } catch {
        // Abaikan jika penyimpanan dibatasi
      }
    }
    if (!idbValue) {
      await idbSet(DEVICE_STORAGE_KEY, existing);
    }
    return existing;
  }

  const created = generateUuid();
  try {
    localStorage.setItem(DEVICE_STORAGE_KEY, created);
  } catch {
    // Abaikan jika penyimpanan dibatasi
  }
  await idbSet(DEVICE_STORAGE_KEY, created);
  return created;
}
