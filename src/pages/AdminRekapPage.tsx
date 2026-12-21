import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  FileSpreadsheet,
  Loader2,
  Lock,
  Pencil,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { RekapActionModal } from '../components/RekapActionModal';
import { useToast } from '../components/Toast';
import { useAuth } from '../lib/auth';
import {
  unduhRekapDetailHarianXlsx,
  unduhRekapRingkasanXlsx,
} from '../lib/excel';
import { cetakLaporanRekapPdf } from '../lib/pdf';
import {
  rpcAdmDataLaporan,
  rpcAdmHitungRekap,
  rpcWaktuServer,
  type AdmHitungRekapRespons,
} from '../lib/supabase';
import { buildDaftarBulan, getIsoDateWib } from '../lib/waktu';

type RekapOk = Extract<AdmHitungRekapRespons, { ok: true }>;

/**
 * V20 - Rekap & Laporan Bulanan (PRD 5.2 A4, 5.6, 6.2-6.3 & Wireframe V20).
 */
export function AdminRekapPage() {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();

  const [anchorDate, setAnchorDate] = useState(() => getIsoDateWib(Date.now()));
  const daftarBulan = useMemo(
    () => buildDaftarBulan(anchorDate, 18),
    [anchorDate],
  );
  const [periode, setPeriode] = useState(
    () => `${getIsoDateWib(Date.now()).slice(0, 7)}-01`,
  );

  const [data, setData] = useState<RekapOk | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sertakanBatal, setSertakanBatal] = useState(false);

  const [excelMenuOpen, setExcelMenuOpen] = useState(false);
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null);

  const [modalMode, setModalMode] = useState<'tutup' | 'edit' | null>(null);

  const excelMenuRef = useRef<HTMLDivElement>(null);
  const pdfMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void rpcWaktuServer().then((res) => {
      if (!active || !res.ok || !res.data) return;
      const ms = new Date(res.data).getTime();
      if (!Number.isNaN(ms)) {
        const iso = getIsoDateWib(ms);
        setAnchorDate(iso);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (excelMenuRef.current && !excelMenuRef.current.contains(target)) {
        setExcelMenuOpen(false);
      }
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(target)) {
        setPdfMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const labelPeriode = useMemo(() => {
    const found = daftarBulan.find((b) => b.value === periode);
    return found ? found.label : periode.slice(0, 7);
  }, [daftarBulan, periode]);

  const fetchRekap = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErrorMsg(null);
    const res = await rpcAdmHitungRekap(token, periode);
    setLoading(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      setErrorMsg(res.pesan);
      return;
    }

    if (!res.data.ok) {
      setErrorMsg(res.data.pesan);
      return;
    }

    setData(res.data);
  }, [token, periode, handleRpcAuthError]);

  useEffect(() => {
    void fetchRekap();
  }, [fetchRekap]);

  async function handleExport(
    format: 'excel' | 'pdf',
    jenis: 'RINGKASAN' | 'DETAIL',
  ) {
    if (!token) return;
    setExcelMenuOpen(false);
    setPdfMenuOpen(false);
    setExporting(format);

    const res = await rpcAdmDataLaporan({
      token,
      periode,
      sertakanBatal,
    });

    if (!res.ok) {
      setExporting(null);
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
        handleRpcAuthError(res.kode);
        return;
      }
      showToast(res.pesan, 'error');
      return;
    }

    if (!res.data.ok) {
      setExporting(null);
      showToast(res.data.pesan, 'error');
      return;
    }

    try {
      if (format === 'excel') {
        if (jenis === 'RINGKASAN') {
          await unduhRekapRingkasanXlsx(res.data, labelPeriode);
          showToast('Excel Ringkasan Bulanan berhasil diunduh.', 'ok');
        } else {
          await unduhRekapDetailHarianXlsx(
            res.data,
            labelPeriode,
            sertakanBatal,
          );
          showToast('Excel Detail Harian berhasil diunduh.', 'ok');
        }
      } else {
        await cetakLaporanRekapPdf(
          res.data,
          jenis,
          labelPeriode,
          sertakanBatal,
        );
        showToast(
          jenis === 'RINGKASAN'
            ? 'PDF Ringkasan Bulanan siap diunduh.'
            : 'PDF Detail Harian siap diunduh.',
          'ok',
        );
      }
    } catch {
      showToast(
        format === 'excel'
          ? 'Gagal membuat berkas Excel.'
          : 'Gagal membuat berkas PDF.',
        'error',
      );
    } finally {
      setExporting(null);
    }
  }

  const isTerkunci = data?.status_rekap === 'TERKUNCI';

  return (
    <div className="space-y-4">
      {/* Header & Pemilih Bulan */}
      <div className="card-industrial p-4 sm:p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg font-bold text-ink">Rekap &amp; Laporan</h1>
              {data ? (
                isTerkunci ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded border text-xs font-semibold bg-badge-ok-bg text-badge-ok-text border-badge-ok-border">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    TERKUNCI
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded border text-xs font-semibold bg-badge-warn-bg text-badge-warn-text border-badge-warn-border">
                    DRAFT
                  </span>
                )
              ) : null}
            </div>
            {data ? (
              <p className="text-sm text-muted num-tabular">
                Karyawan {data.jumlah_karyawan} &mdash; Hari kerja{' '}
                {data.jumlah_hari_kerja}
                {data.catatan ? ` · Catatan: ${data.catatan}` : ''}
              </p>
            ) : (
              <p className="text-sm text-muted">
                Ringkasan bulanan, tutup buku, serta ekspor Excel dan PDF ber-kop.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="rekap-bulan"
              className="text-sm font-semibold text-ink shrink-0"
            >
              Bulan
            </label>
            <select
              id="rekap-bulan"
              value={periode}
              onChange={(e) => setPeriode(e.target.value)}
              className="min-h-[44px] rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            >
              {daftarBulan.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void fetchRekap()}
              disabled={loading}
              aria-label="Segarkan rekap"
              className="btn-secondary px-3"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {data?.status_audit === 'PERLU_PERHATIAN' ? (
          <div className="rounded-md border border-badge-warn-border bg-badge-warn-bg px-3.5 py-2.5 text-sm text-badge-warn-text flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Terdapat perubahan data terkait bulan ini yang memerlukan
              pemeriksaan ulang Admin.
            </span>
          </div>
        ) : null}
      </div>

      {/* Bar Aksi Ekspor & Tutup/Edit Rekap */}
      <div className="card-industrial p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Menu Unduh Excel */}
            <div ref={excelMenuRef} className="relative">
              <button
                type="button"
                disabled={loading || !data || exporting !== null}
                onClick={() => {
                  setPdfMenuOpen(false);
                  setExcelMenuOpen((prev) => !prev);
                }}
                className="btn-secondary"
              >
                {exporting === 'excel' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4 text-primary" aria-hidden="true" />
                )}
                Unduh Excel
                <ChevronDown className="w-4 h-4 text-muted" aria-hidden="true" />
              </button>
              {excelMenuOpen ? (
                <div className="absolute left-0 mt-1.5 z-30 w-56 rounded-md border border-line bg-surface shadow-md py-1">
                  <button
                    type="button"
                    onClick={() => void handleExport('excel', 'RINGKASAN')}
                    className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-ink hover:bg-canvas"
                  >
                    Ringkasan Bulanan (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExport('excel', 'DETAIL')}
                    className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-ink hover:bg-canvas"
                  >
                    Detail Harian (.xlsx)
                  </button>
                </div>
              ) : null}
            </div>

            {/* Menu Cetak PDF */}
            <div ref={pdfMenuRef} className="relative">
              <button
                type="button"
                disabled={loading || !data || exporting !== null}
                onClick={() => {
                  setExcelMenuOpen(false);
                  setPdfMenuOpen((prev) => !prev);
                }}
                className="btn-secondary"
              >
                {exporting === 'pdf' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Printer className="w-4 h-4 text-primary" aria-hidden="true" />
                )}
                Cetak PDF
                <ChevronDown className="w-4 h-4 text-muted" aria-hidden="true" />
              </button>
              {pdfMenuOpen ? (
                <div className="absolute left-0 mt-1.5 z-30 w-56 rounded-md border border-line bg-surface shadow-md py-1">
                  <button
                    type="button"
                    onClick={() => void handleExport('pdf', 'RINGKASAN')}
                    className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-ink hover:bg-canvas"
                  >
                    Ringkasan Bulanan (.pdf)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExport('pdf', 'DETAIL')}
                    className="w-full px-3.5 py-2.5 text-left text-sm font-medium text-ink hover:bg-canvas"
                  >
                    Detail Harian (.pdf)
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            {data ? (
              isTerkunci ? (
                <button
                  type="button"
                  onClick={() => setModalMode('edit')}
                  className="btn-primary w-full sm:w-auto"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                  Edit Rekap
                </button>
              ) : (
                <div className="flex flex-col items-start sm:items-end gap-1">
                  <button
                    type="button"
                    disabled={!data.bisa_ditutup}
                    onClick={() => setModalMode('tutup')}
                    className="btn-primary w-full sm:w-auto"
                  >
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    TUTUP REKAP
                  </button>
                  {!data.bisa_ditutup ? (
                    <span className="text-xs font-medium text-muted">
                      Bulan belum berakhir
                    </span>
                  ) : null}
                </div>
              )
            ) : null}
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 text-sm text-ink cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={sertakanBatal}
            onChange={(e) => setSertakanBatal(e.target.checked)}
            className="h-4 w-4 rounded border-line text-primary focus:ring-primary/30"
          />
          <span>sertakan data dibatalkan (detail harian)</span>
        </label>
      </div>

      {/* Pesan error */}
      {errorMsg ? (
        <div className="card-industrial p-4 border-badge-danger-border bg-badge-danger-bg text-sm text-badge-danger-text flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-2">
            <p>{errorMsg}</p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void fetchRekap()}
            >
              Coba Lagi
            </button>
          </div>
        </div>
      ) : null}

      {/* Tabel Ringkasan Bulanan */}
      <div className="card-industrial overflow-hidden">
        {loading && !data ? (
          <div className="p-8 text-center text-sm text-muted flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            Memuat data rekap {labelPeriode}...
          </div>
        ) : data && data.ringkasan.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">
            Tidak ada karyawan aktif pada periode {labelPeriode}.
          </div>
        ) : data ? (
          <>
            {/* Tabel desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-xs font-semibold text-muted uppercase tracking-wide">
                    <th className="py-3 px-4 min-w-[200px]">Nama</th>
                    <th className="py-3 px-2.5 text-right">HK</th>
                    <th className="py-3 px-2.5 text-right">WFO</th>
                    <th className="py-3 px-2.5 text-right">Dns</th>
                    <th className="py-3 px-2.5 text-right">WFH</th>
                    <th className="py-3 px-2.5 text-right">Skt</th>
                    <th className="py-3 px-2.5 text-right">Cuti</th>
                    <th className="py-3 px-2.5 text-right">Alfa</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">
                      Telat (kali/mnt)
                    </th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">
                      P.Cepat (kali/mnt)
                    </th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">
                      Tdk Pulang
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.ringkasan.map((row) => (
                    <tr
                      key={row.karyawan_id}
                      className="hover:bg-canvas/50 transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <p className="font-semibold text-ink">{row.nama}</p>
                        <p className="text-xs text-muted num-tabular">
                          {row.id_karyawan} &middot; {row.bagian}
                        </p>
                      </td>
                      <td className="py-2.5 px-2.5 text-right num-tabular text-ink">
                        {row.hari_kerja}
                      </td>
                      <td className="py-2.5 px-2.5 text-right num-tabular text-ink">
                        {row.hadir_wfo}
                      </td>
                      <td className="py-2.5 px-2.5 text-right num-tabular text-muted">
                        {row.dinas}
                      </td>
                      <td className="py-2.5 px-2.5 text-right num-tabular text-muted">
                        {row.wfh}
                      </td>
                      <td className="py-2.5 px-2.5 text-right num-tabular text-muted">
                        {row.sakit}
                      </td>
                      <td className="py-2.5 px-2.5 text-right num-tabular text-muted">
                        {row.cuti}
                      </td>
                      <td
                        className={`py-2.5 px-2.5 text-right num-tabular ${
                          row.alfa > 0
                            ? 'font-bold text-badge-danger-text'
                            : 'text-muted'
                        }`}
                      >
                        {row.alfa}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-center num-tabular whitespace-nowrap ${
                          row.terlambat_kali > 0
                            ? 'font-semibold text-badge-warn-text'
                            : 'text-muted'
                        }`}
                      >
                        {row.terlambat_kali} / {row.terlambat_menit}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-center num-tabular whitespace-nowrap ${
                          row.pulang_cepat_kali > 0
                            ? 'font-semibold text-badge-warn-text'
                            : 'text-muted'
                        }`}
                      >
                        {row.pulang_cepat_kali} / {row.pulang_cepat_menit}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right num-tabular ${
                          row.tidak_absen_pulang > 0
                            ? 'font-semibold text-badge-danger-text'
                            : 'text-muted'
                        }`}
                      >
                        {row.tidak_absen_pulang}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Kartu responsif HP */}
            <div className="md:hidden divide-y divide-line">
              {data.ringkasan.map((row) => (
                <div key={row.karyawan_id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-ink">{row.nama}</p>
                      <p className="text-xs text-muted num-tabular">
                        {row.id_karyawan} &middot; {row.bagian}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-muted num-tabular">
                      HK {row.hari_kerja}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5 text-center">
                    <div className="rounded border border-line bg-canvas/50 py-1">
                      <p className="text-[10px] text-muted">WFO</p>
                      <p className="text-xs font-semibold num-tabular text-ink">
                        {row.hadir_wfo}
                      </p>
                    </div>
                    <div className="rounded border border-line bg-canvas/50 py-1">
                      <p className="text-[10px] text-muted">Dns</p>
                      <p className="text-xs font-semibold num-tabular text-ink">
                        {row.dinas}
                      </p>
                    </div>
                    <div className="rounded border border-line bg-canvas/50 py-1">
                      <p className="text-[10px] text-muted">WFH</p>
                      <p className="text-xs font-semibold num-tabular text-ink">
                        {row.wfh}
                      </p>
                    </div>
                    <div className="rounded border border-line bg-canvas/50 py-1">
                      <p className="text-[10px] text-muted">Skt</p>
                      <p className="text-xs font-semibold num-tabular text-ink">
                        {row.sakit}
                      </p>
                    </div>
                    <div className="rounded border border-line bg-canvas/50 py-1">
                      <p className="text-[10px] text-muted">Cuti</p>
                      <p className="text-xs font-semibold num-tabular text-ink">
                        {row.cuti}
                      </p>
                    </div>
                    <div
                      className={`rounded border py-1 ${
                        row.alfa > 0
                          ? 'border-badge-danger-border bg-badge-danger-bg'
                          : 'border-line bg-canvas/50'
                      }`}
                    >
                      <p className="text-[10px] text-muted">Alfa</p>
                      <p
                        className={`text-xs font-semibold num-tabular ${
                          row.alfa > 0 ? 'text-badge-danger-text' : 'text-ink'
                        }`}
                      >
                        {row.alfa}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted num-tabular">
                    <span>
                      Telat: {row.terlambat_kali}x / {row.terlambat_menit} mnt
                    </span>
                    <span>
                      P.Cepat: {row.pulang_cepat_kali}x /{' '}
                      {row.pulang_cepat_menit} mnt
                    </span>
                    <span>Tdk Pulang: {row.tidak_absen_pulang}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </div>

      <RekapActionModal
        open={modalMode !== null}
        mode={modalMode ?? 'tutup'}
        periode={periode}
        labelPeriode={labelPeriode}
        rekapId={data?.rekap_id ?? null}
        jumlahKaryawan={data?.jumlah_karyawan ?? 0}
        jumlahHariKerja={data?.jumlah_hari_kerja ?? 0}
        initialCatatan={data?.catatan ?? null}
        initialPenandatangan={data?.penandatangan ?? null}
        onClose={() => setModalMode(null)}
        onSuccess={() => {
          setModalMode(null);
          void fetchRekap();
        }}
      />
    </div>
  );
}
