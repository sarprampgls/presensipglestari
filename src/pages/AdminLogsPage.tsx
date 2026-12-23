import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Loader2,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { rpcAdmLogAktivitas, type LogAktivitasItem } from '../lib/supabase';
import { getIsoDateWib } from '../lib/waktu';

const PAGE_SIZE = 50;

const DAFTAR_AKSI = [
  'LOGIN',
  'LOGIN_GAGAL',
  'LOGIN_DITOLAK_PERANGKAT',
  'PIN_DIGANTI',
  'ABSEN_MASUK',
  'ABSEN_PULANG',
  'ABSEN_TIPE',
  'ABSEN_DITOLAK',
  'ABSEN_DIBATALKAN',
  'ABSEN_DIKOREKSI',
  'KARYAWAN_DIUBAH',
  'KARYAWAN_DIIMPOR',
  'PIN_DIRESET',
  'HP_DIRESET',
  'PENGATURAN_DIUBAH',
  'LIBUR_DIUBAH',
  'PIKET_DIUBAH',
  'REKAP_DITUTUP',
  'REKAP_DIEDIT',
  'REKAP_DIHAPUS',
] as const;

function ringkasDetailLog(item: LogAktivitasItem): string {
  const d = item.detail;
  if (!d) return item.id_data ? `ID: ${item.id_data}` : '-';

  const parts: string[] = [];
  if (typeof d.id_karyawan === 'string' && d.id_karyawan) {
    parts.push(d.id_karyawan);
  }
  if (typeof d.periode === 'string' && d.periode) {
    parts.push(d.periode);
  }
  if (typeof d.jarak_m === 'number') {
    const batas = typeof d.radius_m === 'number' ? `, batas ${d.radius_m} m` : '';
    parts.push(`jarak ${d.jarak_m} m${batas}`);
  }
  if (typeof d.akurasi_m === 'number') {
    parts.push(`akurasi ±${d.akurasi_m} m`);
  }
  if (typeof d.status_masuk === 'string') {
    parts.push(
      d.status_masuk === 'TEPAT_WAKTU' ? 'Tepat Waktu' : d.status_masuk,
    );
  }
  if (typeof d.tipe_absen === 'string') {
    parts.push(d.tipe_absen);
  }
  if (typeof d.alasan === 'string' && d.alasan.trim()) {
    parts.push(d.alasan.trim());
  } else if (typeof d.pesan === 'string' && d.pesan.trim()) {
    parts.push(d.pesan.trim());
  } else if (typeof d.kode === 'string' && d.kode.trim()) {
    parts.push(d.kode.trim());
  }

  if (parts.length > 0) return parts.join(', ');
  if (typeof d.jumlah === 'number') return `Jumlah: ${d.jumlah}`;
  if (typeof d.jml_baru === 'number') return `Baru: ${d.jml_baru}`;
  if (item.id_data) return `ID: ${item.id_data}`;
  return 'Klik untuk lihat detail';
}

function aksiBadgeClass(aksi: string): string {
  if (
    aksi.includes('DITOLAK') ||
    aksi.includes('GAGAL') ||
    aksi.includes('DIBATALKAN') ||
    aksi === 'REKAP_DIHAPUS'
  ) {
    return 'bg-badge-danger-bg text-badge-danger-text border-badge-danger-border';
  }
  if (
    aksi.includes('KOREKSI') ||
    aksi.includes('RESET') ||
    aksi.includes('UBAH') ||
    aksi.includes('DIEDIT')
  ) {
    return 'bg-badge-warn-bg text-badge-warn-text border-badge-warn-border';
  }
  return 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border';
}

function renderFormattedJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

/**
 * V24 - Log Aktivitas baca saja (PRD 4.6, 5.2 A6 & Wireframe V24).
 * Tanpa tombol ubah atau hapus.
 */
export function AdminLogsPage() {
  const { token, handleRpcAuthError } = useAuth();
  const hariIni = getIsoDateWib(Date.now());

  const [tglAwal, setTglAwal] = useState(hariIni);
  const [tglAkhir, setTglAkhir] = useState(hariIni);
  const [pelakuInput, setPelakuInput] = useState('');
  const [pelaku, setPelaku] = useState('');
  const [aksi, setAksi] = useState('');

  const [items, setItems] = useState<LogAktivitasItem[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const id = window.setTimeout(
      () => setPelaku(pelakuInput.trim().toUpperCase()),
      250,
    );
    return () => window.clearTimeout(id);
  }, [pelakuInput]);

  const fetchLogs = useCallback(
    async (offset: number, append: boolean) => {
      if (!token) return;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      const res = await rpcAdmLogAktivitas({
        token,
        tglAwal: tglAwal || null,
        tglAkhir: tglAkhir || null,
        pelaku: pelaku || null,
        aksi: aksi || null,
        limit: PAGE_SIZE,
        offset,
      });

      setLoading(false);
      setLoadingMore(false);

      if (!res.ok) {
        if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'AKSES_DITOLAK') {
          handleRpcAuthError(res.kode);
          return;
        }
        setErrorMsg(res.pesan);
        return;
      }

      if (append) {
        setItems((prev) => [...prev, ...res.data.daftar]);
      } else {
        setItems(res.data.daftar);
        setExpandedIds({});
      }
      setTotal(res.data.total);
      setHasMore(res.data.has_more);
    },
    [token, tglAwal, tglAkhir, pelaku, aksi, handleRpcAuthError],
  );

  useEffect(() => {
    void fetchLogs(0, false);
  }, [fetchLogs]);

  function toggleRow(id: number) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleResetFilter() {
    setTglAwal('');
    setTglAkhir('');
    setPelakuInput('');
    setPelaku('');
    setAksi('');
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-ink">Log Aktivitas</h1>
          <p className="text-sm text-muted">
            Jejak audit baca saja seluruh aktivitas penting sistem.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchLogs(0, false)}
          disabled={loading}
          className="btn-secondary w-full sm:w-auto"
        >
          <RefreshCw
            className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Segarkan
        </button>
      </div>

      {/* Filter Bar */}
      <div className="card-industrial p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="log-tgl-awal"
              className="block text-xs font-semibold text-muted mb-1"
            >
              Tanggal awal
            </label>
            <input
              id="log-tgl-awal"
              type="date"
              value={tglAwal}
              onChange={(e) => setTglAwal(e.target.value)}
              className="w-full min-h-[42px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
          <div>
            <label
              htmlFor="log-tgl-akhir"
              className="block text-xs font-semibold text-muted mb-1"
            >
              Tanggal akhir
            </label>
            <input
              id="log-tgl-akhir"
              type="date"
              value={tglAkhir}
              onChange={(e) => setTglAkhir(e.target.value)}
              className="w-full min-h-[42px] rounded-md border border-line bg-surface px-3 text-sm text-ink num-tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
          <div>
            <label
              htmlFor="log-pelaku"
              className="block text-xs font-semibold text-muted mb-1"
            >
              Pelaku (ID)
            </label>
            <input
              id="log-pelaku"
              type="text"
              value={pelakuInput}
              onChange={(e) => setPelakuInput(e.target.value.toUpperCase())}
              placeholder="Mis. ADM-01 / LS-0123"
              className="w-full min-h-[42px] rounded-md border border-line bg-surface px-3 text-sm text-ink uppercase font-mono focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
          <div>
            <label
              htmlFor="log-aksi"
              className="block text-xs font-semibold text-muted mb-1"
            >
              Aksi
            </label>
            <select
              id="log-aksi"
              value={aksi}
              onChange={(e) => setAksi(e.target.value)}
              className="w-full min-h-[42px] rounded-md border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            >
              <option value="">Semua</option>
              {DAFTAR_AKSI.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted">
          <span className="num-tabular">
            Menampilkan {items.length} dari {total} catatan log
          </span>
          <button
            type="button"
            onClick={handleResetFilter}
            className="inline-flex items-center gap-1.5 text-primary font-semibold hover:underline"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Semua Tanggal / Reset Filter
          </button>
        </div>
      </div>

      {errorMsg ? (
        <div className="card-industrial p-4 border-badge-danger-border bg-badge-danger-bg text-sm text-badge-danger-text flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Daftar Log */}
      <div className="card-industrial overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            Memuat log aktivitas...
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">
            Tidak ada catatan aktivitas sesuai filter.
          </div>
        ) : (
          <>
            {/* Tabel desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-xs font-semibold text-muted uppercase tracking-wide">
                    <th className="py-3 pl-4 pr-2 w-8" />
                    <th className="py-3 px-3 whitespace-nowrap">Waktu (WIB)</th>
                    <th className="py-3 px-3 whitespace-nowrap">Pelaku</th>
                    <th className="py-3 px-3 whitespace-nowrap">Peran</th>
                    <th className="py-3 px-3 whitespace-nowrap">Aksi</th>
                    <th className="py-3 px-4">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => {
                    const expanded = Boolean(expandedIds[item.id]);
                    const detail = item.detail ?? {};
                    const alasan =
                      typeof detail.alasan === 'string' ? detail.alasan : null;
                    const nilaiLama =
                      detail.lama !== undefined
                        ? detail.lama
                        : detail.sebelum !== undefined
                          ? detail.sebelum
                          : undefined;
                    const nilaiBaru =
                      detail.baru !== undefined
                        ? detail.baru
                        : detail.sesudah !== undefined
                          ? detail.sesudah
                          : undefined;

                    return (
                      <Fragment key={item.id}>
                        <tr
                          onClick={() => toggleRow(item.id)}
                          className="cursor-pointer hover:bg-canvas/60 transition-colors"
                        >
                          <td className="py-2.5 pl-4 pr-2 text-muted">
                            {expanded ? (
                              <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="w-4 h-4" aria-hidden="true" />
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-xs num-tabular text-ink whitespace-nowrap">
                            {item.waktu_wib}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs font-semibold text-ink whitespace-nowrap">
                            {item.pelaku_id_karyawan || '-'}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-muted whitespace-nowrap">
                            {item.pelaku_peran || '-'}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold font-mono ${aksiBadgeClass(item.aksi)}`}
                            >
                              {item.aksi}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-ink max-w-md truncate">
                            {ringkasDetailLog(item)}
                          </td>
                        </tr>
                        {expanded ? (
                          <tr className="bg-canvas/40">
                            <td colSpan={6} className="px-6 py-4 space-y-3">
                              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                                <span>
                                  <strong className="text-muted">ID Data:</strong>{' '}
                                  <span className="font-mono text-ink">
                                    {item.id_data || '-'}
                                  </span>
                                </span>
                                {alasan ? (
                                  <span>
                                    <strong className="text-muted">Alasan:</strong>{' '}
                                    <span className="text-ink">{alasan}</span>
                                  </span>
                                ) : null}
                              </div>

                              {nilaiLama !== undefined ||
                              nilaiBaru !== undefined ? (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                  <div className="rounded border border-line bg-surface p-3">
                                    <p className="text-[11px] font-bold text-muted uppercase mb-1">
                                      Nilai Lama
                                    </p>
                                    <pre className="text-xs font-mono text-ink whitespace-pre-wrap break-words overflow-x-auto">
                                      {renderFormattedJson(nilaiLama ?? null)}
                                    </pre>
                                  </div>
                                  <div className="rounded border border-line bg-surface p-3">
                                    <p className="text-[11px] font-bold text-muted uppercase mb-1">
                                      Nilai Baru
                                    </p>
                                    <pre className="text-xs font-mono text-ink whitespace-pre-wrap break-words overflow-x-auto">
                                      {renderFormattedJson(nilaiBaru ?? null)}
                                    </pre>
                                  </div>
                                </div>
                              ) : null}

                              <div className="rounded border border-line bg-surface p-3">
                                <p className="text-[11px] font-bold text-muted uppercase mb-1">
                                  Detail Lengkap
                                </p>
                                <pre className="text-xs font-mono text-ink whitespace-pre-wrap break-words overflow-x-auto">
                                  {renderFormattedJson(item.detail ?? {})}
                                </pre>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Kartu responsif HP */}
            <div className="md:hidden divide-y divide-line">
              {items.map((item) => {
                const expanded = Boolean(expandedIds[item.id]);
                return (
                  <div key={item.id} className="bg-surface">
                    <button
                      type="button"
                      onClick={() => toggleRow(item.id)}
                      className="w-full p-4 text-left space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold font-mono ${aksiBadgeClass(item.aksi)}`}
                        >
                          {item.aksi}
                        </span>
                        <span className="text-[11px] text-muted num-tabular">
                          {item.waktu_wib}
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        <span className="font-mono font-semibold text-ink">
                          {item.pelaku_id_karyawan || '-'}
                        </span>{' '}
                        ({item.pelaku_peran || '-'})
                      </p>
                      <p className="text-xs text-ink break-words">
                        {ringkasDetailLog(item)}
                      </p>
                    </button>
                    {expanded ? (
                      <div className="px-4 pb-4 space-y-2">
                        <p className="text-xs text-muted">
                          ID Data:{' '}
                          <span className="font-mono text-ink">
                            {item.id_data || '-'}
                          </span>
                        </p>
                        <pre className="rounded border border-line bg-canvas/50 p-3 text-xs font-mono text-ink whitespace-pre-wrap break-words overflow-x-auto">
                          {renderFormattedJson(item.detail ?? {})}
                        </pre>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {hasMore ? (
              <div className="p-4 border-t border-line flex justify-center">
                <button
                  type="button"
                  className="btn-secondary w-full sm:w-auto"
                  disabled={loadingMore}
                  onClick={() => void fetchLogs(items.length, true)}
                >
                  {loadingMore ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  Muat lebih banyak
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
