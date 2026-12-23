// TIDAK DIPAKAI LAGI sejak ikon diganti logo LS resmi (public/icons/*-lestari-*.png, sama dengan aplikasi Cek Kebun).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// CRC32 table for valid PNG chunks
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

// 5x7 crisp pixel glyphs for "LS"
const GLYPHS = {
  L: [
    '10000',
    '10000',
    '10000',
    '10000',
    '10000',
    '10000',
    '11111',
  ],
  S: [
    '01111',
    '10000',
    '10000',
    '01110',
    '00001',
    '00001',
    '11110',
  ],
};

function renderIconPng(size) {
  // Deep Cane Green #0F4C3A
  const bg = [15, 76, 58, 255];
  // Subtle frame #3B6F5F
  const border = [59, 111, 95, 255];
  // Crisp white #FFFFFF
  const fg = [255, 255, 255, 255];

  const raw = Buffer.alloc(size * (size * 4 + 1));
  const frameInset = Math.round(size * 0.14);
  const frameThick = Math.max(2, Math.round(size * 0.025));

  const letters = ['L', 'S'];
  const glyphW = 5;
  const glyphH = 7;
  const gap = 2;
  const totalCols = letters.length * glyphW + (letters.length - 1) * gap; // 12
  const scale = Math.max(1, Math.floor((size * 0.48) / totalCols));
  const textW = totalCols * scale;
  const textH = glyphH * scale;
  const startX = Math.floor((size - textW) / 2);
  const startY = Math.floor((size - textH) / 2);

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      let color = bg;

      const inOuter =
        x >= frameInset &&
        x < size - frameInset &&
        y >= frameInset &&
        y < size - frameInset;
      const inInner =
        x >= frameInset + frameThick &&
        x < size - frameInset - frameThick &&
        y >= frameInset + frameThick &&
        y < size - frameInset - frameThick;

      if (inOuter && !inInner) {
        color = border;
      }

      if (x >= startX && x < startX + textW && y >= startY && y < startY + textH) {
        const col = Math.floor((x - startX) / scale);
        const row = Math.floor((y - startY) / scale);
        const stride = glyphW + gap;
        const letterIdx = Math.floor(col / stride);
        const localCol = col % stride;
        if (letterIdx < letters.length && localCol < glyphW) {
          if (GLYPHS[letters[letterIdx]][row][localCol] === '1') {
            color = fg;
          }
        }
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = color[0];
      raw[px + 1] = color[1];
      raw[px + 2] = color[2];
      raw[px + 3] = color[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // non-interlaced

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Chrome menganggap alamat ikon tidak pernah berubah isinya. Setiap kali GAMBAR ikon diganti,
// ganti juga NAMA berkasnya di sini, di vite.config.ts, dan di index.html.
const targets = [
  { name: 'apple-touch-icon-ls.png', size: 180 },
  { name: 'icon-ls-192.png', size: 192 },
  { name: 'icon-ls-512.png', size: 512 },
];

for (const t of targets) {
  const filePath = path.join(outDir, t.name);
  fs.writeFileSync(filePath, renderIconPng(t.size));
  console.log(`Generated ${t.name} (${t.size}x${t.size})`);
}
