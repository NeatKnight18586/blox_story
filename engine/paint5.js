// engine/paint5.js — H1d CLOTHING PAINT (owner 2026-12-03, STUDY_VOLZE V10 amended): characters wear classic Roblox clothing paint, like a shirt / pants
// template painted onto the 6 faces of each R6 block. NO clothing geometry: smooth blocks only. Paint = flat colours + crisp shapes (no noise, gradient,
// fabric or photo texture), ≥ 128 px per stud (≥ 512 px per part), one canvas atlas per part in the classic template layout:
//   columns  left (-x) | front (+z) | right (+x) | back (-z)      rows  top / sides / bottom       size (2D + 2W) × (H + 2D) studs
// Pure (node tests): layout, shape lists (`partPaint`), `casualPaint`, `crowdDetails`, `atlasUV`, `paintJudge` (the character-surface paint rule).
// Browser: `paintCanvas`, `paintMaterial`, `paintActor` (the hero), `crowdPaintTextures` (instanced crowd torsos).
// Held / worn FLAT items (photos, badges, signs) are separate thin props attached to the R6 part, never paint (owner).
import {LOOK5} from './look5.js';

export const PX = 128;                        // pixels per stud: torso 768 × 512, limbs 512 × 512
export const PAINT_MAX_COLOURS = 12;          // owner: up to 12 flat colours per part
export const PAINT_MAX_NOISE = .015;          // share of pixels that are neither a palette colour nor an anti-aliased edge

// ---- atlas layout (pure) ----------------------------------------------------------------------------------------------------
// dims [W, H, D] studs → {w, h (px), faces: {name: {x, y, w, h}}}; every face rect is in canvas px, y down.
export function atlas([W, H, D], px = PX) {
  const r = (x, y, w, h) => ({x: Math.round(x * px), y: Math.round(y * px), w: Math.round(w * px), h: Math.round(h * px)});
  return {w: Math.round((2 * D + 2 * W) * px), h: Math.round((H + 2 * D) * px), px,
    faces: {top: r(D, 0, W, D), left: r(0, D, D, H), front: r(D, D, W, H), right: r(D + W, D, D, H), back: r(2 * D + W, D, W, H), bottom: r(D, D + H, W, D)}};
}
// (u, v) in the face rect (0..1, v down) of a point p (centred, studs) on face `f` seen from outside, upright; front at bottom of the top rect, top edge of the bottom rect
export function faceUV(f, [x, y, z], [W, H, D]) {
  switch (f) {
    case 'front': return [(x + W / 2) / W, (H / 2 - y) / H];
    case 'back': return [(W / 2 - x) / W, (H / 2 - y) / H];
    case 'right': return [(D / 2 - z) / D, (H / 2 - y) / H];
    case 'left': return [(z + D / 2) / D, (H / 2 - y) / H];
    case 'top': return [(x + W / 2) / W, (z + D / 2) / D];
    default: return [(x + W / 2) / W, (D / 2 - z) / D];   // bottom
  }
}
// face a vertex belongs to: the dominant axis of its normal (bevel vertices go to the nearest face)
export const faceOf = ([nx, ny, nz]) => { const a = [Math.abs(nx), Math.abs(ny), Math.abs(nz)], i = a.indexOf(Math.max(...a)); return i === 0 ? (nx > 0 ? 'right' : 'left') : i === 1 ? (ny > 0 ? 'top' : 'bottom') : (nz > 0 ? 'front' : 'back'); };
// Rewrite a geometry's uv from the atlas (geometry must be its own copy). Positions are normalised by their own extents × dims, so a unit box (instanced
// crowd) and a real-size box give the same map. Returns the geometry.
export function atlasUV(g, dims, px = PX) {
  const P = g.attributes.position, N = g.attributes.normal, A = atlas(dims, px); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) { const v = P.getComponent(i, k); lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
  const ext = [0, 1, 2].map(k => hi[k] - lo[k] || 1), mid = [0, 1, 2].map(k => (hi[k] + lo[k]) / 2), uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    const p = [0, 1, 2].map(k => (P.getComponent(i, k) - mid[k]) / ext[k] * dims[k]), f = faceOf([N.getComponent(i, 0), N.getComponent(i, 1), N.getComponent(i, 2)]), R = A.faces[f];
    const [u, v] = faceUV(f, p, dims).map(t => Math.min(1, Math.max(0, t)));
    uv[2 * i] = (R.x + u * R.w) / A.w; uv[2 * i + 1] = 1 - (R.y + v * R.h) / A.h;
  }
  g.attributes.uv.array.set(uv); g.attributes.uv.needsUpdate = true;   // the geometry already carries a uv attribute (BoxGeometry / RoundedBoxGeometry)
  return g;
}

// ---- shape lists (pure) -------------------------------------------------------------------------------------------------------
// A shape: {f: face | 'sides' | 'all', k: 'rect' | 'poly' | 'ellipse', c: colour, ...}. Coordinates in studs of the FACE, origin at the face's top-left (y down).
// 'sides' = left + front + right + back (each drawn on its own rect); a rect {x, y, w, h}; a poly {pts: [[x, y]…]}; an ellipse {x, y, rx, ry} (centre).
export const SKIN = '#EECEBF';
export const CASUAL = {sweater: '#808BBB', trim: '#6C77A7', skin: SKIN, pants: '#CBBDB3', waist: '#B9AC9F', shoe: '#F1F0F2', sole: '#DAD8DC'};
// C1 candidate cand_beanie (cast/candidates/beanie.json `paint: 'crew'`): cream crewneck (painted ribbed collar band + cuffs), forest pants, brown shoe band + sole line; calibrated on the render (scripts/v2/candidate.js)
export const CREW = {sweater: '#EFE6D6', trim: '#DCD1BF', skin: '#E3B9A2', pants: '#2E3F35', waist: '#2E3F35', shoe: '#4A372B', sole: '#3A2B21', crew: true};
export const DIMS = {torso: [2, 2, 1], arm: [1, 2, 1], leg: [1, 2, 1]};
// the V-neck on the torso front: band .08 wide outlining a shallow V .25 deep, skin inside (top centre)
export function vNeck({half = .4, depth = .25, band = .08} = {}) {
  const cx = 1, outer = [[cx - half - band, 0], [cx + half + band, 0], [cx, depth + band * 1.6]], inner = [[cx - half, 0], [cx + half, 0], [cx, depth]];
  return {outer, inner};
}
export function partPaint(part, P = CASUAL) {
  const all = c => ({f: 'all', k: 'rect', x: 0, y: 0, w: 99, h: 99, c});
  if (part === 'torso' && P.crew) return [all(P.sweater), {f: 'front', k: 'rect', x: .42, y: 0, w: 1.16, h: .17, c: P.trim}, {f: 'back', k: 'rect', x: .42, y: 0, w: 1.16, h: .17, c: P.trim}];   // crew collar: a faint ribbed band, front + back
  if (part === 'torso') { const v = vNeck();
    return [all(P.sweater), {f: 'front', k: 'poly', pts: v.outer, c: P.trim}, {f: 'front', k: 'poly', pts: v.inner, c: P.skin}]; }
  if (part === 'arm') return [all(P.sweater), {f: 'sides', k: 'rect', x: 0, y: 1.45, w: 1, h: .2, c: P.trim}, {f: 'sides', k: 'rect', x: 0, y: 1.65, w: 1, h: .35, c: P.skin}, {f: 'bottom', k: 'rect', x: 0, y: 0, w: 1, h: 1, c: P.skin}];
  if (part === 'leg') return [all(P.pants), {f: 'sides', k: 'rect', x: 0, y: 0, w: 1, h: .09, c: P.waist},
    {f: 'sides', k: 'rect', x: 0, y: 1.65, w: 1, h: .35, c: P.shoe}, {f: 'sides', k: 'rect', x: 0, y: 1.9, w: 1, h: .1, c: P.sole}, {f: 'bottom', k: 'rect', x: 0, y: 0, w: 1, h: 1, c: P.sole}];
  throw Error('paint: unknown part ' + part);
}
// hero actor part name → paint part
export const HERO_PARTS = {torso: 'torso', leftArm: 'arm', rightArm: 'arm', leftLeg: 'leg', rightLeg: 'leg'};

// ---- crowd: solid base + about 30 % ONE small simple printed detail (calm: tone on tone, never logos / text / brand marks) -------------------------------
export const CROWD_DETAIL_SHARE = .3;
export const CROWD_DETAILS = ['dot', 'band', 'diamond', 'pocket', 'hem'];
export const CROWD_TONES = {dark: {base: 1, ink: .72}, light: {base: .74, ink: 1}};   // multiplied by the instance colour; light base is gained back (1 / .74) so the shirt keeps its colour
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
export const toneGain = tone => 1 / lin(CROWD_TONES[tone].base);   // instance colour gain (linear) that restores the shirt colour under a grey base
// → null (plain solid) or {kind, tone}. Deterministic from `i` and `seed`, independent of the layout RNG (crowd layouts never change).
export function crowdDetail(i, seed = 5, share = CROWD_DETAIL_SHARE) {
  const h = n => { let x = (Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(seed + n, 0x85EBCA6B)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D) >>> 0; x ^= x >>> 12; return (x >>> 0) / 4294967296; };
  if (h(1) >= share) return null;
  return {kind: CROWD_DETAILS[Math.floor(h(2) * CROWD_DETAILS.length)], tone: h(3) < .6 ? 'dark' : 'light'};
}
export function crowdPaint(kind, tone = 'dark') {
  const T = CROWD_TONES[tone], g = v => { const n = Math.round(255 * v).toString(16).padStart(2, '0'); return '#' + n + n + n; }, base = g(T.base), ink = g(T.ink), all = {f: 'all', k: 'rect', x: 0, y: 0, w: 99, h: 99, c: base};
  const S = {
    dot: [{f: 'front', k: 'ellipse', x: 1.45, y: .55, rx: .17, ry: .17, c: ink}],
    band: [{f: 'front', k: 'rect', x: 0, y: .7, w: 2, h: .26, c: ink}],
    diamond: [{f: 'front', k: 'poly', pts: [[1.5, .38], [1.7, .6], [1.5, .82], [1.3, .6]], c: ink}],
    pocket: [{f: 'front', k: 'rect', x: 1.25, y: .55, w: .5, h: .06, c: ink}, {f: 'front', k: 'rect', x: 1.25, y: .55, w: .06, h: .5, c: ink}, {f: 'front', k: 'rect', x: 1.69, y: .55, w: .06, h: .5, c: ink}, {f: 'front', k: 'rect', x: 1.25, y: 1.0, w: .5, h: .06, c: ink}],
    hem: [{f: 'sides', k: 'rect', x: 0, y: 1.82, w: 2, h: .1, c: ink}],
  }[kind];
  if (!S) throw Error('paint: unknown crowd detail ' + kind);
  return [all, ...S];
}

// ---- the character-surface paint rule (pure; runs on the real canvas pixels in the browser gate) ----------------------------------------------------------
// A paint map passes only if it has ≤ 12 distinct flat colours after anti-aliasing and no high-frequency noise / gradient inside flat regions.
//  1. colours are clustered greedily (max-channel distance ≤ 10); a cluster is a PALETTE colour when it covers ≥ 0.3 % of the pixels (AA pixels are all unique and tiny);
//  2. a pixel is "legit" if it is within 10 of a palette colour, or it sits on an edge: a 5 × 5 window around it holds ≥ 2 different palette colours (an anti-aliased boundary);
//  3. a pixel inside a flat region (its 4 neighbours share its palette colour) must equal that colour ± 2 (else it counts as noise);
//  4. FAIL if the palette has more than 12 colours, or more than 1.5 % of the pixels are not legit (noise, gradients, grain, photo texture).
export function paintJudge(rgba, w, h, {maxColours = PAINT_MAX_COLOURS, maxNoise = PAINT_MAX_NOISE, tol = 10, minShare = .003} = {}) {
  const n = w * h, counts = new Map();
  for (let i = 0; i < n; i++) { const k = (rgba[4 * i] << 16) | (rgba[4 * i + 1] << 8) | rgba[4 * i + 2]; counts.set(k, (counts.get(k) ?? 0) + 1); }
  const cl = [], dist = (a, b) => Math.max(Math.abs((a >> 16) - (b >> 16)), Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)), Math.abs((a & 255) - (b & 255)));
  for (const [k, c] of [...counts].sort((a, b) => b[1] - a[1])) { const hit = cl.find(q => dist(q.k, k) <= tol); if (hit) hit.n += c; else cl.push({k, n: c}); }
  const palette = cl.filter(q => q.n >= minShare * n), pid = new Int16Array(n).fill(-1);
  for (let i = 0; i < n; i++) { const k = (rgba[4 * i] << 16) | (rgba[4 * i + 1] << 8) | rgba[4 * i + 2]; for (let j = 0; j < palette.length; j++) if (dist(palette[j].k, k) <= tol) { pid[i] = j; break; } }
  let bad = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (pid[y * w + x] >= 0) continue;
    const seen = new Set(); for (let dy = -2; dy <= 2 && seen.size < 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const p = pid[yy * w + xx]; if (p >= 0) seen.add(p); }
    if (seen.size < 2) bad++; }
  // 4. inside flat regions (a pixel whose 4 neighbours share its palette colour) the pixel must BE that colour (±2): noise, grain and gentle gradients show here even when they stay within the clustering tolerance
  let inner = 0, off = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, q = pid[i]; if (q < 0 || pid[i - 1] !== q || pid[i + 1] !== q || pid[i - w] !== q || pid[i + w] !== q) continue; inner++;
    const k = (rgba[4 * i] << 16) | (rgba[4 * i + 1] << 8) | rgba[4 * i + 2]; if (dist(palette[q].k, k) > 2) off++; }
  const noise = (bad + off) / n, fails = [];
  if (palette.length > maxColours) fails.push(`${palette.length} colours (max ${maxColours})`);
  if (noise > maxNoise) fails.push(`noise / gradient ${(noise * 100).toFixed(1)} % of pixels (max ${(maxNoise * 100).toFixed(1)} %)`);
  return {colours: palette.length, noise: +noise.toFixed(4), fails};
}

// ---- browser (canvas) ------------------------------------------------------------------------------------------------------------
// Draw a shape list into an atlas canvas (flat fills, antialiased edges only).
export function paintCanvas(shapes, dims, px = PX) {
  const A = atlas(dims, px), c = document.createElement('canvas'); c.width = A.w; c.height = A.h; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; if (shapes[0]?.f === 'all') { x.fillStyle = shapes[0].c; x.fillRect(0, 0, c.width, c.height); }   // unused template corners get the base colour (no stray colour)
  const rects = f => f === 'all' ? Object.values(A.faces) : f === 'sides' ? ['left', 'front', 'right', 'back'].map(k => A.faces[k]) : [A.faces[f]];
  for (const s of shapes) for (const R of rects(s.f)) {
    x.save(); x.beginPath(); x.rect(R.x, R.y, R.w, R.h); x.clip(); x.translate(R.x, R.y); x.fillStyle = s.c; x.beginPath();
    if (s.k === 'rect') x.rect(s.x * px, s.y * px, s.w * px, s.h * px);
    else if (s.k === 'ellipse') x.ellipse(s.x * px, s.y * px, s.rx * px, s.ry * px, 0, 0, Math.PI * 2);
    else { s.pts.forEach(([a, b], i) => i ? x.lineTo(a * px, b * px) : x.moveTo(a * px, b * px)); x.closePath(); }
    x.fill(); x.restore();
  }
  return c;
}
export function paintTexture(T, canvas) {
  const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.userData.paint = true; return t;
}
export const paintMaterial = (T, map, extra = {}) => { const P = LOOK5.plastic, m = new T.MeshPhysicalMaterial({roughness: P.roughness, metalness: 0, envMapIntensity: P.envMapIntensity, specularIntensity: P.specularIntensity, clearcoat: 0, color: '#ffffff', map, name: 'paint', ...extra}); return m; };
// The hero (or any v5 R6 actor): every body part gets its own atlas + a plastic material with the map. Clothing geometry (collar, cuffs, shoe blocks) is never built.
export function paintActor(T, root, parts, spec = CASUAL) {
  const done = {}; let n = 0;
  root.traverse(o => { const part = HERO_PARTS[o.name]; if (!part || !o.isMesh) return; const dims = DIMS[part], cv = paintCanvas(partPaint(part, spec), dims), g = atlasUV(o.geometry.clone(), dims);
    o.geometry = g; o.material = paintMaterial(T, paintTexture(T, cv)); o.castShadow = true; n++; (done[part] ??= []).push(o.name); });
  return {painted: n, parts: done, px: PX};
}
// Crowd: one atlas per (detail kind, tone); the torso InstancedMesh of each carries it. → Map key `kind:tone` → texture
export function crowdPaintTextures(T) {
  const out = new Map();
  for (const kind of CROWD_DETAILS) for (const tone of Object.keys(CROWD_TONES)) out.set(kind + ':' + tone, paintTexture(T, paintCanvas(crowdPaint(kind, tone), DIMS.torso)));
  return out;
}

// the gate's view of one paint map: read the real pixels of its canvas → paintJudge {colours, noise, fails}
export function paintMapFails(t) { const im = t.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0); return paintJudge(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); }
