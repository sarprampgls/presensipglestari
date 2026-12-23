import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        // Wajib false agar routing berbasis hash (#/) tidak diinterupsi auth listener
        detectSessionInUrl: false,
      },
    })
  : null;

export type PeranPengguna = 'KARYAWAN' | 'ADMIN';

export interface ProfilPengguna {
  id_karyawan: string;
  nama: string;
  bagian: string;
  jabatan: string | null;
  peran: PeranPengguna;
  device_label: string | null;
  wajib_ganti_pin: boolean;
}

export type LoginRespons =
  | {
      ok: true;
      token: string;
      id_karyawan: string;
      nama: string;
      peran: PeranPengguna;
      wajib_ganti_pin: boolean;
    }
  | {
      ok: false;
      kode: string;
      pesan: string;
    };

export type GantiPinRespons =
  | { ok: true }
  | { ok: false; pesan: string };

export interface ProfilSayaRespons extends ProfilPengguna {
  ok: true;
}

export type TipeAbsen = 'WFO' | 'DINAS' | 'WFH' | 'SAKIT' | 'CUTI';
export type TipeAbsenLain = Exclude<TipeAbsen, 'WFO'>;
export type StatusPresensi = 'MASUK' | 'SELESAI' | 'DIBATALKAN';

export interface PresensiData {
  tanggal: string;
  tipe_absen: TipeAbsen;
  status: StatusPresensi;
  jam_masuk: string | null;
  status_masuk: 'TEPAT_WAKTU' | 'TERLAMBAT' | null;
  menit_terlambat: number;
  jam_pulang: string | null;
  status_pulang: 'NORMAL' | 'PULANG_CEPAT' | null;
  menit_pulang_cepat: number;
  jarak_masuk_m: number | null;
  jarak_pulang_m: number | null;
  dikoreksi_admin: boolean;
}

export type JadwalHari =
  | { libur: true; keterangan: string }
  | {
      libur: false;
      masuk: string;
      pulang: string;
      piket?: boolean;
      keterangan_libur?: string;
      keterangan_piket?: string | null;
    };

export interface StatusHariIniRespons {
  ok: true;
  waktu_server: string;
  tanggal: string;
  jadwal: JadwalHari;
  jam_buka_absen: string | null;
  presensi: PresensiData | null;
  dibatalkan_admin: boolean;
}

export type AbsenWfoMasukRespons =
  | { ok: true; ulang?: boolean; presensi: PresensiData }
  | {
      ok: false;
      kode: string;
      pesan: string;
      akurasi_m?: number;
      batas_m?: number;
      jarak_m?: number;
      radius_m?: number;
      presensi?: PresensiData;
    };

export type AbsenWfoPulangRespons =
  | { ok: true; ulang?: boolean; presensi: PresensiData }
  | {
      ok: false;
      kode: 'KONFIRMASI_PULANG_CEPAT';
      jam_server: string;
      jadwal_pulang: string;
      menit_pulang_cepat: number;
    }
  | {
      ok: false;
      kode: string;
      pesan: string;
      akurasi_m?: number;
      batas_m?: number;
      jarak_m?: number;
      radius_m?: number;
      presensi?: PresensiData;
    };

export type AbsenTipeLainRespons =
  | { ok: true; ulang?: boolean; presensi: PresensiData }
  | { ok: false; kode: string; pesan: string; presensi?: PresensiData };

export interface RingkasanBulanan {
  hari_kerja: number;
  hadir_wfo: number;
  dinas: number;
  wfh: number;
  sakit: number;
  cuti: number;
  alfa: number;
  terlambat_kali: number;
  terlambat_menit: number;
  pulang_cepat_kali: number;
  pulang_cepat_menit: number;
  tidak_absen_pulang: number;
}

export type RiwayatItem =
  | PresensiData
  | { tanggal: string; label: 'ALFA' | 'LIBUR' };

export interface RiwayatSayaRespons {
  ok: true;
  bulan: string;
  ringkasan: RingkasanBulanan;
  daftar: RiwayatItem[];
}

export type PenandaAnomali =
  | 'AKURASI_TAK_WAJAR'
  | 'KOORDINAT_KEMBAR'
  | 'PERCOBAAN_LUAR_RADIUS'
  | string;

export interface AdminRingkasanHariIni {
  total_karyawan: number;
  wfo_tepat_waktu: number;
  wfo_terlambat: number;
  dinas: number;
  wfh: number;
  sakit: number;
  cuti: number;
  belum_absen: number;
  anomali_gps: number;
  jumlah_piket?: number;
}

export interface AdminDashboardRow {
  karyawan_id: string;
  id_karyawan: string;
  nama: string;
  bagian: string;
  jabatan: string | null;
  presensi_id: string | null;
  tipe_absen: TipeAbsen | null;
  status_presensi: StatusPresensi | null;
  jam_masuk: string | null;
  status_masuk: 'TEPAT_WAKTU' | 'TERLAMBAT' | null;
  menit_terlambat: number;
  jam_pulang: string | null;
  status_pulang: 'NORMAL' | 'PULANG_CEPAT' | null;
  menit_pulang_cepat: number;
  jarak_masuk_m: number | null;
  jarak_pulang_m: number | null;
  penanda_anomali: PenandaAnomali[];
  dikoreksi_admin: boolean;
  alasan_koreksi: string | null;
  piket_libur?: boolean;
  piket_masuk?: string | null;
  piket_pulang?: string | null;
  piket_keterangan?: string | null;
  label_status: string;
  prioritas: number;
}

export interface AdmDashboardRespons {
  ok: true;
  mode: 'PENUH' | 'SELISIH';
  waktu_server: string;
  tanggal: string;
  jadwal: JadwalHari;
  ringkasan: AdminRingkasanHariIni;
  daftar: AdminDashboardRow[];
  dihapus_id: string[];
}

export interface AdminPresensiRow {
  presensi_id: string;
  karyawan_id: string;
  id_karyawan: string;
  nama: string;
  bagian: string;
  jabatan: string | null;
  tanggal: string;
  tipe_absen: TipeAbsen;
  jadwal_masuk: string | null;
  jadwal_pulang: string | null;
  jam_masuk: string | null;
  status_masuk: 'TEPAT_WAKTU' | 'TERLAMBAT' | null;
  menit_terlambat: number;
  akurasi_masuk_m: number | null;
  jarak_masuk_m: number | null;
  jam_pulang: string | null;
  status_pulang: 'NORMAL' | 'PULANG_CEPAT' | null;
  menit_pulang_cepat: number;
  akurasi_pulang_m: number | null;
  jarak_pulang_m: number | null;
  penanda_anomali: PenandaAnomali[];
  dikoreksi_admin: boolean;
  alasan_koreksi: string | null;
  status: StatusPresensi;
  status_audit: string | null;
  tidak_absen_pulang: boolean;
  terkunci: boolean;
}

export type AdmDaftarPresensiRespons =
  | {
      ok: true;
      tgl_awal: string;
      tgl_akhir: string;
      total: number;
      limit: number;
      offset: number;
      has_more: boolean;
      daftar: AdminPresensiRow[];
    }
  | { ok: false; kode: string; pesan: string };

export type AdmKoreksiPresensiRespons =
  | {
      ok: true;
      mode: 'KOREKSI' | 'SUSULAN';
      presensi_id: string;
      presensi: PresensiData;
    }
  | { ok: false; kode: string; pesan: string };

export type AdmBatalPresensiRespons =
  | { ok: true; presensi_id: string; status: 'DIBATALKAN' }
  | { ok: false; kode: string; pesan: string };

export interface AdminKaryawanItem {
  id: string;
  id_karyawan: string;
  nama: string;
  bagian: string;
  jabatan: string | null;
  peran: PeranPengguna;
  wajib_ganti_pin: boolean;
  gagal_login: number;
  terkunci_login: boolean;
  terkunci_sampai: string | null;
  device_terikat: boolean;
  device_label: string | null;
  device_terikat_pada: string | null;
  tanggal_aktif: string;
  tanggal_nonaktif: string | null;
  status: 'AKTIF' | 'NONAKTIF' | 'DIHAPUS';
  updated_at: string;
}

export interface AdmDaftarKaryawanRespons {
  ok: true;
  daftar: AdminKaryawanItem[];
  daftar_bagian: string[];
}

export type AdmSimpanKaryawanRespons =
  | {
      ok: true;
      baru: true;
      pin_awal: string;
      karyawan: AdminKaryawanItem;
    }
  | {
      ok: true;
      baru: false;
      karyawan: AdminKaryawanItem;
    }
  | { ok: false; kode: string; pesan: string };

export interface ImporBarisInput {
  id_karyawan: string;
  nama: string;
  bagian: string;
  jabatan?: string;
  tanggal_aktif?: string;
}

export interface ImporMasalahItem {
  baris: number;
  id_karyawan: string;
  masalah: string;
}

export interface PinAwalItem {
  id_karyawan: string;
  nama: string;
  bagian: string;
  pin_awal: string;
}

export type AdmImportKaryawanRespons =
  | {
      ok: true;
      disimpan: boolean;
      jml_baru: number;
      jml_sudah_ada: number;
      jml_valid: number;
      jml_bermasalah: number;
      bermasalah: ImporMasalahItem[];
      daftar_pin_awal: PinAwalItem[];
    }
  | { ok: false; kode: string; pesan: string };

export type AdmUbahStatusKaryawanRespons =
  | { ok: true; karyawan: AdminKaryawanItem; sesi_dicabut: number }
  | { ok: false; kode: string; pesan: string };

export type AdmResetPinRespons =
  | {
      ok: true;
      id_karyawan: string;
      nama: string;
      pin_awal: string;
      sesi_dicabut: number;
    }
  | { ok: false; kode: string; pesan: string };

export type AdmResetHpRespons =
  | {
      ok: true;
      id_karyawan: string;
      nama: string;
      device_label_lama: string | null;
      sesi_dicabut: number;
    }
  | { ok: false; kode: string; pesan: string };

export interface RiwayatResetHpItem {
  id: number;
  waktu: string;
  waktu_wib: string;
  admin_id: string;
  admin_nama: string | null;
  karyawan_id: string;
  id_karyawan: string;
  nama: string;
  device_label_lama: string | null;
  alasan: string;
  sesi_dicabut: number;
}

export interface AdmRiwayatResetHpRespons {
  ok: true;
  daftar: RiwayatResetHpItem[];
}

export interface LokasiPengaturan {
  nama: string;
  lat: number;
  lng: number;
}

export interface JadwalHarianItem {
  masuk: string;
  pulang: string;
}

export type HariKerjaKey = '1' | '2' | '3' | '4' | '5' | '6';
export type JadwalMingguan = Record<HariKerjaKey, JadwalHarianItem>;

export interface PejabatPenandatangan {
  jabatan: string;
  nama: string;
}

export interface PenandatanganLaporan {
  dibuat_oleh?: PejabatPenandatangan;
  mengetahui?: PejabatPenandatangan;
}

export interface KopLaporanPengaturan {
  perusahaan: string;
  pabrik: string;
  alamat: string;
  dibuat_oleh: PejabatPenandatangan;
  mengetahui: PejabatPenandatangan;
}

export interface PengaturanSistem {
  lokasi: LokasiPengaturan;
  radius_m: number;
  maks_akurasi_m: number;
  jam_buka_absen: string;
  wajib_standalone: boolean;
  jadwal: JadwalMingguan;
  kop_laporan: KopLaporanPengaturan;
}

export type JenisHariLibur =
  | 'LIBUR_NASIONAL'
  | 'CUTI_BERSAMA'
  | 'LIBUR_PABRIK';

export interface HariLiburItem {
  id: string;
  tanggal: string;
  keterangan: string;
  jenis: JenisHariLibur;
  status: string;
  terkunci: boolean;
  jumlah_piket?: number;
}

export interface PiketLiburItem {
  id: string;
  tanggal: string;
  keterangan_libur: string;
  karyawan_id: string;
  id_karyawan: string;
  nama: string;
  bagian: string;
  jabatan: string | null;
  jadwal_masuk: string;
  jadwal_pulang: string;
  keterangan: string | null;
  terkunci: boolean;
}

export interface AdmDaftarPiketRespons {
  ok: true;
  daftar: PiketLiburItem[];
}

export type AdmSimpanPiketRespons =
  | { ok: true; tanggal: string; jumlah: number }
  | { ok: false; kode: string; pesan: string };

export type AdmHapusPiketRespons =
  | { ok: true; id: string }
  | { ok: false; kode: string; pesan: string };

export type AdmSimpanPengaturanRespons =
  | {
      ok: true;
      berubah?: boolean;
      pengaturan: PengaturanSistem;
      hari_libur: HariLiburItem[];
    }
  | { ok: false; kode: string; pesan: string };

export type AdmHariLiburRespons =
  | {
      ok: true;
      id: string;
      hari_libur: HariLiburItem[];
    }
  | { ok: false; kode: string; pesan: string };

export interface RekapKaryawanRow {
  karyawan_id: string;
  id_karyawan: string;
  nama: string;
  bagian: string;
  jabatan: string | null;
  hari_kerja: number;
  hadir_wfo: number;
  dinas: number;
  wfh: number;
  sakit: number;
  cuti: number;
  alfa: number;
  terlambat_kali: number;
  terlambat_menit: number;
  pulang_cepat_kali: number;
  pulang_cepat_menit: number;
  tidak_absen_pulang: number;
}

export type AdmHitungRekapRespons =
  | {
      ok: true;
      status_rekap: 'DRAFT' | 'TERKUNCI';
      draft: boolean;
      bisa_ditutup: boolean;
      rekap_id: string | null;
      periode: string;
      jumlah_karyawan: number;
      jumlah_hari_kerja: number;
      catatan: string | null;
      penandatangan: PenandatanganLaporan | null;
      dihitung_pada: string;
      status_audit?: string | null;
      ringkasan: RekapKaryawanRow[];
    }
  | { ok: false; kode: string; pesan: string };

export type AdmTutupRekapRespons =
  | {
      ok: true;
      rekap_id: string;
      periode: string;
      status_rekap: 'TERKUNCI';
      jumlah_karyawan: number;
      jumlah_hari_kerja: number;
      dihitung_pada: string;
    }
  | { ok: false; kode: string; pesan: string };

export type AdmEditRekapRespons =
  | {
      ok: true;
      rekap_id: string;
      periode: string;
      jumlah_karyawan: number;
      jumlah_hari_kerja: number;
      catatan: string | null;
      penandatangan: PenandatanganLaporan | null;
      dihitung_pada: string;
      ringkasan: RekapKaryawanRow[];
    }
  | { ok: false; kode: string; pesan: string };

export type AdmHapusRekapRespons =
  | {
      ok: true;
      rekap_id: string;
      periode: string;
      status: 'DIHAPUS';
    }
  | { ok: false; kode: string; pesan: string };

export interface LaporanDetailRow {
  tanggal: string;
  tanggal_iso: string;
  id_karyawan: string;
  nama: string;
  bagian: string;
  tipe_absen: TipeAbsen;
  jam_masuk: string | null;
  status_masuk: string | null;
  menit_terlambat: number;
  jam_pulang: string | null;
  status_pulang: string | null;
  menit_pulang_cepat: number;
  jarak_masuk_m: number | null;
  jarak_pulang_m: number | null;
  penanda_anomali: string[];
  dikoreksi_admin: boolean;
  alasan_koreksi: string | null;
  status: StatusPresensi;
}

export interface AdmDataLaporanOk {
  ok: true;
  periode: string;
  draft: boolean;
  status_rekap: 'DRAFT' | 'TERKUNCI';
  rekap_id: string | null;
  jumlah_karyawan: number;
  jumlah_hari_kerja: number;
  catatan: string | null;
  kop_laporan: Partial<KopLaporanPengaturan> | null;
  penandatangan: PenandatanganLaporan | null;
  dihitung_pada: string;
  dicetak_pada: string;
  ringkasan: RekapKaryawanRow[];
  detail_harian: LaporanDetailRow[];
}

export type AdmDataLaporanRespons =
  | AdmDataLaporanOk
  | { ok: false; kode: string; pesan: string };

export interface LogAktivitasItem {
  id: number;
  waktu: string;
  waktu_wib: string;
  pelaku_id_karyawan: string | null;
  pelaku_peran: string | null;
  aksi: string;
  id_data: string | null;
  detail: Record<string, unknown> | null;
}

export interface AdmLogAktivitasRespons {
  ok: true;
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
  daftar: LogAktivitasItem[];
}

export type RpcErrorCode =
  | 'OFFLINE'
  | 'NOT_CONFIGURED'
  | 'SESI_TIDAK_SAH'
  | 'AKSES_DITOLAK'
  | 'WAJIB_GANTI_PIN'
  | 'BULAN_TERKUNCI'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR';

export interface RpcFailure {
  ok: false;
  kode: RpcErrorCode | string;
  pesan: string;
}

export type RpcResult<T> = { ok: true; data: T } | RpcFailure;

function normalizeRpcError(message: string): RpcFailure {
  const msg = message.trim();

  if (msg.includes('SESI_TIDAK_SAH')) {
    return {
      ok: false,
      kode: 'SESI_TIDAK_SAH',
      pesan: 'Sesi Anda telah berakhir. Silakan login kembali.',
    };
  }
  if (msg.includes('AKSES_DITOLAK')) {
    return {
      ok: false,
      kode: 'AKSES_DITOLAK',
      pesan: 'Anda tidak berhak mengakses fitur ini.',
    };
  }
  if (msg.includes('WAJIB_GANTI_PIN')) {
    return {
      ok: false,
      kode: 'WAJIB_GANTI_PIN',
      pesan: 'Anda wajib mengganti PIN awal terlebih dahulu.',
    };
  }
  if (msg.includes('BULAN_TERKUNCI')) {
    return {
      ok: false,
      kode: 'BULAN_TERKUNCI',
      pesan: 'Bulan ini sudah dikunci rekap dan tidak dapat diubah.',
    };
  }

  return {
    ok: false,
    kode: 'SERVER_ERROR',
    pesan: msg || 'Terjadi gangguan pada server. Coba lagi.',
  };
}

/**
 * Pemanggil RPC Supabase terpusat (PRD 3.2 & 3.9).
 * Seluruh tabel dikunci RLS; semua operasi wajib lewat fungsi RPC server.
 */
export async function rpcCall<T>(
  fnName: string,
  params?: Record<string, unknown>,
): Promise<RpcResult<T>> {
  if (!supabase) {
    return {
      ok: false,
      kode: 'NOT_CONFIGURED',
      pesan:
        'Konfigurasi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diisi.',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      kode: 'OFFLINE',
      pesan: 'Butuh internet untuk absen.',
    };
  }

  try {
    const { data, error } = await supabase.rpc(fnName, params ?? {});
    if (error) {
      return normalizeRpcError(error.message);
    }
    return { ok: true, data: data as T };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Gagal terhubung ke server.';
    return {
      ok: false,
      kode: 'NETWORK_ERROR',
      pesan: msg,
    };
  }
}

export interface PengaturanPublik {
  wajib_standalone: boolean;
}

export function rpcPengaturanPublik(): Promise<RpcResult<PengaturanPublik>> {
  return rpcCall<PengaturanPublik>('pengaturan_publik');
}

export function rpcWaktuServer(): Promise<RpcResult<string>> {
  return rpcCall<string>('waktu_server');
}

export function rpcLoginKaryawan(params: {
  idKaryawan: string;
  pin: string;
  deviceId: string | null;
  deviceLabel: string;
  standalone: boolean;
}): Promise<RpcResult<LoginRespons>> {
  return rpcCall<LoginRespons>('login_karyawan', {
    p_id_karyawan: params.idKaryawan,
    p_pin: params.pin,
    p_device_id: params.deviceId,
    p_device_label: params.deviceLabel,
    p_standalone: params.standalone,
  });
}

export function rpcProfilSaya(
  token: string,
  deviceId: string | null,
): Promise<RpcResult<ProfilSayaRespons>> {
  return rpcCall<ProfilSayaRespons>('profil_saya', {
    p_token: token,
    p_device_id: deviceId,
  });
}

export function rpcGantiPin(params: {
  token: string;
  deviceId: string | null;
  pinBaru: string;
  pinLama?: string | null;
}): Promise<RpcResult<GantiPinRespons>> {
  return rpcCall<GantiPinRespons>('ganti_pin', {
    p_token: params.token,
    p_device_id: params.deviceId,
    p_pin_baru: params.pinBaru,
    p_pin_lama: params.pinLama ?? null,
  });
}

export function rpcLogout(token: string): Promise<RpcResult<{ ok: boolean }>> {
  return rpcCall<{ ok: boolean }>('logout', { p_token: token });
}

export function rpcStatusHariIni(
  token: string,
  deviceId: string | null,
): Promise<RpcResult<StatusHariIniRespons>> {
  return rpcCall<StatusHariIniRespons>('status_hari_ini', {
    p_token: token,
    p_device_id: deviceId,
  });
}

export function rpcAbsenMasukWfo(params: {
  token: string;
  deviceId: string | null;
  idKlien: string;
  lat: number;
  lng: number;
  akurasi: number;
}): Promise<RpcResult<AbsenWfoMasukRespons>> {
  return rpcCall<AbsenWfoMasukRespons>('absen_masuk_wfo', {
    p_token: params.token,
    p_device_id: params.deviceId,
    p_id_klien: params.idKlien,
    p_lat: params.lat,
    p_lng: params.lng,
    p_akurasi: params.akurasi,
  });
}

export function rpcAbsenPulangWfo(params: {
  token: string;
  deviceId: string | null;
  idKlien: string;
  lat: number;
  lng: number;
  akurasi: number;
  konfirmasiPulangCepat?: boolean;
}): Promise<RpcResult<AbsenWfoPulangRespons>> {
  return rpcCall<AbsenWfoPulangRespons>('absen_pulang_wfo', {
    p_token: params.token,
    p_device_id: params.deviceId,
    p_id_klien: params.idKlien,
    p_lat: params.lat,
    p_lng: params.lng,
    p_akurasi: params.akurasi,
    p_konfirmasi_pulang_cepat: Boolean(params.konfirmasiPulangCepat),
  });
}

export function rpcAbsenTipeLain(params: {
  token: string;
  deviceId: string | null;
  idKlien: string;
  tipe: TipeAbsenLain;
}): Promise<RpcResult<AbsenTipeLainRespons>> {
  return rpcCall<AbsenTipeLainRespons>('absen_tipe_lain', {
    p_token: params.token,
    p_device_id: params.deviceId,
    p_id_klien: params.idKlien,
    p_tipe: params.tipe,
  });
}

export function rpcRiwayatSaya(params: {
  token: string;
  deviceId: string | null;
  bulan: string;
}): Promise<RpcResult<RiwayatSayaRespons>> {
  return rpcCall<RiwayatSayaRespons>('riwayat_saya', {
    p_token: params.token,
    p_device_id: params.deviceId,
    p_bulan: params.bulan,
  });
}

export function rpcAdmDashboard(
  token: string,
  sejak?: string | null,
): Promise<RpcResult<AdmDashboardRespons>> {
  return rpcCall<AdmDashboardRespons>('adm_dashboard', {
    p_token: token,
    p_sejak: sejak ?? null,
  });
}

export function rpcAdmDaftarPresensi(params: {
  token: string;
  tglAwal?: string | null;
  tglAkhir?: string | null;
  cari?: string | null;
  bagian?: string | null;
  tipe?: string | null;
  statusFilter?: string | null;
  sertakanBatal?: boolean;
  limit?: number;
  offset?: number;
}): Promise<RpcResult<AdmDaftarPresensiRespons>> {
  return rpcCall<AdmDaftarPresensiRespons>('adm_daftar_presensi', {
    p_token: params.token,
    p_tgl_awal: params.tglAwal || null,
    p_tgl_akhir: params.tglAkhir || null,
    p_cari: params.cari || null,
    p_bagian: params.bagian || null,
    p_tipe: params.tipe || null,
    p_status_filter: params.statusFilter || null,
    p_sertakan_batal: params.sertakanBatal ?? true,
    p_limit: params.limit ?? 50,
    p_offset: params.offset ?? 0,
  });
}

export function rpcAdmKoreksiPresensi(params: {
  token: string;
  presensiId?: string | null;
  karyawanId?: string | null;
  tanggal?: string | null;
  tipeAbsen: TipeAbsen;
  alasan: string;
  jamMasuk?: string | null;
  jamPulang?: string | null;
}): Promise<RpcResult<AdmKoreksiPresensiRespons>> {
  return rpcCall<AdmKoreksiPresensiRespons>('adm_koreksi_presensi', {
    p_token: params.token,
    p_karyawan_id: params.karyawanId ?? null,
    p_tanggal: params.tanggal ?? null,
    p_tipe_absen: params.tipeAbsen,
    p_alasan: params.alasan,
    p_jam_masuk: params.jamMasuk || null,
    p_jam_pulang: params.jamPulang || null,
    p_presensi_id: params.presensiId ?? null,
  });
}

export function rpcAdmBatalPresensi(params: {
  token: string;
  presensiId: string;
  alasan: string;
}): Promise<RpcResult<AdmBatalPresensiRespons>> {
  return rpcCall<AdmBatalPresensiRespons>('adm_batal_presensi', {
    p_token: params.token,
    p_presensi_id: params.presensiId,
    p_alasan: params.alasan,
  });
}

export function rpcAdmDaftarKaryawan(params: {
  token: string;
  cari?: string | null;
  bagian?: string | null;
  status?: 'AKTIF' | 'NONAKTIF' | 'DIHAPUS' | 'SEMUA';
}): Promise<RpcResult<AdmDaftarKaryawanRespons>> {
  return rpcCall<AdmDaftarKaryawanRespons>('adm_daftar_karyawan', {
    p_token: params.token,
    p_cari: params.cari || null,
    p_bagian: params.bagian || null,
    p_status: params.status ?? 'AKTIF',
  });
}

export function rpcAdmSimpanKaryawan(params: {
  token: string;
  id?: string | null;
  idKaryawan: string;
  nama: string;
  bagian: string;
  jabatan?: string | null;
  peran: PeranPengguna;
  tanggalAktif?: string | null;
}): Promise<RpcResult<AdmSimpanKaryawanRespons>> {
  return rpcCall<AdmSimpanKaryawanRespons>('adm_simpan_karyawan', {
    p_token: params.token,
    p_id_karyawan: params.idKaryawan,
    p_nama: params.nama,
    p_bagian: params.bagian,
    p_jabatan: params.jabatan || null,
    p_peran: params.peran,
    p_tanggal_aktif: params.tanggalAktif || null,
    p_id: params.id ?? null,
  });
}

export function rpcAdmImportKaryawan(params: {
  token: string;
  baris: ImporBarisInput[];
  simpan: boolean;
}): Promise<RpcResult<AdmImportKaryawanRespons>> {
  return rpcCall<AdmImportKaryawanRespons>('adm_import_karyawan', {
    p_token: params.token,
    p_baris: params.baris,
    p_simpan: params.simpan,
  });
}

export function rpcAdmUbahStatusKaryawan(params: {
  token: string;
  karyawanId: string;
  statusBaru: 'AKTIF' | 'NONAKTIF' | 'DIHAPUS';
  tanggalNonaktif?: string | null;
  alasan?: string | null;
}): Promise<RpcResult<AdmUbahStatusKaryawanRespons>> {
  return rpcCall<AdmUbahStatusKaryawanRespons>('adm_ubah_status_karyawan', {
    p_token: params.token,
    p_karyawan_id: params.karyawanId,
    p_status_baru: params.statusBaru,
    p_tanggal_nonaktif: params.tanggalNonaktif || null,
    p_alasan: params.alasan || null,
  });
}

export function rpcAdmResetPin(
  token: string,
  karyawanId: string,
): Promise<RpcResult<AdmResetPinRespons>> {
  return rpcCall<AdmResetPinRespons>('adm_reset_pin', {
    p_token: token,
    p_karyawan_id: karyawanId,
  });
}

export function rpcAdmResetHp(params: {
  token: string;
  karyawanId: string;
  alasan: string;
}): Promise<RpcResult<AdmResetHpRespons>> {
  return rpcCall<AdmResetHpRespons>('adm_reset_hp', {
    p_token: params.token,
    p_karyawan_id: params.karyawanId,
    p_alasan: params.alasan,
  });
}

export function rpcAdmRiwayatResetHp(params: {
  token: string;
  karyawanId?: string | null;
  limit?: number;
}): Promise<RpcResult<AdmRiwayatResetHpRespons>> {
  return rpcCall<AdmRiwayatResetHpRespons>('adm_riwayat_reset_hp', {
    p_token: params.token,
    p_karyawan_id: params.karyawanId ?? null,
    p_limit: params.limit ?? 50,
  });
}

export function rpcAdmSimpanPengaturan(params: {
  token: string;
  pengaturan?: Partial<PengaturanSistem> | null;
}): Promise<RpcResult<AdmSimpanPengaturanRespons>> {
  return rpcCall<AdmSimpanPengaturanRespons>('adm_simpan_pengaturan', {
    p_token: params.token,
    p_pengaturan: params.pengaturan ?? null,
  });
}

export function rpcAdmSimpanHariLibur(params: {
  token: string;
  tanggal: string;
  keterangan: string;
  jenis: JenisHariLibur;
  id?: string | null;
}): Promise<RpcResult<AdmHariLiburRespons>> {
  return rpcCall<AdmHariLiburRespons>('adm_simpan_hari_libur', {
    p_token: params.token,
    p_tanggal: params.tanggal,
    p_keterangan: params.keterangan,
    p_jenis: params.jenis,
    p_id: params.id ?? null,
  });
}

export function rpcAdmHapusHariLibur(params: {
  token: string;
  id: string;
}): Promise<RpcResult<AdmHariLiburRespons>> {
  return rpcCall<AdmHariLiburRespons>('adm_hapus_hari_libur', {
    p_token: params.token,
    p_id: params.id,
  });
}

export function rpcAdmDaftarPiket(params: {
  token: string;
  tglAwal?: string | null;
  tglAkhir?: string | null;
  tanggal?: string | null;
}): Promise<RpcResult<AdmDaftarPiketRespons>> {
  return rpcCall<AdmDaftarPiketRespons>('adm_daftar_piket', {
    p_token: params.token,
    p_tgl_awal: params.tglAwal || null,
    p_tgl_akhir: params.tglAkhir || null,
    p_tanggal: params.tanggal || null,
  });
}

export function rpcAdmSimpanPiket(params: {
  token: string;
  tanggal: string;
  karyawanIds: string[];
  jadwalMasuk: string;
  jadwalPulang: string;
  keterangan?: string | null;
}): Promise<RpcResult<AdmSimpanPiketRespons>> {
  return rpcCall<AdmSimpanPiketRespons>('adm_simpan_piket', {
    p_token: params.token,
    p_tanggal: params.tanggal,
    p_karyawan_ids: params.karyawanIds,
    p_jadwal_masuk: params.jadwalMasuk,
    p_jadwal_pulang: params.jadwalPulang,
    p_keterangan: params.keterangan?.trim() || null,
  });
}

export function rpcAdmHapusPiket(params: {
  token: string;
  id: string;
}): Promise<RpcResult<AdmHapusPiketRespons>> {
  return rpcCall<AdmHapusPiketRespons>('adm_hapus_piket', {
    p_token: params.token,
    p_id: params.id,
  });
}

export function rpcAdmHitungRekap(
  token: string,
  periode: string,
): Promise<RpcResult<AdmHitungRekapRespons>> {
  return rpcCall<AdmHitungRekapRespons>('adm_hitung_rekap', {
    p_token: token,
    p_periode: periode,
  });
}

export function rpcAdmTutupRekap(params: {
  token: string;
  periode: string;
  catatan?: string | null;
  penandatangan?: PenandatanganLaporan | null;
}): Promise<RpcResult<AdmTutupRekapRespons>> {
  return rpcCall<AdmTutupRekapRespons>('adm_tutup_rekap', {
    p_token: params.token,
    p_periode: params.periode,
    p_catatan: params.catatan ?? null,
    p_penandatangan: params.penandatangan ?? null,
  });
}

export function rpcAdmEditRekap(params: {
  token: string;
  rekapId: string;
  catatan: string;
  penandatangan: PenandatanganLaporan;
}): Promise<RpcResult<AdmEditRekapRespons>> {
  return rpcCall<AdmEditRekapRespons>('adm_edit_rekap', {
    p_token: params.token,
    p_rekap_id: params.rekapId,
    p_catatan: params.catatan,
    p_penandatangan: params.penandatangan,
  });
}

export function rpcAdmHapusRekap(params: {
  token: string;
  rekapId: string;
  alasan: string;
}): Promise<RpcResult<AdmHapusRekapRespons>> {
  return rpcCall<AdmHapusRekapRespons>('adm_hapus_rekap', {
    p_token: params.token,
    p_rekap_id: params.rekapId,
    p_alasan: params.alasan,
  });
}

export function rpcAdmDataLaporan(params: {
  token: string;
  periode: string;
  sertakanBatal: boolean;
}): Promise<RpcResult<AdmDataLaporanRespons>> {
  return rpcCall<AdmDataLaporanRespons>('adm_data_laporan', {
    p_token: params.token,
    p_periode: params.periode,
    p_sertakan_batal: params.sertakanBatal,
  });
}

export function rpcAdmLogAktivitas(params: {
  token: string;
  tglAwal?: string | null;
  tglAkhir?: string | null;
  pelaku?: string | null;
  aksi?: string | null;
  limit?: number;
  offset?: number;
}): Promise<RpcResult<AdmLogAktivitasRespons>> {
  return rpcCall<AdmLogAktivitasRespons>('adm_log_aktivitas', {
    p_token: params.token,
    p_tgl_awal: params.tglAwal || null,
    p_tgl_akhir: params.tglAkhir || null,
    p_pelaku: params.pelaku || null,
    p_aksi: params.aksi || null,
    p_limit: params.limit ?? 50,
    p_offset: params.offset ?? 0,
  });
}
