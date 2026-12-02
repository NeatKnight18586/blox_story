// scripts/v2/shotreject.js — HARD REJECTS for the shot picker (PRODUCTION §E8–E10, owner 2026-12-02), applied BEFORE scoring to every candidate and to the
// picked flight sampled every 0.25 s. Pure (node + tests): inputs are measured masks / luminance at the measure resolution (w × h, row 0 = top).
//   R1 BACKS     angle(subject facing from the spec yaw, subject → camera) > 100° → reject (rows in allowBack exempt; an OTS (D) is exempt only while its look-target is on screen).
//   R2 OCCLUSION visible = |scene ∩ alone| / |alone| < 0.85 → reject (alone = the subject drawn alone, scene = the subject's pixels with the whole scene drawn).
//   R3 DEAD BLOB the largest 4-connected region of flat pixels (local luminance std < 0.02) that is NOT sky must be < 15 % of the frame.
//   R4 INSERT    the anchor object's visible mask ≥ 20 % of the frame, its mean luminance ≥ 0.40, |mean − mean of the 20-px ring around it| ≥ 0.12 (ring scaled to the measure size).
// Thresholds are fixed (never lowered to make a row pass: report the row).
import {gunzipSync, gzipSync} from 'node:zlib';

export const REJECT = {backDeg: 100, visible: .85, flatStd: .02, blob: .15, insertArea: .20, insertLum: .40, insertRing: .12, ringPx: 20, refW: 270,
  deerH: .60, skullLum: .30, skullArea: .10, flare: .04, flareLum: .98, subjectLum: .40};   // director pass: Deer ≤ 60 % of the frame height, skull dark + never filling, no fire flare
// R3 (dead blob) and subject luminance < 0.40 are WARNINGS (director 2026-12-02), shown on the sheet; R1, R2, R4 + the Deer / G / flare / whole-insert checks are HARD.
const D2R = Math.PI / 180;
// R1: facing = [sin yaw, cos yaw] (yaw in degrees, the spec convention), from subject foot to camera on the ground plane
export function backAngle(yawDeg, subj, cam) { const f = [Math.sin(yawDeg * D2R), Math.cos(yawDeg * D2R)], v = [cam[0] - subj[0], cam[2] - subj[2]], l = Math.hypot(...v) || 1;
  return Math.acos(Math.max(-1, Math.min(1, (f[0] * v[0] + f[1] * v[1]) / l))) / D2R; }
export const judgeR1 = (angle, {allowBack = false, ots = false, targetOnScreen = false} = {}) => allowBack || (ots && targetOnScreen) || angle <= REJECT.backDeg;
// R2
export function visibleShare(alone, scene, w = 0) {   // over the alone mask's INTERIOR pixels when it has ≥ 20 (anti-aliased edges never match an exact ID colour)
  const inner = i => w && alone[i - 1] && alone[i + 1] && alone[i - w] && alone[i + w]; let a = 0, b = 0, ai = 0, bi = 0;
  for (let i = 0; i < alone.length; i++) if (alone[i]) { a++; if (scene[i]) b++; if (w && i > w && i < alone.length - w && inner(i)) { ai++; if (scene[i]) bi++; } }
  return ai >= 20 ? bi / ai : a ? b / a : 0; }
export const judgeR2 = v => v >= REJECT.visible;
// R3: local std over a (2r+1)² window (r scaled so the window is ~7 px at 270 wide), flat ∧ not sky, largest 4-connected component share
export function deadBlob(luma, sky, w, h) {
  const r = Math.max(1, Math.round(3 * w / REJECT.refW)), I = new Float64Array((w + 1) * (h + 1)), I2 = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let s = 0, s2 = 0; for (let x = 0; x < w; x++) { const v = luma[y * w + x]; s += v; s2 += v * v; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; I2[(y + 1) * (w + 1) + x + 1] = I2[y * (w + 1) + x + 1] + s2; } }
  const flat = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (sky[y * w + x]) continue; const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1), n = (x1 - x0) * (y1 - y0);
    const S = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0], S2 = I2[y1 * (w + 1) + x1] - I2[y0 * (w + 1) + x1] - I2[y1 * (w + 1) + x0] + I2[y0 * (w + 1) + x0];
    if (Math.sqrt(Math.max(0, S2 / n - (S / n) ** 2)) < REJECT.flatStd) flat[y * w + x] = 1; }
  const seen = new Uint8Array(w * h), st = new Int32Array(w * h); let best = 0;
  for (let i = 0; i < w * h; i++) { if (!flat[i] || seen[i]) continue; let n = 0, top = 0; st[top++] = i; seen[i] = 1;
    while (top) { const j = st[--top]; n++; const x = j % w, y = (j / w) | 0; for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) if (k >= 0 && flat[k] && !seen[k]) { seen[k] = 1; st[top++] = k; } }
    if (n > best) best = n; }
  return best / (w * h); }
export const judgeR3 = share => share < REJECT.blob;
// R4: mask = the object's VISIBLE pixels (scene ∩ alone); ring = dilation by ringPx (scaled) minus the mask
export function insertRead(mask, luma, w, h) {
  const r = Math.max(1, Math.round(REJECT.ringPx * w / REJECT.refW)); let n = 0, s = 0; for (let i = 0; i < mask.length; i++) if (mask[i]) { n++; s += luma[i]; }
  const tmp = new Uint8Array(w * h), dil = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let last = -1e9; for (let x = 0; x < w; x++) { if (mask[y * w + x]) last = x; if (x - last <= r) tmp[y * w + x] = 1; } last = 1e9; for (let x = w - 1; x >= 0; x--) { if (mask[y * w + x]) last = x; if (last - x <= r) tmp[y * w + x] = 1; } }
  for (let x = 0; x < w; x++) { let last = -1e9; for (let y = 0; y < h; y++) { if (tmp[y * w + x]) last = y; if (y - last <= r) dil[y * w + x] = 1; } last = 1e9; for (let y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) last = y; if (last - y <= r) dil[y * w + x] = 1; } }
  let rn = 0, rs = 0; for (let i = 0; i < w * h; i++) if (dil[i] && !mask[i]) { rn++; rs += luma[i]; }
  const lum = n ? s / n : 0, ring = rn ? rs / rn : 0; return {area: n / (w * h), lum, ring, contrast: Math.abs(lum - ring)}; }
export const judgeR4 = m => m.area >= REJECT.insertArea && m.lum >= REJECT.insertLum && m.contrast >= REJECT.insertRing;
// all rules for one measured frame → {ok, fails: ['R1 …', …], m}
export function rejects(x) { const fails = [], m = {};
  for (const b of x.backs ?? []) { m['R1:' + b.name] = +b.angle.toFixed(1); if (!judgeR1(b.angle, b)) fails.push(`R1 back ${b.name} ${b.angle.toFixed(0)}°`); }
  for (const o of x.occl ?? []) { const v = visibleShare(o.alone, o.scene, x.w); m['R2:' + o.name] = +v.toFixed(3); if (o.alone.some(Boolean) && !judgeR2(v)) fails.push(`R2 ${o.name} ${(v * 100).toFixed(0)} % visible`);
    if (/^FACE:/.test(o.name) && !o.alone.some(Boolean)) fails.push(`R2 ${o.name} not visible (turned away)`); }   // a face subject seen from behind draws no face at all
  const B = x.blob ?? (x.luma && x.sky ? {luma: x.luma, sky: x.sky, w: x.w, h: x.h} : null);   // R3 on the full frame when given
  const warns = []; if (B) { const b = deadBlob(B.luma, B.sky, B.w, B.h); m.R3 = +b.toFixed(3); if (!judgeR3(b)) warns.push(`R3 blob ${(b * 100).toFixed(0)} %`); }
  if (x.insert) { const q = insertRead(x.insert, x.luma, x.w, x.h); Object.assign(m, {R4area: +q.area.toFixed(3), R4lum: +q.lum.toFixed(3), R4ring: +q.contrast.toFixed(3)}); if (!judgeR4(q)) fails.push(`R4 insert area ${(q.area * 100).toFixed(0)} % lum ${q.lum.toFixed(2)} ring Δ ${q.contrast.toFixed(2)}`); }
  if (x.subjectLum != null && x.subjectLum >= 0 && x.subjectLum < REJECT.subjectLum) warns.push(`lum ${x.subjectLum.toFixed(2)}`);
  if (x.whole && x.insertAlone) { const t = edgesTouched(x.insertAlone, x.w, x.h).filter(e => !(x.whole === 'bottom-ok' && e === 'bottom')); if (t.length) fails.push(`R4 insert not whole (cut at the ${t.join(' + ')})`); }   // 'bottom-ok': a prop on posts (the board) may lose its posts
  let skullLit = false; if (x.skull && x.luma) { let n = 0, s = 0; for (let i = 0; i < x.skull.length; i++) if (x.skull[i]) { n++; s += x.luma[i]; } skullLit = n > 4 && s / n > REJECT.skullLum; }
  if (x.deer) { const e = extent(x.deer, x.w, x.h); m.deerH = +e.hShare.toFixed(3); if (e.n && e.hShare > REJECT.deerH && skullLit) fails.push(`DEER ${(e.hShare * 100).toFixed(0)} % of frame height with the skull lit (≤ 60)`); }   // director: > 60 % allowed when the skull is unlit (eyes-in-darkness close-ups)
  if (x.skull && x.luma) { let n = 0, s = 0; for (let i = 0; i < x.skull.length; i++) if (x.skull[i]) { n++; s += x.luma[i]; } const a = n / (x.w * x.h), l = n ? s / n : 0; m.skullArea = +a.toFixed(3); m.skullLum = +l.toFixed(3);
    if (n > 4 && l > REJECT.skullLum) fails.push(`SKULL lit (lum ${l.toFixed(2)})`); if (a > REJECT.skullArea && l > REJECT.skullLum) fails.push(`SKULL fills ${(a * 100).toFixed(0)} % lit`); }   // a dark skull may fill (close-ups); never lit
  if (x.kidHead) { const e = extent(x.kidHead, x.w, x.h); if (!e.n || e.y0 <= 0 || e.x0 <= 0 || e.x1 >= x.w - 1 || e.y1 >= x.h - 1) fails.push('G kid head not whole'); }
  if (x.luma) { let b = 0; for (const v of x.luma) if (v >= REJECT.flareLum) b++; m.blown = +(b / x.luma.length).toFixed(3); if (b / x.luma.length > REJECT.flare) fails.push(`FLARE ${(b / x.luma.length * 100).toFixed(0)} % blown`); }
  return {ok: !fails.length, fails, warns, m}; }
export function extent(mask, w, h) { let n = 0, x0 = w, x1 = -1, y0 = h, y1 = -1; for (let i = 0; i < mask.length; i++) if (mask[i]) { n++; const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return {n, x0, x1, y0, y1, hShare: n ? (y1 - y0 + 1) / h : 0}; }
export function edgesTouched(mask, w, h) { const e = extent(mask, w, h); if (!e.n) return ['nowhere']; return [e.y0 <= 0 && 'top', e.y1 >= h - 1 && 'bottom', e.x0 <= 0 && 'left', e.x1 >= w - 1 && 'right'].filter(Boolean); }
export function touchesEdge(mask, w, h) { const e = extent(mask, w, h); if (!e.n) return 'nowhere'; return e.y0 <= 0 ? 'top' : e.y1 >= h - 1 ? 'bottom' : e.x0 <= 0 ? 'left' : e.x1 >= w - 1 ? 'right' : null; }
// packing (browser → node, fixtures): masks as bits, luminance as bytes, base64 + gzip for fixtures
export const unpackBits = (b64, n) => { const b = Buffer.from(b64, 'base64'), out = new Uint8Array(n); for (let i = 0; i < n; i++) out[i] = (b[i >> 3] >> (i & 7)) & 1; return out; };
export const unpackLuma = b64 => Float32Array.from(Buffer.from(b64, 'base64'), v => v / 255);
export const saveFixture = obj => gzipSync(Buffer.from(JSON.stringify(obj)));
export const loadFixture = buf => JSON.parse(gunzipSync(buf).toString());
