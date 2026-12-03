// avatar-style/herohead.js — HERO v2 HEAD kit (docs/hero/HERO_V2.md HEAD, owner design 2026-12-03; opt-in preset `headKit: 'hero2'`).
// Bucket hat (6-panel dome crown R G B R G B with seam grooves + a top button, a wide brim flaring down 20°: the silhouette), the
// propeller (stem, 3 beads, red hub cap, 2 rounded blades; actor param `propeller`), and the silver hair GLB authored once in
// Blender (scripts/v2/hero-hair.py → avatar-style/hero/hero-hair.glb: base shell + layered clumps). Everything rides ONE group on the
// head pivot with the HEAD5 scale cancelled (kit units = studs, origin = head centre, +z = face front), so nothing ever detaches.
// V10: every part is a solid colour (one material per colour, no maps, no vertex colours); plastic5 turns them into the look5 plastic.
// Pure helpers (Node-testable) first: HAT, HERO2, crownProfile, propellerAngle, readGlb, glbComponents, hairFit.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {HEAD} from './body.js';
import {HEAD5} from './body5.js';

export const HERO2 = {
  skin: '#E3B9A2', hairOuter: '#F1EDF0', hairShell: '#C9C5CC',
  panels: ['#F5585A', '#A9E36F', '#6FCDF5'],          // red, lime, sky blue: panel k (0 = front centre, clockwise seen from above toward +x) = panels[k % 3]
  brim: '#F5CB4A', button: '#F5585A', blades: '#8CC56A', hub: '#F5585A', stem: '#F2C94C',
  beads: ['#F2C94C', '#7CC25A', '#4BB3DD'],           // bottom → top
};
// Hat geometry (studs, head-centre frame). y0 = crown base; brim front edge lands at eyebrow height (~.23; classic eyes top .125).
export const HAT = {y0: .45, tilt: 7, Rb: .84, H: .78, taper: .2, n: 2.3, Ro: 1.2, flare: 30, th: .1, groove: {depth: .024, width: .032},
  button: .06, stemH: .05, bead: .072, beadGap: .12, hub: .08, blade: [.4, .036, .13], bladeReach: .41, bladePitch: 14};
export const HAIR_GLB = 'avatar-style/hero/hero-hair.glb';
export const HAIR_BUDGET = 4000;
export const PROPELLER_RPM = {idle: 24, spin: 520, stop: 0};
export const FIT = {float: .02};

const deg = Math.PI / 180;
// crown profile (pure): v ∈ [0, 1] base → top → [r, y]; a squashed superellipse dome that tapers a little toward the top
export function crownProfile(v, h = HAT) {
  const th = v * Math.PI / 2, e = 2 / h.n, c = Math.cos(th), s = Math.sin(th);
  return [h.Rb * (1 - h.taper * v * v) * Math.sign(c) * Math.abs(c) ** e, h.y0 + h.H * Math.abs(s) ** e];
}
export const brimEdgeY = (h = HAT) => h.y0 - (h.Ro - h.Rb) * Math.tan(h.flare * deg) - .05;

// Propeller angle (pure, radians) at time t. spec = {state, rpm} | [[t0, state | {state, rpm}], …] (step keys). Angular speed is
// piecewise constant (idle = slow drift, spin = fast, stop = dead still) and the angle is continuous across key changes.
export function propellerAngle(spec, t) {
  const keys = Array.isArray(spec) ? spec : [[0, spec ?? {state: 'idle'}]], w = k => { const o = typeof k === 'string' ? {state: k} : k ?? {};
    if (o.state && !(o.state in PROPELLER_RPM)) throw Error('propeller state ' + o.state); return (o.rpm ?? PROPELLER_RPM[o.state ?? 'idle']) * 2 * Math.PI / 60; };
  let a = 0;
  for (let i = 0; i < keys.length; i++) { const t0 = i ? keys[i][0] : Math.min(0, keys[0][0]), t1 = i + 1 < keys.length ? keys[i + 1][0] : Infinity;
    if (t <= t0) break; a += w(keys[i][1]) * (Math.min(t, t1) - t0); }
  return a;
}

// ---- GLB (pure, Node): positions + indices of every mesh primitive ------------------------------------------------------------
export function readGlb(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (dv.getUint32(0, true) !== 0x46546C67) throw Error('not a GLB');
  let o = 12, json = null, bin = null;
  while (o < u8.byteLength) { const len = dv.getUint32(o, true), type = dv.getUint32(o + 4, true), body = u8.subarray(o + 8, o + 8 + len);
    if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(body)); else if (type === 0x004E4942) bin = body; o += 8 + len; }
  const acc = i => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[a.type], off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const C = {5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array}[a.componentType], b = bin.slice(off, off + a.count * n * C.BYTES_PER_ELEMENT);
    return new C(b.buffer, b.byteOffset, a.count * n); };
  const out = [];
  for (const node of json.nodes ?? []) { if (node.mesh === undefined) continue; const m = json.meshes[node.mesh];
    for (const p of m.primitives) out.push({name: node.name ?? m.name, material: json.materials?.[p.material]?.name ?? null, position: acc(p.attributes.POSITION),
      index: p.indices !== undefined ? acc(p.indices) : null, attributes: Object.keys(p.attributes), translation: node.translation ?? null, rotation: node.rotation ?? null, scale: node.scale ?? null}); }
  return {json, meshes: out, textures: (json.textures ?? []).length, images: (json.images ?? []).length};
}
export const triCount = m => (m.index ? m.index.length : m.position.length / 3) / 3;
// connected components of an indexed mesh (shared positions welded at 1e-5) → [[vertex ids]]
export function glbComponents(m) {
  const n = m.position.length / 3, par = Int32Array.from({length: n}, (_, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, u = (a, b) => { a = f(a); b = f(b); if (a !== b) par[a] = b; };
  const key = new Map(); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(j => Math.round(m.position[3 * i + j] * 1e5)).join(','); if (key.has(k)) u(i, key.get(k)); else key.set(k, i); }
  const idx = m.index ?? Uint32Array.from({length: n}, (_, i) => i); for (let i = 0; i < idx.length; i += 3) { u(idx[i], idx[i + 1]); u(idx[i + 1], idx[i + 2]); }
  const g = new Map(); for (let i = 0; i < n; i++) { const r = f(i); if (!g.has(r)) g.set(r, []); g.get(r).push(i); }
  return [...g.values()];
}
// signed distance (studs, head-centre frame) to the classic lathe head (≈; < 0 inside)
export function headSdf([x, y, z]) {
  const ux = x / HEAD5[0], uy = y / HEAD5[1], uz = z / (HEAD5[2] * HEAD.depth), rho = Math.hypot(ux, uz);
  const qx = rho - (HEAD.radius - HEAD.rim), qy = Math.abs(uy) - (HEAD.halfHeight - HEAD.rim);
  return (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - HEAD.rim) * Math.min(...HEAD5);
}
// distance from a point to the inside surface of the crown + brim (0 inside the crown volume)
export function hatDist([x, yw, zw], h = HAT) {
  const tl = (h.tilt ?? 0) * deg, y = yw * Math.cos(tl) - zw * Math.sin(tl), z = yw * Math.sin(tl) + zw * Math.cos(tl), r = Math.hypot(x, z);   // into the hat frame (undo the back tilt)
  if (y >= h.y0 - h.th) { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; crownProfile(m, h)[1] < y ? lo = m : hi = m; }
    const cr = y > h.y0 + h.H ? 0 : crownProfile(lo, h)[0]; if (r <= cr) return 0; return r - cr; }
  return Math.hypot(Math.max(0, r - h.Rb), h.y0 - h.th - y);
}
function ptTri(p, a, b, c) {   // squared distance point–triangle (Ericson)
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], at = (o, d, k) => [o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dt(ab, ap), d2 = dt(ac, ap); let q;
  if (d1 <= 0 && d2 <= 0) q = a; else { const bp = sub(p, b), d3 = dt(ab, bp), d4 = dt(ac, bp);
    if (d3 >= 0 && d4 <= d3) q = b; else { const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) q = at(a, ab, d1 / (d1 - d3)); else { const cp = sub(p, c), d5 = dt(ab, cp), d6 = dt(ac, cp);
        if (d6 >= 0 && d5 <= d6) q = c; else { const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) q = at(a, ac, d2 / (d2 - d6)); else { const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) q = at(b, sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6)));
            else { const dn = 1 / (va + vb + vc); q = at(at(a, ab, vb * dn), ac, vc * dn); } } } } } }
  const d = sub(p, q); return dt(d, d);
}
// Hair fit (pure): every clump (connected component of the clump mesh) must touch the support (head ∪ shell ∪ hat) within FIT.float;
// returns {clumps, worst, floating: [{i, gap}], pass}
export function hairFit(glb, {float = FIT.float, hat = HAT} = {}) {
  const shell = glb.meshes.find(m => /shell/.test(m.name)), clumps = glb.meshes.find(m => /clump/.test(m.name));
  if (!shell || !clumps) throw Error('hero hair GLB: hair_shell + hair_clumps expected');
  const P = (m, i) => [m.position[3 * i], m.position[3 * i + 1], m.position[3 * i + 2]], si = shell.index, tris = [];
  for (let i = 0; i < si.length; i += 3) tris.push([P(shell, si[i]), P(shell, si[i + 1]), P(shell, si[i + 2])]);
  const comps = glbComponents(clumps), gaps = comps.map(c => { let best = Infinity;
    for (const v of c) { const p = P(clumps, v); best = Math.min(best, Math.max(0, headSdf(p)), hatDist(p, hat)); if (best <= 0) break;
      for (const t of tris) { best = Math.min(best, Math.sqrt(ptTri(p, ...t))); if (best <= 1e-4) break; } if (best <= 1e-4) break; }
    return best; });
  const floating = gaps.map((g, i) => ({i, gap: +g.toFixed(4)})).filter(g => g.gap > float);
  return {clumps: comps.length, worst: +Math.max(...gaps).toFixed(4), floating, pass: !floating.length};
}

// ---- browser / three builders --------------------------------------------------------------------------------------------------
const mats = new Map();
const mat = (name, color, extra = {}) => { const k = name + color; if (!mats.has(k)) { const m = new T.MeshStandardMaterial({color, roughness: .58, metalness: 0, ...extra}); m.name = name; mats.set(k, m); } return mats.get(k); };
const mesh = (g, m, name) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = true; o.receiveShadow = true; o.userData.noBevel = true; return o; };

// one crown panel k (0 = front centre): an angular wedge of the dome; the radius dips into a soft V groove along both seams
export function crownPanel(k, {nu = 10, nv = 14, h = HAT} = {}) {
  const pos = [], idx = [], a0 = (k * 60 - 30) * deg, span = 60 * deg, {depth, width} = h.groove;
  for (let j = 0; j <= nv; j++) { const v = j / nv, [r, y] = crownProfile(Math.min(v, .9995), h);
    for (let i = 0; i <= nu; i++) { const u = i / nu, a = a0 + span * u, arc = Math.min(u, 1 - u) * span * r, g = depth * Math.exp(-((arc / width) ** 2)) * Math.min(1, r / .2);
      const rr = r - g * .9, yy = y - g * .35 * Math.sin(v * Math.PI / 2); pos.push(Math.sin(a) * rr, yy, Math.cos(a) * rr); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; idx.push(a, b, d, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// brim: a lathed rounded slab from inside the crown base out to Ro, flaring down `flare` degrees
export function brimGeometry(h = HAT, seg = 72) {
  const t = Math.tan(h.flare * deg), yAt = r => h.y0 - (r - h.Rb) * t - .05 * Math.max(0, (r - h.Rb) / (h.Ro - h.Rb)) ** 3, ri = h.Rb - .06, ro = h.Ro, th = h.th, pts = [];   // a slight extra roll-down at the edge
  pts.push(new T.Vector2(ri, yAt(ri) - th * .5));
  for (let i = 0; i <= 8; i++) { const r = ri + (ro - .03 - ri) * i / 8; pts.push(new T.Vector2(r, yAt(r) - th * .5)); }   // underside
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + Math.PI * i / 8; pts.push(new T.Vector2(ro - .03 + Math.cos(a) * th * .55, yAt(ro - .03) + Math.sin(a) * th * .5)); }   // rounded rim
  for (let i = 8; i >= 0; i--) { const r = ri + (ro - .03 - ri) * i / 8; pts.push(new T.Vector2(r, yAt(r) + th * .5)); }   // top
  const g = new T.LatheGeometry(pts, seg); g.computeVertexNormals(); return g;
}
export function buildHat({h = HAT} = {}) {
  const hat = new T.Group(); hat.name = 'hero2_hat'; hat.rotation.x = -(h.tilt ?? 0) * deg;   // tilted back: the front brim lifts, sides and back droop
  const byCol = new Map(); for (let k = 0; k < 6; k++) { const c = HERO2.panels[k % 3]; if (!byCol.has(c)) byCol.set(c, []); byCol.get(c).push(crownPanel(k, {h})); }
  let n = 0; for (const [c, gs] of byCol) hat.add(mesh(mergeGeometries(gs), mat('hat_panel_' + (n++), c), 'hat_crown_' + c.slice(1)));
  hat.add(mesh(brimGeometry(h), mat('hat_brim', HERO2.brim), 'hat_brim'));
  const top = h.y0 + h.H, btn = mesh(new T.SphereGeometry(h.button, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('hat_button', HERO2.button), 'hat_button'); btn.position.y = top - .012; btn.scale.y = .7; hat.add(btn);
  // propeller: stem + 3 beads (fixed), hub cap + 2 blades (the spinning group)
  const stem = mesh(new T.CylinderGeometry(.022, .026, h.stemH + .04, 10), mat('prop_stem', HERO2.stem), 'prop_stem'); stem.position.y = top + h.stemH / 2; hat.add(stem);
  let y = top + h.stemH; HERO2.beads.forEach((c, i) => { const b = mesh(new T.SphereGeometry(h.bead, 16, 12), mat('prop_bead' + i, c), 'prop_bead_' + i); b.scale.y = .86; b.position.y = y + h.bead * .86; hat.add(b); y += h.beadGap; });
  const prop = new T.Group(); prop.name = 'hero2_propeller'; prop.position.y = y + h.hub * .25; hat.add(prop);
  const hub = mesh(new T.SphereGeometry(h.hub, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('prop_hub', HERO2.hub), 'prop_hub'); hub.scale.y = .9; hub.position.y = -.005; prop.add(hub);
  const bladeG = new T.SphereGeometry(1, 20, 10); bladeG.scale(...h.blade);
  for (const s of [-1, 1]) { const b = mesh(bladeG, mat('prop_blades', HERO2.blades), 'prop_blade'); b.position.set(s * h.bladeReach, .012, 0); b.rotation.x = s * h.bladePitch * deg; prop.add(b); }
  return {hat, prop};
}

// hair: geometries from the GLB (loaded once per page)
let HAIR = null;
export async function preloadHeroHair(url = HAIR_GLB) {
  if (HAIR) return HAIR; const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js'), gl = await new GLTFLoader().loadAsync(url), parts = {};
  gl.scene.updateMatrixWorld(true); gl.scene.traverse(o => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); parts[/shell/.test(o.name) ? 'shell' : 'clumps'] = g; } });
  if (!parts.shell || !parts.clumps) throw Error('hero hair GLB: hair_shell + hair_clumps expected'); return (HAIR = parts);
}
export const heroHairLoaded = () => !!HAIR;

// Mount the kit on an actor (Actor v5 head pivot). preset.propeller = {state, rpm} (default idle). Needs preloadHeroHair() first.
export function attachHeroHead(a, preset = {}) {
  if (!HAIR) throw Error("headKit 'hero2': await preloadHeroHair() before buildActor");
  const kit = new T.Group(); kit.name = 'hero2_head'; kit.position.y = HEAD.centre; const s = a.pivots.head.scale;   // pivot scale = HEAD5 on Actor v5
  kit.scale.set(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1));
  const {hat, prop} = buildHat(); kit.add(hat);
  const shell = mesh(HAIR.shell, mat('hair_shell', HERO2.hairShell, {side: T.DoubleSide}), 'hair_shell'), clumps = mesh(HAIR.clumps, mat('hair_clumps', HERO2.hairOuter), 'hair_clumps');
  kit.add(shell, clumps); a.pivots.head.add(kit);
  const spec = preset.propeller ?? {state: 'idle'};
  a.heroHead = {kit, hat, prop, spec, update(t, sp = this.spec) { prop.rotation.y = propellerAngle(sp, t) + .6; }};
  a.heroHead.update(0); return a.heroHead;
}
