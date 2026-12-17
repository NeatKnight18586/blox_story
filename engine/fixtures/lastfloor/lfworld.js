// engine/fixtures/lastfloor/lfworld.js — BOARD v2 PREP (opt-in; eplayout.js calls it only for board v2 / clay specs and scripts/v2/lf-world-export.js / lf-clay.js).
// Pure READ of the page's live world (nothing moves): world.json in BOARD scene-local studs (engine/lflayout.js fromEngine / yawBoard = the inverse of the reel's transform),
// the ID-buffer measure for the MATCH GATE, and the cloud clear (opt-in per shot; undone when the cut closes).
//   exportScene(ctx, sc)        -> {anchor, stalk, decks, clouds, boxes, leaves, walk, climb, giant?}
//   registry(ctx)               -> the unit boxes in ENGINE studs with their meshes (built once per page; set:<name> expects measure against it)
//   idMeasure(ctx, targets, w, h)-> {id: {box: [x, y, w, h] (0..1 of the frame, unoccluded pixels), visible: visible px / own px, px}}
//   cloudClear(ctx, cam, r)     -> undo()   (cam in ENGINE studs: {pos, look})
//   giantParts(ctx)             -> {head, beard, handL, handR, armL, armR} engine boxes of the giant in its CURRENT pose
import {fromEngine, yawBoard, segDist} from '../../lflayout.js';

const D = Math.PI / 180, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
export const WORLD = {dy: 4, nAz: 24, outline: 48, maxBoxes: 400, unit: 30, unitH: 45, cell: 1.5, base: .8, minCells: 2,
  range: {RT: {y: [-10, 200], d: 750}, SK: {y: [-10, 1300], d: 900}, TI: {y: [-90, 170], d: 520}, LF: {y: [-220, 320], d: 600}},
  stalkY: {RT: [-8, 200], SK: [-8, 1240], TI: [-120, 200], LF: [-220, 160]},
  // CLAY v2 (2026-12-16): RT kept only town fragments (biggest-first under the 400 cap). Per scene `focus` = the board's own place, exported FIRST (every unit within r
  // studs of c, board x / z); the towns (names /town/) then go in as merged blocks (their parts gathered on a board grid, the cell doubled until they fit the cap).
  focus: {RT: {c: [0, -235], r: 120}}, mergeCell: 12, town: /town/i};
const SKIP = /^(stalk|leaves|tendrils|meadow|mud|horizon|farland|hero|cast-|goldkid$|kid|dress-crowd-board-|board-|fx-|giant|cloudvol|prop-ladder|prop-plank|prop-balloons|prop-notches|lfw-|tier-last)/;
const DECK = /^deckisland-|^deckpad|^deck-|^tierdeck/, CLOUDY = /cloud|fog|mist|haze|billow|fuzz|tuft|wisp|puff/i, LEAF = /^leaf/, PERSON = /^crowd5b$/, WALKSQ = /^ground-mud$/;
const CONTAINER = /^(beanstalk|tier-\w+|set-\w+|dress-roots|dress-leaves|dress-crowd-\w+)$/;
const kindOf = n => /castle|crest|palace/i.test(n) ? 'castle' : /town|house|shack|hut/i.test(n) ? 'building' : /stall|market/i.test(n) ? 'stall' : /cart/i.test(n) ? 'cart' : /photo/i.test(n) ? 'photowall'
  : /hay/i.test(n) ? 'hay' : /rope|line|bridge/i.test(n) ? 'rope' : /bench/i.test(n) ? 'bench' : /tub|pool/i.test(n) ? 'tub' : /crowd|people/i.test(n) ? 'crowd' : 'set';
const shown = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
// ---- geometry access: every world-space vertex of a mesh (instances + skinning applied) ----
export function eachVertex(T, m, fn, stride = 1) { const P = m.geometry?.attributes?.position; if (!P) return; m.updateWorldMatrix(true, false); const v = new T.Vector3(), M = new T.Matrix4(), IM = new T.Matrix4();
  const n = m.isInstancedMesh ? m.count : 1; for (let k = 0; k < n; k++) { if (m.isInstancedMesh) { m.getMatrixAt(k, IM); M.multiplyMatrices(m.matrixWorld, IM); } else M.copy(m.matrixWorld);
    for (let i = 0; i < P.count; i += stride) { if (m.isSkinnedMesh) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); } else v.fromBufferAttribute(P, i).applyMatrix4(M); fn(v, k, i); } } }
function eachTri(T, m, fn) { const P = m.geometry?.attributes?.position; if (!P) return; const I = m.geometry.index, nT = I ? I.count / 3 : P.count / 3, M = new T.Matrix4(), IM = new T.Matrix4(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const n = m.isInstancedMesh ? m.count : 1; m.updateWorldMatrix(true, false); const grp = m.geometry.groups?.length ? m.geometry.groups : null;
  for (let k = 0; k < n; k++) { if (m.isInstancedMesh) { m.getMatrixAt(k, IM); M.multiplyMatrices(m.matrixWorld, IM); } else M.copy(m.matrixWorld);
    for (let t = 0; t < nT; t++) { const i0 = I ? I.getX(t * 3) : t * 3, i1 = I ? I.getX(t * 3 + 1) : t * 3 + 1, i2 = I ? I.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(P, i0).applyMatrix4(M); b.fromBufferAttribute(P, i1).applyMatrix4(M); c.fromBufferAttribute(P, i2).applyMatrix4(M);
      const mi = grp ? (grp.find(g => t * 3 >= g.start && t * 3 < g.start + g.count)?.materialIndex ?? 0) : 0; fn(a, b, c, mi, i0); } } }
// ---- colours: material colour x the mean of its map (cached, 32 px) x vertex colours if any ----
const TEXMEAN = new WeakMap();
function texMean(tex) { if (!tex?.image) return null; if (TEXMEAN.has(tex)) return TEXMEAN.get(tex); let out = null;
  try { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(tex.image, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data; let s = [0, 0, 0], n = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; } if (n) out = s.map(v => v / n / 255); } catch { out = null; }
  TEXMEAN.set(tex, out); return out; }
function matColour(m, mi = 0) { const M = [].concat(m.material)[mi] ?? [].concat(m.material)[0]; if (!M) return [.5, .5, .5]; const c = M.color ? [M.color.r, M.color.g, M.color.b] : [1, 1, 1], t = texMean(M.map);
  const lin2s = v => v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055; return c.map((v, i) => Math.min(1, lin2s(v) * (t ? t[i] : 1))); }
const hex = c => '#' + c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
const worldYaw = (T, o) => { const q = o.getWorldQuaternion(new T.Quaternion()), f = new T.Vector3(1, 0, 0).applyQuaternion(q); return Math.atan2(-f.z, f.x); };   // three Ry: local +x -> (cos, 0, -sin)
// ---- the unit registry (engine studs): every building / castle part / stall / cart / photo wall / hay / rope line / leaf / bench / tub / crowd figure ----
export function registry(ctx) { if (ctx.__reg) return ctx.__reg; const {T, scene} = ctx, units = [], leaves = [], decks = [], walk = [], notes = []; ctx.L?.showTownSide?.(0, 115);
  const box3 = o => { const b = new T.Box3(), go = x => { if (!x.visible || (x !== o && SKIP.test(x.name || '')) || DECK.test(x.name || '')) return; if (x.isMesh && !CLOUDY.test(x.name || '')) b.expandByObject(x); for (const k of x.children) go(k); }; go(o); return b; }, dims = b => { const s = b.getSize(new T.Vector3()); return {h: Math.max(s.x, s.z), y: s.y}; };
  function unitBox(name, objs, yaw, kind, extra = {}) { const c = Math.cos(yaw), s = Math.sin(yaw), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], col = [0, 0, 0]; let n = 0;
    for (const o of objs) o.traverse(m => { if (!m.isMesh || !shown(m)) return; const P = m.geometry?.attributes?.position; if (!P) return; const st = Math.max(1, Math.floor(P.count / 4000)), mc = matColour(m);
      eachVertex(T, m, v => { const lx = v.x * c - v.z * s, lz = v.x * s + v.z * c; lo[0] = Math.min(lo[0], lx); hi[0] = Math.max(hi[0], lx); lo[1] = Math.min(lo[1], v.y); hi[1] = Math.max(hi[1], v.y); lo[2] = Math.min(lo[2], lz); hi[2] = Math.max(hi[2], lz); }, st);
      const w = P.count; for (let i = 0; i < 3; i++) col[i] += mc[i] * w; n += w; });
    if (!n || lo[0] > hi[0]) return null; const cl = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];   // local (yaw frame) -> world: x = lx c + lz s, z = -lx s + lz c
    return {name, kind, c: [cl[0] * c + cl[2] * s, cl[1], -cl[0] * s + cl[2] * c], s: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], yaw: yaw / D, colour: hex(col.map(v => v / n)), objs, ...extra}; }
  // a big merged model (a Roblox town, the castle, a set): its triangles rasterised on a ground grid in the model's yaw frame, connected footprints = the parts
  function split(name, node) { const yaw = worldYaw(T, node), c = Math.cos(yaw), s = Math.sin(yaw), C = WORLD.cell, cells = new Map(), b = box3(node), base = b.min.y;
    node.traverse(m => { if (!m.isMesh || !shown(m)) return; const mcs = [].concat(m.material).map((_, i) => matColour(m, i));
      eachTri(T, m, (a, bb, cc, mi) => { const ys = [a.y, bb.y, cc.y], ymax = Math.max(...ys); if (ymax < base + WORLD.base) return; const L = [a, bb, cc].map(v => [v.x * c - v.z * s, v.x * s + v.z * c]);
        const x0 = Math.floor(Math.min(...L.map(q => q[0])) / C), x1 = Math.floor(Math.max(...L.map(q => q[0])) / C), z0 = Math.floor(Math.min(...L.map(q => q[1])) / C), z1 = Math.floor(Math.max(...L.map(q => q[1])) / C);
        if ((x1 - x0 + 1) * (z1 - z0 + 1) > 4000) return; const ymin = Math.max(base, Math.min(...ys)), col = mcs[mi] ?? mcs[0];
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x + ',' + z; let e = cells.get(k); if (!e) cells.set(k, e = {x, z, y0: 1e9, y1: -1e9, col: [0, 0, 0], n: 0}); e.y0 = Math.min(e.y0, ymin); e.y1 = Math.max(e.y1, ymax); e.col[0] += col[0]; e.col[1] += col[1]; e.col[2] += col[2]; e.n++; } }); });
    const seen = new Set(), parts = []; for (const [k, e] of cells) { if (seen.has(k)) continue; const q = [e], comp = []; seen.add(k);
      while (q.length) { const f = q.pop(); comp.push(f); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const kk = (f.x + dx) + ',' + (f.z + dz); if (!seen.has(kk) && cells.has(kk)) { seen.add(kk); q.push(cells.get(kk)); } } }
      if (comp.length < WORLD.minCells) continue; const X0 = Math.min(...comp.map(f => f.x)), X1 = Math.max(...comp.map(f => f.x)) + 1, Z0 = Math.min(...comp.map(f => f.z)), Z1 = Math.max(...comp.map(f => f.z)) + 1,
        Y0 = Math.min(...comp.map(f => f.y0)), Y1 = Math.max(...comp.map(f => f.y1)), col = [0, 1, 2].map(i => comp.reduce((t, f) => t + f.col[i], 0) / comp.reduce((t, f) => t + f.n, 0)), cl = [(X0 + X1) / 2 * C, (Z0 + Z1) / 2 * C];
      parts.push({c: [cl[0] * c + cl[1] * s, (Y0 + Y1) / 2, -cl[0] * s + cl[1] * c], s: [(X1 - X0) * C, Y1 - Y0, (Z1 - Z0) * C], yaw: yaw / D, colour: hex(col), cells: comp.length}); }
    parts.sort((p, q) => q.s[0] * q.s[1] * q.s[2] - p.s[0] * p.s[1] * p.s[2]); parts.forEach((p, k) => units.push({name: `${name}#${k + 1}`, kind: kindOf(name), ...p, objs: [node], split: name}));
    notes.push(`${name}: split into ${parts.length} parts (footprints on a ${C}-stud grid, its ground plate left out)`); }
  // a crowd group (look5 crowd5b: instanced parts of several people): one box per person = the vertices nearest (horizontally) to each head instance
  function people(g) { const heads = []; g.traverse(m => { if (m.isInstancedMesh && /:head$/.test(m.name) && shown(m)) { const M = new T.Matrix4(), IM = new T.Matrix4(); m.updateWorldMatrix(true, false); for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, IM); M.multiplyMatrices(m.matrixWorld, IM); const p = new T.Vector3().setFromMatrixPosition(M), f = new T.Vector3(0, 0, 1).transformDirection(M); heads.push({p, yaw: Math.atan2(f.x, f.z), lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], col: [0, 0, 0], n: 0}); } } });
    if (!heads.length) return; g.traverse(m => { if (!m.isMesh || !shown(m)) return; const mc = matColour(m); eachVertex(T, m, v => { let best = heads[0], bd = 1e9; for (const h of heads) { const d = (h.p.x - v.x) ** 2 + (h.p.z - v.z) ** 2; if (d < bd) { bd = d; best = h; } } if (bd > 16) return;
      const c = Math.cos(best.yaw), s = Math.sin(best.yaw), lx = v.x * c - v.z * s, lz = v.x * s + v.z * c; best.lo = [Math.min(best.lo[0], lx), Math.min(best.lo[1], v.y), Math.min(best.lo[2], lz)]; best.hi = [Math.max(best.hi[0], lx), Math.max(best.hi[1], v.y), Math.max(best.hi[2], lz)]; for (let i = 0; i < 3; i++) best.col[i] += mc[i]; best.n++; }, 2); });
    for (const h of heads) { if (!h.n) continue; const c = Math.cos(h.yaw), s = Math.sin(h.yaw), cl = [0, 1, 2].map(i => (h.lo[i] + h.hi[i]) / 2); units.push({name: 'person', kind: 'crowd', c: [cl[0] * c + cl[2] * s, cl[1], -cl[0] * s + cl[2] * c], s: [0, 1, 2].map(i => h.hi[i] - h.lo[i]), yaw: h.yaw / D, colour: hex(h.col.map(v => v / h.n)), objs: [g], person: true}); } }
  function visit(o, tag, idx = 0) { if (!shown(o)) return; const nm = o.name || ''; if (SKIP.test(nm)) return;
    const name = nm && nm !== '?' ? (tag && !/^(dress-roots|beanstalk|tier-\w+|set-\w+)$/.test(tag) ? `${tag}/${nm}` : nm) : tag ? `${tag}.${idx}` : `n${idx}`;
    if (DECK.test(nm)) { if (o.isGroup || o.isMesh) decks.push(o); return; }
    if ((o.isMesh || o.isInstancedMesh) && CLOUDY.test(nm)) return;
    if (WALKSQ.test(nm)) { walk.push({name: 'square', obj: o}); return; }
    if (LEAF.test(nm) && o.isMesh) { const u = unitBox(nm + '@' + leaves.length, [o], worldYaw(T, o), 'leaf'); if (u) leaves.push(u); return; }
    if (PERSON.test(nm)) { people(o); return; }
    if (o === scene || CONTAINER.test(nm)) { o.children.forEach((k, i) => visit(k, o === scene ? '' : nm, i)); return; }
    const b = box3(o); if (b.isEmpty()) return; const d = dims(b), named = !!nm && nm !== '?';
    if (d.h <= WORLD.unit && d.y <= WORLD.unitH && (named || o.isMesh)) { const u = unitBox(name || `part-${units.length}`, [o], worldYaw(T, o), kindOf(name)); if (u) units.push(u); return; }
    const big = o.children.filter(k => { const bb = box3(k); return !bb.isEmpty() && dims(bb).h > .5 * d.h; }).length;
    if (o.isMesh || big >= 2) { split(name || `part-${units.length}`, o); return; }
    o.children.forEach((k, i) => visit(k, name, i)); }
  visit(scene, '');
  // the stalk's own leaves (one instanced mesh): one box per instance
  const SL = ctx.L?.stalk?.leaves; if (SL?.isInstancedMesh && shown(SL)) { SL.geometry.computeBoundingBox(); const gb = SL.geometry.boundingBox, M = new T.Matrix4(), IM = new T.Matrix4(); SL.updateWorldMatrix(true, false);
    for (let k = 0; k < SL.count; k++) { SL.getMatrixAt(k, IM); M.multiplyMatrices(SL.matrixWorld, IM); const xa = new T.Vector3(1, 0, 0).transformDirection(M), yaw = Math.atan2(-xa.z, xa.x), c = Math.cos(yaw), s = Math.sin(yaw), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const x of [gb.min.x, gb.max.x]) for (const y of [gb.min.y, gb.max.y]) for (const z of [gb.min.z, gb.max.z]) { const v = new T.Vector3(x, y, z).applyMatrix4(M), lx = v.x * c - v.z * s, lz = v.x * s + v.z * c;
        lo[0] = Math.min(lo[0], lx); hi[0] = Math.max(hi[0], lx); lo[1] = Math.min(lo[1], v.y); hi[1] = Math.max(hi[1], v.y); lo[2] = Math.min(lo[2], lz); hi[2] = Math.max(hi[2], lz); }
      const cl = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]; leaves.push({name: 'stalkleaf@' + k, kind: 'leaf', c: [cl[0] * c + cl[2] * s, cl[1], -cl[0] * s + cl[2] * c], s: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], yaw: yaw / D, colour: hex(matColour(SL)), objs: [SL], inst: k}); } }
  const seen = new Map(); for (const u of [...units, ...leaves]) { const k = seen.get(u.name) ?? 0; seen.set(u.name, k + 1); if (k) u.name = `${u.name}~${k + 1}`; }   // unique names (set:<name> expects)
  return (ctx.__reg = {units, leaves, decks, walk, notes}); }
// ---- the stalk table of one scene (board studs): rows every dy of the outer radius per azimuth bin (stems included) round the board origin ----
function stalkTable(ctx, A, yr) { const {T, L} = ctx, n = WORLD.nAz, dy = WORLD.dy, rows = new Map(), meshes = []; L?.stalk?.stalk?.traverse(m => { if (m.isMesh && shown(m)) meshes.push(m); });
  for (const m of meshes) eachVertex(T, m, v => { const b = fromEngine(A, [v.x, v.y, v.z]); if (b[1] < yr[0] - dy / 2 || b[1] > yr[1] + dy / 2) return; const k = Math.round(b[1] / dy), r = Math.hypot(b[0], b[2]);
    let row = rows.get(k); if (!row) rows.set(k, row = {out: new Array(n).fill(null), sx: 0, sz: 0, sn: 0}); let az = Math.atan2(b[0], b[2]) / D; az = (az + 360) % 360; const i = Math.round(az / (360 / n)) % n;
    if (row.out[i] == null || r > row.out[i]) row.out[i] = r; row.sx += b[0]; row.sz += b[2]; row.sn++; });
  const ks = [...rows.keys()].sort((a, b) => a - b), out = [];
  for (let k = ks[0]; ks.length && k <= ks.at(-1); k++) { const row = rows.get(k); if (!row) { out.push({y: k * dy, out: new Array(n).fill(null)}); continue; }
    for (let i = 0; i < n; i++) if (row.out[i] == null) { for (let d = 1; d < n / 2; d++) { const a = row.out[(i + d) % n], b = row.out[(i - d + n) % n]; if (a != null || b != null) { row.out[i] = a != null && b != null ? (a + b) / 2 : a ?? b; break; } } }
    const srt = row.out.filter(v => v != null).sort((a, b) => a - b); out.push({y: k * dy, r: srt.length ? r1(srt[Math.floor(srt.length / 2)]) : null, c: [r1(row.sx / row.sn), r1(row.sz / row.sn)], out: row.out.map(v => v == null ? null : r1(v))}); }
  return {dy, az: [...Array(n)].map((_, i) => i * 360 / n), note: 'out[i] = outer radius (studs from the board origin axis) of the bark + stems at board azimuth az[i] (az = atan2(x, z), 0 = +z, 90 = +x); r = the median (trunk) radius; c = the vertex centre of the row', rows: out}; }
// ---- decks + cloud layers of a scene ----
function deckOf(ctx, A, o) { const {T} = ctx, pts = []; o.traverse(m => { if (m.isMesh && shown(m) && !m.isInstancedMesh) eachVertex(T, m, v => pts.push(fromEngine(A, [v.x, v.y, v.z])), 3); }); if (!pts.length) return null;
  const ys = pts.map(p => p[1]).sort((a, b) => a - b), top = ys[Math.floor(ys.length * .97)], bottom = ys[0], up = pts.filter(p => p[1] > top - 3), cx = up.reduce((s, p) => s + p[0], 0) / up.length, cz = up.reduce((s, p) => s + p[2], 0) / up.length, N = WORLD.outline, rad = new Array(N).fill(0);
  for (const p of up) { const a = ((Math.atan2(p[0] - cx, p[2] - cz) / D + 360) % 360), i = Math.round(a / (360 / N)) % N; rad[i] = Math.max(rad[i], Math.hypot(p[0] - cx, p[2] - cz)); }
  for (let i = 0; i < N; i++) if (!rad[i]) rad[i] = (rad[(i + 1) % N] + rad[(i + N - 1) % N]) / 2;
  let outline = rad.map((r, i) => [r1(cx + r * Math.sin(i * 360 / N * D)), r1(cz + r * Math.cos(i * 360 / N * D))]), how = 'vertices (the upper surface)';
  const pad = o.userData?.pad, TD = ctx.TD; if (pad && TD?.walkable && o.parent) { const g = o.parent, w = []; g.updateMatrixWorld(true);
    for (let i = 0; i < N; i++) { const a = i * 2 * Math.PI / N; let lo = 0, hi = 2 * (pad.r ?? 300); for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (TD.walkable(pad, pad.c[0] + Math.cos(a) * m, pad.c[1] + Math.sin(a) * m)) lo = m; else hi = m; }
      const u = pad.c[0] + Math.cos(a) * lo, v = pad.c[1] + Math.sin(a) * lo, y = TD.standH ? TD.standH(pad, u, v) : 0, wp = new T.Vector3(u, y, v).applyMatrix4(g.matrixWorld); w.push(fromEngine(A, wp.toArray())); }
    outline = w.map(p => [r1(p[0]), r1(p[2])]); how = 'the walkable rim (parts/tierdeck.js walkable, the feet gate)'; }
  return {name: o.name, top: r1(top), bottom: r1(bottom), outline, how}; }
function cloudLayers(ctx, A) { const {T, L} = ctx, out = []; for (const tg of L?.stalk?.tiers ?? []) { const b = new T.Box3(); let n = 0; tg.traverse(m => { if (m.isMesh && (DECK.test(m.name) || CLOUDY.test(m.name) || DECK.test(m.parent?.name ?? ''))) { b.expandByObject(m); n++; } });
  if (!n || b.isEmpty()) continue; out.push({name: tg.name, bottom: r1(b.min.y - A.o[1]), top: r1(b.max.y - A.o[1])}); } return out; }
// ---- the giant: root + the part boxes in the current pose (engine), by the dominant bone of each skinned vertex ----
const PART = n => /^(neck03|head|jaw|special|oris|tongue|levator|eye|orbicularis|temporalis|oculi|risorius)/.test(n) ? 'head' : /^(wrist|finger|metacarpal)/.test(n) ? 'hand' + n.slice(-1) : /^(upperarm|lowerarm|shoulder)/.test(n) ? 'arm' + n.slice(-1) : null;
export function giantParts(ctx) { const {T} = ctx, G = ctx.L?.giant; if (!G?.group) return null; G.group.updateMatrixWorld(true); const acc = {}, add = (k, v) => { const b = acc[k] ??= new T.Box3(); b.expandByPoint(v); };
  G.group.traverse(m => { if (!m.isSkinnedMesh || !shown(m) || /probe|fog/i.test(m.name)) return; const beard = /beard|moustache/.test(m.name), headM = /eyes|eyebrows|eyelashes|scalp/.test(m.name), sw = m.geometry.attributes.skinWeight, si = m.geometry.attributes.skinIndex, bones = m.skeleton.bones, st = m.geometry.attributes.position.count > 6000 ? 3 : 1;
    eachVertex(T, m, (v, k, i) => { if (beard) return add('beard', v); if (headM) return add('head', v); let bi = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (w > bw) { bw = w; bi = si.getComponent(i, j); } } const p = PART(bones[bi]?.name ?? ''); if (p) add(p, v); }, st); });
  const out = {}; for (const [k, b] of Object.entries(acc)) if (!b.isEmpty()) { const c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()); out[k] = {c: c.toArray(), s: s.toArray(), yaw: 0}; } return out; }
function giantExport(ctx, A) { const {T, L} = ctx, G = L?.giant; if (!G?.group) return null; const toB = b => ({c: fromEngine(A, b.c).map(r1), s: b.s.map(r1), yaw: r1(yawBoard(A, b.yaw))}), q = G.group.getWorldQuaternion(new T.Quaternion()), f = new T.Vector3(0, 0, 1).applyQuaternion(q);
  const root = {pos: fromEngine(A, G.group.getWorldPosition(new T.Vector3()).toArray()).map(r1), yaw: r1(yawBoard(A, Math.atan2(f.x, f.z) / D)), scale: r2(G.group.getWorldScale(new T.Vector3()).x), height: r1(G.height ?? 0)}, poses = {};
  for (const [k, name] of [['hug', 'hugLow'], ['wave', 'waveLow']]) { try { L.giantStage?.(name); } catch (e) { ctx.errors?.push(`world: giant pose ${name}: ${e.message}`); } const P = giantParts(ctx); if (P) poses[k] = Object.fromEntries(Object.entries(P).map(([n, b]) => [n, toB(b)])); }
  try { L.giantStage?.('hugLow'); } catch {} return {root, poses, note: 'axis-aligned (engine) boxes of the giant parts by dominant skin bone; head includes the eyes + scalp hair, beard = beard + moustache cards'}; }
// ---- merged blocks (board studs, axis-aligned): units grouped per model (the name before the first '/', '#' or '.') on a board grid of `cell` studs; a flat plate
// (under 2 studs tall, wider than two cells) stays as it is. Colour = the volume-weighted mean. ----
function mergeBlocks(list, cell) { const groups = new Map(), out = [], hexIn = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  for (const b of list) { if (b.s[1] < 2 && Math.max(b.s[0], b.s[2]) > 2 * cell) { out.push(b); continue; } const model = b.name.split(/[/#]/)[0], k = `${model}|${Math.floor(b.c[0] / cell)}|${Math.floor(b.c[2] / cell)}`; let g = groups.get(k); if (!g) groups.set(k, g = {model, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], col: [0, 0, 0], w: 0, n: 0, kind: b.kind});
    const a = (b.yaw ?? 0) * D, c = Math.cos(a), sn = Math.sin(a), h = b.s.map(v => v / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const lx = sx * h[0], lz = sz * h[2], x = b.c[0] + lx * c + lz * sn, z = b.c[2] - lx * sn + lz * c; g.lo[0] = Math.min(g.lo[0], x); g.hi[0] = Math.max(g.hi[0], x); g.lo[2] = Math.min(g.lo[2], z); g.hi[2] = Math.max(g.hi[2], z); }
    g.lo[1] = Math.min(g.lo[1], b.c[1] - h[1]); g.hi[1] = Math.max(g.hi[1], b.c[1] + h[1]); const w = Math.max(1e-3, b.s[0] * b.s[1] * b.s[2]), cc = b.colour ? hexIn(b.colour) : [.5, .5, .5]; for (let i = 0; i < 3; i++) g.col[i] += cc[i] * w; g.w += w; g.n++; }
  let k = 0; for (const g of groups.values()) out.push({name: `${g.model}@block${++k}`, kind: g.kind === 'set' ? 'building' : g.kind, c: [0, 1, 2].map(i => r1((g.lo[i] + g.hi[i]) / 2)), s: [0, 1, 2].map(i => r1(g.hi[i] - g.lo[i])), yaw: 0, colour: hex(g.col.map(v => v / g.w)), merged: g.n, cell});
  return out; }
// ---- the Last Floor walk surface: the soft top cloud the hero stands on (board y 0 = the page's hero mark: cloud top, feet + .3): the outline = the outer reach of the
// last tier's cloud puffs per azimuth, `inner` = the bark + stems at y 0 (the stalk table), `cloudTop` = the measured puff tops (97th pct) for reference ----
function lfTop(ctx, A, stalk) { const {T, L} = ctx, tg = (L?.stalk?.tiers ?? []).find(g => g.name === 'tier-last') ?? L?.stalk?.tiers?.at(-1); if (!tg) return null; const pts = [], M = new T.Matrix4(), IM = new T.Matrix4(), v = new T.Vector3(), sc = new T.Vector3(), q = new T.Quaternion();
  tg.updateMatrixWorld(true); tg.traverse(m => { if (!m.isMesh) return; if (m.isInstancedMesh) { for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, IM); M.multiplyMatrices(m.matrixWorld, IM); M.decompose(v, q, sc); if (!(sc.x > 1e-6)) continue; m.geometry.computeBoundingSphere(); const R = (m.geometry.boundingSphere?.radius ?? 1) * Math.max(sc.x, sc.z);
      const b = fromEngine(A, v.toArray()); pts.push({x: b[0], y: b[1], z: b[2], R, top: b[1] + (m.geometry.boundingSphere?.radius ?? 1) * sc.y}); } }
    else eachVertex(T, m, w => { const b = fromEngine(A, [w.x, w.y, w.z]); pts.push({x: b[0], y: b[1], z: b[2], R: 0, top: b[1]}); }, 7); });
  const up = pts.filter(p => p.top > -60 && p.y < 40); if (!up.length) return null; const N = WORLD.outline, rad = new Array(N).fill(0);
  for (const p of up) { const d = Math.hypot(p.x, p.z), a = ((Math.atan2(p.x, p.z) / D + 360) % 360), i = Math.round(a / (360 / N)) % N; rad[i] = Math.max(rad[i], d + p.R * .7); }
  for (let i = 0; i < N; i++) if (!rad[i]) rad[i] = (rad[(i + 1) % N] + rad[(i + N - 1) % N]) / 2;
  const row = stalk.rows.reduce((b, r) => Math.abs(r.y) < Math.abs(b.y) ? r : b, stalk.rows[0]), tops = up.map(p => p.top).sort((a, b) => a - b);
  return {name: 'lastfloor-top', top: 0, bottom: r1(Math.min(...up.map(p => p.y))), cloudTop: r1(tops[Math.floor(tops.length * .97)]), outline: rad.map((r, i) => [r1(r * Math.sin(i * 360 / N * D)), r1(r * Math.cos(i * 360 / N * D))]),
    inner: row?.out ?? null, innerAz: stalk.az, how: 'the walk surface of the Last Floor: board y 0 = the page\'s hero mark (the soft top cloud, feet + .3); outline = the outer reach of the tier-last cloud puffs per azimuth; inner = the bark + stems (stalk row nearest y 0); walk between inner and outline'}; }
// ---- one scene ----
export function exportScene(ctx, sc, A) { const kind = sc.startsWith('TI-') ? 'TI' : sc, R = WORLD.range[kind], reg = registry(ctx), toB = u => { const c = fromEngine(A, u.c); return {name: u.name, kind: u.kind, c: c.map(r1), s: u.s.map(r1), yaw: r1(yawBoard(A, u.yaw)), colour: u.colour}; };
  const inR = b => b.c[1] >= R.y[0] && b.c[1] <= R.y[1] && Math.hypot(b.c[0], b.c[2]) <= R.d;
  const vol = b => b.s[0] * b.s[1] * b.s[2], F = WORLD.focus[kind]; let boxes = reg.units.map(toB).filter(inR), dropped, focusStats = null; const all = boxes.length;
  if (F) { const isIn = b => Math.hypot(b.c[0] - F.c[0], b.c[2] - F.c[1]) <= F.r, town = b => WORLD.town.test(b.name), near = boxes.filter(b => isIn(b) && !town(b)).sort((a, b) => vol(b) - vol(a)), rest = boxes.filter(b => !(isIn(b) && !town(b)));
    const keepN = near.slice(0, WORLD.maxBoxes), room = WORLD.maxBoxes - keepN.length; let cell = WORLD.mergeCell, merged = mergeBlocks(rest, cell); while (merged.length > room && cell < 400) { cell *= 2; merged = mergeBlocks(rest, cell); }
    merged.sort((a, b) => vol(b) - vol(a)); dropped = [...near.slice(WORLD.maxBoxes), ...merged.slice(room)]; boxes = [...keepN, ...merged.slice(0, Math.max(0, room))];
    focusStats = {centre: F.c, r: F.r, placeBoxes: keepN.length, placeKinds: Object.fromEntries([...new Set(keepN.map(b => b.kind))].map(k => [k, keepN.filter(b => b.kind === k).length])), townParts: rest.length, townBlocks: Math.min(merged.length, Math.max(0, room)), mergeCell: cell}; }
  else { boxes.sort((a, b) => vol(b) - vol(a)); dropped = boxes.slice(WORLD.maxBoxes); boxes = boxes.slice(0, WORLD.maxBoxes); }
  const leaves = reg.leaves.map(toB).filter(inR), decks = reg.decks.map(o => deckOf(ctx, A, o)).filter(d => d && d.top >= R.y[0] - 40 && d.bottom <= R.y[1] + 40 && d.outline.some(p => Math.hypot(...p) <= R.d + 400));
  const stalk = stalkTable(ctx, A, WORLD.stalkY[kind]), walk = [...decks.map(d => ({kind: 'deck', name: d.name, y: d.top, outline: d.outline})), ...leaves.map(l => ({kind: 'leaf', name: l.name, y: r1(l.c[1] + l.s[1] / 2), box: {c: l.c, s: l.s, yaw: l.yaw}}))];
  for (const w of reg.walk) { const d = deckOf(ctx, A, w.obj); if (d) walk.push({kind: 'square', name: 'square', y: d.top, outline: d.outline}); }
  if (kind === 'LF') { const top = lfTop(ctx, A, stalk); if (top) { decks.push(top); walk.unshift({kind: 'deck', name: top.name, y: top.top, outline: top.outline, inner: top.inner}); } }
  const out = {anchor: {o: A.o.map(r2), az: r2(A.az)}, ...(focusStats ? {focus: focusStats} : {}), stalk, decks, clouds: cloudLayers(ctx, A).filter(c => c.top >= R.y[0] - 60 && c.bottom <= R.y[1] + 60), boxes, boxStats: {inRange: all, kept: boxes.length, dropped: dropped.length, droppedSmallest: dropped.slice(-5).map(b => b.name)},
    leaves, walk, climb: {offset: 1.2, rule: 'a climber stands at barkAt(stalk, y, az) + 1.2 (engine/lflayout.js barkAt)', rows: stalk.rows.map(r => ({y: r.y, out: r.out.map(v => v == null ? null : r1(v + 1.2))}))}};
  if (kind === 'LF') out.giant = giantExport(ctx, A); return out; }
// ---- ID-buffer measure: per target, its own pixels (alone) and its visible pixels (everything else black, depth tested) at w x h ----
export function idMeasure(ctx, targets, w = 135, h = 240) { const {T, renderer, scene, camera} = ctx, rt = new T.WebGLRenderTarget(w, h, {depthBuffer: true}), px = new Uint8Array(w * h * 4), out = {};
  const BLACK = new T.MeshBasicMaterial({color: 0x000000, fog: false, toneMapped: false}), WHITE = new T.MeshBasicMaterial({color: 0xffffff, fog: false, toneMapped: false, side: T.DoubleSide}), saved = new Map(), vis = new Map(), meshes = [];
  scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { meshes.push(o); saved.set(o, o.material); vis.set(o, o.visible); } });
  const was = o => { if (!vis.get(o)) return false; for (let x = o.parent; x; x = x.parent) if (!x.visible) return false; return true; };
  const solid = o => o.isMesh && was(o) && !CLOUDY.test(o.name) && !([].concat(o.material)[0]?.transparent && ([].concat(o.material)[0]?.opacity ?? 1) < .5);
  const keepAlpha = (o, base) => { const s = [].concat(saved.get(o))[0]; if (s?.alphaTest > 0 && s.map) { const m = base.clone(); m.map = s.map; m.alphaTest = s.alphaTest; return m; } return base; };
  const bg = scene.background, fog = scene.fog, ar = camera.aspect, lce = renderer.localClippingEnabled; scene.background = null; scene.fog = null; camera.aspect = w / h; camera.updateProjectionMatrix();
  const count = () => { renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null);
    let n = 0, x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4] > 127) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; const yy = h - 1 - y; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    return {n, box: n ? [x0 / w, y0 / h, (x1 + 1 - x0) / w, (y1 + 1 - y0) / h] : null}; };
  try { for (const [id, t] of Object.entries(targets)) { const own = new Set(), excl = new Set(); for (const o of t.objects ?? []) o.traverse(m => { if (m.isMesh && was(m)) own.add(m); }); for (const o of t.exclude ?? []) o.traverse(m => excl.add(m));
      const prox = (t.proxies ?? []).map(b => { const m = new T.Mesh(new T.BoxGeometry(...b.s), WHITE); m.position.set(...b.c); m.rotation.y = (b.yaw ?? 0) * D; m.name = 'lfw-proxy'; scene.add(m); m.updateMatrixWorld(true); own.add(m); return m; });
      const WH = t.clipY ? Object.assign(WHITE.clone(), {clippingPlanes: [new T.Plane(new T.Vector3(0, 1, 0), -t.clipY[0]), new T.Plane(new T.Vector3(0, -1, 0), t.clipY[1])]}) : WHITE; renderer.localClippingEnabled = !!t.clipY;
      const tint = []; if (t.untinted) for (const o of own) if (o.isInstancedMesh && o.instanceColor) { tint.push([o, o.instanceColor]); o.instanceColor = null; }   // REEL v2B (opt-in target flag): dressed extras are instanced; three multiplies the instance colour into WHITE, so dark trousers fell under the 127 threshold (the box stopped at the waist)
      for (const o of meshes) { const on = own.has(o); o.material = on ? keepAlpha(o, WH) : keepAlpha(o, BLACK); o.visible = on ? true : solid(o) && !excl.has(o); }
      const A = count(); for (const o of meshes) o.visible = own.has(o); for (const m of prox) m.visible = true; const B = count();
      for (const m of prox) { scene.remove(m); m.geometry.dispose(); } for (const [o, c] of tint) o.instanceColor = c;
      out[id] = {box: B.box, px: B.n, visible: B.n ? +(A.n / B.n).toFixed(3) : 0}; } }
  finally { renderer.localClippingEnabled = lce; for (const o of meshes) { o.material = saved.get(o); o.visible = vis.get(o); } scene.background = bg; scene.fog = fog; camera.aspect = ar; camera.updateProjectionMatrix(); rt.dispose(); }
  return out; }
// ---- cloud clear: the cloud pieces inside the capsule (radius r round the lens -> look segment) hidden for the cut; returns undo + a log line ----
export function cloudClear(ctx, cam, r = 40) { const {T, scene} = ctx, undo = [], hidden = [], inst = []; const near = p => segDist(p, cam.pos, cam.look) < r, M = new T.Matrix4(), IM = new T.Matrix4(), Z = new T.Matrix4().makeScale(0, 0, 0), v = new T.Vector3();
  scene.traverse(o => { if (!o.isMesh || !shown(o)) return; const cloudy = CLOUDY.test(o.name) || /^deckpad|^cloud/.test(o.name); if (!cloudy) return;
    if (o.isInstancedMesh) { let n = 0; o.updateWorldMatrix(true, false); for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, IM); M.multiplyMatrices(o.matrixWorld, IM); v.setFromMatrixPosition(M); if (near(v.toArray())) { const keep = IM.clone(); o.setMatrixAt(k, Z); undo.push(() => o.setMatrixAt(k, keep)); n++; } }
      if (n) { o.instanceMatrix.needsUpdate = true; undo.push(() => { o.instanceMatrix.needsUpdate = true; }); inst.push(`${o.name} ${n}`); } return; }
    const b = new T.Box3().setFromObject(o); if (b.isEmpty()) return; const cp = new T.Vector3(...cam.pos), inside = b.containsPoint(cp), cl = b.clampPoint(cp, new T.Vector3());
    if (inside || (CLOUDY.test(o.name) && cl.distanceTo(cp) < r * .25)) { const was = o.visible; o.visible = false; undo.push(() => { o.visible = was; }); hidden.push(o.name || '?'); } });
  return {undo: () => { for (const f of undo.reverse()) f(); }, log: `cloud clear r ${r}: ${inst.length ? 'instances hidden ' + inst.join(', ') : 'no instanced cloud in range'}${hidden.length ? '; meshes hidden (lens inside) ' + [...new Set(hidden)].join(', ') : ''}`}; }
