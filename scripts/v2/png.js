// scripts/v2/png.js — a tiny dependency-free PNG codec (8-bit gray / RGB / RGBA, non-interlaced) + the 270x480 thumbnail + dHash used by the golden shot tests.
import {inflateSync, deflateSync} from 'node:zlib';
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw Error('png: not a PNG');
  let o = 8, w = 0, h = 0, ct = 0, bd = 0, il = 0; const idat = [];
  while (o < buf.length) { const n = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + n); o += 12 + n;
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; il = d[12]; } else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break; }
  if (bd !== 8 || il !== 0 || ![0, 2, 6].includes(ct)) throw Error(`png: unsupported (bit depth ${bd}, colour type ${ct}, interlace ${il})`);
  const ch = ct === 0 ? 1 : ct === 2 ? 3 : 4, stride = w * ch, raw = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], r = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), cur = px.subarray(y * stride, (y + 1) * stride), prev = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) { const a = i >= ch ? cur[i - ch] : 0, b = prev ? prev[i] : 0, c = prev && i >= ch ? prev[i - ch] : 0; let v = r[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } else if (f !== 0) throw Error('png: bad filter ' + f);
      cur[i] = v & 255; } }
  const rgb = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = ch === 1 ? px[i] : px[i * ch + k];
  return {w, h, rgb};
}
export function encodePng({w, h, rgb}) {
  const raw = Buffer.alloc(h * (w * 3 + 1)); for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + d.length)) >>> 0, 8 + d.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// area-average resize (box filter) to w x h
export function resize({w, h, rgb}, W, H) {
  const out = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = x * w / W, x1 = (x + 1) * w / W, y0 = y * h / H, y1 = (y + 1) * h / H; let r = 0, g = 0, b = 0, n = 0;
    for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) { const wt = (Math.min(xx + 1, x1) - Math.max(xx, x0)) * (Math.min(yy + 1, y1) - Math.max(yy, y0)), i = (Math.min(yy, h - 1) * w + Math.min(xx, w - 1)) * 3; r += rgb[i] * wt; g += rgb[i + 1] * wt; b += rgb[i + 2] * wt; n += wt; }
    const j = (y * W + x) * 3; out[j] = Math.round(r / n); out[j + 1] = Math.round(g / n); out[j + 2] = Math.round(b / n); }
  return {w: W, h: H, rgb: out};
}
export const thumb = img => resize(img, 270, 480);
// 256-bit difference hash of the luma on a 17 x 16 grid (hex, 64 chars): robust to tiny shading noise, moves when the composition moves
export function dhash(img) {
  const s = resize(img, 17, 16), L = i => .299 * s.rgb[i * 3] + .587 * s.rgb[i * 3 + 1] + .114 * s.rgb[i * 3 + 2]; let bits = '';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) bits += L(y * 17 + x) > L(y * 17 + x + 1) ? '1' : '0';
  let hex = ''; for (let i = 0; i < 256; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16); return hex;
}
export const hamming = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) { let v = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (v) { d += v & 1; v >>= 1; } } return d; };
