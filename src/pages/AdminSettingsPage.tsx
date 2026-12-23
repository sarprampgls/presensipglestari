import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarOff,
  FileText,
  Loader2,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  Clock,
  Trash2,
  Users,
} from 'lucide-react';
import { useHoldAdminModal } from '../components/AdminLayout';
import { ConfirmModal } from '../components/ConfirmModal';
import { useHoldPwaUpdate } from '../components/EmployeeLayout';
import { HolidayFormModal } from '../components/HolidayFormModal';
import { PiketFormModal } from '../components/PiketFormModal';
import { useToast } from '../components/Toast';
import { useAuth } from '../lib/auth';
import {
  rpcAdmDaftarPiket,
  rpcAdmHapusHariLibur,
  rpcAdmHapusPiket,
  rpcAdmSimpanPengaturan,
  type HariKerjaKey,
  type HariLiburItem,
  type JadwalMingguan,
  type JenisHariLibur,
  type PengaturanSistem,
  type PiketLiburItem,
} from '../lib/supabase';
import { formatDdMmYyyy, normalizeJamMenit } from '../lib/waktu';

const HARI_LABELS: Array<{ key: HariKerjaKey; label: string }> = [
  { key: '1', label: 'Senin' },
  { key: '2', label: 'Selasa' },
  { key: '3', label: 'Rabu' },
  { key: '4', label: 'Kamis' },
  { key: '5', label: 'Jumat' },
  { key: '6', label: 'Sabtu' },
];

function labelJenisLibur(jenis: JenisHariLibur): string {
  if (jenis === 'CUTI_BERSAMA') return 'Cuti Bersama';
  if (jenis === 'LIBUR_PABRIK') return 'Libur Pabrik';
  return 'Libur Nasional';
}

function normalizeJadwal(jadwal: JadwalMingguan): JadwalMingguan {
  return {
    '1': {
      masuk: normalizeJamMenit(jadwal['1']?.masuk, '06:30'),
      pulang: normalizeJamMenit(jadwal['1']?.pulang, '15:00'),
    },
    '2': {
      masuk: normalizeJamMenit(jadwal['2']?.masuk, '06:30'),
      pulang: normalizeJamMenit(jadwal['2']?.pulang, '15:00'),
    },
    '3': {
      masuk: normalizeJamMenit(jadwal['3']?.masuk, '06:30'),
      pulang: normalizeJamMenit(jadwal['3']?.pulang, '15:00'),
    },
    '4': {
      masuk: normalizeJamMenit(jadwal['4']?.masuk, '06:30'),
      pulang: normalizeJamMenit(jadwal['4']?.pulang, '15:00'),
    },
    '5': {
      masuk: normalizeJamMenit(jadwal['5']?.masuk, '06:00'),
      pulang: normalizeJamMenit(jadwal['5']?.pulang, '11:00'),
    },
    '6': {
      masuk: normalizeJamMenit(jadwal['6']?.masuk, '06:30'),
      pulang: normalizeJamMenit(jadwal['6']?.pulang, '11:30'),
    },
  };
}

/**
 * V22 - Pengaturan Sistem (PRD 5.2 A5 & Wireframe V22-V23).
 * Satu halaman 5 bagian dengan tombol simpan terpisah per bagian.
 */
export function AdminSettingsPage() {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 1. Lokasi & GPS
  const [lokNama, setLokNama] = useState('PG Lestari');
  const [lokLat, setLokLat] = useState('-7.0000000');
  const [lokLng, setLokLng] = useState('112.0000000');
  const [radiusM, setRadiusM] = useState('50');
  const [maksAkurasiM, setMaksAkurasiM] = useState('50');
  const [locatingGps, setLocatingGps] = useState(false);
  const [savingLokasi, setSavingLokasi] = useState(false);
  const [errLokasi, setErrLokasi] = useState<string | null>(null);

  // 2. Jadwal
  const [jamBukaAbsen, setJamBukaAbsen] = useState('04:30');
  const [jadwal, setJadwal] = useState<JadwalMingguan>(() =>
    normalizeJadwal({
      '1': { masuk: '06:30', pulang: '15:00' },
      '2': { masuk: '06:30', pulang: '15:00' },
      '3': { masuk: '06:30', pulang: '15:00' },
      '4': { masuk: '06:30', pulang: '15:00' },
      '5': { masuk: '06:00', pulang: '11:00' },
      '6': { masuk: '06:30', pulang: '11:30' },
    }),
  );
  const [savingJadwal, setSavingJadwal] = useState(false);
  const [errJadwal, setErrJadwal] = useState<string | null>(null);

  // 3. Keamanan
  const [wajibStandalone, setWajibStandalone] = useState(true);
  const [savedWajibStandalone, setSavedWajibStandalone] = useState(true);
  const [savingKeamanan, setSavingKeamanan] = useState(false);
  const [confirmDisableStandalone, setConfirmDisableStandalone] =
    useState(false);

  // 4. Hari Libur & Piket Hari Libur
  const [hariLibur, setHariLibur] = useState<HariLiburItem[]>([]);
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [holidayToDelete, setHolidayToDelete] = useState<HariLiburItem | null>(
    null,
  );
  const [deletingHoliday, setDeletingHoliday] = useState(false);

  const [piketList, setPiketList] = useState<PiketLiburItem[]>([]);
  const [loadingPiket, setLoadingPiket] = useState(false);
  const [piketModalOpen, setPiketModalOpen] = useState(false);
  const [piketInitialTanggal, setPiketInitialTanggal] = useState('');
  const [piketToDelete, setPiketToDelete] = useState<PiketLiburItem | null>(
    null,
  );
  const [deletingPiket, setDeletingPiket] = useState(false);

  // 5. Kop Laporan
  const [kopPerusahaan, setKopPerusahaan] = useState(
    'PT Sinergi Gula Nusantara',
  );
  const [kopPabrik, setKopPabrik] = useState('Pabrik Gula Lestari');
  const [kopAlamat, setKopAlamat] = useState('');
  const [kopDibuatJabatan, setKopDibuatJabatan] = useState('Admin HRD/SDM');
  const [kopDibuatNama, setKopDibuatNama] = useState('');
  const [kopMengetahuiJabatan, setKopMengetahuiJabatan] =
    useState('Pejabat SDM');
  const [kopMengetahuiNama, setKopMengetahuiNama] = useState('');
  const [savingKop, setSavingKop] = useState(false);
  const [errKop, setErrKop] = useState<string | null>(null);

  const anyConfirmOpen =
    confirmDisableStandalone ||
    holidayToDelete !== null ||
    piketToDelete !== null;
  useHoldPwaUpdate(anyConfirmOpen);
  useHoldAdminModal(anyConfirmOpen);

  const hydrate = useCallback(
    (p: PengaturanSistem, list: HariLiburItem[]) => {
      setLokNama(p.lokasi?.nama ?? 'PG Lestari');
      setLokLat(
        typeof p.lokasi?.lat === 'number' ? p.lokasi.lat.toFixed(7) : '-7.0000000',
      );
      setLokLng(
        typeof p.lokasi?.lng === 'number' ? p.lokasi.lng.toFixed(7) : '112.0000000',
      );
      setRadiusM(String(p.radius_m ?? 50));
      setMaksAkurasiM(String(p.maks_akurasi_m ?? 50));

      setJamBukaAbsen(normalizeJamMenit(p.jam_buka_absen, '04:30'));
      setJadwal(normalizeJadwal(p.jadwal));

      const ws = Boolean(p.wajib_standalone);
      setWajibStandalone(ws);
      setSavedWajibStandalone(ws);

      setHariLibur(list ?? []);

      setKopPerusahaan(
        p.kop_laporan?.perusahaan ?? 'PT Sinergi Gula Nusantara',
      );
      setKopPabrik(p.kop_laporan?.pabrik ?? 'Pabrik Gula Lestari');
      setKopAlamat(p.kop_laporan?.alamat ?? '');
      setKopDibuatJabatan(
        p.kop_laporan?.dibuat_oleh?.jabatan ?? 'Admin HRD/SDM',
      );
      setKopDibuatNama(p.kop_laporan?.dibuat_oleh?.nama ?? '');
      setKopMengetahuiJabatan(
        p.kop_laporan?.mengetahui?.jabatan ?? 'Pejabat SDM',
      );
      setKopMengetahuiNama(p.kop_laporan?.mengetahui?.nama ?? '');
    },
    [],
  );

  const loadPiket = useCallback(async () => {
    if (!token) return;
    setLoadingPiket(true);
    const res = await rpcAdmDaftarPiket({ token });
    setLoadingPiket(false);
    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      return;
    }
    setPiketList(res.data.daftar);
  }, [token, handleRpcAuthError]);

  const loadSettings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError(null);
    const res = await rpcAdmSimpanPengaturan({ token });
    setLoading(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      setLoadError(res.pesan);
      return;
    }

    if (!res.data.ok) {
      setLoadError(res.data.pesan);
      return;
    }

    hydrate(res.data.pengaturan, res.data.hari_libur);
    void loadPiket();
  }, [token, hydrate, handleRpcAuthError, loadPiket]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const parsedLat = Number(lokLat);
  const parsedLng = Number(lokLng);
  const isDefaultPlaceholderCoords =
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    Math.abs(parsedLat - -7) < 0.0001 &&
    Math.abs(parsedLng - 112) < 0.0001;

  function handlePakaiLokasiSaya() {
    setErrLokasi(null);
    if (!navigator.geolocation) {
      setErrLokasi('Browser ini tidak mendukung fitur lokasi (GPS).');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        setLokLat(pos.coords.latitude.toFixed(7));
        setLokLng(pos.coords.longitude.toFixed(7));
        showToast(
          `Koordinat diperbarui (akurasi sekitar ±${Math.round(pos.coords.accuracy)} m). Jangan lupa klik Simpan Lokasi.`,
          'info',
        );
      },
      (err) => {
        setLocatingGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          setErrLokasi(
            'Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser/HP.',
          );
        } else {
          setErrLokasi('Gagal mendapatkan lokasi GPS. Coba di ruang terbuka.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function handleSaveLokasi() {
    if (!token) return;
    setErrLokasi(null);

    const nama = lokNama.trim();
    const lat = Number(lokLat);
    const lng = Number(lokLng);
    const radius = Number(radiusM);
    const akurasi = Number(maksAkurasiM);

    if (!nama) {
      setErrLokasi('Nama lokasi wajib diisi.');
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setErrLokasi('Lintang tidak valid (rentang -90 hingga 90).');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setErrLokasi('Bujur tidak valid (rentang -180 hingga 180).');
      return;
    }
    if (!Number.isInteger(radius) || radius < 10 || radius > 500) {
      setErrLokasi('Radius wajib bilangan bulat antara 10 hingga 500 meter.');
      return;
    }
    if (!Number.isInteger(akurasi) || akurasi < 10 || akurasi > 200) {
      setErrLokasi(
        'Batas akurasi wajib bilangan bulat antara 10 hingga 200 meter.',
      );
      return;
    }

    setSavingLokasi(true);
    const res = await rpcAdmSimpanPengaturan({
      token,
      pengaturan: {
        lokasi: { nama, lat, lng },
        radius_m: radius,
        maks_akurasi_m: akurasi,
      },
    });
    setSavingLokasi(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      setErrLokasi(res.pesan);
      return;
    }
    if (!res.data.ok) {
      setErrLokasi(res.data.pesan);
      return;
    }

    hydrate(res.data.pengaturan, res.data.hari_libur);
    showToast('Pengaturan lokasi & GPS berhasil disimpan.', 'ok');
  }

  async function handleSaveJadwal() {
    if (!token) return;
    setErrJadwal(null);

    const jamBuka = normalizeJamMenit(jamBukaAbsen, '');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(jamBuka)) {
      setErrJadwal('Jam buka absen harus berformat HH:MM yang valid.');
      return;
    }

    let earliestMasuk = '23:59';
    for (const { key, label } of HARI_LABELS) {
      const m = normalizeJamMenit(jadwal[key].masuk, '');
      const p = normalizeJamMenit(jadwal[key].pulang, '');
      if (
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(m) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(p)
      ) {
        setErrJadwal(`Format jam ${label} tidak valid.`);
        return;
      }
      if (m >= p) {
        setErrJadwal(`Jam pulang ${label} harus lebih akhir dari jam masuk.`);
        return;
      }
      if (m < earliestMasuk) earliestMasuk = m;
    }

    if (jamBuka >= earliestMasuk) {
      setErrJadwal(
        `Jam buka absen (${jamBuka}) wajib lebih awal dari jam masuk paling pagi (${earliestMasuk}).`,
      );
      return;
    }

    const cleanJadwal: JadwalMingguan = {
      '1': {
        masuk: normalizeJamMenit(jadwal['1'].masuk),
        pulang: normalizeJamMenit(jadwal['1'].pulang),
      },
      '2': {
        masuk: normalizeJamMenit(jadwal['2'].masuk),
        pulang: normalizeJamMenit(jadwal['2'].pulang),
      },
      '3': {
        masuk: normalizeJamMenit(jadwal['3'].masuk),
        pulang: normalizeJamMenit(jadwal['3'].pulang),
      },
      '4': {
        masuk: normalizeJamMenit(jadwal['4'].masuk),
        pulang: normalizeJamMenit(jadwal['4'].pulang),
      },
      '5': {
        masuk: normalizeJamMenit(jadwal['5'].masuk),
        pulang: normalizeJamMenit(jadwal['5'].pulang),
      },
      '6': {
        masuk: normalizeJamMenit(jadwal['6'].masuk),
        pulang: normalizeJamMenit(jadwal['6'].pulang),
      },
    };

    setSavingJadwal(true);
    const res = await rpcAdmSimpanPengaturan({
      token,
      pengaturan: {
        jam_buka_absen: jamBuka,
        jadwal: cleanJadwal,
      },
    });
    setSavingJadwal(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      setErrJadwal(res.pesan);
      return;
    }
    if (!res.data.ok) {
      setErrJadwal(res.data.pesan);
      return;
    }

    hydrate(res.data.pengaturan, res.data.hari_libur);
    showToast('Jadwal kerja & jam buka absen berhasil disimpan.', 'ok');
  }

  async function saveStandaloneValue(nextVal: boolean) {
    if (!token) return;
    setSavingKeamanan(true);
    const res = await rpcAdmSimpanPengaturan({
      token,
      pengaturan: { wajib_standalone: nextVal },
    });
    setSavingKeamanan(false);
    setConfirmDisableStandalone(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      showToast(res.pesan, 'error');
      return;
    }
    if (!res.data.ok) {
      showToast(res.data.pesan, 'error');
      return;
    }

    hydrate(res.data.pengaturan, res.data.hari_libur);
    showToast(
      nextVal
        ? 'Wajib mode aplikasi terpasang diaktifkan.'
        : 'Wajib mode aplikasi terpasang dimatikan.',
      'ok',
    );
  }

  function handleToggleStandaloneClick() {
    if (savingKeamanan) return;
    if (wajibStandalone) {
      setConfirmDisableStandalone(true);
    } else {
      setWajibStandalone(true);
    }
  }

  function handleSaveKeamananClick() {
    if (savedWajibStandalone && !wajibStandalone) {
      setConfirmDisableStandalone(true);
      return;
    }
    void saveStandaloneValue(wajibStandalone);
  }

  async function handleConfirmDeleteHoliday() {
    if (!token || !holidayToDelete) return;
    setDeletingHoliday(true);
    const res = await rpcAdmHapusHariLibur({
      token,
      id: holidayToDelete.id,
    });
    setDeletingHoliday(false);

    if (!res.ok) {
      setHolidayToDelete(null);
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      showToast(res.pesan, 'error');
      return;
    }

    if (!res.data.ok) {
      setHolidayToDelete(null);
      showToast(res.data.pesan, 'error');
      return;
    }

    setHariLibur(res.data.hari_libur);
    setHolidayToDelete(null);
    showToast('Hari libur dihapus.', 'ok');
    void loadPiket();
  }

  async function handleConfirmDeletePiket() {
    if (!token || !piketToDelete) return;
    setDeletingPiket(true);
    const res = await rpcAdmHapusPiket({
      token,
      id: piketToDelete.id,
    });
    setDeletingPiket(false);

    if (!res.ok) {
      setPiketToDelete(null);
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      showToast(res.pesan, 'error');
      return;
    }

    if (!res.data.ok) {
      setPiketToDelete(null);
      showToast(res.data.pesan, 'error');
      return;
    }

    setPiketToDelete(null);
    showToast('Petugas piket dihapus dari jadwal libur.', 'ok');
    void loadSettings();
  }

  async function handleSaveKop() {
    if (!token) return;
    setErrKop(null);

    if (!kopPerusahaan.trim() || !kopPabrik.trim()) {
      setErrKop('Nama perusahaan dan pabrik wajib diisi.');
      return;
    }

    setSavingKop(true);
    const res = await rpcAdmSimpanPengaturan({
      token,
      pengaturan: {
        kop_laporan: {
          perusahaan: kopPerusahaan.trim(),
          pabrik: kopPabrik.trim(),
          alamat: kopAlamat.trim(),
          dibuat_oleh: {
            jabatan: kopDibuatJabatan.trim() || 'Admin HRD/SDM',
            nama: kopDibuatNama.trim(),
          },
          mengetahui: {
            jabatan: kopMengetahuiJabatan.trim() || 'Pejabat SDM',
            nama: kopMengetahuiNama.trim(),
          },
        },
      },
    });
    setSavingKop(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      setErrKop(res.pesan);
      return;
    }
    if (!res.data.ok) {
      setErrKop(res.data.pesan);
      return;
    }

    hydrate(res.data.pengaturan, res.data.hari_libur);
    showToast('Kop laporan & penandatangan berhasil disimpan.', 'ok');
  }

  if (loading) {
    return (
      <div className="card-industrial p-8 text-center text-sm text-muted flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
        Memuat pengaturan...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="card-industrial p-5 border-badge-danger-border bg-badge-danger-bg text-sm text-badge-danger-text space-y-3">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{loadError}</span>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => void loadSettings()}
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-ink">Pengaturan</h1>
        <p className="text-sm text-muted">
          Konfigurasi lokasi GPS, jadwal kerja, keamanan perangkat, hari libur,
          dan kop laporan. Simpan per bagian.
        </p>
      </div>

      {/* 1. LOKASI & GPS */}
      <section className="card-industrial p-5 space-y-4">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-ink uppercase tracking-wide">
            1. Lokasi &amp; GPS
          </h2>
        </div>

        {isDefaultPlaceholderCoords ? (
          <div className="rounded-md border border-badge-warn-border bg-badge-warn-bg px-3.5 py-2.5 text-sm text-badge-warn-text flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Koordinat saat ini masih titik awal sementara dan{' '}
              <strong>wajib diganti</strong> dengan titik lokasi pabrik yang
              sebenarnya sebelum go-live.
            </span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label
              htmlFor="set-lok-nama"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Nama Titik Lokasi
            </label>
            <input
              id="set-lok-nama"
              type="text"
              value={lokNama}
              onChange={(e) => setLokNama(e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
          <div>
            <label
              htmlFor="set-lok-lat"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Lintang (Latitude)
            </label>
            <input
              id="set-lok-lat"
              type="number"
              step="0.0000001"
              value={lokLat}
              onChange={(e) => setLokLat(e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
          <div>
            <label
              htmlFor="set-lok-lng"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Bujur (Longitude)
            </label>
            <input
              id="set-lok-lng"
              type="number"
              step="0.0000001"
              value={lokLng}
              onChange={(e) => setLokLng(e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            className="btn-secondary"
            disabled={locatingGps}
            onClick={handlePakaiLokasiSaya}
          >
            {locatingGps ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
            )}
            Pakai lokasi saya sekarang
          </button>
          <p className="text-xs text-muted">
            Gunakan dari HP saat berdiri di titik absen. Lokasi dari laptop
            sering meleset jauh.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-lg">
          <div>
            <label
              htmlFor="set-radius"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Radius (m) &mdash; 10&ndash;500
            </label>
            <input
              id="set-radius"
              type="number"
              min={10}
              max={500}
              step={1}
              value={radiusM}
              onChange={(e) => setRadiusM(e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
          <div>
            <label
              htmlFor="set-akurasi"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Batas akurasi (m) &mdash; 10&ndash;200
            </label>
            <input
              id="set-akurasi"
              type="number"
              min={10}
              max={200}
              step={1}
              value={maksAkurasiM}
              onChange={(e) => setMaksAkurasiM(e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
        </div>

        {errLokasi ? (
          <div className="rounded-md border border-badge-danger-border bg-badge-danger-bg px-3.5 py-2.5 text-sm text-badge-danger-text flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errLokasi}</span>
          </div>
        ) : null}

        <div className="flex justify-end">
          <button
            type="button"
            className="btn-primary w-full sm:w-auto"
            disabled={savingLokasi}
            onClick={() => void handleSaveLokasi()}
          >
            {savingLokasi ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : null}
            Simpan Lokasi
          </button>
        </div>
      </section>

      {/* 2. JADWAL */}
      <section className="card-industrial p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-ink uppercase tracking-wide">
              2. Jadwal
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <label
              htmlFor="set-jam-buka"
              className="text-sm font-semibold text-ink whitespace-nowrap"
            >
              Jam buka absen masuk
            </label>
            <input
              id="set-jam-buka"
              type="time"
              value={jamBukaAbsen}
              onChange={(e) => setJamBukaAbsen(e.target.value)}
              className="min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-line rounded-md">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-canvas/70 text-xs font-semibold text-muted uppercase tracking-wide">
                <th className="py-2.5 px-4">Hari</th>
                <th className="py-2.5 px-4">Masuk</th>
                <th className="py-2.5 px-4">Pulang</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {HARI_LABELS.map(({ key, label }) => (
                <tr key={key}>
                  <td className="py-2.5 px-4 font-semibold text-ink">{label}</td>
                  <td className="py-2 px-4">
                    <input
                      type="time"
                      aria-label={`Jam masuk ${label}`}
                      value={jadwal[key].masuk}
                      onChange={(e) =>
                        setJadwal((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], masuk: e.target.value },
                        }))
                      }
                      className="min-h-[40px] rounded-md border border-line bg-surface px-2.5 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                    />
                  </td>
                  <td className="py-2 px-4">
                    <input
                      type="time"
                      aria-label={`Jam pulang ${label}`}
                      value={jadwal[key].pulang}
                      onChange={(e) =>
                        setJadwal((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], pulang: e.target.value },
                        }))
                      }
                      className="min-h-[40px] rounded-md border border-line bg-surface px-2.5 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                    />
                  </td>
                </tr>
              ))}
              <tr className="bg-canvas/40">
                <td className="py-2.5 px-4 font-semibold text-muted">Minggu</td>
                <td colSpan={2} className="py-2.5 px-4 text-sm text-muted">
                  Libur
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {errJadwal ? (
          <div className="rounded-md border border-badge-danger-border bg-badge-danger-bg px-3.5 py-2.5 text-sm text-badge-danger-text flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errJadwal}</span>
          </div>
        ) : null}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <p className="text-xs text-muted">
            Berlaku untuk absen berikutnya saja.
          </p>
          <button
            type="button"
            className="btn-primary w-full sm:w-auto"
            disabled={savingJadwal}
            onClick={() => void handleSaveJadwal()}
          >
            {savingJadwal ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : null}
            Simpan Jadwal
          </button>
        </div>
      </section>

      {/* 3. KEAMANAN */}
      <section className="card-industrial p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-ink uppercase tracking-wide">
            3. Keamanan
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={wajibStandalone}
              aria-label="Wajib mode aplikasi terpasang"
              disabled={savingKeamanan}
              onClick={handleToggleStandaloneClick}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50 ${
                wajibStandalone ? 'bg-primary' : 'bg-line'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  wajibStandalone ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
            <div>
              <p className="text-sm font-semibold text-ink">
                Wajib mode aplikasi terpasang{' '}
                <span className="text-xs font-mono text-muted">
                  ({wajibStandalone ? 'ON' : 'OFF'})
                </span>
              </p>
              <p className="text-xs text-muted">
                Bila aktif, karyawan di HP wajib membuka dari ikon aplikasi yang
                dipasang di layar utama.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn-primary w-full sm:w-auto shrink-0"
            disabled={savingKeamanan || wajibStandalone === savedWajibStandalone}
            onClick={handleSaveKeamananClick}
          >
            {savingKeamanan ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : null}
            Simpan Keamanan
          </button>
        </div>
      </section>

      {/* 4. HARI LIBUR & PIKET */}
      <section className="card-industrial p-5 space-y-5">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarOff className="w-4 h-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-ink uppercase tracking-wide">
                4. Hari Libur &amp; Piket
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-secondary flex-1 sm:flex-none"
                onClick={() => {
                  setPiketInitialTanggal('');
                  setPiketModalOpen(true);
                }}
              >
                <Users className="w-4 h-4 text-primary" aria-hidden="true" />
                Tambah Piket
              </button>
              <button
                type="button"
                className="btn-secondary flex-1 sm:flex-none"
                onClick={() => setHolidayModalOpen(true)}
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Hari Libur
              </button>
            </div>
          </div>

          {hariLibur.length === 0 ? (
            <p className="text-sm text-muted py-4 text-center border border-dashed border-line rounded-md">
              Belum ada hari libur terdaftar.
            </p>
          ) : (
            <div className="divide-y divide-line border border-line rounded-md overflow-hidden">
              {hariLibur.map((hl) => (
                <div
                  key={hl.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-surface"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                    <span className="text-sm font-bold text-ink num-tabular shrink-0">
                      {formatDdMmYyyy(hl.tanggal)}
                    </span>
                    <span className="text-sm text-ink">{hl.keterangan}</span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded border border-line bg-canvas text-xs font-medium text-muted">
                      {labelJenisLibur(hl.jenis)}
                    </span>
                    {(hl.jumlah_piket ?? 0) > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-badge-info-border bg-badge-info-bg text-badge-info-text text-xs font-semibold">
                        <Users className="w-3 h-3" aria-hidden="true" />
                        {hl.jumlah_piket} piket
                      </span>
                    ) : null}
                  </div>

                  {hl.terkunci ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-badge-ok-border bg-badge-ok-bg text-badge-ok-text text-xs font-semibold w-fit">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      Terkunci
                    </span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPiketInitialTanggal(hl.tanggal);
                          setPiketModalOpen(true);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-md border border-line bg-surface text-primary text-xs font-semibold hover:border-primary hover:bg-primary-subtle/40"
                      >
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        Piket
                      </button>
                      <button
                        type="button"
                        onClick={() => setHolidayToDelete(hl)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-md border border-badge-danger-border bg-badge-danger-bg text-badge-danger-text text-xs font-semibold hover:opacity-90"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sub-bagian Petugas Piket Hari Libur / Minggu */}
        <div className="border-t border-line pt-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-muted uppercase tracking-wide">
                Petugas Piket Hari Libur / Minggu
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Pekerja yang ditetapkan piket tetap wajib absen sesuai jam shift
                piketnya; pekerja lain tetap berstatus libur.
              </p>
            </div>
          </div>

          {loadingPiket ? (
            <div className="py-4 text-center text-xs text-muted flex items-center justify-center gap-2 border border-dashed border-line rounded-md">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Memuat jadwal piket...
            </div>
          ) : piketList.length === 0 ? (
            <p className="text-sm text-muted py-4 text-center border border-dashed border-line rounded-md">
              Belum ada petugas piket hari libur atau Minggu yang dijadwalkan.
            </p>
          ) : (
            <div className="divide-y divide-line border border-line rounded-md overflow-hidden">
              {piketList.map((pk) => (
                <div
                  key={pk.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-surface"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-sm font-bold text-ink num-tabular">
                        {formatDdMmYyyy(pk.tanggal)}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded border border-badge-info-border bg-badge-info-bg text-badge-info-text text-[11px] font-semibold num-tabular">
                        {pk.jadwal_masuk} - {pk.jadwal_pulang}
                      </span>
                      <span className="text-xs text-muted">
                        {pk.keterangan_libur}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-ink">
                      {pk.nama}{' '}
                      <span className="font-mono text-xs font-normal text-muted">
                        ({pk.id_karyawan})
                      </span>{' '}
                      <span className="text-xs font-normal text-muted">
                        &middot; {pk.bagian}
                      </span>
                    </p>
                    {pk.keterangan ? (
                      <p className="text-xs text-muted">{pk.keterangan}</p>
                    ) : null}
                  </div>

                  {pk.terkunci ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-badge-ok-border bg-badge-ok-bg text-badge-ok-text text-xs font-semibold w-fit">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      Terkunci
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPiketToDelete(pk)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-md border border-badge-danger-border bg-badge-danger-bg text-badge-danger-text text-xs font-semibold hover:opacity-90 w-fit"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Hapus
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. KOP LAPORAN */}
      <section className="card-industrial p-5 space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-ink uppercase tracking-wide">
            5. Kop Laporan
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="set-kop-perusahaan"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Perusahaan
            </label>
            <input
              id="set-kop-perusahaan"
              type="text"
              value={kopPerusahaan}
              onChange={(e) => setKopPerusahaan(e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
          <div>
            <label
              htmlFor="set-kop-pabrik"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Pabrik
            </label>
            <input
              id="set-kop-pabrik"
              type="text"
              value={kopPabrik}
              onChange={(e) => setKopPabrik(e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="set-kop-alamat"
            className="block text-sm font-semibold text-ink mb-1.5"
          >
            Alamat
          </label>
          <input
            id="set-kop-alamat"
            type="text"
            value={kopAlamat}
            onChange={(e) => setKopAlamat(e.target.value)}
            placeholder="Alamat lengkap pabrik"
            className="w-full min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="rounded-md border border-line bg-canvas/40 p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-muted uppercase tracking-wide">
              Penandatangan &mdash; Dibuat oleh
            </p>
            <div>
              <label
                htmlFor="set-dibuat-jabatan"
                className="block text-xs font-medium text-muted mb-1"
              >
                Jabatan
              </label>
              <input
                id="set-dibuat-jabatan"
                type="text"
                value={kopDibuatJabatan}
                onChange={(e) => setKopDibuatJabatan(e.target.value)}
                className="w-full min-h-[40px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              />
            </div>
            <div>
              <label
                htmlFor="set-dibuat-nama"
                className="block text-xs font-medium text-muted mb-1"
              >
                Nama
              </label>
              <input
                id="set-dibuat-nama"
                type="text"
                value={kopDibuatNama}
                onChange={(e) => setKopDibuatNama(e.target.value)}
                className="w-full min-h-[40px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              />
            </div>
          </div>

          <div className="rounded-md border border-line bg-canvas/40 p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-muted uppercase tracking-wide">
              Penandatangan &mdash; Mengetahui
            </p>
            <div>
              <label
                htmlFor="set-mengetahui-jabatan"
                className="block text-xs font-medium text-muted mb-1"
              >
                Jabatan
              </label>
              <input
                id="set-mengetahui-jabatan"
                type="text"
                value={kopMengetahuiJabatan}
                onChange={(e) => setKopMengetahuiJabatan(e.target.value)}
                className="w-full min-h-[40px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              />
            </div>
            <div>
              <label
                htmlFor="set-mengetahui-nama"
                className="block text-xs font-medium text-muted mb-1"
              >
                Nama
              </label>
              <input
                id="set-mengetahui-nama"
                type="text"
                value={kopMengetahuiNama}
                onChange={(e) => setKopMengetahuiNama(e.target.value)}
                className="w-full min-h-[40px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              />
            </div>
          </div>
        </div>

        {errKop ? (
          <div className="rounded-md border border-badge-danger-border bg-badge-danger-bg px-3.5 py-2.5 text-sm text-badge-danger-text flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errKop}</span>
          </div>
        ) : null}

        <div className="flex justify-end">
          <button
            type="button"
            className="btn-primary w-full sm:w-auto"
            disabled={savingKop}
            onClick={() => void handleSaveKop()}
          >
            {savingKop ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : null}
            Simpan Kop
          </button>
        </div>
      </section>

      {/* V23 - Modal Tambah Hari Libur */}
      <HolidayFormModal
        open={holidayModalOpen}
        onClose={() => setHolidayModalOpen(false)}
        onSaved={(list) => {
          setHariLibur(list);
          setHolidayModalOpen(false);
        }}
      />

      {/* V26 - Konfirmasi Matikan Wajib Standalone */}
      <ConfirmModal
        open={confirmDisableStandalone}
        title="Matikan wajib aplikasi terpasang?"
        description="Penyimpanan tab dan aplikasi bisa terpisah (terutama iPhone), sehingga karyawan yang berpindah mode mungkin perlu Reset HP."
        confirmLabel="Ya, matikan & simpan"
        variant="danger"
        loading={savingKeamanan}
        onCancel={() => {
          setConfirmDisableStandalone(false);
          setWajibStandalone(savedWajibStandalone);
        }}
        onConfirm={() => void saveStandaloneValue(false)}
      />

      {/* V26 - Konfirmasi Hapus Hari Libur */}
      <ConfirmModal
        open={holidayToDelete !== null}
        title={
          holidayToDelete
            ? `Hapus hari libur ${formatDdMmYyyy(holidayToDelete.tanggal)}?`
            : 'Hapus hari libur?'
        }
        description="Tanggal itu kembali menjadi hari kerja."
        confirmLabel="Ya, hapus"
        variant="danger"
        loading={deletingHoliday}
        onCancel={() => setHolidayToDelete(null)}
        onConfirm={() => void handleConfirmDeleteHoliday()}
      />

      {/* Modal Tambah / Atur Petugas Piket Hari Libur */}
      <PiketFormModal
        open={piketModalOpen}
        initialTanggal={piketInitialTanggal}
        onClose={() => setPiketModalOpen(false)}
        onSaved={() => {
          setPiketModalOpen(false);
          void loadSettings();
        }}
      />

      {/* V26 - Konfirmasi Hapus Petugas Piket */}
      <ConfirmModal
        open={piketToDelete !== null}
        title={
          piketToDelete
            ? `Hapus tugas piket ${piketToDelete.nama}?`
            : 'Hapus tugas piket?'
        }
        description={
          piketToDelete
            ? `Pada ${formatDdMmYyyy(piketToDelete.tanggal)}, karyawan ${piketToDelete.id_karyawan} akan kembali berstatus libur.`
            : 'Karyawan akan kembali berstatus libur pada tanggal tersebut.'
        }
        confirmLabel="Ya, hapus"
        variant="danger"
        loading={deletingPiket}
        onCancel={() => setPiketToDelete(null)}
        onConfirm={() => void handleConfirmDeletePiket()}
      />
    </div>
  );
}
