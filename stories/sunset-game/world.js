// stories/sunset-game/world.js — "The Sunset Game" world (GIANT LOOK-DEV): the BEAST VILLAGE world module (parts/village/world.js, unchanged)
// + the ICE GIANT kit (parts/icegiant.js, one code path) + a SNOWY titan mountain (LIBRARY `snow` surface on the mountain's own faces,
// rock left on steep faces) + snow-slide powder down the slope under the giant + clear ice blocks round named R6 actors (spec.giant.iceBlocks).
// Spec (all opt-in under spec.giant):
//   {scale, at, yaw, anim: idle|walk|flinch, t0, face: neutral|tired|smile, rise: true → arms-down rising pose, scaled so the shoulder
//    line → top = frac × mountain h and placed behind the peak (behind, lift), snowFall, slide, snowMountain, iceBlocks: [{at, size, yaw}]}
// worldState keys: giantFace (neutral|tired|smile), giantYaw (degrees), giantAnim, giantT (hold the clip at this time: same pose across tiles).
import * as T from 'three';
import * as V from '../../parts/village/world.js';
import * as IG from '../../parts/icegiant.js';
import * as VB from '../../parts/village/build.js';

export const LAYER = V.LAYER, LOOK = V.LOOK, isNight = V.isNight, hill = V.hill;
export const groundY = (x, z) => V.groundY(x, z);
let GI = null;
export async function preload(base, ctx) { await V.preload(base, ctx); GI = await IG.preloadIceGiant(base); }

// pure: the mountain's snow line — snow on faces flatter than `steep` or above `line` × h
export const isSnowFace = (ny, y, h, {steep = .5, line = .8} = {}) => ny > steep || y > line * h;

function snowMountain(scene, M) {
  const list = []; scene.traverse(o => { if (o.name === 'mountain' && o.isMesh) list.push(o); }); if (!list.length) throw Error('sunset world: no titan mountain to snow');
  return list.map(mesh => snowOne(mesh, M)); }
function snowOne(mesh, M) {
  const g = mesh.geometry, p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let h = 0; for (let i = 0; i < n; i++) h = Math.max(h, p.getY(i));
  const snow = new T.Color('#e8f0fb'), snowB = new T.Color('#d4e2f3'), rock = new T.Color('#343c4d'), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), nn = new T.Vector3();
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); nn.subVectors(c, b).cross(a.clone().sub(b)).normalize(); if (nn.y < 0) nn.negate();
    const y = Math.max(a.y, b.y, c.y), s = isSnowFace(nn.y, y, h), k = s ? ((i / 3) % 3 ? snow : snowB) : rock;
    for (let j = 0; j < 3; j++) { col.set([k.r, k.g, k.b], (i + j) * 3); const v = [a, b, c][j]; uv.set([v.x / 24, v.z / 24], (i + j) * 2); } }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  const m = M.std('snow', '#ffffff', {hero: true, vertexColors: true}); m.flatShading = true; m.fog = false; m.roughness = .8; mesh.material = m; mesh.name = 'mountain'; mesh.userData.snowy = true;
  return {mesh, h}; }

// snow-slide powder: N sprites sliding down the mountain face under the giant (closed form in t)
function snowSlide(mtn, {n = 700, seed = 9, dir = 0, spread = .55, period = 6, size = 5} = {}) {
  const R = IG.rng(seed), at = new T.Vector3(...mtn.at), H = mtn.h, Rm = mtn.r, P0 = [];
  for (let i = 0; i < n; i++) P0.push({a: dir + (R() - .5) * 2 * spread, ph: R(), u0: .55 + .4 * R(), lift: 1 + 6 * R(), sp: .6 + .8 * R(), s: R()});
  const geo = new T.BufferGeometry(), pos = new Float32Array(n * 3); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const pts = new T.Points(geo, new T.PointsMaterial({color: '#eef3fa', size, map: tex, transparent: true, opacity: .45, depthWrite: false, fog: false})); pts.name = 'snowSlide'; pts.userData.live = true; pts.frustumCulled = false;
  function update(t) { for (let i = 0; i < n; i++) { const q = P0[i], u = ((t * q.sp / period + q.ph) % 1 + 1) % 1, yy = (q.u0 - u * .5) * H, rr = Rm * Math.max(0, 1 - yy / H) ** 1.15 * 1.08 + q.lift + u * 8;   // slides down from u0·h, billowing outward
      pos[i * 3] = at.x + Math.sin(q.a) * rr; pos[i * 3 + 1] = at.y + Math.max(1, yy); pos[i * 3 + 2] = at.z + Math.cos(q.a) * rr; } geo.attributes.position.needsUpdate = true; }
  return {points: pts, update}; }

function iceBlock(M, {at, size = [3.4, 6.2, 2.6], yaw = 0, seed = 1}) {
  const grp = new T.Group(); grp.name = 'iceBlock';
  const outer = new T.Mesh(new T.BoxGeometry(...size, 2, 3, 2), (() => { const m = M.std('ice', '#cfe9ff', {hero: true}); Object.assign(m, {transparent: true, opacity: .34, roughness: .08, depthWrite: false, envMapIntensity: 1.6}); return m; })());
  const R = IG.rng(seed), p = outer.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + (R() - .5) * .06), p.getY(i), p.getZ(i) * (1 + (R() - .5) * .06)); outer.geometry.computeVertexNormals();
  const edges = new T.LineSegments(new T.EdgesGeometry(outer.geometry, 20), new T.LineBasicMaterial({color: '#eef8ff', transparent: true, opacity: .8})); edges.name = 'iceEdge';
  const frost = new T.Mesh(new T.CylinderGeometry(size[0] * .75, size[0] * .85, .5, 9), M.std('snow', '#f4f8fc', {hero: true})); frost.position.y = -size[1] / 2 + .2; frost.name = 'iceFrost';
  grp.add(outer, edges, frost); grp.position.set(at[0], at[1] + size[1] / 2 - .05, at[2]); grp.rotation.y = yaw * Math.PI / 180;
  grp.traverse(o => { o.userData.live = true; }); outer.renderOrder = 5; edges.renderOrder = 6; return grp; }

export function build(scene, ctx) {
  const w = V.build(scene, ctx), {spec, M} = ctx, G = spec.giant ?? {}, L = w.village.data, mtn = L.mountain;
  // a RIDGE: extra titan peaks (library VB.titanMountain, no cave) beside / behind the location's mountain, so the giant rises behind a broad skyline
  if (mtn && G.ridge?.length) { const kit = VB.createKit({M, night: false, look4: ctx.look4, dusk: spec.look4 === 'dusk'}), toward = new T.Vector2(-mtn.at[0], -mtn.at[2]).normalize();
    for (const [i, r] of G.ridge.entries()) { const m = VB.titanMountain(kit, {at: [mtn.at[0] + toward.y * r.side - toward.x * (r.back ?? 0), 0, mtn.at[2] - toward.x * r.side - toward.y * (r.back ?? 0)], r: r.r, h: r.h, seed: r.seed ?? 20 + i, cave: false}); m.name = 'ridgeMountain'; scene.add(m); } }
  const mm = G.snowMountain !== false && mtn ? snowMountain(scene, M) : null;
  const g = IG.buildIceGiant(GI, {M}), root = new T.Group(); root.name = 'sunsetGiant'; root.add(g.root);
  let scale = G.scale ?? 1;
  if (G.rise && mtn) { scale = IG.riseScale(g.bind.span, mtn.h, G.frac ?? g.P.rise.frac);
    const toward = new T.Vector2(-mtn.at[0], -mtn.at[2]).normalize(), back = G.behind ?? 0;   // stand behind the peak, facing the plaza
    const yAt = mtn.h + (G.lift ?? 0) - g.bind.riseFrom * scale;   // shoulder line at the ridge (+ lift)
    root.position.set(mtn.at[0] - toward.x * back + (G.side ?? 0) * toward.y, yAt, mtn.at[2] - toward.y * back - (G.side ?? 0) * toward.x);
    root.rotation.y = Math.atan2(toward.x, toward.y) + (G.yaw ?? 0) * Math.PI / 180; }
  else { root.position.set(...(G.at ?? [0, 0, 0])); root.position.y -= g.bind.minY * scale; root.rotation.y = (G.yaw ?? 0) * Math.PI / 180; }
  g.root.scale.setScalar(scale); scene.add(root);
  if (G.fog === false) root.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.fog = false; });   // a hill-sized giant ~450 studs out sits past the dusk fog far (420): keep it readable like the mountain (fog: false)
  const fall = G.snowFall !== false ? IG.createSnowFall(g, {n: G.snowFallN ?? 380, size: G.snowFallSize ?? .1}) : null; if (fall) g.root.add(fall.points);
  const slide = G.slide && mtn ? snowSlide(mtn, {dir: Math.atan2(-mtn.at[0], -mtn.at[2]), ...(G.slide === true ? {} : G.slide)}) : null; if (slide) scene.add(slide.points);
  const blocks = (G.iceBlocks ?? []).map((b, i) => { const m = iceBlock(M, {seed: i + 1, ...b}); scene.add(m); return m; });
  const st = {face: G.face ?? 'neutral', anim: G.anim ?? 'idle', yaw: null, t: 0};
  const pose = t => { st.t = t; const tt = st.hold ?? (G.t0 ?? 0) + t; if (st.yaw !== null) root.rotation.y = st.yaw * Math.PI / 180; g.setState({anim: st.anim, t: tt, face: st.face, rise: !!G.rise}); fall?.update(tt); slide?.update(tt); };
  const api = {giant: g, root, scale, blocks, mountain: mm, bind: g.bind};
  if (typeof window !== 'undefined') window.__sunset = api;
  return {...w, sunset: api,
    update(t) { w.update?.(t); pose(t); },
    setState(k, v) { if (k === 'giantFace' && v != null) st.face = v; else if (k === 'giantYaw' && v != null) st.yaw = +v; else if (k === 'giantAnim' && v != null) st.anim = v; else if (k === 'giantT') st.hold = v == null ? null : +v; else return; pose(st.t); } };
}
