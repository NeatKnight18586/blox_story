// parts/seaprops.js — SEA-ROPE SMALL PROPS (opt-in, new; spec props {id, set: 'seaprops', prop, p: {…}, pos, rot, visible}). Realistic materials (cast iron, hemp, canvas, weathered
// planks), no text. Every builder returns a Group; userData.anim(t, p) is a pure function of t (STATELESS, seek-safe); userData.pointAt(f, t) = a world-local point for the flight rail.
//   washingLine {a, b, slack, sag, items: n}   a hemp line (parts/knots.js ropeLine) with cloth pegged on it, swaying in a stateless wind
//   soupPot {line: {a, b, slack, sag}, run: {t0, t1, from, to}}   iron pot on a pulley block that slides along the washing line (same line params), sways
//   gangplank {a, b, w}                 weathered planks between two ship rails; sags with the gap (p.a / p.b may be timelines in the world; here `anim(t, {a, b})`)
//   hammock {len, w}                    a canvas sling on two rope gathers; breathes
//   babyNet {len}                       a rope net pouch with a sleeping baby R6 (blocky, closed eyes, blanket)
// Steal-first: Poly Haven CC0 slots are requested in assets/realism.json models (sea_*, farm fetcher); a verified glTF would replace these builders per prop, otherwise these procedural builds stand.
import * as T from 'three';
import {ropeLine, ropeAt, createKnot, ropeMaterial} from './knots.js';
const sm = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x)), lerp = (a, b, t) => a + (b - a) * t;
const C = new Map(), cached = (k, f) => (C.has(k) || C.set(k, f()), C.get(k));
const std = (c, o = {}) => new T.MeshStandardMaterial({color: c, roughness: .85, metalness: 0, ...o});
const noiseTex = (key, base, amp, stripes) => cached('tex' + key, () => { if (typeof document === 'undefined') return null; const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, S, S); let a = 11;
  const r = () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296; for (let i = 0; i < (stripes ? 60 : 500); i++) { g.fillStyle = `rgba(0,0,0,${r() * amp})`; if (stripes) g.fillRect(r() * S, 0, 1 + r() * 1.5, S); else g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t; });
// Poly Haven CC0 textures (the SAME wood / canvas / iron sets as the ships: parts/rbxlook.js HERO_SET, loaded by the fleet world as heroTex): usePBR(T, heroTex, patch) switches every
// builder below from the procedural stand-ins to those maps (cloned per use so repeat can differ; the image data is shared). Without it (headless tests) the procedural materials stand.
let PBR = null;
export function usePBR(heroTex, patch = m => m) { PBR = {tex: heroTex, patch, cache: new Map()}; C.clear(); }
const pbr = (cls, tint, rep, o = {}) => { if (!PBR?.tex?.[cls]?.map) return null; const k = [cls, tint, rep.join('x'), JSON.stringify(o)].join('|'); if (PBR.cache.has(k)) return PBR.cache.get(k); const src = PBR.tex[cls], cl = t => { if (!t) return null; const c = t.clone(); c.repeat.set(...rep); c.needsUpdate = true; return c; };
  const m = PBR.patch(new T.MeshStandardMaterial({color: tint, map: cl(src.map), normalMap: cl(src.normalMap), roughnessMap: cl(src.roughnessMap), roughness: 1, metalness: cls === 'iron' ? .85 : 0, ...o})); PBR.cache.set(k, m); return m; };
const wood = () => cached('wood', () => pbr('wood', '#ffffff', [2, 1]) ?? std('#8a6b48', {roughness: .9, map: noiseTex('wood', '#8a6b48', .35, true)}));
const hemp = () => pbr('canvas', '#b79e72', [1, 6]) ?? std('#b79e72', {roughness: .95});
const ironM = (c = '#2a2724') => pbr('iron', '#ffffff', [3, 2]) ?? std(c, {roughness: .55, metalness: .7});
const canvasM = (c = '#d9cfb8') => pbr('canvas', c, [1.5, 1.5], {side: T.DoubleSide}) ?? std(c, {roughness: .95, side: T.DoubleSide, map: noiseTex('canvas', '#ffffff', .16, false)});
const lineSpec = (L, r = .09) => ({a: L.a, b: L.b, slack: L.slack ?? 1, sag: L.sag, r});
const add = (g, geo, mat, at = [0, 0, 0], rot = [0, 0, 0]) => { const m = new T.Mesh(geo, mat); m.position.set(...at); m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; };   // geometry is rewritten in place by anim(t): never culled by a bounding sphere of whichever frame was drawn first (seek-safe)
const R = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- washing line with cloth ---------------------------------------------------------------------------------------------------------------------
export function washingLine(p = {}) {
  const g = new T.Group(), L = {a: p.a ?? [-8, 5, 0], b: p.b ?? [8, 5, 0], slack: p.slack ?? 1, sag: p.sag ?? 1.1}, rope = createKnot(T, {rope: true, ...lineSpec(L), samples: 40}, {}); g.add(rope);
  const rnd = R(p.seed ?? 3), n = p.items ?? 5, cols = p.cols ?? ['#e9e4d6', '#b9c6d6', '#c9a98a', '#d8d2c4', '#9db0a2', '#cdb8b0'], items = [];   // opt-in p.cols (hex tints) + p.stripes (item indices drawn as 4 bands of their tint and the next one)
  for (let i = 0; i < n; i++) { const f = (i + .7 + rnd() * .3) / (n + .6), w = 1.4 + rnd() * 1.2, h = 1.6 + rnd() * 1.6, geo = new T.PlaneGeometry(w, h, 8, 8); geo.translate(0, -h / 2, 0);
    let cm = canvasM(cols[i % cols.length]); if (p.stripes?.includes(i)) { const c2 = canvasM(cols[(i + 1) % cols.length]); for (let r = 0; r < 8; r++) geo.addGroup(r * 48, 48, r % 2); cm = [cm, c2]; }
    const m = add(g, geo, cm); m.userData = {f, w, h, base: geo.attributes.position.array.slice(), ph: rnd() * 6.28, kind: i % 3};
    items.push(m); const peg = add(g, new T.BoxGeometry(.09, .3, .12), wood()); peg.userData = {f, peg: true, dx: 0}; items.push(peg); }
  g.userData.pointAt = (f, t = 0) => ropeAt(lineSpec(L), t, f);
  g.userData.anim = t => { rope.userData.setT(t); const wind = Math.sin(t * 1.3) * .5 + .6;
    for (const m of items) { const u = m.userData, pt = ropeAt(lineSpec(L), t, u.f); m.position.set(pt[0], pt[1] - (u.peg ? 0 : .02), pt[2]); if (u.peg) { m.position.y += .05; continue; }
      const pos = m.geometry.attributes.position, b = u.base; for (let i = 0; i < pos.count; i++) { const y = -b[i * 3 + 1] / u.h, k = y * y; pos.array[i * 3 + 2] = b[i * 3 + 2] + k * wind * (.38 * Math.sin(t * 2.1 + u.ph + b[i * 3] * 1.7) + .22); pos.array[i * 3] = b[i * 3] + k * .1 * Math.sin(t * 1.4 + u.ph); } pos.needsUpdate = true; m.geometry.computeVertexNormals(); } };
  g.userData.anim(0); return g;
}
// ---- soup pot on a pulley, sliding along the line -------------------------------------------------------------------------------------------------
export function soupPot(p = {}) {
  const g = new T.Group(), slider = new T.Group(); g.add(slider); const line = p.line ?? {a: [-8, 5, 0], b: [8, 5, 0], slack: 1, sag: 1.1}, run = {t0: 0, t1: 3, from: .1, to: .9, ...(p.run ?? {})}, iron = ironM();
  const prof = [[0, 0], [.55, 0], [.85, .25], [1, .8], [1.02, 1.3], [.96, 1.36], [.9, 1.3]].map(([r, y]) => new T.Vector2(r * .8, y * .8)); const body = add(slider, new T.LatheGeometry(prof, 24), iron, [0, -2.6, 0]); body.material.side = T.DoubleSide;
  add(slider, new T.CylinderGeometry(.7, .7, .02, 24), std('#b87a2c', {roughness: .35, emissive: '#3a1c04'}), [0, -2.6 + .8 * 1.08, 0]);   // the soup, warm, slightly glossy
  add(slider, new T.TorusGeometry(.78, .035, 6, 24, Math.PI), iron, [0, -2.6 + 1.04, 0], [0, 0, 0]);   // bail
  add(slider, new T.CylinderGeometry(.03, .03, .85, 6), iron, [0, -1.9 + .0, 0]); add(slider, new T.BoxGeometry(.34, .5, .16), iron, [0, -.1, 0]); add(slider, new T.CylinderGeometry(.24, .24, .08, 14), wood(), [0, .2, 0], [Math.PI / 2, 0, 0]);   // hook + pulley block + wheel
  const wl = washingLine({...line, items: p.items ?? 3, seed: 9}); g.add(wl);
  g.userData.fAt = t => lerp(run.from, run.to, sm((t - run.t0) / (run.t1 - run.t0)));
  g.userData.pointAt = (f, t = 0) => { const q = ropeAt(lineSpec(line), t, g.userData.fAt(t)); return [q[0], q[1] - 2.6 + .8 * .5, q[2]]; };
  g.userData.anim = t => { wl.userData.anim(t); const f = g.userData.fAt(t), q = ropeAt(lineSpec(line), t, f), q2 = ropeAt(lineSpec(line), t, Math.min(1, f + .02)); slider.position.set(q[0], q[1] - .25, q[2]); slider.rotation.set(0, Math.atan2(-(q2[2] - q[2]), q2[0] - q[0]), Math.sin(t * 2.2) * .04); };
  g.userData.anim(0); return g;
}
// ---- gangplank between two ship rails ---------------------------------------------------------------------------------------------------------------
export function gangplank(p = {}) {
  const g = new T.Group(), N = 16, w = p.w ?? 2.4, segs = [], base = {a: p.a ?? [-4, 3, 0], b: p.b ?? [4, 3, 0]};
  for (let i = 0; i < N; i++) { const m = add(g, new T.BoxGeometry(1, .16, w), wood()); segs.push(m); }
  const cleats = [0, 1, 2, 3, 4, 5].map(() => add(g, new T.BoxGeometry(.12, .1, w * 1.02), wood())), rails = [-1, 1].map(() => add(g, new T.BoxGeometry(1, .06, .06), hemp()));
  const pose = (t, o = {}) => { const a = o.a ?? base.a, b = o.b ?? base.b, gap = Math.hypot(b[0] - a[0], b[2] - a[2]), sag = (o.sag ?? gap * .045) * (1 + .12 * Math.sin(t * 1.7)), pts = []; for (let i = 0; i <= N; i++) { const f = i / N; pts.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f) - sag * 4 * f * (1 - f), lerp(a[2], b[2], f)]); } return pts; };
  g.userData.anim = (t, o = {}) => { const pts = pose(t, o); segs.forEach((m, i) => { const A = pts[i], B = pts[i + 1], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d); m.geometry.dispose?.(); m.scale.set(L * 1.02, 1, 1); m.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); m.rotation.set(0, Math.atan2(-d[2], d[0]), Math.asin(d[1] / L)); m.rotation.order = 'YZX'; });
    cleats.forEach((c, k) => { const q = pts[1 + k * 2 + (k > 2 ? 0 : 0)] ?? pts[1]; c.position.set(q[0], q[1] + .13, q[2]); c.rotation.y = Math.atan2(-(pts[N][2] - pts[0][2]), pts[N][0] - pts[0][0]); });
    rails.forEach((r, s) => { const A = pts[0], B = pts[N], L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), z = (s ? 1 : -1) * w / 2; r.scale.set(L, 1, 1); r.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + .55, (A[2] + B[2]) / 2 + z); r.rotation.set(0, Math.atan2(-(B[2] - A[2]), B[0] - A[0]), Math.asin((B[1] - A[1]) / L)); r.rotation.order = 'YZX'; }); };
  g.userData.pointAt = (f, t = 0, o = {}) => { const pts = pose(t, o), x = f * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)); return pts[i].map((v, k) => lerp(v, pts[i + 1][k], x - i)); };
  g.userData.anim(0); return g;
}
// ---- canvas hammock on rope gathers -----------------------------------------------------------------------------------------------------------------------------
export function hammock(p = {}) {
  const g = new T.Group(), len = p.len ?? 6, w = p.w ?? 2, geo = new T.PlaneGeometry(len, w, 24, 6), base = geo.attributes.position.array.slice(), mat = canvasM(p.color ?? '#c9b78f');
  const m = add(g, geo, mat); m.rotation.x = -Math.PI / 2; const rope = hemp();
  const shape = (t, sag = 1) => { const a = geo.attributes.position.array; for (let i = 0; i < geo.attributes.position.count; i++) { const x = base[i * 3] / (len / 2), y = base[i * 3 + 1] / (w / 2), dip = (1 - x * x) * (1.25 * sag + .06 * Math.sin(t * 1.1)) * (1 - .15 * y * y); a[i * 3 + 2] = -dip + .25 * y * y * (1 - x * x); } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); };
  for (const s of [-1, 1]) for (const z of [-1, 1]) { const rr = new T.Mesh(new T.CylinderGeometry(.03, .03, 1, 6), rope); rr.userData.end = [s, z]; g.add(rr); }
  g.userData.anim = t => { shape(t, p.sag ?? 1); g.children.filter(c => c.userData.end).forEach(c => { const [s, z] = c.userData.end, A = [s * len / 2, 0, z * w / 2 * .9], B = [s * len / 2 * 1.04, 1.9, z * .08], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d); c.scale.set(1, L, 1); c.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...d).normalize()); }); m.position.y = 0; };
  g.userData.anim(0); return g;
}
// ---- rope net pouch with a sleeping baby R6 -----------------------------------------------------------------------------------------------------------------------
export function babyNet(p = {}) {
  const g = new T.Group(), len = p.len ?? 4.2, w = 1.7, nx = 10, nz = 5, rope = ropeMaterial(T), grid = [];
  const pt = (i, j, t) => { const x = (i / nx * 2 - 1), z = (j / nz * 2 - 1); return [x * len / 2, -(1 - x * x) * (1 - .35 * z * z) * 1.05 + .03 * Math.sin(t * 1.2 + i), z * w / 2 * (1 - .12 * x * x)]; };
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { if (i < nx) grid.push([i, j, i + 1, j]); if (j < nz) grid.push([i, j, i, j + 1]); }
  const lines = grid.map(() => { const m = new T.Mesh(new T.CylinderGeometry(.035, .035, 1, 6), rope); m.castShadow = true; g.add(m); return m; });
  const baby = new T.Group(), skin = std('#e9c2a2', {roughness: .6}), blanket = canvasM('#9db8d6');
  add(baby, new T.BoxGeometry(.62, .55, .55), skin, [-1.05, .0, 0]); add(baby, new T.BoxGeometry(1.0, .5, .56), canvasM('#f0ead8'), [-.25, -.03, 0]); add(baby, new T.BoxGeometry(.9, .33, .3), blanket, [.45, .03, 0]);   // head / torso / blanket over legs
  for (const s of [-1, 1]) { add(baby, new T.BoxGeometry(.34, .18, .18), skin, [-.35, .0, s * .38], [0, 0, 0]); add(baby, new T.BoxGeometry(.3, .02, .02), std('#3a2a22'), [-1.02, .06, s * .1 * 0 + s * .13 + .28], [0, 0, 0]); }
  add(baby, new T.BoxGeometry(.64, .22, .56), blanket, [-.25, .25, 0]); baby.position.set(0, -.62, 0); g.add(baby);
  const Pn = new T.Vector3(), Q = new T.Vector3();
  g.userData.anim = t => { grid.forEach(([i, j, k, l], n) => { const A = pt(i, j, t), B = pt(k, l, t), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d), m = lines[n]; m.scale.set(1, L, 1); m.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); m.quaternion.setFromUnitVectors(Pn.set(0, 1, 0), Q.set(...d).normalize()); });
    baby.position.y = -.62 + .015 * Math.sin(t * 1.6); baby.scale.y = 1 + .03 * Math.sin(t * 1.6); };   // breathing
  g.userData.anim(0); return g;
}
export const PM = {wood: () => wood(), canvas: canvasM, iron: ironM, hemp: () => hemp()};
export const SEAPROPS = {washingLine, soupPot, gangplank, hammock, babyNet};
