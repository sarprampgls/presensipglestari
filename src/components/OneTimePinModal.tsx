import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
} from 'lucide-react';
import { unduhDaftarPinAwalXlsx } from '../lib/excel';
import type { PinAwalItem } from '../lib/supabase';
import { useHoldAdminModal } from './AdminLayout';
import { ConfirmModal } from './ConfirmModal';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { useToast } from './Toast';

export type OneTimePinData =
  | { mode: 'single'; title?: string; item: PinAwalItem }
  | { mode: 'bulk'; items: PinAwalItem[] };

interface OneTimePinModalProps {
  open: boolean;
  data: OneTimePinData | null;
  onClose: () => void;
}

/**
 * V17 - PIN Sekali Tampil (PRD 5.2 A3 & Wireframe V17).
 * - Tidak tertutup bila area luar (backdrop) diklik atau tombol Esc ditekan.
 * - Mode massal: bila klik Selesai sebelum unduh, tampil dialog konfirmasi custom.
 */
export function OneTimePinModal({
  open,
  data,
  onClose,
}: OneTimePinModalProps) {
  const { showToast } = useToast();
  useHoldPwaUpdate(open);
  useHoldAdminModal(open);

  const [downloaded, setDownloaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    setDownloaded(false);
    setDownloading(false);
    setCopied(false);
    setConfirmClose(false);
  }, [data, open]);

  // Cegah tutup tab tak sengaja saat daftar PIN massal belum diunduh
  useEffect(() => {
    if (!open || !data || data.mode !== 'bulk' || downloaded) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [open, data, downloaded]);

  if (!open || !data) return null;

  async function handleDownloadBulk() {
    if (!data || data.mode !== 'bulk') return;
    setDownloading(true);
    try {
      await unduhDaftarPinAwalXlsx(data.items);
      setDownloaded(true);
      showToast('Daftar PIN awal berhasil diunduh.', 'ok');
    } catch {
      showToast('Gagal membuat berkas Excel. Coba lagi.', 'error');
    } finally {
      setDownloading(false);
    }
  }

  async function handleCopySingle() {
    if (!data || data.mode !== 'single') return;
    const text = `ID: ${data.item.id_karyawan}\nPIN Awal: ${data.item.pin_awal}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast('ID dan PIN berhasil disalin.', 'ok');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Tidak dapat menyalin otomatis. Catat manual dari layar.', 'info');
    }
  }

  function handleDoneClick() {
    if (data && data.mode === 'bulk' && !downloaded) {
      setConfirmClose(true);
      return;
    }
    onClose();
  }

  return (
    <>
      {/* Sengaja TIDAK menutup modal saat klik backdrop */}
      <div
        className="fixed inset-0 z-[55] flex items-center justify-center bg-ink/60 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="one-time-pin-title"
      >
        <div className="card-industrial w-full max-w-md overflow-hidden">
          <header className="px-5 py-4 border-b border-line bg-badge-late-bg">
            <div className="flex items-center gap-2 text-badge-late-text">
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h2
                id="one-time-pin-title"
                className="text-sm font-bold uppercase tracking-wider"
              >
                PIN Awal — Hanya Tampil Sekali
              </h2>
            </div>
          </header>

          <div className="p-5 sm:p-6 space-y-5">
            {data.mode === 'single' ? (
              <>
                <div className="text-center space-y-1">
                  {data.title ? (
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                      {data.title}
                    </p>
                  ) : null}
                  <p className="text-base font-bold text-ink">
                    {data.item.nama}
                  </p>
                  <p className="text-xs text-muted">{data.item.bagian}</p>
                </div>

                <div className="border border-line rounded-md bg-canvas/70 p-4 text-center space-y-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      ID Karyawan
                    </p>
                    <p className="text-xl font-bold text-ink num-tabular mt-0.5">
                      {data.item.id_karyawan}
                    </p>
                  </div>
                  <div className="border-t border-line pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      PIN Awal
                    </p>
                    <p className="text-4xl font-bold text-primary num-tabular tracking-[0.25em] mt-1 pl-[0.25em]">
                      {data.item.pin_awal}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-muted text-center leading-relaxed">
                  Berikan PIN langsung ke orangnya. PIN wajib diganti saat login
                  pertama dan tidak dapat dilihat lagi setelah jendela ini
                  ditutup.
                </p>

                <button
                  type="button"
                  onClick={() => void handleCopySingle()}
                  className="btn-secondary w-full"
                >
                  {copied ? (
                    <>
                      <Check
                        className="w-4 h-4 text-badge-ok-text"
                        aria-hidden="true"
                      />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      Salin ID &amp; PIN
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <div className="text-center space-y-2">
                  <p className="text-2xl font-bold text-primary num-tabular">
                    {data.items.length} PIN baru
                  </p>
                  <p className="text-sm font-medium text-ink">
                    {data.items.length} PIN baru sudah dibuat.
                  </p>
                  <p className="text-xs text-muted leading-relaxed">
                    Unduh sekarang. Jangan tutup atau muat ulang halaman sebelum
                    berkas tersimpan.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void handleDownloadBulk()}
                  className="btn-primary w-full"
                >
                  {downloading ? (
                    <>
                      <Loader2
                        className="w-4 h-4 animate-spin"
                        aria-hidden="true"
                      />
                      Menyiapkan Excel...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" aria-hidden="true" />
                      Unduh Daftar PIN Awal (.xlsx)
                    </>
                  )}
                </button>

                {downloaded ? (
                  <p className="text-xs font-semibold text-badge-ok-text text-center flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Berkas sudah diunduh
                  </p>
                ) : null}
              </>
            )}

            <div className="pt-2 border-t border-line flex justify-end">
              <button
                type="button"
                onClick={handleDoneClick}
                className={
                  data.mode === 'single'
                    ? 'btn-primary w-full sm:w-auto px-6'
                    : 'btn-secondary w-full sm:w-auto px-6'
                }
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmClose}
        title="PIN tidak bisa dilihat lagi. Tetap tutup?"
        description="Daftar PIN awal belum diunduh. Setelah jendela ini ditutup, PIN polos tidak tersimpan di database dan tidak dapat dilihat kembali."
        confirmLabel="Tetap tutup"
        cancelLabel="Kembali"
        variant="danger"
        onCancel={() => setConfirmClose(false)}
        onConfirm={() => {
          setConfirmClose(false);
          onClose();
        }}
      />
    </>
  );
}
