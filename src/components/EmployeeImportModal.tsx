import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import {
  bacaBerkasImporKaryawan,
  unduhTemplatImporKaryawan,
  type ParsedImporRow,
} from '../lib/excel';
import {
  rpcAdmImportKaryawan,
  type ImporMasalahItem,
  type PinAwalItem,
} from '../lib/supabase';
import { useHoldAdminModal } from './AdminLayout';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { useToast } from './Toast';

interface ImportPreview {
  jmlBaru: number;
  jmlSudahAda: number;
  jmlValid: number;
  jmlBermasalah: number;
  bermasalah: ImporMasalahItem[];
}

interface EmployeeImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (result: {
    pinItems: PinAwalItem[];
    jmlBaru: number;
    jmlSudahAda: number;
  }) => void;
}

/**
 * V16 - Impor Excel Karyawan (PRD 5.2 A3 & Wireframe V16).
 * Tampil lembar penuh di HP, modal tengah di desktop.
 */
export function EmployeeImportModal({
  open,
  onClose,
  onImported,
}: EmployeeImportModalProps) {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();
  useHoldPwaUpdate(open);
  useHoldAdminModal(open);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedImporRow[]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloadingTpl, setDownloadingTpl] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setFileName(null);
      setParsedRows([]);
      setPreview(null);
      setParsing(false);
      setSaving(false);
      setErrorMsg(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [open]);

  useEffect(() => {
    if (!open || parsing || saving) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, parsing, saving, onClose]);

  if (!open) return null;

  async function handleDownloadTemplate() {
    setDownloadingTpl(true);
    try {
      await unduhTemplatImporKaryawan();
      showToast('Templat impor Excel berhasil diunduh.', 'ok');
    } catch {
      showToast('Gagal mengunduh templat Excel.', 'error');
    } finally {
      setDownloadingTpl(false);
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;

    setErrorMsg(null);
    setPreview(null);
    setParsedRows([]);
    setFileName(file.name);
    setParsing(true);

    const parsed = await bacaBerkasImporKaryawan(file);
    if (!parsed.ok) {
      setParsing(false);
      setErrorMsg(parsed.pesan);
      return;
    }

    const payload = parsed.baris.map(({ excelRow: _excelRow, ...rest }) => rest);
    const res = await rpcAdmImportKaryawan({
      token,
      baris: payload,
      simpan: false,
    });
    setParsing(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH') {
        onClose();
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

    setParsedRows(parsed.baris);
    setPreview({
      jmlBaru: res.data.jml_baru,
      jmlSudahAda: res.data.jml_sudah_ada,
      jmlValid: res.data.jml_valid,
      jmlBermasalah: res.data.jml_bermasalah,
      bermasalah: res.data.bermasalah,
    });
  }

  async function handleConfirmSave() {
    if (!token || !preview || preview.jmlValid === 0) return;
    setSaving(true);
    setErrorMsg(null);

    const payload = parsedRows.map(({ excelRow: _excelRow, ...rest }) => rest);
    const res = await rpcAdmImportKaryawan({
      token,
      baris: payload,
      simpan: true,
    });
    setSaving(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH') {
        onClose();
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

    onImported({
      pinItems: res.data.daftar_pin_awal,
      jmlBaru: res.data.jml_baru,
      jmlSudahAda: res.data.jml_sudah_ada,
    });
  }

  return (
    <div
      className="fixed inset-0 z-[55] flex items-stretch sm:items-center justify-center bg-ink/50 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={(e) => {
        if (!parsing && !saving && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface sm:border sm:border-line sm:rounded-lg w-full min-h-screen sm:min-h-0 sm:max-w-2xl flex flex-col">
        <header className="px-5 py-4 border-b border-line flex items-center justify-between gap-3 sticky top-0 bg-surface z-10">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet
              className="w-5 h-5 text-primary shrink-0"
              aria-hidden="true"
            />
            <h2 id="import-modal-title" className="text-base font-bold text-ink">
              Impor Karyawan
            </h2>
          </div>
          <button
            type="button"
            disabled={parsing || saving}
            onClick={onClose}
            aria-label="Tutup modal"
            className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-canvas disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 p-5 space-y-5 overflow-y-auto">
          {/* Langkah 1 & 2 */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border border-line rounded-md bg-canvas/50">
              <div className="flex-1">
                <p className="text-sm font-bold text-ink">1. Unduh Templat</p>
                <p className="text-xs text-muted mt-0.5">
                  Wajib: <span className="font-mono">id_karyawan</span>,{' '}
                  <span className="font-mono">nama</span>,{' '}
                  <span className="font-mono">bagian</span>. Opsional:{' '}
                  <span className="font-mono">jabatan</span>,{' '}
                  <span className="font-mono">tanggal_aktif</span>.
                </p>
              </div>
              <button
                type="button"
                disabled={downloadingTpl || saving}
                onClick={() => void handleDownloadTemplate()}
                className="btn-secondary shrink-0"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Unduh Templat
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border border-line rounded-md bg-canvas/50">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-ink">
                  2. Pilih berkas .xlsx
                </p>
                <p className="text-xs text-muted mt-0.5 truncate">
                  {fileName ?? 'Belum ada berkas dipilih (maks. 500 baris)'}
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="sr-only"
                id="import-excel-input"
                onChange={(e) => void handleFileChange(e)}
              />
              <button
                type="button"
                disabled={parsing || saving}
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary shrink-0"
              >
                {parsing ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                    Memeriksa...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    Pilih berkas .xlsx
                  </>
                )}
              </button>
            </div>
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-md border border-badge-danger-border bg-badge-danger-bg text-badge-danger-text text-sm"
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {/* Pratinjau */}
          {preview ? (
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Pratinjau
              </h3>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="border border-badge-ok-border bg-badge-ok-bg/70 rounded-md p-3 text-center">
                  <p className="text-[11px] font-semibold text-badge-ok-text">
                    Baru
                  </p>
                  <p className="text-2xl font-bold text-badge-ok-text num-tabular">
                    {preview.jmlBaru}
                  </p>
                </div>
                <div className="border border-badge-info-border bg-badge-info-bg/70 rounded-md p-3 text-center">
                  <p className="text-[11px] font-semibold text-badge-info-text">
                    Sudah ada (PIN tetap)
                  </p>
                  <p className="text-2xl font-bold text-badge-info-text num-tabular">
                    {preview.jmlSudahAda}
                  </p>
                </div>
                <div className="border border-badge-danger-border bg-badge-danger-bg/70 rounded-md p-3 text-center">
                  <p className="text-[11px] font-semibold text-badge-danger-text">
                    Bermasalah
                  </p>
                  <p className="text-2xl font-bold text-badge-danger-text num-tabular">
                    {preview.jmlBermasalah}
                  </p>
                </div>
              </div>

              {preview.bermasalah.length > 0 ? (
                <div className="border border-line rounded-md overflow-hidden">
                  <div className="overflow-x-auto max-h-56 overflow-y-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="sticky top-0 bg-canvas border-b border-line text-muted uppercase">
                        <tr>
                          <th className="py-2 px-3 w-16">Baris</th>
                          <th className="py-2 px-3 w-28">ID</th>
                          <th className="py-2 px-3">Masalah</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line bg-surface">
                        {preview.bermasalah.map((m, idx) => {
                          const displayRow =
                            parsedRows[m.baris - 1]?.excelRow ?? m.baris + 1;
                          return (
                            <tr key={`${m.baris}-${idx}`}>
                              <td className="py-2 px-3 num-tabular font-semibold text-ink">
                                {displayRow}
                              </td>
                              <td className="py-2 px-3 font-mono text-ink">
                                {m.id_karyawan || '-'}
                              </td>
                              <td className="py-2 px-3 text-badge-danger-text">
                                {m.masalah}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        <footer className="px-5 py-4 border-t border-line flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sticky bottom-0 bg-surface">
          <button
            type="button"
            disabled={parsing || saving}
            onClick={onClose}
            className="btn-secondary w-full sm:w-auto"
          >
            Kembali
          </button>
          <button
            type="button"
            disabled={!preview || preview.jmlValid === 0 || parsing || saving}
            onClick={() => void handleConfirmSave()}
            className="btn-primary w-full sm:w-auto"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Menyimpan...
              </>
            ) : preview ? (
              `Simpan ${preview.jmlValid} baris valid`
            ) : (
              'Simpan baris valid'
            )}
          </button>
        </footer>
      </div>
    </div>
  );
}
