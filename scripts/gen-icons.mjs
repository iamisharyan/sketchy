import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function renderIconPng(size, maskable = false) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const pad = maskable ? size * 0.0 : size * 0.0625;
  const rad = maskable ? 0 : size * 0.22;

  // Normalized artwork points on 64x64 viewBox
  const scale = maskable ? (size * 0.72) / 64 : size / 64;
  const ox = maskable ? size * 0.14 : 0;
  const oy = maskable ? size * 0.14 : 0;
  const pt = (x, y) => [ox + x * scale, oy + y * scale];

  const segs = [
    [pt(18, 42), pt(26, 20)],
    [pt(26, 20), pt(38, 24)],
    [pt(38, 24), pt(46, 16)],
    [pt(22, 46), pt(42, 46)],
    [pt(42, 46), pt(46, 42)],
    [pt(46, 42), pt(46, 34)],
  ];
  const strokeHalf = 2.25 * scale;
  const [sparkX, sparkY] = pt(46, 16);
  const sparkR = 3.5 * scale;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter None
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      // Rounded rect distance
      const rx = Math.max(Math.abs(x + 0.5 - size / 2) - (size / 2 - pad - rad), 0);
      const ry = Math.max(Math.abs(y + 0.5 - size / 2) - (size / 2 - pad - rad), 0);
      const rectDist = Math.hypot(rx, ry) - rad;
      if (rectDist > 1) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }
      const bgAlpha = Math.max(0, Math.min(1, 0.5 - rectDist));
      const t = (x + y) / (2 * size);
      let r = 79 + (14 - 79) * t;
      let g = 70 + (165 - 70) * t;
      let b = 229 + (233 - 229) * t;

      // White forge strokes
      let minSeg = Infinity;
      for (const [a, c] of segs) {
        const d = distToSegment(x + 0.5, y + 0.5, a[0], a[1], c[0], c[1]);
        if (d < minSeg) minSeg = d;
      }
      const strokeCov = Math.max(0, Math.min(1, strokeHalf + 0.6 - minSeg));
      r = r * (1 - strokeCov) + 255 * strokeCov;
      g = g * (1 - strokeCov) + 255 * strokeCov;
      b = b * (1 - strokeCov) + 255 * strokeCov;

      // Amber spark circle
      const dSpark = Math.hypot(x + 0.5 - sparkX, y + 0.5 - sparkY);
      const sparkCov = Math.max(0, Math.min(1, sparkR + 0.6 - dSpark));
      r = r * (1 - sparkCov) + 251 * sparkCov;
      g = g * (1 - sparkCov) + 191 * sparkCov;
      b = b * (1 - sparkCov) + 36 * sparkCov;

      raw[idx] = Math.round(r);
      raw[idx + 1] = Math.round(g);
      raw[idx + 2] = Math.round(b);
      raw[idx + 3] = Math.round(bgAlpha * 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIconPng(192, false));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIconPng(512, false));
fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), renderIconPng(512, true));
fs.writeFileSync(path.resolve('public/apple-touch-icon.png'), renderIconPng(180, true));
console.log('Generated SketchForge PWA icons.');
