import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import {
  rpcAdmDaftarKaryawan,
  rpcAdmKoreksiPresensi,
  type AdminKaryawanItem,
  type TipeAbsen,
} from '../lib/supabase';
import { formatDdMmYyyy, getIsoDateWib } from '../lib/waktu';
import { useHoldAdminModal } from './AdminLayout';
import { useHoldPwaUpdate } from './EmployeeLayout';
import { useToast } from './Toast';

export type KoreksiTarget =
  | {
      kind: 'koreksi';
      presensiId: string;
      karyawanId: string;
      idKaryawan: string;
      nama: string;
      bagian: string;
      tanggal: string;
      tipeAbsen: TipeAbsen;
      jamMasuk: string | null;
      jamPulang: string | null;
      jarakMasukM: number | null;
      akurasiMasukM?: number | null;
      jarakPulangM: number | null;
      akurasiPulangM?: number | null;
      dikoreksiAdmin: boolean;
      alasanSebelumnya: string | null;
    }
  | {
      kind: 'catat_baris';
      karyawanId: string;
      idKaryawan: string;
      nama: string;
      bagian: string;
      tanggal: string;
    }
  | {
      kind: 'susulan';
      defaultTanggal: string;
    };

interface PresensiKoreksiModalProps {
  open: boolean;
  target: KoreksiTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

const TIPE_OPTIONS: TipeAbsen[] = ['WFO', 'DINAS', 'WFH', 'SAKIT', 'CUTI'];

/**
 * V12 - Modal Koreksi / Catat Susulan (PRD 5.2 A2, 5.4 & Wireframe V12).
 * Menahan modal update PWA (V27) selama terbuka.
 */
export function PresensiKoreksiModal({
  open,
  target,
  onClose,
  onSaved,
}: PresensiKoreksiModalProps) {
  const { showToast } = useToast();
  const { token, handleRpcAuthError } = useAuth();

  useHoldPwaUpdate(open);
  useHoldAdminModal(open);

  const hariIniIso = useMemo(() => getIsoDateWib(Date.now()), []);

  const [karyawanList, setKaryawanList] = useState<AdminKaryawanItem[]>([]);
  const [loadingKaryawan, setLoadingKaryawan] = useState(false);
  const [cariKaryawan, setCariKaryawan] = useState('');

  const [karyawanId, setKaryawanId] = useState('');
  const [tanggal, setTanggal] = useState(hariIniIso);
  const [tipe, setTipe] = useState<TipeAbsen>('WFO');
  const [jamMasuk, setJamMasuk] = useState('');
  const [jamPulang, setJamPulang] = useState('');
  const [alasan, setAlasan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset form saat target berubah / modal dibuka
  useEffect(() => {
    if (!open || !target) return;
    setErrorMsg(null);
    setAlasan('');
    setCariKaryawan('');

    if (target.kind === 'koreksi') {
      setKaryawanId(target.karyawanId);
      setTanggal(target.tanggal);
      setTipe(target.tipeAbsen);
      setJamMasuk(target.jamMasuk ?? '');
      setJamPulang(target.jamPulang ?? '');
    } else if (target.kind === 'catat_baris') {
      setKaryawanId(target.karyawanId);
      setTanggal(target.tanggal);
      setTipe('WFO');
      setJamMasuk('');
      setJamPulang('');
    } else {
      setKaryawanId('');
      setTanggal(target.defaultTanggal || hariIniIso);
      setTipe('WFO');
      setJamMasuk('');
      setJamPulang('');
    }
  }, [open, target, hariIniIso]);

  // Muat daftar karyawan untuk mode Catat Susulan
  useEffect(() => {
    if (!open || !target || target.kind !== 'susulan' || !token) return;
    let active = true;
    setLoadingKaryawan(true);
    void rpcAdmDaftarKaryawan({ token, status: 'SEMUA' }).then((res) => {
      if (!active) return;
      setLoadingKaryawan(false);
      if (!res.ok) {
        if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
          handleRpcAuthError(res.kode);
        } else {
          setErrorMsg(res.pesan);
        }
        return;
      }
      setKaryawanList(res.data.daftar.filter((k) => k.peran === 'KARYAWAN'));
    });
    return () => {
      active = false;
    };
  }, [open, target, token, handleRpcAuthError]);

  useEffect(() => {
    if (!open || submitting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  const filteredKaryawan = useMemo(() => {
    const q = cariKaryawan.trim().toLowerCase();
    if (!q) return karyawanList;
    return karyawanList.filter(
      (k) =>
        k.nama.toLowerCase().includes(q) ||
        k.id_karyawan.toLowerCase().includes(q) ||
        k.bagian.toLowerCase().includes(q),
    );
  }, [karyawanList, cariKaryawan]);

  if (!open || !target) return null;

  const isWfo = tipe === 'WFO';
  const title =
    target.kind === 'koreksi'
      ? 'Koreksi Absen'
      : target.kind === 'catat_baris'
        ? 'Catat Absen'
        : 'Catat Susulan';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token || !target) return;
    setErrorMsg(null);

    const cleanAlasan = alasan.trim();
    if (!cleanAlasan) {
      setErrorMsg('Alasan koreksi wajib diisi.');
      return;
    }

    if (target.kind === 'susulan' && !karyawanId) {
      setErrorMsg('Pilih karyawan terlebih dahulu.');
      return;
    }

    if (target.kind === 'susulan' && !tanggal) {
      setErrorMsg('Pilih tanggal terlebih dahulu.');
      return;
    }

    if (isWfo && !jamMasuk.trim()) {
      setErrorMsg('Jam masuk wajib diisi untuk tipe WFO.');
      return;
    }

    setSubmitting(true);
    const res = await rpcAdmKoreksiPresensi({
      token,
      presensiId: target.kind === 'koreksi' ? target.presensiId : null,
      karyawanId: target.kind === 'koreksi' ? null : karyawanId,
      tanggal: target.kind === 'koreksi' ? null : tanggal,
      tipeAbsen: tipe,
      alasan: cleanAlasan,
      jamMasuk: isWfo ? jamMasuk : null,
      jamPulang: isWfo && jamPulang.trim() ? jamPulang : null,
    });
    setSubmitting(false);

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

    showToast(
      res.data.mode === 'KOREKSI'
        ? 'Koreksi absen berhasil disimpan.'
        : 'Catatan presensi susulan berhasil disimpan.',
      'ok',
    );
    onSaved();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="koreksi-modal-title"
      onClick={(e) => {
        if (!submitting && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card-industrial w-full max-w-lg my-auto overflow-hidden">
        <header className="px-5 py-4 border-b border-line flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="koreksi-modal-title"
              className="text-base font-bold text-ink"
            >
              {title}
            </h2>
            {target.kind !== 'susulan' ? (
              <p className="text-xs text-muted mt-0.5 truncate">
                {target.nama} -{' '}
                <span className="font-mono">{target.idKaryawan}</span> -{' '}
                {target.bagian} -{' '}
                <span className="num-tabular">
                  {formatDdMmYyyy(target.tanggal)}
                </span>
              </p>
            ) : (
              <p className="text-xs text-muted mt-0.5">
                Catat kehadiran untuk karyawan yang belum punya catatan di hari
                kerja tersebut.
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-md text-muted hover:text-ink hover:bg-canvas disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="p-5 space-y-4"
          noValidate
        >
          {target.kind === 'koreksi' ? (
            <div className="border border-line rounded-md bg-canvas/60 p-3 text-xs space-y-1">
              <p className="text-ink num-tabular">
                <span className="font-semibold text-muted">Tercatat:</span>{' '}
                {target.tipeAbsen}
                {target.tipeAbsen === 'WFO'
                  ? `, masuk ${target.jamMasuk ?? '-'}${
                      target.jamPulang ? `, pulang ${target.jamPulang}` : ''
                    }`
                  : ''}
              </p>
              {target.jarakMasukM !== null || target.jarakPulangM !== null ? (
                <p className="text-muted num-tabular">
                  <span className="font-semibold">GPS:</span>{' '}
                  {target.jarakMasukM !== null
                    ? `masuk ${target.jarakMasukM} m${
                        target.akurasiMasukM != null
                          ? ` (±${target.akurasiMasukM} m)`
                          : ''
                      }`
                    : ''}
                  {target.jarakMasukM !== null && target.jarakPulangM !== null
                    ? ' | '
                    : ''}
                  {target.jarakPulangM !== null
                    ? `pulang ${target.jarakPulangM} m${
                        target.akurasiPulangM != null
                          ? ` (±${target.akurasiPulangM} m)`
                          : ''
                      }`
                    : ''}
                </p>
              ) : null}
              {target.dikoreksiAdmin && target.alasanSebelumnya ? (
                <p className="text-muted">
                  <span className="font-semibold">Alasan sebelumnya:</span>{' '}
                  {target.alasanSebelumnya}
                </p>
              ) : null}
            </div>
          ) : null}

          {target.kind === 'susulan' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="susulan-cari"
                  className="block text-sm font-semibold text-ink"
                >
                  Karyawan
                </label>
                <input
                  id="susulan-cari"
                  type="text"
                  disabled={submitting || loadingKaryawan}
                  value={cariKaryawan}
                  onChange={(e) => setCariKaryawan(e.target.value)}
                  placeholder="Filter nama atau ID..."
                  className="min-h-[42px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                <select
                  aria-label="Pilih karyawan"
                  disabled={submitting || loadingKaryawan}
                  value={karyawanId}
                  onChange={(e) => setKaryawanId(e.target.value)}
                  className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">
                    {loadingKaryawan
                      ? 'Memuat daftar karyawan...'
                      : '-- Pilih karyawan --'}
                  </option>
                  {filteredKaryawan.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama} ({k.id_karyawan} — {k.bagian})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="susulan-tanggal"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  Tanggal
                </label>
                <input
                  id="susulan-tanggal"
                  type="date"
                  max={hariIniIso}
                  disabled={submitting}
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm num-tabular focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="koreksi-tipe"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Tipe Absen
            </label>
            <select
              id="koreksi-tipe"
              disabled={submitting}
              value={tipe}
              onChange={(e) => setTipe(e.target.value as TipeAbsen)}
              className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm font-semibold focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              {TIPE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="koreksi-masuk"
                className={`block text-sm font-semibold mb-1.5 ${
                  isWfo ? 'text-ink' : 'text-muted'
                }`}
              >
                Jam masuk (WIB)
              </label>
              <input
                id="koreksi-masuk"
                type="time"
                step={1}
                disabled={!isWfo || submitting}
                value={isWfo ? jamMasuk : ''}
                onChange={(e) => setJamMasuk(e.target.value)}
                className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm num-tabular focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas disabled:text-muted/60 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="koreksi-pulang"
                  className={`block text-sm font-semibold ${
                    isWfo ? 'text-ink' : 'text-muted'
                  }`}
                >
                  Jam pulang (WIB)
                </label>
                {isWfo && jamPulang ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setJamPulang('')}
                    className="text-xs font-medium text-muted hover:text-primary"
                  >
                    Kosongkan
                  </button>
                ) : null}
              </div>
              <input
                id="koreksi-pulang"
                type="time"
                step={1}
                disabled={!isWfo || submitting}
                value={isWfo ? jamPulang : ''}
                onChange={(e) => setJamPulang(e.target.value)}
                className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm num-tabular focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas disabled:text-muted/60 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="koreksi-alasan"
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              Alasan (wajib)
            </label>
            <textarea
              id="koreksi-alasan"
              rows={3}
              required
              disabled={submitting}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Contoh: Lupa absen pulang / salah pilih tipe absen"
              className="w-full px-3 py-2.5 rounded-md border border-line bg-surface text-ink text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas"
            />
            <p className="text-xs text-muted mt-1">
              Status terlambat / pulang cepat dihitung otomatis oleh server.
            </p>
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-md border border-badge-danger-border bg-badge-danger-bg text-badge-danger-text text-sm"
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="btn-secondary w-full sm:w-auto"
            >
              Kembali
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full sm:w-auto"
            >
              {submitting ? (
                <>
                  <Loader2
                    className="w-4 h-4 animate-spin"
                    aria-hidden="true"
                  />
                  Menyimpan...
                </>
              ) : (
                'Simpan'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
