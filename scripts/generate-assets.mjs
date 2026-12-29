// v1.3.0 高清資產生成器 — build 時生成 1024 貼圖 PNG + 音效 WAV 分檔
// 放 public/assets/（唔壓縮、唔塞單檔）。資產檔本身唔入 git，
// 由呢個 script 喺 Vercel/本機 build 時即時生成，質素固定、種子固定。
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
mkdirSync(join(root, 'textures'), { recursive: true });
mkdirSync(join(root, 'audio'), { recursive: true });

const S = 1024;
function rng(seed) {
  let h = seed;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h ^= h >>> 13;
    return ((h >>> 0) % 100000) / 100000;
  };
}
class Canvas {
  constructor(r, g, b) {
    this.data = new Uint8Array(S * S * 4);
    for (let i = 0; i < S * S; i++) {
      this.data[i * 4] = r; this.data[i * 4 + 1] = g; this.data[i * 4 + 2] = b; this.data[i * 4 + 3] = 255;
    }
  }
  px(x, y, [r, g, b, a = 255]) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = (y * S + x) * 4;
    const t = a / 255;
    this.data[i] = this.data[i] * (1 - t) + r * t;
    this.data[i + 1] = this.data[i + 1] * (1 - t) + g * t;
    this.data[i + 2] = this.data[i + 2] * (1 - t) + b * t;
  }
  rect(x0, y0, x1, y1, c) {
    for (let y = Math.max(0, y0); y < Math.min(S, y1); y++)
      for (let x = Math.max(0, x0); x < Math.min(S, x1); x++) this.px(x, y, c);
  }
  ellipse(cx, cy, rx, ry, c, ring = false) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (ring ? (d <= 1 && d >= 0.82) : d <= 1) this.px(x, y, c);
      }
  }
  line(x0, y0, x1, y1, c, w = 1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (x1 - x0) * i / steps;
      const y = y0 + (y1 - y0) * i / steps;
      for (let dy = -w; dy <= w; dy++) for (let dx = -w; dx <= w; dx++) this.px(x + dx, y + dy, c);
    }
  }
  fibres(rand, n = 2600, alpha = 22) {
    for (let i = 0; i < n; i++) {
      const x = rand() * S, y = rand() * S, a = rand() * Math.PI, l = 8 + rand() * 30;
      const c = rand() < 0.6 ? [255, 255, 255, alpha] : [110, 90, 60, Math.max(6, alpha - 6)];
      this.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, c, 0);
    }
  }
}
// PNG encoder（zlib + CRC32，零依賴）
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function savePng(canvas, name) {
  const raw = Buffer.alloc(S * (S * 4 + 1));
  for (let y = 0; y < S; y++) {
    raw[y * (S * 4 + 1)] = 0;
    Buffer.from(canvas.data.buffer, y * S * 4, S * 4).copy(raw, y * (S * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(join(root, 'textures', name), png);
  console.log(name, Math.round(png.length / 1024), 'KB');
}

// 草地（近中性底，季節色由 material.color 決定）
{
  const r = rng(11); const c = new Canvas(238, 243, 232);
  for (let i = 0; i < 140; i++) c.ellipse(r() * S, r() * S, 40 + r() * 130, 30 + r() * 90, r() < 0.5 ? [105, 128, 88, 14] : [255, 255, 246, 16]);
  const cols = [[125, 148, 102, 70], [92, 116, 72, 85], [70, 94, 56, 70]];
  for (const col of cols) for (let i = 0; i < 9000; i++) {
    const x = r() * S, y = r() * S, h = 10 + r() * 20, lean = (r() - 0.5) * 10;
    c.line(x, y, x + lean, y - h, col, 0);
  }
  c.fibres(r, 900, 12); savePng(c, 'grass-1024.png');
}
// 木板
{
  const r = rng(22); const c = new Canvas(201, 160, 106);
  for (let p = 0; p < 4; p++) {
    const y0 = p * 256;
    c.rect(0, y0, S, y0 + 256, [190 + (r() * 28 - 14), 148 + (r() * 24 - 12), 96 + (r() * 20 - 10), 255]);
    for (let i = 0; i < 70; i++) {
      const y = y0 + r() * 256, amp = 2 + r() * 6, dark = r() < 0.65;
      let prev = null;
      for (let x = 0; x <= S; x += 16) {
        const yy = y + Math.sin(x / S * Math.PI * 2 + i) * amp;
        if (prev) c.line(prev[0], prev[1], x, yy, dark ? [101, 67, 33, 52] : [255, 240, 210, 42], 0);
        prev = [x, yy];
      }
    }
    for (let k = 0; k < 2; k++) {
      const cx = r() * S, cy = y0 + 40 + r() * 176;
      for (let rad = 26; rad > 4; rad -= 5) c.ellipse(cx, cy, rad * 1.6, rad, [101, 67, 33, 70], true);
    }
    c.line(0, y0, S, y0, [90, 60, 32, 160], 2);
  }
  c.fibres(r, 1200, 14); savePng(c, 'wood-1024.png');
}
// 紙紋
{
  const r = rng(33); const c = new Canvas(246, 234, 210);
  for (let i = 0; i < 90; i++) c.ellipse(r() * S, r() * S, 50 + r() * 160, 40 + r() * 110, r() < 0.5 ? [214, 192, 150, 16] : [255, 252, 240, 18]);
  c.fibres(r, 5200, 26);
  for (let i = 0; i < 2600; i++) c.ellipse(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2, [107, 91, 62, 22]);
  savePng(c, 'paper-1024.png');
}
// 瓦楞泥層
{
  const r = rng(44); const c = new Canvas(201, 160, 106);
  for (let band = 0; band < 8; band++) {
    const y0 = band * 128;
    c.rect(0, y0, S, y0 + 128, [196 - band * 4, 152 - band * 3, 100 - band * 2, 255]);
    for (let yy = y0 + 14; yy < y0 + 128; yy += 22) {
      let prev = null;
      for (let x = 0; x <= S; x += 8) {
        const y = yy + Math.sin(x / S * Math.PI * 8) * 6;
        if (prev) c.line(prev[0], prev[1], x, y, [120, 85, 40, 66], 3);
        prev = [x, y];
      }
    }
    c.line(0, y0, S, y0, [96, 66, 36, 120], 1);
  }
  for (let i = 0; i < 3200; i++) c.ellipse(r() * S, r() * S, 1 + r() * 4, 1 + r() * 4, [90, 60, 30, 42]);
  c.fibres(r, 1000, 12); savePng(c, 'cardboard-1024.png');
}
// 水紋
{
  const r = rng(55); const c = new Canvas(168, 216, 232);
  for (let i = 0; i < 70; i++) c.ellipse(r() * S, r() * S, 60 + r() * 180, 40 + r() * 120, r() < 0.5 ? [120, 185, 215, 26] : [225, 246, 252, 30]);
  for (let row = 0; row < 16; row++) for (let col = 0; col < 6; col++) {
    const x = col * 180 + (row % 2) * 90 - 40, y = row * 64 + 20;
    for (let a = 0.26; a < 2.88; a += 0.04) {
      c.px(x + 60 + Math.cos(a) * 60, y + 22 - Math.sin(a) * 22, [255, 255, 255, 130]);
      c.px(x + 60 + Math.cos(a) * 38, y + 32 - Math.sin(a) * 16, [255, 255, 255, 80]);
    }
  }
  c.fibres(r, 700, 10); savePng(c, 'water-1024.png');
}
// 屋瓦
{
  const r = rng(66); const c = new Canvas(154, 84, 62);
  for (let row = 0; row < 8; row++) for (let col = -1; col < 9; col++) {
    const x0 = col * 128 + (row % 2 ? 64 : 0), y0 = row * 128, shade = r() * 32 - 16;
    c.rect(x0 + 4, y0 + 4, x0 + 124, y0 + 150, [154 + shade, 84 + shade / 2, 62 + shade / 3, 255]);
    c.rect(x0 + 4, y0 + 140, x0 + 124, y0 + 150, [92, 48, 34, 170]);
    c.line(x0 + 18, y0 + 22, x0 + 18, y0 + 118, [255, 214, 180, 52], 3);
  }
  c.fibres(r, 1400, 16); savePng(c, 'roof-1024.png');
}
// 石板
{
  const r = rng(77); const c = new Canvas(196, 186, 168);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 4; col++) {
    const x0 = col * 256 + (row % 2 ? 40 : -20), y0 = row * 210, shade = r() * 28 - 14;
    c.rect(x0 + 12, y0 + 12, x0 + 244, y0 + 198, [196 + shade, 186 + shade, 168 + shade, 255]);
    c.rect(x0 + 12, y0 + 188, x0 + 244, y0 + 198, [118, 106, 88, 170]);
    for (let i = 0; i < 260; i++) c.px(x0 + 20 + r() * 210, y0 + 20 + r() * 170, [110, 98, 80, 44]);
  }
  c.fibres(r, 1100, 14); savePng(c, 'stone-1024.png');
}
// 音效 WAV loop（12 秒立體聲，唔壓縮）
function wav(name, fn) {
  const sr = 22050, n = sr * 12;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  const last = [0, 0]; const r = rng(5);
  for (let i = 0; i < n; i++) {
    const vals = fn(i / sr, r, last);
    vals.forEach((v, ch) => buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * 32767))), 44 + i * 4 + ch * 2));
  }
  writeFileSync(join(root, 'audio', name), buf);
  console.log(name, Math.round(buf.length / 1024), 'KB');
}
wav('wind-loop.wav', (t, r, last) => [0, 1].map((ch) => {
  last[ch] = last[ch] * 0.985 + (r() * 2 - 1) * 0.015;
  return last[ch] * 2.6 * (0.55 + 0.45 * Math.sin(2 * Math.PI * 0.07 * t + ch));
}));
wav('rain-loop.wav', (t, r, last) => [0, 1].map((ch) => {
  last[ch] = last[ch] * 0.55 + (r() * 2 - 1) * 0.45;
  return last[ch] * 0.16;
}));
wav('birds-loop.wav', (t) => {
  let v = 0;
  for (const [start, base] of [[1.2, 2600], [3.8, 3100], [6.5, 2400], [9.7, 2900]]) {
    const dt = t - start;
    if (dt > 0 && dt < 0.45) v += Math.sin(2 * Math.PI * base * (1 + 0.35 * Math.sin(dt * 22)) * dt) * Math.sin(Math.PI * dt / 0.45) * 0.10;
  }
  return [v, v * 0.92];
});
console.log('assets generated ->', root);
