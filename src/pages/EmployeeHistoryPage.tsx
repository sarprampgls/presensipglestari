import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../lib/auth';
import {
  rpcRiwayatSaya,
  type PresensiData,
  type RiwayatItem,
  type RiwayatSayaRespons,
} from '../lib/supabase';
import {
  buildDaftarBulan,
  formatTanggalPendekWib,
  getIsoDateWib,
} from '../lib/waktu';

function isPresensiRow(item: RiwayatItem): item is PresensiData {
  return 'tipe_absen' in item;
}

function tipeBadgeClass(tipe: PresensiData['tipe_absen']): string {
  switch (tipe) {
    case 'WFO':
      return 'bg-primary-subtle text-primary border-badge-ok-border';
    case 'DINAS':
    case 'WFH':
      return 'bg-badge-info-bg text-badge-info-text border-badge-info-border';
    case 'SAKIT':
      return 'bg-badge-sick-bg text-badge-sick-text border-badge-sick-border';
    case 'CUTI':
      return 'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border';
  }
}

/**
 * V8 - Riwayat Saya (PRD 5.1 K7 & Wireframe V8).
 */
export function EmployeeHistoryPage() {
  const { token, deviceId, handleRpcAuthError } = useAuth();
  const hariIniIso = useMemo(() => getIsoDateWib(Date.now()), []);
  const pilihanBulan = useMemo(() => buildDaftarBulan(hariIniIso, 12), [hariIniIso]);

  const [bulan, setBulan] = useState(pilihanBulan[0].value);
  const [data, setData] = useState<RiwayatSayaRespons | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchRiwayat = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErrorMsg(null);
    const res = await rpcRiwayatSaya({ token, deviceId, bulan });
    setLoading(false);

    if (!res.ok) {
      if (res.kode === 'SESI_TIDAK_SAH' || res.kode === 'WAJIB_GANTI_PIN') {
        handleRpcAuthError(res.kode);
        return;
      }
      setErrorMsg(res.pesan);
      return;
    }

    setData(res.data);
  }, [token, deviceId, bulan, handleRpcAuthError]);

  useEffect(() => {
    void fetchRiwayat();
  }, [fetchRiwayat]);

  const ringkasan = data?.ringkasan;
  const daftar = data?.daftar ?? [];

  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-surface border-b border-line sticky top-0 z-20">
        <div className="max-w-md mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <h1 className="text-base font-bold text-ink">Riwayat Saya</h1>
          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchRiwayat()}
            className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-primary min-h-[36px] px-1.5 -mr-1.5 disabled:opacity-50"
            aria-label="Segarkan riwayat"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Segarkan
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-4 space-y-4">
        <section className="card-industrial p-4">
          <label
            htmlFor="pilih-bulan"
            className="block text-xs font-bold uppercase tracking-wider text-muted mb-1.5"
          >
            Bulan
          </label>
          <select
            id="pilih-bulan"
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            className="min-h-[44px] w-full px-3 rounded-md border border-line bg-surface text-ink text-sm font-semibold focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            {pilihanBulan.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </section>

        {errorMsg ? (
          <section
            role="alert"
            className="card-industrial p-4 border-badge-danger-border space-y-3"
          >
            <div className="flex items-start gap-2.5 text-badge-danger-text text-sm">
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchRiwayat()}
              className="btn-secondary w-full"
            >
              Coba Lagi
            </button>
          </section>
        ) : null}

        {/* Ringkasan Bulanan */}
        <section className="card-industrial p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              Ringkasan
            </h2>
            <span className="text-xs font-semibold text-muted num-tabular">
              Hari kerja: {ringkasan ? ringkasan.hari_kerja : '-'}
            </span>
          </div>

          {loading && !data ? (
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 rounded-md bg-line/70 animate-pulse"
                />
              ))}
            </div>
          ) : ringkasan ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                <div className="border border-line rounded-md p-2.5 bg-canvas/50 text-center">
                  <p className="text-[11px] font-medium text-muted">
                    Hadir WFO
                  </p>
                  <p className="text-lg font-bold text-primary num-tabular">
                    {ringkasan.hadir_wfo}
                  </p>
                </div>
                <div className="border border-line rounded-md p-2.5 bg-canvas/50 text-center">
                  <p className="text-[11px] font-medium text-muted">Dinas</p>
                  <p className="text-lg font-bold text-ink num-tabular">
                    {ringkasan.dinas}
                  </p>
                </div>
                <div className="border border-line rounded-md p-2.5 bg-canvas/50 text-center">
                  <p className="text-[11px] font-medium text-muted">WFH</p>
                  <p className="text-lg font-bold text-ink num-tabular">
                    {ringkasan.wfh}
                  </p>
                </div>
                <div className="border border-line rounded-md p-2.5 bg-canvas/50 text-center">
                  <p className="text-[11px] font-medium text-muted">Sakit</p>
                  <p className="text-lg font-bold text-ink num-tabular">
                    {ringkasan.sakit}
                  </p>
                </div>
                <div className="border border-line rounded-md p-2.5 bg-canvas/50 text-center">
                  <p className="text-[11px] font-medium text-muted">Cuti</p>
                  <p className="text-lg font-bold text-ink num-tabular">
                    {ringkasan.cuti}
                  </p>
                </div>
                <div className="border border-badge-danger-border rounded-md p-2.5 bg-badge-danger-bg/60 text-center">
                  <p className="text-[11px] font-medium text-badge-danger-text">
                    Alfa
                  </p>
                  <p className="text-lg font-bold text-badge-danger-text num-tabular">
                    {ringkasan.alfa}
                  </p>
                </div>
              </div>

              <div className="border-t border-line pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Terlambat</span>
                  <span className="font-semibold text-ink num-tabular">
                    {ringkasan.terlambat_kali}x ({ringkasan.terlambat_menit}{' '}
                    menit)
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Pulang cepat</span>
                  <span className="font-semibold text-ink num-tabular">
                    {ringkasan.pulang_cepat_kali}x (
                    {ringkasan.pulang_cepat_menit} menit)
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Tidak absen pulang</span>
                  <span className="font-semibold text-ink num-tabular">
                    {ringkasan.tidak_absen_pulang}x
                  </span>
                </div>
              </div>
            </>
          ) : null}
        </section>

        {/* Daftar Harian (terbaru di atas) */}
        <section className="space-y-2.5" aria-label="Daftar Harian">
          {loading && !data ? (
            <div className="space-y-2.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="card-industrial p-4 h-20 animate-pulse bg-surface"
                />
              ))}
            </div>
          ) : daftar.length === 0 ? (
            <div className="card-industrial p-6 text-center text-sm text-muted">
              Belum ada catatan di bulan ini.
            </div>
          ) : (
            daftar.map((item, idx) => {
              const rowKey = `${item.tanggal}-${idx}`;
              const tglLabel = formatTanggalPendekWib(item.tanggal);

              if (!isPresensiRow(item)) {
                const isAlfa = item.label === 'ALFA';
                return (
                  <article
                    key={rowKey}
                    className="card-industrial p-4 flex items-center justify-between gap-3"
                  >
                    <p className="text-sm font-semibold text-ink num-tabular">
                      {tglLabel}
                    </p>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded border text-xs font-semibold ${
                        isAlfa
                          ? 'bg-badge-danger-bg text-badge-danger-text border-badge-danger-border'
                          : 'bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border'
                      }`}
                    >
                      {isAlfa ? 'Alfa' : 'Libur'}
                    </span>
                  </article>
                );
              }

              const isBatal = item.status === 'DIBATALKAN';
              const tidakPulang =
                !isBatal &&
                item.tipe_absen === 'WFO' &&
                !item.jam_pulang &&
                item.tanggal < hariIniIso;

              return (
                <article
                  key={rowKey}
                  className={`card-industrial p-4 space-y-2 ${
                    isBatal ? 'bg-canvas/70 opacity-75' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-sm font-semibold text-ink num-tabular ${
                        isBatal ? 'line-through text-muted' : ''
                      }`}
                    >
                      {tglLabel}
                    </p>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-bold ${
                        isBatal
                          ? 'bg-badge-neutral-bg text-muted border-badge-neutral-border line-through'
                          : tipeBadgeClass(item.tipe_absen)
                      }`}
                    >
                      {item.tipe_absen}
                    </span>
                  </div>

                  {item.tipe_absen === 'WFO' ? (
                    <p
                      className={`text-sm font-medium text-ink num-tabular ${
                        isBatal ? 'line-through text-muted' : ''
                      }`}
                    >
                      {item.jam_masuk ?? '--:--:--'} -{' '}
                      {item.jam_pulang ?? '--:--:--'}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isBatal ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-muted border-badge-neutral-border">
                        Dibatalkan Admin
                      </span>
                    ) : (
                      <>
                        {item.tipe_absen === 'WFO' && item.status_masuk ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${
                              item.status_masuk === 'TERLAMBAT'
                                ? 'bg-badge-late-bg text-badge-late-text border-badge-late-border'
                                : 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border'
                            }`}
                          >
                            {item.status_masuk === 'TERLAMBAT'
                              ? `Terlambat ${item.menit_terlambat} mnt`
                              : 'Tepat Waktu'}
                          </span>
                        ) : null}

                        {item.tipe_absen === 'WFO' && item.status_pulang ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold ${
                              item.status_pulang === 'PULANG_CEPAT'
                                ? 'bg-badge-early-bg text-badge-early-text border-badge-early-border'
                                : 'bg-badge-ok-bg text-badge-ok-text border-badge-ok-border'
                            }`}
                          >
                            {item.status_pulang === 'PULANG_CEPAT'
                              ? `Pulang Cepat ${item.menit_pulang_cepat} mnt`
                              : 'Pulang Normal'}
                          </span>
                        ) : null}

                        {tidakPulang ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-early-bg text-badge-early-text border-badge-early-border">
                            Tidak Absen Pulang
                          </span>
                        ) : null}

                        {item.dikoreksi_admin ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold bg-badge-neutral-bg text-badge-neutral-text border-badge-neutral-border">
                            Dikoreksi Admin
                          </span>
                        ) : null}
                      </>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}
