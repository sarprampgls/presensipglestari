import type { AdmDataLaporanOk } from './supabase';
import { formatDdMmYyyy, formatJamWib, getIsoDateWib } from './waktu';

function formatWaktuCetakWib(raw: string | null | undefined): string {
  if (!raw) {
    const now = Date.now();
    return `${formatDdMmYyyy(getIsoDateWib(now))} ${formatJamWib(now)}`;
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  const ms = d.getTime();
  return `${formatDdMmYyyy(getIsoDateWib(ms))} ${formatJamWib(ms)}`;
}

function formatStatusMasukPendek(val: string | null | undefined): string {
  if (val === 'TEPAT_WAKTU') return 'Tepat Waktu';
  if (val === 'TERLAMBAT') return 'Terlambat';
  return '-';
}

function formatStatusPulangPendek(val: string | null | undefined): string {
  if (val === 'NORMAL') return 'Normal';
  if (val === 'PULANG_CEPAT') return 'Pulang Cepat';
  return '-';
}

function formatJarakPasangan(
  masuk: number | null | undefined,
  pulang: number | null | undefined,
): string {
  const m = masuk === null || masuk === undefined ? '-' : `${masuk}`;
  const p = pulang === null || pulang === undefined ? '-' : `${pulang}`;
  if (m === '-' && p === '-') return '-';
  return `${m}/${p}`;
}

/**
 * Cetak PDF laporan kehadiran ber-kop teks resmi dan blok tanda tangan (PRD 6.2 & 6.3).
 * jsPDF & jspdf-autotable dimuat secara lazy (dynamic import) agar aplikasi karyawan tetap ringan.
 */
export async function cetakLaporanRekapPdf(
  laporan: AdmDataLaporanOk,
  jenis: 'RINGKASAN' | 'DETAIL',
  labelPeriode: string,
  sertakanBatal: boolean,
): Promise<void> {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;

  const kop = laporan.kop_laporan;
  const perusahaan = kop?.perusahaan?.trim() || 'PT Sinergi Gula Nusantara';
  const pabrik = kop?.pabrik?.trim() || 'Pabrik Gula Lestari';
  const alamat = kop?.alamat?.trim() || '';

  const dibuatOleh = laporan.penandatangan?.dibuat_oleh ?? kop?.dibuat_oleh;
  const mengetahui = laporan.penandatangan?.mengetahui ?? kop?.mengetahui;

  // Kop teks resmi tanpa logo (PRD 6.3)
  let y = 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 76, 58);
  doc.text(perusahaan.toUpperCase(), marginX, y);

  y += 5;
  doc.setFontSize(11);
  doc.setTextColor(24, 32, 28);
  doc.text(pabrik, marginX, y);

  if (alamat) {
    y += 4.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(92, 102, 96);
    const alamatLines = doc.splitTextToSize(alamat, pageWidth - marginX * 2 - 60);
    doc.text(alamatLines, marginX, y);
    y += Math.max(0, (alamatLines.length - 1) * 3.8);
  }

  y += 3.5;
  doc.setDrawColor(15, 76, 58);
  doc.setLineWidth(0.6);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setDrawColor(223, 228, 224);
  doc.setLineWidth(0.25);
  doc.line(marginX, y + 1.1, pageWidth - marginX, y + 1.1);

  // Judul & metadata laporan
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(24, 32, 28);
  doc.text(
    jenis === 'RINGKASAN'
      ? 'LAPORAN RINGKASAN KEHADIRAN BULANAN'
      : 'LAPORAN DETAIL KEHADIRAN HARIAN',
    marginX,
    y,
  );

  y += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(64, 74, 68);
  const statusLabel = laporan.draft
    ? 'DRAFT (Belum Ditutup)'
    : 'TERKUNCI (Resmi)';
  doc.text(
    `Periode: ${labelPeriode}   |   Status: ${statusLabel}   |   Karyawan: ${laporan.jumlah_karyawan}   |   Hari Kerja: ${laporan.jumlah_hari_kerja}`,
    marginX,
    y,
  );

  y += 4;
  doc.text(
    `Dicetak pada: ${formatWaktuCetakWib(laporan.dicetak_pada)} WIB`,
    marginX,
    y,
  );

  if (laporan.catatan && laporan.catatan.trim()) {
    y += 4;
    doc.setFont('helvetica', 'italic');
    const noteLines = doc.splitTextToSize(
      `Catatan: ${laporan.catatan.trim()}`,
      pageWidth - marginX * 2,
    );
    doc.text(noteLines, marginX, y);
    y += Math.max(0, (noteLines.length - 1) * 3.8);
    doc.setFont('helvetica', 'normal');
  }

  const tableStartY = y + 3.5;

  if (jenis === 'RINGKASAN') {
    const head = [
      [
        'No',
        'ID',
        'Nama',
        'Bagian',
        'HK',
        'WFO',
        'Dns',
        'WFH',
        'Skt',
        'Cuti',
        'Alfa',
        'Telat (x/mnt)',
        'P.Cepat (x/mnt)',
        'Tdk Pulang',
      ],
    ];
    const body = laporan.ringkasan.map((r, idx) => [
      idx + 1,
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
      `${r.terlambat_kali} / ${r.terlambat_menit}`,
      `${r.pulang_cepat_kali} / ${r.pulang_cepat_menit}`,
      r.tidak_absen_pulang,
    ]);

    autoTable(doc, {
      startY: tableStartY,
      head,
      body,
      margin: { left: marginX, right: marginX, top: 14, bottom: 16 },
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 1.8,
        lineColor: [223, 228, 224],
        lineWidth: 0.15,
        textColor: [24, 32, 28],
      },
      headStyles: {
        fillColor: [15, 76, 58],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      alternateRowStyles: {
        fillColor: [246, 247, 245],
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 9 },
        1: { cellWidth: 22 },
        2: { cellWidth: 52 },
        3: { cellWidth: 34 },
        4: { halign: 'right', cellWidth: 11 },
        5: { halign: 'right', cellWidth: 11 },
        6: { halign: 'right', cellWidth: 11 },
        7: { halign: 'right', cellWidth: 11 },
        8: { halign: 'right', cellWidth: 11 },
        9: { halign: 'right', cellWidth: 11 },
        10: { halign: 'right', cellWidth: 11 },
        11: { halign: 'center', cellWidth: 26 },
        12: { halign: 'center', cellWidth: 26 },
        13: { halign: 'right', cellWidth: 18 },
      },
    });
  } else {
    const head = [
      [
        'Tanggal',
        'ID',
        'Nama',
        'Bagian',
        'Tipe',
        'Masuk',
        'Sts Masuk',
        'Telat (m)',
        'Pulang',
        'Sts Pulang',
        'P.Cepat (m)',
        'Jrk M/P (m)',
        'Anomali',
        'Koreksi',
        'Alasan',
        ...(sertakanBatal ? ['Status'] : []),
      ],
    ];
    const body = laporan.detail_harian.map((r) => {
      const base = [
        r.tanggal,
        r.id_karyawan,
        r.nama,
        r.bagian,
        r.tipe_absen,
        r.jam_masuk ?? '-',
        formatStatusMasukPendek(r.status_masuk),
        r.menit_terlambat ?? 0,
        r.jam_pulang ?? '-',
        formatStatusPulangPendek(r.status_pulang),
        r.menit_pulang_cepat ?? 0,
        formatJarakPasangan(r.jarak_masuk_m, r.jarak_pulang_m),
        (r.penanda_anomali ?? []).join(', ') || '-',
        r.dikoreksi_admin ? 'Ya' : 'Tidak',
        r.alasan_koreksi || '-',
      ];
      if (sertakanBatal) {
        base.push(r.status);
      }
      return base;
    });

    autoTable(doc, {
      startY: tableStartY,
      head,
      body,
      margin: { left: marginX, right: marginX, top: 14, bottom: 16 },
      styles: {
        font: 'helvetica',
        fontSize: 6.4,
        cellPadding: 1.4,
        lineColor: [223, 228, 224],
        lineWidth: 0.15,
        textColor: [24, 32, 28],
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: [15, 76, 58],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      alternateRowStyles: {
        fillColor: [246, 247, 245],
      },
      didParseCell(data) {
        if (data.section === 'body') {
          const rowItem = laporan.detail_harian[data.row.index];
          if (rowItem?.status === 'DIBATALKAN') {
            data.cell.styles.textColor = [153, 27, 27];
            data.cell.styles.fillColor = [254, 242, 242];
          }
        }
      },
      columnStyles: {
        0: { cellWidth: 16 },
        1: { cellWidth: 16 },
        2: { cellWidth: 28 },
        3: { cellWidth: 21 },
        4: { halign: 'center', cellWidth: 11 },
        5: { halign: 'center', cellWidth: 13 },
        6: { halign: 'center', cellWidth: 16 },
        7: { halign: 'right', cellWidth: 11 },
        8: { halign: 'center', cellWidth: 13 },
        9: { halign: 'center', cellWidth: 16 },
        10: { halign: 'right', cellWidth: 12 },
        11: { halign: 'center', cellWidth: 15 },
        12: { cellWidth: sertakanBatal ? 22 : 27 },
        13: { halign: 'center', cellWidth: 11 },
        14: { cellWidth: sertakanBatal ? 29 : 41 },
        ...(sertakanBatal ? { 15: { halign: 'center', cellWidth: 17 } } : {}),
      },
    });
  }

  // Blok tanda tangan (Dibuat oleh & Mengetahui)
  const docWithAutoTable = doc as unknown as {
    lastAutoTable?: { finalY?: number };
  };
  let sigY = (docWithAutoTable.lastAutoTable?.finalY ?? tableStartY) + 10;
  if (sigY + 34 > pageHeight - 12) {
    doc.addPage();
    sigY = 22;
  }

  const leftColX = marginX + 22;
  const rightColX = pageWidth - marginX - 68;
  const sigWidth = 64;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(24, 32, 28);
  doc.text('Dibuat oleh,', leftColX, sigY);
  doc.text('Mengetahui,', rightColX, sigY);

  doc.text(dibuatOleh?.jabatan?.trim() || 'Admin HRD/SDM', leftColX, sigY + 4.5);
  doc.text(mengetahui?.jabatan?.trim() || 'Pejabat SDM', rightColX, sigY + 4.5);

  const lineY = sigY + 24;
  doc.setDrawColor(100, 110, 104);
  doc.setLineWidth(0.25);
  doc.line(leftColX, lineY, leftColX + sigWidth, lineY);
  doc.line(rightColX, lineY, rightColX + sigWidth, lineY);

  doc.setFont('helvetica', 'bold');
  doc.text(dibuatOleh?.nama?.trim() || '( ........................ )', leftColX, lineY + 4.5);
  doc.text(mengetahui?.nama?.trim() || '( ........................ )', rightColX, lineY + 4.5);

  // Nomor halaman + cap/watermark DRAFT di setiap halaman bila belum ditutup
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    if (laporan.draft) {
      // Stempel DRAFT kanan atas di setiap halaman
      doc.setDrawColor(180, 83, 9);
      doc.setFillColor(254, 243, 199);
      doc.setLineWidth(0.4);
      doc.roundedRect(pageWidth - marginX - 50, 8, 50, 7.5, 1, 1, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(146, 64, 14);
      doc.text('DRAFT - BELUM DITUTUP', pageWidth - marginX - 25, 13, {
        align: 'center',
      });

      // Watermark diagonal DRAFT transparan di tengah halaman
      doc.saveGraphicsState();
      try {
        const GStateCtor = (
          doc as unknown as {
            GState?: new (opts: { opacity: number }) => unknown;
          }
        ).GState;
        if (GStateCtor) {
          doc.setGState(new GStateCtor({ opacity: 0.14 }));
        }
      } catch {
        // Fallback warna abu-abu muda bila GState tidak tersedia
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(68);
      doc.setTextColor(146, 64, 14);
      doc.text('DRAFT', pageWidth / 2, pageHeight / 2 + 12, {
        align: 'center',
        angle: 28,
      });
      doc.restoreGraphicsState();
    }

    // Footer halaman
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(107, 117, 111);
    const footerLeft = laporan.draft
      ? `${pabrik} - Dokumen DRAFT (belum dikunci rekap)`
      : `${pabrik} - Dokumen resmi rekap terkunci`;
    doc.text(footerLeft, marginX, pageHeight - 6.5);
    doc.text(
      `Halaman ${p} dari ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 6.5,
      { align: 'right' },
    );
  }

  const ym = laporan.periode.slice(0, 7);
  const jenisSlug = jenis === 'RINGKASAN' ? 'Ringkasan' : 'Detail_Harian';
  const suffix = laporan.draft ? '_DRAFT' : '';
  doc.save(`Laporan_${jenisSlug}_PGL_${ym}${suffix}.pdf`);
}
