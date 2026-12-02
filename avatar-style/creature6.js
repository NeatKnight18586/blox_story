// avatar-style/creature6.js — builds a CREATURE6 body (engine/creature6.js) from cast data (opt-in: cast/*.json `bodyKind: "creature6"`).
// Joint groups keep the R6 names (head, left/rightShoulder, left/rightHip) + creature joints (left/rightElbow, left/rightKnee, antlers);
// every part is a child of its joint (it only ever rotates about that joint). Parts from data: {joint, mesh: box|cyl|cone|plane|card|ext|blk|loft,
// size, offset, rot°, material, seed} and seeded generators {gen: barkPlates | limb | fingers | facePlate | antler | mossStrands | fur}.
// Materials: kind 'hero3' = engine/hero3.js heroMaterial (bark: vertex-colour cracks + moss mask, wet in rain), 'drift' (bleached
// driftwood, vertex-colour grain + dark sockets), 'card' (alpha moss strands), 'std'. Eyes: HDR glow + halo parented to the head joint,
// coloured per frame by engine/creature6.js eyeState (red ↔ gold); `setUnlit(true)` = body black, eyes only.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {heroMaterial} from '../engine/hero3.js';
import {creatureLayout, SIDES} from '../engine/creature6.js';
import {loftGeometry, vnoise} from './loft.js';

const D2R = Math.PI / 180;
const rng = seed => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const col = h => new T.Color(h);
const paint = (g, fn) => { const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), v = new T.Vector3(), w = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (n) w.fromBufferAttribute(n, i); const k = fn(v, w, i); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
const plain = (g, keep = ['position', 'normal', 'color']) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!keep.includes(k)) o.deleteAttribute(k); o.clearGroups(); return o; };
const xf = (g, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot.map(v => v * D2R))), new T.Vector3(...scl)));
const merge = (list, keep) => mergeGeometries(list.map(g => plain(g, keep)), false);

// ---- materials -----------------------------------------------------------------------------------------------------------------
const strandTex = {};
function strandTexture(kind = 'moss') {   // E2-A1f: + 'fur' (dense neutral-grey hair strands, tinted by the material colour)
  if (strandTex[kind] || typeof document === 'undefined') return strandTex[kind] ?? null; const fur = kind === 'fur', c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), r = rng(fur ? 11 : 7);
  for (let s = 0; s < (fur ? 34 : 11); s++) { const x0 = 3 + r() * 58, L = (fur ? 150 : 120) + r() * (fur ? 106 : 130), w = fur ? 1.5 + r() * 2.5 : 2 + r() * 3.5; g.beginPath(); g.moveTo(x0, 0);
    for (let y = 0; y <= L; y += 8) g.lineTo(x0 + Math.sin(y * .05 + s) * (fur ? 2.5 : 4) + (y / L) * (r() - .5) * 6, y);
    const k = 150 + r() * 105 | 0; g.strokeStyle = fur ? `rgba(${k},${k},${k},1)` : `rgba(${150 + r() * 60 | 0},${185 + r() * 50 | 0},${95 + r() * 40 | 0},1)`; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); }
  g.globalCompositeOperation = 'destination-in'; const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.75, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return (strandTex[kind] = t);
}
function makeMaterial(name, m, tex) {
  let out;
  if (m.kind === 'hero3') out = heroMaterial(null, {tex, wet: m.wet ?? .45, moss: 1});
  else if (m.kind === 'drift') out = new T.MeshStandardMaterial({color: '#ffffff', vertexColors: true, roughness: .84, metalness: 0, envMapIntensity: .5});
  else if (m.kind === 'card') out = new T.MeshStandardMaterial({color: m.color, map: strandTexture(m.strands ?? 'moss'), alphaTest: m.alphaTest ?? .42, side: T.DoubleSide, roughness: 1, metalness: 0});
  else if (m.kind === 'organic') out = organicMaterial(m, tex);   // E2-A1f: loft parts (vertex colour = tint × AO), CC0 farm map else procedural
  else out = new T.MeshStandardMaterial({color: m.color, roughness: m.roughness ?? .9, metalness: 0, flatShading: !!m.flat});
  out.name = 'hero3:creature6-' + name; out.userData = {...out.userData, hero: true, creature6: true}; return out;
}

// E2-A1f organic material: `pattern` 'bone' (pores, fine lines, mottling) | 'bark' (vertical weathered streaks); a CC0 farm slot
// (`cc0: [slot, …]`, world tex {map, normalMap, roughnessMap}) replaces the procedural map when cached; `repeat` [u, v] on the loft uv
const orgTex = {};
function organicTexture(kind) {
  if (orgTex[kind] || typeof document === 'undefined') return orgTex[kind] ?? null; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * 8, v = y / N * 8; let k;
    if (kind === 'bark') k = .78 + .16 * vnoise(u * 3, v * .4, 0, 5) + .1 * vnoise(u * 9, v * 1.2, 1, 6) - .22 * Math.max(0, vnoise(u * 5, v * .6, 2, 7) - .45) * 3;
    else k = .9 + .06 * vnoise(u, v, 0, 2) + .05 * vnoise(u * 4, v * 4, 1, 3) + .03 * vnoise(u * 11, v * 11, 5, 9) - .16 * Math.max(0, vnoise(u * 22, v * 22, 2, 4) - .6) * 4;   // mottling + fine pores (cracks are geometry)
    const i = (y * N + x) * 4, b = Math.max(0, Math.min(255, k * 255)); im.data[i] = b; im.data[i + 1] = b; im.data[i + 2] = b; im.data[i + 3] = 255; }   // tileable enough at this scale (the loft uv wraps once around)
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return (orgTex[kind] = t);
}
function organicMaterial(m, tex) {
  const slot = (m.cc0 ?? []).map(k => tex?.[k]).find(x => x?.map), rep = m.repeat ?? [2, 3];
  const map = slot ? slot.map.clone() : organicTexture(m.pattern ?? 'bone'), bump = slot ? null : map;
  for (const t of [map, slot?.normalMap ? slot.normalMap.clone() : null]) if (t) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); t.needsUpdate = true; }
  const o = new T.MeshStandardMaterial({color: '#ffffff', vertexColors: true, roughness: m.roughness ?? .8, metalness: 0, map, bumpMap: bump, bumpScale: m.bump ?? 1.2, envMapIntensity: m.env ?? .7});
  if (slot?.normalMap) { o.normalMap = slot.normalMap.clone(); o.normalMap.wrapS = o.normalMap.wrapT = T.RepeatWrapping; o.normalMap.repeat.set(...rep); o.normalScale.set(.6, .6); }
  if (slot) o.color.set(m.tint ?? '#ffffff'); o.userData.organic = slot ? 'cc0' : 'procedural'; return o;
}

// ---- generators (geometry in the joint's frame, vertex-coloured) -------------------------------------------------------------------
const FACES = {front: [[1, 0, 0], [0, 1, 0], [0, 0, 1], 0, 1, 2], back: [[-1, 0, 0], [0, 1, 0], [0, 0, -1], 0, 1, 2], left: [[0, 0, 1], [0, 1, 0], [-1, 0, 0], 2, 1, 0], right: [[0, 0, -1], [0, 1, 0], [1, 0, 0], 2, 1, 0],
  top: [[1, 0, 0], [0, 0, -1], [0, 1, 0], 0, 2, 1], bottom: [[1, 0, 0], [0, 0, 1], [0, -1, 0], 0, 2, 1]};
function barkPlates(p, M) {
  const r = rng(p.seed ?? 1), S = p.box.size, base = col(M.color), crack = col(M.crack), moss = col(M.moss), list = [];
  for (const face of p.faces) { const [u, v, n, iu, iv, in_] = FACES[face], W = S[iu], H = S[iv], d = S[in_] / 2, rows = face === 'top' || face === 'bottom' ? 2 : p.rows, cols = face === 'left' || face === 'right' ? Math.max(1, p.cols - 1) : p.cols;
    for (let ri = 0; ri < rows; ri++) for (let ci = 0; ci < cols; ci++) {
      const cw = W / cols, ch = H / rows, pw = cw * (1.0 + .25 * r()), ph = ch * (1.25 + .4 * r()), np = 6 + (r() * 3 | 0), pts = [];
      for (let k = 0; k < np; k++) { const a = k / np * Math.PI * 2 + r() * .35, c = Math.cos(a), sn = Math.sin(a), sq = 1 / Math.max(Math.abs(c), Math.abs(sn)) * .9;   // squarish, jagged slab
        pts.push(new T.Vector2(c * sq * pw / 2 * (.78 + .22 * r()), sn * sq * ph / 2 * (.8 + .2 * r()))); }
      const dep = .05 + .05 * r(), g = new T.ExtrudeGeometry(new T.Shape(pts), {depth: dep, bevelEnabled: true, bevelThickness: .015, bevelSize: .02, bevelSegments: 1, steps: 1});
      const jit = .82 + .32 * r(), mossy = (face === 'top' || ri === rows - 1) && r() < (M.mossK ?? .3), cracked = r() < .55, cu = (r() - .5) * pw * .6;
      paint(g, (q, nn) => { const side = Math.abs(nn.z) < .55; let c = side ? crack.clone() : base.clone().multiplyScalar(jit * (.88 + .24 * Math.abs(Math.sin(q.x * 9 + q.y * 3))));
        if (!side && cracked && Math.abs(q.x - cu) < .035) c = crack.clone();   // a split down the plate
        if (!side && mossy && q.y > ph * .22 && nn.z > 0) c = moss.clone().multiplyScalar(.75 + .3 * r()); return c; });
      const cu0 = (ci + .5) / cols * W - W / 2 + (r() - .5) * cw * .25, cv0 = (ri + .5) / rows * H - H / 2 + (r() - .5) * ch * .2, out = d - .015 + ri * .014 + r() * .012;
      const m = new T.Matrix4().makeBasis(new T.Vector3(...u), new T.Vector3(...v), new T.Vector3(...n)), tilt = new T.Matrix4().makeRotationFromEuler(new T.Euler(-(.1 + .12 * r()), (r() - .5) * .12, (r() - .5) * .16));
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(m, tilt)); const c3 = new T.Vector3(...u).multiplyScalar(cu0).add(new T.Vector3(...v).multiplyScalar(cv0)).add(new T.Vector3(...n).multiplyScalar(out)); g.translate(c3.x, c3.y, c3.z); list.push(g); } }
  return xf(merge(list), p.box.c, p.box.rot ?? [0, 0, 0]);
}
function limb(p, M) {
  const r = rng(p.seed ?? 1), R0 = p.t / 2, R1 = R0 * (p.taper ?? .8), g = new T.CylinderGeometry(R0, R1, p.length, 11, Math.max(7, Math.round(p.length * 2.2)), !!p.open).translate(0, -p.length / 2, 0), pos = g.attributes.position, base = col(M.color), crack = col(M.crack), moss = col(M.moss ?? M.color);
  const ph = [r() * 6, r() * 6, r() * 6], grooves = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x), rr = Math.hypot(x, z); if (rr < 1e-4) continue;
    const rid = Math.pow(Math.abs(Math.sin(a * 3.5 + ph[0] + y * .35)), .6), knot = .06 * Math.sin(y * 2.1 + ph[1]) * Math.cos(a * 2 + ph[2]), k = 1 + .16 * rid - .1 + knot; grooves[i] = rid;
    pos.setXYZ(i, x * k, y, z * k); }
  g.computeVertexNormals(); paint(g, (q, n, i) => grooves[i] < .28 ? (Math.sin(q.y * 1.7 + ph[1]) > .35 && p.mossK !== 0 ? moss.clone().multiplyScalar(.7 + .3 * r()) : crack.clone()) : base.clone().multiplyScalar(.85 + .3 * grooves[i]));   // moss in the hollows
  if (p.dir === 1) g.rotateX(Math.PI);   // grows up (+y) from its joint (the neck)
  const list = [g];
  if (p.cap) list.push(paint(new T.IcosahedronGeometry(R0 * 1.18, 1), () => base.clone().multiplyScalar(.95)));   // shoulder / hip cap over the hinge
  if (p.knuckle) list.push(paint(new T.IcosahedronGeometry(R0 * 1.12, 1), () => base.clone().multiplyScalar(.9)));   // elbow / knee knot
  return merge(list);
}
function fingers(p, M) {
  const r = rng(p.seed ?? 1), base = col(M.color), crack = col(M.crack), list = [], segL = [.4, .33, .27];
  list.push(paint(new T.IcosahedronGeometry(p.t * 2.3, 1).scale(1.1, .8, .9).translate(...p.at), () => base.clone().multiplyScalar(.9)));   // the wrist knot
  for (let k = 0; k < p.n; k++) {
    const u = k / (p.n - 1) - .5, m = new T.Matrix4().makeTranslation(p.at[0] + u * p.spread * 1.2, p.at[1] - .06, p.at[2] + (Math.abs(u) - .25) * .12);
    m.multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(-(p.curl * .5 + r() * 6) * D2R, (r() - .5) * .2, u * .55)));   // splay outward, a little forward
    let rad = p.t * (1.05 - .1 * Math.abs(u));
    for (let s = 0; s < 3; s++) { const L = p.length * segL[s] * (.9 + .2 * r()), g = new T.CylinderGeometry(rad, rad * .78, L, 6, 1, false).translate(0, -L / 2, 0);
      paint(g, (q, n) => (Math.abs(Math.sin(Math.atan2(n.z, n.x) * 2 + s)) < .25 ? crack : base).clone()); g.applyMatrix4(m); list.push(g);
      list.push(paint(new T.IcosahedronGeometry(rad * 1.3, 0), () => base.clone().multiplyScalar(.95)).applyMatrix4(m));   // the knuckle
      m.multiply(new T.Matrix4().makeTranslation(0, -L, 0)).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(-(p.curl + r() * 10) * D2R, 0, (r() - .5) * .25))); rad *= .78; }
    list.push(paint(new T.ConeGeometry(rad, rad * 3, 5).rotateX(Math.PI).translate(0, -rad * 1.5, 0), () => crack.clone().lerp(base, .5)).applyMatrix4(m));   // root tip
  }
  return merge(list);
}
// the face-plate: a long gentle shield (front grid bulged + sockets dented deep, flat back, side walls); returns {geo, eyes: [local pts]}
function facePlate(p, M) {
  const NU = 34, NV = 56, {w, h, d} = p, tp = p.taper ?? .5, S = p.sockets, r = rng(p.seed ?? 1), base = col(M.color), grain = col(M.grain), sock = col(M.socket);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hw = v => { const b = tp + (1 - tp) * sm(0, .62, v), cap = v > .7 ? Math.sqrt(Math.max(0, 1 - ((v - .7) / .3) ** 2)) : 1, bot = v < .07 ? Math.sqrt(Math.max(0, 1 - ((.07 - v) / .07) ** 2)) : 1; return w / 2 * b * Math.max(.1, Math.min(cap, bot)); };
  const sockets = [-1, 1].map(s => [s * S.x, S.y]), cracks = Array.from({length: 7}, () => [(r() - .5) * 1.6, r(), .25 + r() * .5]);
  const front = (u, v) => { const x = u * hw(v), y = (v - .5) * h; let z = d * .55 * Math.sqrt(Math.max(0, 1 - u * u)) * (.7 + .3 * v) + .05 * Math.max(0, 1 - Math.abs(u) * 3.5) * sm(.1, .5, v);
    for (const [sx, sy] of sockets) { const q = Math.hypot(x - sx, (y - sy) * .95); z -= S.depth * sm(S.r, S.r * .55, q); z += .028 * Math.exp(-(((q - S.r * 1.12) / .045) ** 2)); }
    return [x, y, z]; };
  const back = (u, v) => [u * hw(v) * .96, (v - .5) * h * .985, -d * .4];
  const P = [], C = [], idx = [], push = (p3, c) => { P.push(...p3); C.push(c.r, c.g, c.b); return P.length / 3 - 1; };
  const colorAt = (x, y, z, u, v) => { let q = Infinity; for (const [sx, sy] of sockets) q = Math.min(q, Math.hypot(x - sx, y - sy)); if (q < S.r * .82) return sock.clone().lerp(base, Math.max(0, (q / S.r - .55)) * .5);
    let c = base.clone().lerp(grain, .5 + .5 * Math.sin(u * 34 + Math.sin(v * 7 + u * 3) * 1.6) > .8 ? .55 : .12 * Math.abs(Math.sin(u * 61 + v * 4)));
    for (const [cu, cv, cl] of cracks) if (Math.abs(u - cu * .55 - (v - cv) * .08) < .018 && Math.abs(v - cv) < cl * .5) c = c.lerp(sock, .7);
    return c.multiplyScalar(.93 + .07 * (1 - Math.abs(u))); };
  const F = [], B = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = i / NU * 2 - 1, v = j / NV, f = front(u, v), b = back(u, v); F.push(push(f, colorAt(...f, u, v))); B.push(push(b, base.clone().multiplyScalar(.55))); }
  const id = (i, j) => j * (NU + 1) + i;
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), e = id(i, j + 1); idx.push(F[a], F[b], F[c], F[a], F[c], F[e], B[a], B[c], B[b], B[a], B[e], B[c]); }
  const rim = []; for (let j = 0; j <= NV; j++) rim.push(id(NU, j)); for (let i = NU - 1; i >= 0; i--) rim.push(id(i, NV)); for (let j = NV - 1; j >= 0; j--) rim.push(id(0, j)); for (let i = 1; i <= NU; i++) rim.push(id(i, 0));
  for (let k = 0; k < rim.length - 1; k++) { const a = rim[k], b = rim[k + 1]; idx.push(F[a], B[a], B[b], F[a], B[b], F[b]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Matrix4().compose(new T.Vector3(...p.at), new T.Quaternion().setFromEuler(new T.Euler(...(p.rot ?? [0, 0, 0]).map(v => v * D2R))), new T.Vector3(1, 1, 1));
  g.applyMatrix4(m); const eyes = sockets.map(([sx, sy]) => new T.Vector3(sx, sy, front(sx / Math.max(.01, hw(sy / h + .5)), sy / h + .5)[2] + (S.eyeLift ?? .14)).applyMatrix4(m));
  return {geo: g, eyes, rot: p.rot ?? [0, 0, 0]};
}
function antler(p, M, Mm, Ml) {
  const r = rng(p.seed ?? 1), s = p.side, base = col(M.color), crack = col(M.crack), moss = col(M.moss), segs = [], tufts = [], lichen = [];
  const seg = (a, b, r0, r1) => { const dir = new T.Vector3().subVectors(b, a), L = dir.length(), g = new T.CylinderGeometry(r1, r0, L, 6, 2, true).translate(0, L / 2, 0), up = dir.clone().normalize();
    const mossy = up.y > .35 && r() < .35; paint(g, (q, n) => { if (mossy && n.y > -.1 && q.y > L * .3) return moss.clone().multiplyScalar(.85 + .3 * r()); return (Math.abs(Math.sin(Math.atan2(n.z, n.x) * 3 + q.y * 4)) < .2 ? crack : base).clone().multiplyScalar(.9 + .2 * r()); });
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up)).translate(a.x, a.y, a.z); segs.push(g);
    segs.push(paint(new T.IcosahedronGeometry(r0 * 1.05, 0).translate(a.x, a.y, a.z), () => base.clone().multiplyScalar(.9)));
    if (r() < .4) { const t = r(), pt = a.clone().lerp(b, t), side = new T.Vector3(r() - .5, r() - .5, r() - .5).cross(up).normalize(), c = new T.CircleGeometry(.035 + .045 * r(), 6); c.lookAt(side); c.translate(...pt.clone().addScaledVector(side, (r0 + (r1 - r0) * t) * 1.02).toArray()); lichen.push(c); } };
  const branch = (a, dir, L, n, r0, rEnd, depth) => { let p0 = a.clone(), d = dir.clone().normalize(), rad = r0;
    for (let i = 0; i < n; i++) { const L1 = L / n * (.85 + .3 * r()); d.add(new T.Vector3(s * .05 + (r() - .5) * .22, .04 + (r() - .5) * .12, -.03 + (r() - .5) * .14)).normalize();
      const p1 = p0.clone().addScaledVector(d, L1), r1 = Math.max(rEnd, rad * (.82 - .04 * depth)); seg(p0, p1, rad, r1);
      if (depth < 2 && i >= 1 && i < n - 1 && r() < (depth === 0 ? .8 : .45)) { const td = d.clone().lerp(new T.Vector3(s * (r() < .5 ? .25 : .9), 1, (r() - .5) * .7), depth === 0 ? .6 : .45).normalize();   // tines, and twigs on the tines
        branch(p1, td, L * (depth === 0 ? .46 - .04 * i : .45) * (.8 + .4 * r()), depth === 0 ? 3 : 2, r1 * .78, rEnd * .75, depth + 1); if (depth === 0 && r() < .7) tufts.push(p1.clone()); }
      p0 = p1; rad = r1; }
    segs.push(paint(new T.ConeGeometry(rad, rad * 3, 5).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d)).translate(...p0.clone().addScaledVector(d, rad * 1.5).toArray()), () => base.clone()));
    if (depth === 0) tufts.push(p0.clone().lerp(a, .5)); };
  branch(new T.Vector3(...p.at), new T.Vector3(s * .8, 1, -.12), p.length, 7, p.r, p.r * .3, 0);
  const geo = merge(segs), box = new T.Box3().setFromBufferAttribute(geo.attributes.position), span = Math.abs(s > 0 ? box.max.x : box.min.x), k = (p.spread / span);   // the beam's outward reach = spread
  const sc = new T.Matrix4().makeScale(k, 1, 1); geo.applyMatrix4(sc);
  const tuftG = tufts.length && Mm ? merge(tufts.map((q, i) => { const g = new T.IcosahedronGeometry(.14 + .12 * r(), 1), pos = g.attributes.position; for (let j = 0; j < pos.count; j++) pos.setXYZ(j, pos.getX(j) * (1 + .3 * (r() - .5)), pos.getY(j) * .7, pos.getZ(j) * (1 + .3 * (r() - .5)));
    g.computeVertexNormals(); return g.translate(q.x * k, q.y + .05, q.z); })) : null;
  const lichG = lichen.length && Ml ? merge(lichen.map(g => g.applyMatrix4(sc))) : null;
  return {geo, tuftG, lichG};
}
// ---- E2-A1b generators -------------------------------------------------------------------------------------------------------------
// bark hull: an ellipsoid body mass with VERTICAL cracked bark ridges (deep narrow cracks, broad ridges, moss in the hollows) + optional ribs
function barkHull(p, M) {
  const r = rng(p.seed ?? 1), [W, H, Dp] = p.size, g = new T.SphereGeometry(1, p.seg?.[0] ?? 36, p.seg?.[1] ?? 26), pos = g.attributes.position, base = col(M.color), crack = col(M.crack), moss = col(M.moss), N = p.ridges ?? 22;
  const cr = new Float32Array(pos.count), ph = Array.from({length: 4}, () => r() * 6.28);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), th = Math.atan2(z, x);
    const f = th / (2 * Math.PI) * N + .35 * Math.sin(y * 3.1 + ph[0]) + .15 * Math.sin(y * 7.3 + ph[1]), fr = f - Math.floor(f), dc = Math.min(fr, 1 - fr);
    const c = Math.max(0, 1 - dc / .15), ridge = .5 + .5 * Math.sin(f * Math.PI * 2 + ph[2]) * Math.sin(y * 4 + ph[3]); cr[i] = c;
    let d = .11 * ridge - .3 * c * c; if (p.ribs) d += p.ribs * Math.pow(Math.max(0, Math.sin(y * (p.ribN ?? 5) * Math.PI)), 6) * Math.max(0, Math.abs(x) - .3);
    const k = 1 + d / (Math.min(W, Dp) / 2), tp = 1 + (p.taper ?? 0) * y; pos.setXYZ(i, x * W / 2 * k * tp, y * H / 2 * (1 + d * .3 / (H / 2)), z * Dp / 2 * k * (1 + (p.taper ?? 0) * .4 * y)); }   // taper: wider at the top (a barrel ribcage)
  g.computeVertexNormals();
  paint(g, (q, n, i) => cr[i] > .45 ? ((n.y > -.3 && Math.sin(q.y * 2.3 + q.x * 1.7 + ph[0]) > -.1) ? moss.clone().multiplyScalar(.6 + .35 * cr[i]) : crack.clone()) : base.clone().multiplyScalar(.82 + .3 * (1 - cr[i]) * (.7 + .3 * Math.sin(q.y * 5 + q.x))));
  return xf(g, p.c, p.rot ?? [0, 0, 0]);
}
// the deer SKULL (head frame: long axis +z, cranium at the origin): a lofted bone mass with a real snout (elongated muzzle, nasal ridge,
// cheekbones), small deep sockets (→ eye points at their floor), dark nasal openings; no jaw / no mouth
function skull(p, M) {
  const NZ = p.nz ?? 48, NS = p.ns ?? 32, L = p.length, z0 = -p.back, base = col(M.color), grain = col(M.grain), sock = col(M.socket), S = p.sockets;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  const prof = t => { const back = t < .16 ? Math.sqrt(Math.max(0, 1 - ((.16 - t) / .16) ** 2)) : 1, tip = t > .93 ? Math.sqrt(Math.max(0, 1 - ((t - .93) / .07) ** 2)) : 1;
    const w = (p.w * (1 - .62 * sm(.35, .9, t)) + p.cheek * bump(t, .36, .09)) * Math.max(.02, Math.min(back, tip));
    const h = (p.h * (1 - .6 * sm(.3, .92, t)) - .08 * bump(t, .43, .05)) * Math.max(.02, Math.min(back, tip));
    return {w, h, yc: -p.drop * sm(.25, 1, t) + .1 * bump(t, .12, .12)}; };
  const P = [], C = [], idx = [], ring = [];
  const sockets = [-1, 1].map(sx => { const t = S.t, f = prof(t), th = S.theta; return {sx, c: new T.Vector3(sx * f.w / 2 * Math.cos(th), f.yc + f.h / 2 * Math.sin(th), z0 + t * L),
    n: new T.Vector3(sx * Math.cos(th) * 2 / f.w, Math.sin(th) * 2 / f.h, S.fwd ?? .45).normalize()}; });   // the socket's own outward normal (cut along it)
  for (let j = 0; j <= NZ; j++) { const t = j / NZ, f = prof(t), z = z0 + t * L, row = [];
    for (let i = 0; i < NS; i++) { const th = i / NS * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
      let x = f.w / 2 * c, y = f.yc + f.h / 2 * sn * (sn < 0 ? .72 : 1);
      y += .09 * Math.pow(Math.max(0, sn), 10) * sm(.35, .6, t);   // the nasal ridge
      x *= 1 + .1 * bump(t, .5, .1) * Math.pow(Math.abs(c), 4) * (sn > -.3 ? 1 : 0);   // cheekbones
      let v = new T.Vector3(x, y, z), dark = 0;
      for (const so of sockets) { const q = v.distanceTo(so.c); if (q < S.r * 1.25) { const k = sm(S.r * 1.1, S.r * .3, q); v.addScaledVector(so.n, -S.depth * k); dark = Math.max(dark, sm(S.r, S.r * .5, q)); } }
      const nas = t > .9 && sn > -.2 && sn < .5 && Math.abs(c) < .55 ? sm(.9, .97, t) : 0;   // nostril hollows (dark), no mouth
      row.push(P.length / 3); P.push(v.x, v.y, v.z);
      let cc = base.clone().lerp(grain, (.5 + .5 * Math.sin(th * 7 + t * 40)) * .35 + .25 * bump(t, .3, .015) + .3 * (Math.abs(sn - .98) < .03 && t < .45 ? 1 : 0));
      if (dark || nas) cc = cc.lerp(sock, Math.max(dark, nas * .85)); C.push(cc.r, cc.g, cc.b); }
    ring.push(row); }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NS; i++) { const a = ring[j][i], b = ring[j][(i + 1) % NS], c = ring[j + 1][(i + 1) % NS], d = ring[j + 1][i]; idx.push(a, c, d, a, b, c); }   // outward winding
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(idx); g.computeVertexNormals();
  const eyes = sockets.map(so => so.c.clone().addScaledVector(so.n, -S.depth * (1 - (S.eyeLift ?? .35))));
  return {geo: g, eyes, eyeDir: sockets.map(so => so.n.clone())};
}
// a deer RACK: a main beam sweeping out and back then up and forward, a forward brow tine, `tines` upright points (some forked) —
// `tips` counted; moss tufts at the forks, lichen discs and HANGING lichen cards (uv kept for the strand texture); spread = outward reach
function rack(p, M) {
  const r = rng(p.seed ?? 1), s = p.side, base = col(M.color), crack = col(M.crack), moss = col(M.moss), segs = [], tufts = [], hang = [], discs = []; let tips = 0;
  const seg = (a, b, r0, r1) => { const dir = new T.Vector3().subVectors(b, a), L = dir.length(), g = new T.CylinderGeometry(r1, r0, L, 6, 2, true).translate(0, L / 2, 0), up = dir.clone().normalize(), mossy = up.y > .3 && r() < .3;
    paint(g, (q, n) => mossy && n.y > -.1 && q.y > L * .3 ? moss.clone().multiplyScalar(.8 + .3 * r()) : (Math.abs(Math.sin(Math.atan2(n.z, n.x) * 3 + q.y * 5)) < .2 ? crack : base).clone().multiplyScalar(.88 + .22 * r()));
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up)).translate(a.x, a.y, a.z); segs.push(g);
    segs.push(paint(new T.IcosahedronGeometry(r0 * 1.04, 0).translate(a.x, a.y, a.z), () => base.clone().multiplyScalar(.9)));
    if (r() < .35) { const t = r(), pt = a.clone().lerp(b, t), sd = new T.Vector3(r() - .5, r() - .5, r() - .5).cross(up).normalize(), c = new T.CircleGeometry(.05 + .06 * r(), 6); c.lookAt(sd); c.translate(...pt.clone().addScaledVector(sd, (r0 + (r1 - r0) * t) * 1.03).toArray()); discs.push(c); } };
  const tip = (p0, d, rad) => { segs.push(paint(new T.ConeGeometry(rad, rad * 3.5, 5).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d)).translate(...p0.clone().addScaledVector(d, rad * 1.75).toArray()), () => base.clone())); tips++; };
  const tine = (a, d0, L, r0, depth) => { let q = a.clone(), d = d0.clone().normalize(), rad = r0, n = depth ? 2 : 3;
    for (let i = 0; i < n; i++) { d.add(new T.Vector3((r() - .5) * .18, .1, (r() - .5) * .18 + .04)).normalize(); const q1 = q.clone().addScaledVector(d, L / n * (.85 + .3 * r())), r1 = rad * .74; seg(q, q1, rad, r1);
      if (!depth && i === 1 && r() < (p.fork ?? .35)) tine(q1, d.clone().lerp(new T.Vector3(s, .6, (r() - .5)), .5), L * .45, r1 * .8, 1);
      q = q1; rad = r1; }
    tip(q, d, rad); };
  // the beam
  let q = new T.Vector3(...p.at), d = new T.Vector3(s * 1, .3, -.5).normalize(), rad = p.r; const n = p.steps ?? 10, Lb = p.length;
  const slots = new Set(); const want = Math.max(1, (p.tines ?? 8) - 1); for (let k = 0; k < want; k++) slots.add(2 + Math.round(k * (n - 3) / Math.max(1, want - 1)));
  for (let i = 0; i < n; i++) { d.add(new T.Vector3(-s * .025, .1, .085).add(new T.Vector3((r() - .5) * .08, (r() - .5) * .05, (r() - .5) * .06))).normalize();
    const q1 = q.clone().addScaledVector(d, Lb / n * (.9 + .2 * r())), r1 = Math.max(p.r * .4, rad * .93); seg(q, q1, rad, r1);
    if (i === 1) tine(q1, new T.Vector3(s * .2, .35, 1), Lb * .28, r1 * .8, 0);   // the brow tine, forward
    if (slots.has(i)) { const bell = Math.sin(Math.PI * Math.min(1, (i + 1) / (n + 1))); tine(q1, d.clone().multiplyScalar(.2).add(new T.Vector3(s * .2, 1, .05 + (r() - .5) * .4)), Lb * (.26 + .34 * bell) * (.8 + .4 * r()), r1 * .78, 0); if (r() < .6) tufts.push(q1.clone()); }
    if (r() < (p.hang ?? .5)) hang.push({at: q1.clone(), L: .7 + r() * 1.5, w: .3 + r() * .25, a: r() * Math.PI});
    q = q1; rad = r1; }
  tip(q, d, rad);
  const geo = merge(segs), box = new T.Box3().setFromBufferAttribute(geo.attributes.position), span = Math.abs(s > 0 ? box.max.x : box.min.x), k = p.spread / span, sc = new T.Matrix4().makeScale(k, 1, 1); geo.applyMatrix4(sc);
  const tuftG = tufts.length ? merge(tufts.map(t => { const g = new T.IcosahedronGeometry(.2 + .16 * r(), 1), ps = g.attributes.position; for (let j = 0; j < ps.count; j++) ps.setXYZ(j, ps.getX(j) * (1 + .35 * (r() - .5)), ps.getY(j) * .7, ps.getZ(j) * (1 + .35 * (r() - .5))); g.computeVertexNormals(); return g.translate(t.x * k, t.y + .06, t.z); })) : null;
  const discG = discs.length ? merge(discs.map(g => g.applyMatrix4(sc))) : null;
  const hangG = hang.length ? merge(hang.flatMap(h => [0, Math.PI / 2].map(a2 => { const g = new T.PlaneGeometry(h.w, h.L, 1, 2).translate(0, -h.L / 2, 0); g.rotateY(h.a + a2); return g.translate(h.at.x * k, h.at.y, h.at.z); })), ['position', 'normal', 'uv']) : null;
  return {geo, tuftG, discG, hangG, tips};
}
function mossStrands(p) {
  const r = rng(p.seed ?? 1), list = [];
  for (let i = 0; i < p.n; i++) { const a = i / p.n * Math.PI * 2 + r() * .5, L = p.length[0] + r() * (p.length[1] - p.length[0]), w = p.w * (.8 + .4 * r());
    const g = new T.PlaneGeometry(w, L, 1, 3).translate(0, -L / 2, 0); const pos = g.attributes.position; for (let j = 0; j < pos.count; j++) { const y = pos.getY(j); pos.setZ(j, (y / L) * (y / L) * -.12); }   // a soft outward curl
    g.rotateY(-a + Math.PI / 2); g.translate(p.at[0] + Math.cos(a) * p.ring, p.at[1] - r() * .2, p.at[2] + Math.sin(a) * p.ring); g.computeVertexNormals(); list.push(g); }
  return merge(list, ['position', 'normal', 'uv']);   // the strand texture needs its uv
}

// E2-A1f `gen: 'fur'` (opt-in): layered alpha strand cards rooted on an ellipsoid patch {c, r [rx, ry, rz], rot°} — `cover`° from the
// ellipsoid's +y (90 = upper half), `n` cards, `len` [min, max], `w`, `droop` 0 (lie along the surface) … 1 (hang straight down),
// `lift` outward tilt, `seed`; uv kept for the strand texture (material kind 'card', `strands: 'fur'`)
function fur(p) {
  const r = rng(p.seed ?? 1), [rx, ry, rz] = p.r, P = [], N = [], UV = [], I = [], M = new T.Matrix4().compose(new T.Vector3(...(p.c ?? [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(p.rot ?? [0, 0, 0]).map(v => v * D2R))), new T.Vector3(1, 1, 1));
  const Mi = new T.Matrix3().setFromMatrix4(M), down = new T.Vector3(0, -1, 0).applyMatrix3(Mi.clone().transpose()).normalize(), cover = (p.cover ?? 90) * D2R;
  for (let k = 0; k < p.n; k++) { const ph = Math.acos(1 - r() * (1 - Math.cos(cover))), th = r() * Math.PI * 2, d = new T.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
    if (p.front && d.z * p.front < -.2) continue;   // `front` ±1: only that side of the patch
    const pos = new T.Vector3(d.x * rx, d.y * ry, d.z * rz), n = new T.Vector3(d.x / rx, d.y / ry, d.z / rz).normalize();
    let tg = down.clone().sub(n.clone().multiplyScalar(down.dot(n))); if (tg.lengthSq() < 1e-3) tg = n.clone().negate(); tg.normalize();
    const h = tg.lerp(down, p.droop ?? .5).addScaledVector(n, p.lift ?? .25).normalize(), L = p.len[0] + r() * (p.len[1] - p.len[0]), w = (p.w ?? .3) * (.75 + .5 * r()), x = h.clone().cross(n).normalize();
    const a = pos.clone().addScaledVector(n, -.03), b = a.clone().addScaledVector(h, L), i0 = P.length / 3;
    for (const [q, u, v] of [[a.clone().addScaledVector(x, -w / 2), 0, 1], [a.clone().addScaledVector(x, w / 2), 1, 1], [b.clone().addScaledVector(x, w / 2), 1, 0], [b.clone().addScaledVector(x, -w / 2), 0, 0]]) { P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); UV.push(u, v); }
    I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  return g.applyMatrix4(M);
}
// E2-A1d `mesh: 'blk'` (opt-in): a Roblox part block — box `size`, edges bevelled by `bevel` (0 = sharp), tapered along its own y
// (`bot` / `top` = [x, z] scale at the −y / +y face; [0, 1] at one end = a wedge), sheared by `skew` [dx, dz] at the +y face; `offset`, `rot`°.
// All blk parts of one joint + material are MERGED into one mesh (hundreds of blocks, a handful of draw calls).
function blk(p) {
  const [w, h, d] = p.size, bv = Math.min(p.bevel ?? 0, w * .45, h * .45, d * .45), g = bv > .005 ? new RoundedBoxGeometry(w, h, d, 1, bv) : new T.BoxGeometry(w, h, d);
  const top = p.top ?? [1, 1], bot = p.bot ?? [1, 1], sk = p.skew ?? [0, 0], pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), f = (y + h / 2) / h; pos.setXYZ(i, pos.getX(i) * (bot[0] + (top[0] - bot[0]) * f) + sk[0] * f, y, pos.getZ(i) * (bot[1] + (top[1] - bot[1]) * f) + sk[1] * f); }
  g.computeVertexNormals(); return xf(g, p.offset ?? [0, 0, 0], p.rot ?? [0, 0, 0]);
}

// ---- the body -------------------------------------------------------------------------------------------------------------------
export function buildCreature6(data, {name = data.name ?? 'creature', tex = {}, scale = data.scale ?? 1} = {}) {
  const L = creatureLayout(data), root = new T.Group(); root.name = name; root.scale.setScalar(scale);
  const pivots = {torso: root}, mats = Object.fromEntries(Object.entries(data.materials).map(([k, m]) => [k, makeMaterial(k, m, tex)])), body = [];
  const grp = (nm, par, at) => { const g = new T.Group(); g.name = nm; g.position.set(...at); par.add(g); pivots[nm] = g; return g; };
  grp('neck', root, L.J.neck); grp('head', pivots.neck, L.J.head); grp('antlers', pivots.head, L.J.antlers);
  for (const s of SIDES) { grp(s + 'Shoulder', root, L.J[s + 'Shoulder']); grp(s + 'Hip', root, L.J[s + 'Hip']); grp(s + 'Elbow', pivots[s + 'Shoulder'], L.J[s + 'Elbow']); grp(s + 'Knee', pivots[s + 'Hip'], L.J[s + 'Knee']); grp(s + 'Hock', pivots[s + 'Knee'], L.J[s + 'Hock']); }
  const rim = {uCRimMoon: {value: new T.Color(0, 0, 0)}, uCRimFire: {value: new T.Color(0, 0, 0)}, uCFirePos: {value: new T.Vector3(0, -999, 0)}, uCNight: {value: 0}};   // E2-A1b: creature rim (moon + nearest fire), set per frame by engine/creature6rt.js
  for (const [k, m] of Object.entries(mats)) addRim(m, rim, data.materials[k].bone ?? 0, data.materials[k].boneWhite ?? null);
  let tips = 0;
  const add = (joint, geo, mat, nm, cast = true) => { const m = new T.Mesh(geo, mat); m.name = `${name}:${nm}`; m.castShadow = cast; m.receiveShadow = true; m.userData.creature6 = true; pivots[joint].add(m); body.push(m); return m; };
  let eyeAt = null, eyeRot = [0, 0, 0]; const blks = {}, lofts = {}, furs = {};
  data.parts.forEach((p, i) => {
    const M = data.materials[p.material], mat = mats[p.material], nm = `${p.gen ?? p.mesh}${i}`;
    if (p.mesh === 'blk') (blks[p.joint + '|' + p.material] ??= []).push(blk(p));
    else if (p.gen === 'fur') (furs[p.joint + '|' + p.material] ??= []).push(fur(p));   // E2-A1f
    else if (p.mesh === 'loft') (lofts[p.joint + '|' + p.material] ??= []).push(xf(loftGeometry({...p, color: p.color ?? M.color}), p.offset ?? [0, 0, 0], p.rot ?? [0, 0, 0]));   // E2-A1f
    else if (p.gen === 'barkPlates') add(p.joint, barkPlates(p, M), mat, nm);
    else if (p.gen === 'limb') add(p.joint, limb(p, M), mat, nm);
    else if (p.gen === 'fingers') add(p.joint, fingers(p, M), mat, nm);
    else if (p.gen === 'facePlate') { const f = facePlate(p, M); add(p.joint, f.geo, mat, nm); eyeAt = f.eyes; eyeRot = f.rot; }
    else if (p.gen === 'antler') { const a = antler(p, M, data.materials[p.moss], data.materials[p.lichen]); add(p.joint, a.geo, mat, nm); if (a.tuftG) add(p.joint, a.tuftG, mats[p.moss], nm + 'moss'); if (a.lichG) add(p.joint, a.lichG, mats[p.lichen], nm + 'lichen', false); }
    else if (p.gen === 'mossStrands') add(p.joint, mossStrands(p), mat, nm, false);
    else if (p.gen === 'barkHull') add(p.joint, barkHull(p, M), mat, nm);
    else if (p.gen === 'skull') { const k = skull(p, M); add(p.joint, xf(k.geo, p.at ?? [0, 0, 0], p.rot ?? [0, 0, 0]), mat, nm); const m4 = new T.Matrix4().compose(new T.Vector3(...(p.at ?? [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(p.rot ?? [0, 0, 0]).map(v => v * D2R))), new T.Vector3(1, 1, 1)); eyeAt = k.eyes.map(v => v.applyMatrix4(m4)); eyeRot = p.rot ?? [0, 0, 0]; }
    else if (p.gen === 'rack') { const a = rack(p, M); tips += a.tips; add(p.joint, a.geo, mat, nm); if (a.tuftG) add(p.joint, a.tuftG, mats[p.moss], nm + 'moss'); if (a.discG) add(p.joint, a.discG, mats[p.lichen], nm + 'lichen', false); if (a.hangG) add(p.joint, a.hangG, mats[p.hangMat], nm + 'hang', false); }
    else { const sz = p.size, g = p.mesh === 'box' ? new T.BoxGeometry(...sz) : p.mesh === 'cyl' ? new T.CylinderGeometry(sz[0], sz[2] ?? sz[0], sz[1], 10) : p.mesh === 'cone' ? new T.CylinderGeometry(sz[0], sz[2] ?? 0, sz[1], 8)
        : p.mesh === 'ext' ? new T.ExtrudeGeometry(new T.Shape(p.shape.map(([x, y]) => new T.Vector2(x, y))), {depth: sz?.[2] ?? .1, bevelEnabled: false}) : new T.PlaneGeometry(sz[0], sz[1]);
      const m = add(p.joint, g, mat, nm, p.mesh !== 'card' && p.mesh !== 'plane'); m.position.set(...(p.offset ?? [0, 0, 0])); m.rotation.set(...(p.rot ?? [0, 0, 0]).map(v => v * D2R));
      if (M.kind === 'hero3') paint(g, () => col(M.color)); }
  });
  for (const [k, list] of Object.entries(blks)) { const [joint, mk] = k.split('|'), M = data.materials[mk], g = merge(list, ['position', 'normal', 'uv']);
    if (M.kind === 'hero3') paint(g, () => col(M.color)); add(joint, g, mats[mk], 'blk:' + k, !M.noShadow); }
  for (const [k, list] of Object.entries(furs)) { const [joint, mk] = k.split('|'); add(joint, list.length > 1 ? mergeGeometries(list, false) : list[0], mats[mk], 'fur:' + k, false); }
  for (const [k, list] of Object.entries(lofts)) { const [joint, mk] = k.split('|'); add(joint, list.length > 1 ? mergeGeometries(list, false) : list[0], mats[mk], 'loft:' + k); }   // E2-A1f: merged per joint + material
  // eyes: HDR glow (the only saturated colour) + additive halo, parented to the head joint, deep in the sockets
  const E = data.eyes, eyes = [], eyeMats = [], halos = [], dot = dotTexture();
  (eyeAt ?? E.at.map(a => new T.Vector3(...a))).forEach((q, i) => {
    const em = new T.MeshBasicMaterial({color: '#ff2a1f', fog: false, toneMapped: false}); em.name = 'hero3:creature6-eye'; em.userData.creature6Eye = true;
    const e = new T.Mesh(new T.SphereGeometry(E.size, 12, 8), em); e.name = `${name}:eye${i}`; e.position.copy(q); e.rotation.set(...eyeRot.map(v => v * D2R)); pivots[E.joint].add(e); eyes.push(e); eyeMats.push(em);
    if (dot) { const h = new T.Sprite(new T.SpriteMaterial({map: dot, color: '#ff2a1f', transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false})); h.name = `${name}:halo${i}`; h.position.copy(q); h.scale.setScalar(E.size * E.halo); h.renderOrder = 7; pivots[E.joint].add(h); halos.push(h); }
  });
  const black = new T.MeshBasicMaterial({color: '#000000', fog: false}); black.name = 'creature6:unlit';
  for (const m of body) m.userData.mat0 = m.material;
  let unlit = false;
  const tris = () => body.concat(eyes).reduce((s, m) => s + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
  return {root, pivots, body, eyes, halos, mats, layout: L, data, scale, kind: 'creature6', tris, tips: () => tips, rim,
    setEyes({color, hdr, scale: k = 1}) { for (const m of eyeMats) m.color.setRGB(...color).multiplyScalar(hdr); for (const e of eyes) e.scale.setScalar(k);
      for (const h of halos) { h.material.color.setRGB(...color).multiplyScalar(E.haloK ?? 1.15); h.scale.setScalar(E.size * E.halo * k * k); } },
    setRim(moon, fire, firePos, night = 0) { rim.uCRimMoon.value.setRGB(...moon); rim.uCRimFire.value.setRGB(...fire); rim.uCFirePos.value.set(...firePos); rim.uCNight.value = night; },
    setUnlit(on) { if (on === unlit) return; unlit = on; for (const m of body) m.material = on ? black : m.userData.mat0; }};
}
// E2-A1b creature rim: a fresnel edge from above (moon) + an edge / wrap from the nearest fire (the bone skull, `bone` k, catches the fire)
// E2-A1g `boneWhite` [r, g, b] (opt-in per material): at night the moonlight's blue cast is neutralised (desaturated) and a soft warm rim +
// lift (× the vertex colour, so cracks / sockets stay dark) is added, so the skull stays bone-white and the brightest thing in frame
function addRim(m, U, bone = 0, warm = null) {
  if (m.isMeshBasicMaterial) return; const prev = m.onBeforeCompile, key0 = m.customProgramCacheKey?.bind(m), B = {value: bone}, Wm = {value: new T.Color(...(warm ?? [0, 0, 0]))};
  m.onBeforeCompile = function (sh, r) { prev?.call(this, sh, r); Object.assign(sh.uniforms, U, {uCBone: B, uCWarm: Wm});
    sh.fragmentShader = 'uniform vec3 uCRimMoon; uniform vec3 uCRimFire; uniform vec3 uCFirePos; uniform float uCBone; uniform float uCNight; uniform vec3 uCWarm;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `{
  vec3 nC = normalize(normal), vC = normalize(vViewPosition); float frC = pow(1.0 - clamp(abs(dot(nC, vC)), 0.0, 1.0), 2.2);
  vec3 nW = normalize((vec4(nC, 0.0) * viewMatrix).xyz), wP = cameraPosition + transpose(mat3(viewMatrix)) * (-vViewPosition), toF = uCFirePos - wP; float dF = length(toF);
  float fF = max(dot(nW, toF / max(dF, 1e-3)), 0.0) / (1.0 + dF * dF * 0.012);
  gl_FragColor.rgb += uCRimMoon * frC * (0.35 + 0.65 * smoothstep(-0.3, 0.6, nW.y)) + uCRimFire * fF * (frC * 1.6 + uCBone);${warm ? `
  float lC = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); vec3 aC = vec3(1.0);
#ifdef USE_COLOR
  aC = vColor.rgb;
#endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(lC), uCNight * 0.85) + uCWarm * uCNight * (0.55 + 1.6 * frC) * aC * 1.4;` : ''} }
#include <dithering_fragment>`); };
  m.customProgramCacheKey = () => (key0?.() ?? '') + '|crim' + bone + (warm ? '|bw' : '');
}
let dotTex = null;
function dotTexture() {
  if (dotTex || typeof document === 'undefined') return dotTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); dotTex = new T.CanvasTexture(c); return dotTex;
}
// pose a built creature from an engine/creature6.js sample at an origin {position, yaw} (same convention as engine/poses.js applyPoseSample)
export function applyCreatureSample(cr, s, origin = {position: [0, 0, 0], yaw: 0}) {
  const yaw = (origin.yaw ?? 0) + s.root.yaw, c = Math.cos(yaw), sn = Math.sin(yaw), k = cr.root.scale.y, {dx, dy, dz} = s.root;
  cr.root.position.set(origin.position[0] + (dx * c + dz * sn) * k, origin.position[1] + dy * k, origin.position[2] + (-dx * sn + dz * c) * k);
  cr.root.rotation.set(s.root.lean, yaw, s.root.roll, 'YXZ');
  for (const [j, rot] of Object.entries(s.pivots)) cr.pivots[j]?.rotation.set(...rot);
  return cr;
}
