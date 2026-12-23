import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  plugins: [
    react(),
    VitePWA({
      // Dipilih 'prompt' agar SW baru menunggu dan diaktifkan otomatis oleh PwaUpdateModal
      // hanya saat UiBusyProvider tidak sibuk (tidak memutus absen/form/PIN sekali tampil).
      registerType: 'prompt',
      includeAssets: [
        'icons/favicon-lestari-32.png',
        'icons/apple-touch-icon-lestari.png',
        'icons/icon-lestari-192.png',
        'icons/icon-lestari-512.png',
        'icons/icon-lestari-maskable-512.png',
      ],
      manifest: {
        name: 'Presensi Karyawan PG Lestari',
        short_name: 'Presensi LS',
        description:
          'Aplikasi Presensi Karyawan PT Sinergi Gula Nusantara - Pabrik Gula Lestari',
        lang: 'id',
        theme_color: '#0F4C3A',
        background_color: '#F6F7F5',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: './',
        start_url: './#/',
        // Bila gambar ikon diganti, nama berkasnya WAJIB ikut diganti agar HP yang sudah memasang ikut berubah.
        icons: [
          {
            src: 'icons/icon-lestari-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-lestari-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-lestari-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Jangan precache pustaka Excel/PDF agar aplikasi HP karyawan tetap ringan (PRD 6.3)
        globIgnores: ['**/vendor-xlsx-*.js', '**/vendor-pdf-*.js'],
        cleanupOutdatedCaches: true,
        // Tidak ada runtimeCaching untuk /rest/v1/ Supabase:
        // Cangkang aplikasi terbuka offline, tetapi seluruh RPC absen wajib online (PRD 7.4).
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (
            norm.includes('vite/preload-helper') ||
            norm.includes('commonjsHelpers') ||
            norm.includes('node_modules/react/') ||
            norm.includes('node_modules/react-dom/') ||
            norm.includes('node_modules/scheduler/') ||
            norm.includes('node_modules/react-router') ||
            norm.includes('node_modules/@remix-run/') ||
            norm.includes('node_modules/@supabase/')
          ) {
            return 'vendor-core';
          }
          if (norm.includes('node_modules/xlsx')) {
            return 'vendor-xlsx';
          }
          if (
            norm.includes('node_modules/jspdf') ||
            norm.includes('node_modules/jspdf-autotable') ||
            norm.includes('node_modules/html2canvas') ||
            norm.includes('node_modules/canvg') ||
            norm.includes('node_modules/dompurify') ||
            norm.includes('node_modules/fflate') ||
            norm.includes('node_modules/fast-png') ||
            norm.includes('node_modules/svg-pathdata') ||
            norm.includes('node_modules/stackblur-canvas') ||
            norm.includes('node_modules/rgbcolor') ||
            norm.includes('node_modules/css-line-break') ||
            norm.includes('node_modules/utrie') ||
            norm.includes('node_modules/text-segmentation') ||
            norm.includes('node_modules/@babel/runtime') ||
            norm.includes('node_modules/raf/') ||
            norm.includes('node_modules/performance-now') ||
            norm.includes('node_modules/core-js')
          ) {
            return 'vendor-pdf';
          }
          return undefined;
        },
      },
    },
  },
});
