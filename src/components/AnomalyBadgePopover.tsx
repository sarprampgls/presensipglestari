import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { PenandaAnomali } from '../lib/supabase';

const ANOMALI_LABEL: Record<string, string> = {
  AKURASI_TAK_WAJAR: 'Akurasi GPS tak wajar (0 m atau di bawah 1 m)',
  KOORDINAT_KEMBAR:
    'Koordinat sama persis (6 desimal) dengan ≥ 3 karyawan lain hari ini',
  PERCOBAAN_LUAR_RADIUS:
    'Ditolak ≥ 3 kali karena berada di luar radius hari ini',
};

/**
 * Penanda anomali GPS (PRD 5.7) — dapat di-hover (tooltip) maupun diklik (popover).
 */
export function AnomalyBadgePopover({
  anomali,
}: {
  anomali: PenandaAnomali[];
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!anomali || anomali.length === 0) return null;

  const tooltipText = anomali
    .map((kode) => `${kode}: ${ANOMALI_LABEL[kode] ?? kode}`)
    .join('\n');

  return (
    <div ref={wrapperRef} className="relative inline-block">
      <button
        type="button"
        title={tooltipText}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-semibold bg-badge-early-bg text-badge-early-text border-badge-early-border hover:opacity-90"
        aria-label="Lihat detail anomali GPS"
        aria-expanded={open}
      >
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Anomali ({anomali.length})</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Detail anomali GPS"
          className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 z-40 w-72 card-industrial p-3 shadow-md text-left"
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-line">
            <p className="text-xs font-bold text-ink flex items-center gap-1.5">
              <AlertTriangle
                className="w-3.5 h-3.5 text-badge-early-text"
                aria-hidden="true"
              />
              Penanda Anomali GPS
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-0.5 rounded text-muted hover:text-ink hover:bg-canvas"
              aria-label="Tutup detail anomali"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <ul className="space-y-2 text-xs">
            {anomali.map((kode) => (
              <li key={kode} className="space-y-0.5">
                <p className="font-mono font-semibold text-badge-early-text">
                  {kode}
                </p>
                <p className="text-muted leading-snug">
                  {ANOMALI_LABEL[kode] ?? 'Perlu ditinjau Admin SDM.'}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted mt-2.5 pt-2 border-t border-line">
            Hanya penanda tinjauan; absen tidak ditolak otomatis.
          </p>
        </div>
      ) : null}
    </div>
  );
}
