import { useCallback, useEffect, useState } from 'react';

const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/**
 * Format jam WIB HH:mm:ss (24 jam) dari timestamp milidetik.
 */
export function formatJamWib(ms: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(new Date(ms))
    .replace(/\./g, ':');
}

/**
 * Format tanggal YYYY-MM-DD dalam zona Asia/Jakarta.
 */
export function getIsoDateWib(ms: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(ms));

  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/**
 * Format "Selasa, 05-01-2027" dari timestamp milidetik (zona WIB).
 */
export function formatTanggalHariWib(ms: number): string {
  const date = new Date(ms);
  const weekday = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
  }).format(date);
  const [y, m, d] = getIsoDateWib(ms).split('-');
  return `${weekday}, ${d}-${m}-${y}`;
}

/**
 * Format "Selasa, 05-01-2027" dari string tanggal ISO YYYY-MM-DD
 * (diparse pada jam 12:00 UTC agar tidak pernah bergeser karena timezone HP).
 */
export function formatTanggalPendekWib(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, y, m, d] = match;
  const safeMs = Date.UTC(Number(y), Number(m) - 1, Number(d), 12, 0, 0);
  const weekday = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
  }).format(new Date(safeMs));
  return `${weekday}, ${d}-${m}-${y}`;
}

/**
 * Format "05-01-2027" dari "YYYY-MM-DD".
 */
export function formatDdMmYyyy(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/**
 * Rapikan format jam "04:30" / "04:30:00" menjadi "HH:MM".
 */
export function normalizeJamMenit(
  val: string | null | undefined,
  fallback = '04:30',
): string {
  if (!val) return fallback;
  const clean = String(val).replace(/^"|"$/g, '').trim();
  const match = /^(\d{2}:\d{2})/.exec(clean);
  return match ? match[1] : fallback;
}

/**
 * Ubah "04:30" -> "04.30" sesuai pesan PRD 8.6.
 */
export function formatTitikJam(hhmm: string): string {
  return hhmm.slice(0, 5).replace(':', '.');
}

/**
 * Daftar pilihan bulan terakhir (format value YYYY-MM-01) untuk pemilih Riwayat (V8).
 */
export function buildDaftarBulan(
  anchorIsoDateWib: string,
  count = 12,
): Array<{ value: string; label: string }> {
  const match = /^(\d{4})-(\d{2})/.exec(anchorIsoDateWib);
  let year = match ? Number(match[1]) : new Date().getFullYear();
  let month = match ? Number(match[2]) : new Date().getMonth() + 1;

  const list: Array<{ value: string; label: string }> = [];
  for (let i = 0; i < count; i++) {
    const mm = String(month).padStart(2, '0');
    list.push({
      value: `${year}-${mm}-01`,
      label: `${NAMA_BULAN[month - 1]} ${year}`,
    });
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return list;
}

/**
 * Jam server tersinkronisasi (berjalan lokal tiap detik setelah menerima waktu_server).
 */
export function useSyncedClock() {
  const [offsetMs, setOffsetMs] = useState(0);
  const [synced, setSynced] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const syncFromServer = useCallback((serverIso: string) => {
    const ms = new Date(serverIso).getTime();
    if (!Number.isNaN(ms)) {
      setOffsetMs(ms - Date.now());
      setSynced(true);
    }
  }, []);

  const serverNowMs = nowMs + offsetMs;

  return {
    serverNowMs,
    synced,
    syncFromServer,
    jamWib: formatJamWib(serverNowMs),
    tanggalIsoWib: getIsoDateWib(serverNowMs),
    tanggalHariWib: formatTanggalHariWib(serverNowMs),
  };
}
