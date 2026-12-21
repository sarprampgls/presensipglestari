import type { AdmDataLaporanOk } from './supabase';
import { formatDdMmYyyy, getIsoDateWib } from './waktu';

export interface ParsedImporRow {
  excelRow: number;
  id_karyawan: string;
  nama: string;
  bagian: string;
  jabatan?: string;
  tanggal_aktif?: string;
}

export interface PinAwalExportRow {
  id_karyawan: string;
  nama: string;
  bagian: string;
  pin_awal: string;
}

function formatExcelDateSerial(
  serial: number,
  parseDateCode: (v: number) => { y: number; m: number; d: number } | null,
): string {
  const parsed = parseDateCode(serial);
  if (!parsed || !parsed.y || !parsed.m || !parsed.d) return String(serial);
  const y = String(parsed.y).padStart(4, '0');
  const m = String(parsed.m).padStart(2, '0');
  const d = String(parsed.d).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

/**
 * Unduh templat Excel impor karyawan (PRD 5.2 A3 & Wireframe V16).
 * SheetJS dimuat secara lazy (dynamic import) agar bundle aplikasi karyawan tetap ringan.
 */
export async function unduhTemplatImporKaryawan(): Promise<void> {
  const XLSX = await import('xlsx');

  const wb = XLSX.utils.book_new();
  const wsData = [
    ['id_karyawan', 'nama', 'bagian', 'jabatan', 'tanggal_aktif'],
    ['PGL-0001', 'Contoh Nama Karyawan', 'Pabrikasi', 'Operator', '2027-01-05'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 28 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Karyawan');

  const wsGuide = XLSX.utils.aoa_to_sheet([
    ['Petunjuk Impor Karyawan PG Lestari'],
    [''],
    ['Kolom Wajib', 'id_karyawan, nama, bagian'],
    ['Kolom Opsional', 'jabatan, tanggal_aktif'],
    ['Format tanggal_aktif', 'YYYY-MM-DD (mis. 2027-01-05) atau DD-MM-YYYY (mis. 05-01-2027)'],
    ['Karyawan Lama', 'ID yang sudah terdaftar tidak akan menimpa PIN maupun ikatan HP'],
    ['Batas Baris', 'Maksimal 500 baris per impor'],
    ['Catatan', 'Hapus baris contoh sebelum mengisi data sebenarnya'],
  ]);
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 68 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk');

  XLSX.writeFile(wb, 'Templat_Impor_Karyawan_PGL.xlsx');
}

/**
 * Baca berkas Excel impor karyawan dan ekstrak baris sesuai header kolom.
 * SheetJS dimuat secara lazy (dynamic import).
 */
export async function bacaBerkasImporKaryawan(
  file: File,
): Promise<
  { ok: true; baris: ParsedImporRow[] } | { ok: false; pesan: string }
> {
  const XLSX = await import('xlsx');

  let wb: ReturnType<typeof XLSX.read>;
  try {
    const buf = await file.arrayBuffer();
    wb = XLSX.read(buf, { type: 'array', cellDates: false });
  } catch {
    return {
      ok: false,
      pesan: 'Berkas tidak dapat dibaca. Pastikan formatnya .xlsx yang valid.',
    };
  }

  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return { ok: false, pesan: 'Berkas Excel tidak memiliki lembar kerja.' };
  }

  const sheet = wb.Sheets[firstSheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (aoa.length < 2) {
    return {
      ok: false,
      pesan: 'Berkas tidak berisi baris data karyawan di bawah baris judul.',
    };
  }

  const headers = aoa[0].map(normalizeHeader);
  const idxId = headers.findIndex(
    (h) => h === 'id_karyawan' || h === 'id' || h === 'nik',
  );
  const idxNama = headers.findIndex(
    (h) => h === 'nama' || h === 'nama_karyawan',
  );
  const idxBagian = headers.findIndex(
    (h) => h === 'bagian' || h === 'unit' || h === 'divisi',
  );
  const idxJabatan = headers.findIndex((h) => h === 'jabatan');
  const idxTglAktif = headers.findIndex(
    (h) => h === 'tanggal_aktif' || h === 'tgl_aktif',
  );

  if (idxId === -1 || idxNama === -1 || idxBagian === -1) {
    return {
      ok: false,
      pesan:
        'Kolom wajib (id_karyawan, nama, bagian) tidak ditemukan pada baris judul. Gunakan tombol Unduh Templat.',
    };
  }

  const baris: ParsedImporRow[] = [];
  for (let i = 1; i < aoa.length; i++) {
    const row = aoa[i] ?? [];
    const idVal = String(row[idxId] ?? '').trim();
    const namaVal = String(row[idxNama] ?? '').trim();
    const bagianVal = String(row[idxBagian] ?? '').trim();
    const jabatanVal =
      idxJabatan !== -1 ? String(row[idxJabatan] ?? '').trim() : '';
    const rawTgl = idxTglAktif !== -1 ? row[idxTglAktif] : '';

    let tglVal = '';
    if (typeof rawTgl === 'number' && Number.isFinite(rawTgl)) {
      tglVal = formatExcelDateSerial(rawTgl, XLSX.SSF.parse_date_code);
    } else {
      tglVal = String(rawTgl ?? '').trim();
    }

    if (!idVal && !namaVal && !bagianVal && !jabatanVal && !tglVal) {
      continue;
    }

    const item: ParsedImporRow = {
      excelRow: i + 1,
      id_karyawan: idVal.toUpperCase(),
      nama: namaVal,
      bagian: bagianVal,
    };
    if (idxJabatan !== -1 && jabatanVal) item.jabatan = jabatanVal;
    if (idxTglAktif !== -1 && tglVal) item.tanggal_aktif = tglVal;
    baris.push(item);
  }

  if (baris.length === 0) {
    return { ok: false, pesan: 'Tidak ada baris data karyawan yang ditemukan.' };
  }

  return { ok: true, baris };
}

/**
 * Unduh Daftar PIN Awal sekali tampil (Wireframe V17).
 * SheetJS dimuat secara lazy (dynamic import).
 */
export async function unduhDaftarPinAwalXlsx(
  items: PinAwalExportRow[],
): Promise<void> {
  const XLSX = await import('xlsx');

  const wb = XLSX.utils.book_new();
  const rows = [
    ['ID Karyawan', 'Nama', 'Bagian', 'PIN Awal (Wajib Ganti Saat Login)'],
    ...items.map((item) => [
      item.id_karyawan,
      item.nama,
      item.bagian,
      item.pin_awal,
    ]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 20 }, { wch: 32 }];

  // Paksa kolom PIN menjadi teks agar nol di depan tidak hilang di Excel
  for (let r = 1; r <= items.length; r++) {
    const cellRef = XLSX.utils.encode_cell({ r, c: 3 });
    if (ws[cellRef]) {
      ws[cellRef].t = 's';
      ws[cellRef].z = '@';
    }
  }

  XLSX.utils.book_append_sheet(wb, ws, 'PIN_Awal');
  const todayLabel = formatDdMmYyyy(getIsoDateWib(Date.now()));
  XLSX.writeFile(wb, `Daftar_PIN_Awal_PGL_${todayLabel}.xlsx`);
}

function formatStatusMasukLabel(val: string | null | undefined): string {
  if (val === 'TEPAT_WAKTU') return 'Tepat Waktu';
  if (val === 'TERLAMBAT') return 'Terlambat';
  return val ?? '';
}

function formatStatusPulangLabel(val: string | null | undefined): string {
  if (val === 'NORMAL') return 'Normal';
  if (val === 'PULANG_CEPAT') return 'Pulang Cepat';
  return val ?? '';
}

function buildInfoSheetRows(
  laporan: AdmDataLaporanOk,
  labelPeriode: string,
): unknown[][] {
  const kop = laporan.kop_laporan;
  const dibuat = laporan.penandatangan?.dibuat_oleh ?? kop?.dibuat_oleh;
  const mengetahui = laporan.penandatangan?.mengetahui ?? kop?.mengetahui;
  return [
    ['Perusahaan', kop?.perusahaan || 'PT Sinergi Gula Nusantara'],
    ['Pabrik', kop?.pabrik || 'Pabrik Gula Lestari'],
    ['Alamat', kop?.alamat || '-'],
    ['Periode', labelPeriode],
    [
      'Status Rekap',
      laporan.draft ? 'DRAFT (Belum Ditutup)' : 'TERKUNCI (Resmi)',
    ],
    ['Jumlah Karyawan', laporan.jumlah_karyawan],
    ['Jumlah Hari Kerja', laporan.jumlah_hari_kerja],
    ['Catatan', laporan.catatan || '-'],
    ['Dicetak Pada', laporan.dicetak_pada || '-'],
    [
      'Dibuat Oleh',
      dibuat ? `${dibuat.nama || '-'} (${dibuat.jabatan || '-'})` : '-',
    ],
    [
      'Mengetahui',
      mengetahui
        ? `${mengetahui.nama || '-'} (${mengetahui.jabatan || '-'})`
        : '-',
    ],
  ];
}

/**
 * Unduh Excel Rekap Ringkasan Bulanan (PRD Bab 6.2).
 * SheetJS dimuat secara lazy (dynamic import).
 */
export async function unduhRekapRingkasanXlsx(
  laporan: AdmDataLaporanOk,
  labelPeriode: string,
): Promise<void> {
  const XLSX = await import('xlsx');

  const wb = XLSX.utils.book_new();
  const header = [
    'ID Karyawan',
    'Nama',
    'Bagian',
    'Hari Kerja',
    'Hadir WFO',
    'Dinas',
    'WFH',
    'Sakit',
    'Cuti',
    'Alfa',
    'Jumlah Terlambat (kali)',
    'Total Menit Telat',
    'Jumlah Pulang Cepat (kali)',
    'Total Menit Pulang Cepat',
    'Tidak Absen Pulang',
  ];

  const rows = [
    header,
    ...laporan.ringkasan.map((r) => [
      r.id_karyawan,
      r.nama,
      r.bagian,
      r.hari_kerja,
      r.hadir_wfo,
      r.dinas,
      r.wfh,
      r.sakit,
      r.cuti,
      r.alfa,
      r.terlambat_kali,
      r.terlambat_menit,
      r.pulang_cepat_kali,
      r.pulang_cepat_menit,
      r.tidak_absen_pulang,
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 14 },
    { wch: 26 },
    { wch: 18 },
    { wch: 11 },
    { wch: 11 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 22 },
    { wch: 18 },
    { wch: 24 },
    { wch: 22 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Ringkasan_Bulanan');

  const wsInfo = XLSX.utils.aoa_to_sheet(
    buildInfoSheetRows(laporan, labelPeriode),
  );
  wsInfo['!cols'] = [{ wch: 22 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(wb, wsInfo, 'Info_Laporan');

  const ym = laporan.periode.slice(0, 7);
  const suffix = laporan.draft ? '_DRAFT' : '';
  XLSX.writeFile(wb, `Rekap_Ringkasan_PGL_${ym}${suffix}.xlsx`);
}

/**
 * Unduh Excel Rekap Detail Harian (PRD Bab 6.2).
 * SheetJS dimuat secara lazy (dynamic import).
 */
export async function unduhRekapDetailHarianXlsx(
  laporan: AdmDataLaporanOk,
  labelPeriode: string,
  sertakanBatal: boolean,
): Promise<void> {
  const XLSX = await import('xlsx');

  const wb = XLSX.utils.book_new();
  const header = [
    'Tanggal',
    'ID Karyawan',
    'Nama',
    'Bagian',
    'Tipe Absen',
    'Jam Masuk',
    'Status Masuk',
    'Menit Terlambat',
    'Jam Pulang',
    'Status Pulang',
    'Menit Pulang Cepat',
    'Jarak Masuk (m)',
    'Jarak Pulang (m)',
    'Penanda Anomali',
    'Dikoreksi',
    'Alasan Koreksi',
  ];
  if (sertakanBatal) {
    header.push('Status Catatan');
  }

  const rows = [
    header,
    ...laporan.detail_harian.map((r) => {
      const base: unknown[] = [
        r.tanggal,
        r.id_karyawan,
        r.nama,
        r.bagian,
        r.tipe_absen,
        r.jam_masuk ?? '',
        formatStatusMasukLabel(r.status_masuk),
        r.menit_terlambat ?? 0,
        r.jam_pulang ?? '',
        formatStatusPulangLabel(r.status_pulang),
        r.menit_pulang_cepat ?? 0,
        r.jarak_masuk_m ?? '',
        r.jarak_pulang_m ?? '',
        (r.penanda_anomali ?? []).join(', '),
        r.dikoreksi_admin ? 'Ya' : 'Tidak',
        r.alasan_koreksi ?? '',
      ];
      if (sertakanBatal) {
        base.push(r.status);
      }
      return base;
    }),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 13 },
    { wch: 14 },
    { wch: 24 },
    { wch: 18 },
    { wch: 11 },
    { wch: 11 },
    { wch: 14 },
    { wch: 15 },
    { wch: 11 },
    { wch: 14 },
    { wch: 18 },
    { wch: 15 },
    { wch: 15 },
    { wch: 24 },
    { wch: 10 },
    { wch: 28 },
    ...(sertakanBatal ? [{ wch: 14 }] : []),
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Detail_Harian');

  const wsInfo = XLSX.utils.aoa_to_sheet(
    buildInfoSheetRows(laporan, labelPeriode),
  );
  wsInfo['!cols'] = [{ wch: 22 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(wb, wsInfo, 'Info_Laporan');

  const ym = laporan.periode.slice(0, 7);
  const suffix = laporan.draft ? '_DRAFT' : '';
  XLSX.writeFile(wb, `Rekap_Detail_Harian_PGL_${ym}${suffix}.xlsx`);
}
