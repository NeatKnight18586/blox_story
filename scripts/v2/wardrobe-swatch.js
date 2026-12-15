// scripts/v2/wardrobe-swatch.js — THE LAST FLOOR wardrobe kit (parts/wardrobe.js) flat on the classic template: one PNG per garment (the same pixels the
// cast wears: layerImage → rasterize), on a light checker where the template is transparent (short sleeves = skin). Pure node (built-in PNG writer, no deps).
//   node scripts/v2/wardrobe-swatch.js [--out review/last-floor/wardrobe] [--cast cast/lastfloor.json]
// Writes WARDROBE_<garment>.png (the demo colours below) and, with --cast, CASTW_<ROLE>_<v>_top.png / _bottom.png (every outfit the cast file names).
import {writeFileSync, mkdirSync, readFileSync, existsSync} from 'node:fs';
import {deflateSync} from 'node:zlib';
import {GARMENTS, WARDROBE_PALETTE as P, layerImage} from '../../parts/wardrobe.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'review/last-floor/wardrobe'), CASTF = arg('--cast', null); mkdirSync(OUT, {recursive: true});
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
export function png(img, {checker = true} = {}) {   // RGBA → PNG bytes (transparent px drawn on a light checker so the swatch reads)
  const {w, h, data} = img, raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = y * (w * 3 + 1) + 1 + x * 3, a = data[i + 3] / 255, bg = checker ? (((x >> 4) + (y >> 4)) & 1 ? 236 : 222) : 0;
    for (let k = 0; k < 3; k++) raw[o + k] = Math.round(data[i + k] * a + bg * (1 - a)); } }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// demo colours: each garment in one palette colour family (the swatch strip on the cast sheet)
export const DEMO = {tee: {main: P.apricot}, collared: {main: P.khaki}, cardigan: {main: P.seaglass, under: P.oat}, dress: {main: P.rose}, apron: {main: P.sage, apron: P.canvas},
  overalls: {main: P.oat, bib: P.moss}, tunic: {main: P.lavender}, waistcoat: {main: P.slate, shirt: P.ivory}, trousers: {main: P.charcoal, shoe: P.shoe}, work: {main: P.brown, shoe: P.shoe},
  skirt: {main: P.mauve, legs: P.taupe, shoe: P.shoe}};
if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = [];
  for (const g of Object.keys(GARMENTS)) { writeFileSync(`${OUT}/WARDROBE_${g}.png`, png(layerImage({g, c: DEMO[g]}))); rows.push(g); }
  if (CASTF && existsSync(CASTF)) { const C = JSON.parse(readFileSync(CASTF, 'utf8'));
    for (const [role, R] of Object.entries(C.roles)) for (const [v, e] of Object.entries(R.variants)) if (e.wardrobe) for (const s of ['top', 'bottom']) { writeFileSync(`${OUT}/CASTW_${role}_${v}_${s}.png`, png(layerImage(e.wardrobe[s]))); rows.push(`${role}_${v}_${s}`); } }
  console.log('wardrobe swatches', rows.length, '->', OUT);
}
