// scripts/v2/blob5.js — S2 CAMERA pure image judges shared by framecheck.js (episode mode) and framecheck5.js (golden mode).
// S2 (owner 2026-12-03): UNTEXTURED / SINGLE-COLOUR BLOB gate. rgba = Uint8 RGBA (row 0 = top) of a frame w × h; scored on a 3 × 3-pixel
// cell grid at 270 px wide (resample first). A cell is FLAT when its luma std-dev < BLOB.flat (/255). A blob = 4-connected cells that are flat,
// step ≤ BLOB.step ΔE to their neighbour and stay ≤ BLOB.family ΔE from the seed (one smooth untextured surface, shading drift allowed), or any
// near-flat cells (std-dev < 2 × flat) ≤ BLOB.single ΔE from the seed (one colour). Open SKY (a region touching the top edge, b* < BLOB.skyB: blue)
// is reported as `sky` and governed by the palette's sky band instead. FAIL when the largest other blob covers > BLOB.max of the frame.
// Calibrated on the S1/S1b phone tiles: the S1b G2 flat yellow head = 15.3 % (FAIL), S1 G2 = 22 %, textured cobbles from a drone = 3 %. Self-contained (page.evaluate-safe).
export const BLOB = {max: .15, cell: 3, flat: 3, step: 3.5, family: 18, single: 4, skyB: -8};
// S2b (owner 2026-12-03): `mask` (Uint8 w × h, 1 = an ACTOR pixel, from the renderer's actor id pass) excludes characters: a cell with ≥ half its pixels on an actor cannot
// belong to a blob (smooth solid-colour plastic is meant to be untextured: V10); only the WORLD is judged.
export function blobShare(rgba, w, h, B = {max: .15, cell: 3, flat: 3, step: 3.5, family: 18, single: 4, skyB: -8}, mask = null) {
  const c = B.cell, W = Math.floor(w / c), H = Math.floor(h / c), N = W * H, L = new Float32Array(N), A = new Float32Array(N), Bb = new Float32Array(N), sd = new Float32Array(N);
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, fl = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx++) { let r = 0, g = 0, b = 0, s1 = 0, s2 = 0, n = 0;
    for (let y = gy * c; y < gy * c + c; y++) for (let x = gx * c; x < gx * c + c; x++) { const i = 4 * (y * w + x), R = rgba[i], G = rgba[i + 1], Bl = rgba[i + 2], Y = .299 * R + .587 * G + .114 * Bl; r += R; g += G; b += Bl; s1 += Y; s2 += Y * Y; n++; }
    r = lin(r / n * 1); g = lin(g / n); b = lin(b / n); const X = (.4124 * r + .3576 * g + .1805 * b) / .9505, Yy = .2126 * r + .7152 * g + .0722 * b, Z = (.0193 * r + .1192 * g + .9505 * b) / 1.089;
    const k = gy * W + gx, fy = fl(Yy); L[k] = 116 * fy - 16; A[k] = 500 * (fl(X) - fy); Bb[k] = 200 * (fy - fl(Z)); sd[k] = Math.sqrt(Math.max(0, s2 / n - (s1 / n) ** 2)); }
  const actor = new Uint8Array(N); if (mask) for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx++) { let a = 0; for (let y = gy * c; y < gy * c + c; y++) for (let x = gx * c; x < gx * c + c; x++) a += mask[y * w + x]; if (a * 2 >= c * c) actor[gy * W + gx] = 1; }
  const dE = (i, j) => Math.hypot(L[i] - L[j], A[i] - A[j], Bb[i] - Bb[j]), seen = new Uint8Array(N); let best = {n: 0}, sky = 0;
  for (let s = 0; s < N; s++) { if (seen[s]) continue; seen[s] = 1; if (actor[s]) continue; const q = [s], reg = []; let x0 = W, x1 = 0, y0 = H, y1 = 0;
    while (q.length) { const i = q.pop(); reg.push(i); const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) { if (j < 0 || seen[j] || actor[j]) continue;
        const ds = dE(j, s); if ((sd[i] < B.flat && sd[j] < B.flat && dE(i, j) <= B.step && ds <= B.family) || (ds <= B.single && sd[j] < 2 * B.flat)) { seen[j] = 1; q.push(j); } } }
    if (reg.length < 8) continue; let l = 0, a = 0, bb = 0; for (const i of reg) { l += L[i]; a += A[i]; bb += Bb[i]; } const lab = [l / reg.length, a / reg.length, bb / reg.length];
    if (y0 === 0 && lab[2] < B.skyB) { sky += reg.length; continue; }
    if (reg.length > best.n) best = {n: reg.length, lab: lab.map(v => +v.toFixed(1)), box: [x0 / W, y0 / H, (x1 + 1) / W, (y1 + 1) / H].map(v => +v.toFixed(3))}; }
  const share = best.n / N; return {share: +share.toFixed(4), lab: best.lab, box: best.box, sky: +(sky / N).toFixed(4), ok: share <= B.max + 1e-9};
}
// S2: the subject's FACE (head box, frame fractions from the top-left) cut by a frame edge — only when the head is on screen at all
export const faceCut = hb => !!hb && hb.x1 > 0 && hb.x0 < 1 && hb.y1 > 0 && hb.y0 < 1 && (hb.x0 < 0 || hb.x1 > 1 || hb.y0 < 0 || hb.y1 > 1);

