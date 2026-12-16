// parts/icegiant.js — Sunset Giant kit v2 (look-dev round 2): ONE code path for the look-dev tiles and the episode (LESSONS 7). Data = parts/icegiant.json.
// Owner brief: ancient, cold, heavy — a mountain that stood up. Big blocks + sharp ridges, nothing round in the face, no drawn lines.
// Base mesh + rig + idle/walk/flinch clips = "Fire/Ice/Stone Golem" by umask007 (CC-BY 3.0) from "GOLEM" by hendori-sama (CC-BY 4.0)
// (assets/LICENSES.md). Its crystal spike fan (UV island) and its head triangles are CUT; the body wears parts/granitesnow.js (CC0 granite +
// snow on up-facing surfaces). Ours on top, all rigid on rig bones: a HUNCHED pose (spine + chest forward, head low between the shoulders,
// shoulders lifted, long arms), a stone HEAD of chamfered blocks (overhanging brow ledge on brow bones, dark recess, TWO small emissive slit
// eyes + bloom halo, cheek / nose / lip blocks, a 3-block JAW that cracks open into a smile over a lit inner glow), shoulder + back PEAKS,
// CC0 snowy PINES on them (scale cue), an ICICLE BEARD (frozen waterfall) on the jaw — ice ONLY there. Face states are DATA
// (preset.faces neutral | tired | kind; 'smile' = kind), `mixFace` blends them; clips idle | walk | flinch only (never attack / die).
// `grip` = analytic two-bone IK: both hands to model-space targets (frame 0: gripping two ridge peaks).
// Everything is a pure function of (t, state): setState({anim, t, face, grip}). Meshes are userData.live (never baked).
import * as T from 'three';
import {graniteSnowMaterial, addSnow, loadSlot} from './granitesnow.js';

export const CLIPS = ['idle', 'walk', 'flinch'];
const D2R = Math.PI / 180;
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }   // pure, seeded
const lerp = (a, b, w) => a + (b - a) * w;
// pure: blend two face states (numbers lerp; colours as hex strings blend in linear RGB)
export function mixFace(a, b, w) { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[k] ?? b[k], y = b[k] ?? a[k];
  o[k] = typeof x === 'string' ? '#' + new T.Color(x).lerp(new T.Color(y), w).getHexString() : lerp(x, y, w); } return o; }
// pure: the model-space span used for the "rise" scale and the scale that makes it frac × mountain height
export const riseScale = (span, mountainH, frac = .6) => frac * mountainH / span;
// pure: is a triangle cut? (crystal UV island: u < cu && v > cv; or the golem's own head: head-bone weight > w)
export const cutCrystal = (u, v, [cu, cv]) => u < cu && v > cv;
// pure: two-bone IK elbow point (law of cosines) for root a, target t, lengths l1 l2, pole p (arrays) → elbow [x,y,z]
export function elbowPoint(a, t, l1, l2, p) { const d0 = [t[0] - a[0], t[1] - a[1], t[2] - a[2]], dl = Math.hypot(...d0), d = Math.min(Math.max(dl, Math.abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4), u = d0.map(v => v / dl);
  const pa = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], pd = pa[0] * u[0] + pa[1] * u[1] + pa[2] * u[2], pr = pa.map((v, i) => v - pd * u[i]), pn = Math.hypot(...pr) || 1, n = pr.map(v => v / pn);
  const ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca)); return a.map((v, i) => v + l1 * (ca * u[i] + sa * n[i])); }

export async function preloadIceGiant(base, file = 'parts/icegiant.json', {standIn = false} = {}) {
  const P = await (await fetch(new URL(file, base))).json();
  const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js'), gl = new GLTFLoader();
  const gltf = await gl.loadAsync(new URL(P.model, base).href);   // LESSONS 4: a missing model throws (no stand-in)
  for (const c of P.anims) if (!gltf.animations.some(a => a.name === c)) throw Error('ice giant: missing clip ' + c);
  const {tex, manifest} = await loadSlot(base, P.graniteSlot);
  if (!tex && !standIn) throw Error('ice giant: missing CC0 granite (farm cache slot ' + P.graniteSlot + ')');
  const pe = manifest?.models?.[P.pineModel]; let pine = null;
  if (pe) pine = (await gl.loadAsync(new URL(`renders/cache/assets/${pe.id}/${pe.file}`, base).href)).scene;
  else if (!standIn) throw Error('ice giant: missing CC0 pine (farm cache model ' + P.pineModel + ')');
  return {P, gltf, tex, pine, standIn: !tex || !pine};
}

// a chamfered stone block: a box whose 8 corners are cut (bevel planes = sharp ridges), seeded jitter, flat shaded
export function blockGeo([w, h, d], seed = 1, {chamfer = .26, jitter = .16} = {}) {
  const c = chamfer, R = rng(seed), V = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {   // each corner → 3 points (cut corner)
    V.push([sx * (1 - c), sy, sz], [sx, sy * (1 - c), sz], [sx, sy, sz * (1 - c)]); }
  const pts = V.map(([x, y, z]) => new T.Vector3(x * w / 2 * (1 + (R() - .5) * jitter), y * h / 2 * (1 + (R() - .5) * jitter), z * d / 2 * (1 + (R() - .5) * jitter)));
  return hull(pts);
}
function hull(pts) { const {ConvexGeometry} = HULL; if (!ConvexGeometry) throw Error('ice giant: ConvexGeometry not loaded'); const g = new ConvexGeometry(pts); g.computeVertexNormals(); return g; }
const HULL = {};
export async function loadHull() { if (!HULL.ConvexGeometry) HULL.ConvexGeometry = (await import('three/addons/geometries/ConvexGeometry.js')).ConvexGeometry; }
// a wedge (nose): a ridge in front, wider at the bottom
function wedgeGeo([w, h, d], seed = 1) { const R = rng(seed), j = () => 1 + (R() - .5) * .12;
  return hull([[0, h / 2, d / 2 * .6], [0, -h / 2, d / 2], [-w * .18, h / 2, -d / 2], [w * .18, h / 2, -d / 2], [-w / 2, -h / 2, -d / 2], [w / 2, -h / 2, -d / 2], [-w * .3, -h / 2, d * .1], [w * .3, -h / 2, d * .1]].map(([x, y, z]) => new T.Vector3(x * j(), y * j(), z * j()))); }
// a sharp rock peak: an n-sided pyramid with a jittered ring + a shoulder ring (ridges), leaning
function peakGeo({r, h, sides = 5, seed = 1}) { const R = rng(seed), pts = [];
  for (let i = 0; i < sides; i++) { const a = (i + R() * .5) / sides * Math.PI * 2, rr = r * (.8 + .35 * R()); pts.push(new T.Vector3(Math.cos(a) * rr, 0, Math.sin(a) * rr)); const b = a + Math.PI / sides, r2 = r * (.45 + .2 * R()); pts.push(new T.Vector3(Math.cos(b) * r2, h * (.42 + .15 * R()), Math.sin(b) * r2)); }
  pts.push(new T.Vector3((R() - .5) * r * .3, h, (R() - .5) * r * .3)); return hull(pts); }

export function buildIceGiant({P, gltf, tex, pine, standIn}, {M = null} = {}) {
  if (!HULL.ConvexGeometry) throw Error('ice giant: call loadHull() in preload');
  const root = new T.Group(); root.name = 'iceGiant';
  const model = gltf.scene; root.add(model); root.updateMatrixWorld(true);
  const bones = {}; let body = null; model.traverse(o => { if (o.isBone) { bones[o.name] = o; } if (o.isSkinnedMesh) body = o; });
  for (const o of Object.values(bones)) { const m = o.name.match(/^(.*?)(L|R)$/); if (m && /^(shoulder|upperhand|arm|eyebrow\d|hip|leg\d|foot|indexf\d|widef\d|thumb\d|Thumb\d)$/.test(m[1])) bones[m[1] + '.' + m[2]] = o; }
  if (!body) throw Error('ice giant: no skinned mesh');
  for (const n of ['head', 'jaws', 'chest', 'spine', 'Bone', 'shoulder.L', 'shoulder.R', 'upperhand.L', 'upperhand.R', 'arm.L', 'arm.R', 'indexf1.L', 'indexf1.R']) if (!bones[n]) throw Error('ice giant: missing bone ' + n);
  // CUT: the crystal spike fan (its UV island) + the golem's own head (replaced by the stone head)
  { const g = body.geometry, uv = g.attributes.uv, J = g.attributes.skinIndex, W = g.attributes.skinWeight, idx = g.index.array, names = body.skeleton.bones.map(b => b.name);
    const headJ = new Set(P.cut.headBones.map(n => names.indexOf(n.replace('.', ''))).filter(i => i >= 0)), keep = [];
    const cutV = i => { if (cutCrystal(uv.getX(i), uv.getY(i), P.cut.crystalUV)) return true; let w = 0; for (let k = 0; k < 4; k++) if (headJ.has(J.getComponent(i, k))) w += W.getComponent(i, k); return w > P.cut.headWeight; };
    for (let i = 0; i < idx.length; i += 3) if (!(cutV(idx[i]) || cutV(idx[i + 1]) || cutV(idx[i + 2]))) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    const ng = g.clone(); ng.setIndex(keep); ng.computeVertexNormals(); body.geometry = ng; }
  const S = P.stone, stoneOpts = {tex, standIn, rock: S.rock, crevice: S.crevice, scale: S.scale, snowFrom: S.snowFrom, snowTo: S.snowTo, breakup: S.breakup, bump: S.bump, strata: S.strata, sparkle: S.sparkle};
  body.material = graniteSnowMaterial({...stoneOpts, skinned: true}); body.name = 'giantBody'; body.frustumCulled = false;
  const stoneM = graniteSnowMaterial({...stoneOpts, flat: true});
  const darkM = new T.MeshStandardMaterial({color: P.head.dark, roughness: 1, metalness: 0}); darkM.name = 'giantRecess';

  // spaces: an Object3D at the model origin with identity world rotation, re-parented onto a bone (keeps world) → children use bind model coordinates
  const space = (bone, name) => { const o = new T.Object3D(); o.name = name; root.add(o); root.updateMatrixWorld(true); bones[bone].attach(o); return o; };
  const bone = (parent, name, at) => { const b = new T.Bone(); b.name = name; b.position.set(...at); parent.add(b); b.userData.base = b.position.clone(); bones[name] = b; return b; };
  const place = (parent, geo, mat, at, rot = [0, 0, 0], origin = [0, 0, 0], name = 'giantStone') => { const m = new T.Mesh(geo, mat); m.name = name; m.position.set(at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]); m.rotation.set(...rot.map(v => v * D2R)); parent.add(m); return m; };
  const H = P.head, faceSpace = space('head', 'giantFace');
  // HEAD SCALE (opt-in P.head.scale about P.head.pivot, bind model coords; look-dev 4 GIANT PROPORTIONS): every head block, the brow ledge,
  // jaw, eyes + halos, mouth glow and the icicle beard (on the jaw) live in this group, so they shrink together; default 1 = unchanged.
  const face = new T.Group(); face.name = 'giantHeadScale'; faceSpace.add(face);
  if (H.scale && H.scale !== 1) { const k = H.scale, pv = H.pivot ?? [0, 0, 0]; face.scale.setScalar(k); face.position.set(pv[0] * (1 - k), pv[1] * (1 - k), pv[2] * (1 - k)); face.updateMatrixWorld(true); }

  // HEAD: chamfered blocks (cheeks on their own bones for the smile lift)
  const cheeks = [];
  for (const b of H.blocks) { let m; if (b.bone) { let cb = bones[b.bone]; if (!cb) { cb = bone(face, b.bone, b.at); cb.userData.at = b.at; cb.userData.side = b.at[0] > 0 ? 1 : -1; cheeks.push(cb); } m = place(cb, blockGeo(b.size, b.seed, {chamfer: b.chamfer ?? .26, jitter: b.jitter ?? .16}), stoneM, b.at, b.rot, cb.userData.at); } else m = place(face, b.wedge ? wedgeGeo(b.size, b.seed) : blockGeo(b.size, b.seed, {chamfer: b.chamfer ?? .26, jitter: b.jitter ?? .16}), stoneM, b.at, b.rot); m.userData.part = b.n; }   // part = the block's name (look-dev masks: face box)
  place(face, new T.BoxGeometry(...H.recess.size), darkM, H.recess.at, [0, 0, 0], [0, 0, 0], 'giantRecess');
  if (H.crown) place(face, peakGeo(H.crown), stoneM, H.crown.at, [H.crown.lean[0], 0, H.crown.lean[1]], [0, 0, 0], 'giantCrown');   // a rocky ridge on the crown (no flat box top)
  // BROW LEDGE: two heavy slabs, each pivoting at its BACK edge (front droops = sag), outer ends tilted down
  const brows = {}; for (const s of [1, -1]) { const B = H.brow, piv = [s * B.half, B.at[0], B.pivotZ], b = bone(face, s > 0 ? 'brow.L' : 'brow.R', piv);
    place(b, blockGeo(B.size, B.seed + (s > 0 ? 0 : 1), {chamfer: .22}), stoneM, [s * B.half, B.at[0], B.at[1]], [0, 0, -s * B.tilt], piv, 'giantBrow'); brows[s] = b; }
  // EYES: two small slit crystals of light under the ledge (no sclera, no pupil) + an additive bloom halo each
  const E = P.eyes, eyeMats = [], halos = [], haloTex = glowTexture();
  const eyes = [1, -1].map(s => { const m = new T.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), g = new T.OctahedronGeometry(1, 0); g.scale(...E.size); eyeMats.push(m);
    const e = place(face, g, m, [s * E.at[0], E.at[1], E.at[2]], [0, 0, 0], [0, 0, 0], 'giantEye');
    const h = new T.Sprite(new T.SpriteMaterial({map: haloTex, color: '#ffffff', transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: E.haloOpacity, toneMapped: false}));
    h.scale.setScalar(E.halo); h.position.set(s * E.at[0], E.at[1], E.at[2] + .06); h.name = 'giantEyeHalo'; h.renderOrder = 7; face.add(h); halos.push(h); return e; });
  // JAW: centre block on a jaw bone (pivot behind), two corner blocks on their own bones (hinged at the inner edge) → a smile opens a ∪ crack
  const J = H.jaw, jaw = bone(face, 'jaw', J.pivot); place(jaw, blockGeo(J.centre.size, 61), stoneM, J.centre.at, [0, 0, 0], J.pivot, 'giantJaw');
  const corners = [1, -1].map(s => { const piv = [s * J.corner.pivotX, J.centre.at[1] + J.centre.size[1] / 2 - .04, J.corner.at[2]], b = bone(jaw, s > 0 ? 'jaw.L' : 'jaw.R', [piv[0] - J.pivot[0], piv[1] - J.pivot[1], piv[2] - J.pivot[2]]);
    place(b, blockGeo(J.corner.size, 62 + s), stoneM, [s * J.corner.at[0], J.corner.at[1], J.corner.at[2]], [0, s * J.corner.rotY, 0], piv, 'giantJaw'); b.userData.piv = piv; return b; });
  // MOUTH GLOW: a curved (∪) seam of light INSIDE the stone (hidden while the jaw is shut; the smile cracks it open)
  const mg = H.mouthGlow, mouthM = new T.MeshBasicMaterial({color: '#000000', toneMapped: false});
  { const segs = []; for (let i = 0; i < mg.n; i++) { const x = -mg.half + 2 * mg.half * i / (mg.n - 1), g = new T.BoxGeometry(...mg.size); g.rotateZ(Math.atan(2 * mg.curve * x)); g.translate(x, mg.y + mg.curve * x * x, mg.z); segs.push(g.toNonIndexed()); }
    const m = new T.Mesh(mergeNonIndexed(segs), mouthM); m.name = 'giantMouthGlow'; face.add(m); }

  // BEARD: a frozen waterfall of tapered icicles (mixed lengths, longest in the middle) off the jaw, fused at the root by an ice band
  const Bd = P.beard, iceM = new T.MeshPhysicalMaterial({vertexColors: true, transparent: true, opacity: Bd.opacity, roughness: .22, metalness: 0, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: 1.3, emissive: new T.Color(Bd.glow), emissiveIntensity: Bd.glowK, depthWrite: false, side: T.DoubleSide});
  iceM.name = 'giantBeardIce';
  const iceGroups = {0: [], 1: [], '-1': []}, RB = rng(Bd.seed), frost = new T.Color(Bd.frost), clear = new T.Color(Bd.color);
  const colorise = (g, y0, y1) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = Math.min(1, Math.max(0, (y1 - p.getY(i)) / Math.max(.01, y1 - y0))); const col = frost.clone().lerp(clear, Math.pow(k, .5)); c.push(col.r, col.g, col.b); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; };
  for (let i = 0; i < Bd.n; i++) { const x = (RB() * 2 - 1) * Bd.x, ax = Math.abs(x) / Bd.x, centre = Math.pow(1 - ax, Bd.centreBias), len = lerp(Bd.len[0], Bd.len[1], .25 * RB() + .75 * centre * (.55 + .45 * RB())), rad = lerp(Bd.rad[0], Bd.rad[1], RB()) * (.7 + .5 * centre);
    const y = lerp(Bd.rootY[0], Bd.rootY[1], ax) + .03 * RB(), z = lerp(Bd.z[1], Bd.z[0], Math.pow(ax, 1.5)) - .18 * RB();
    const g = new T.ConeGeometry(rad, len, 5 + (i % 2), 3); const p = g.attributes.position, R2 = rng(Bd.seed * 31 + i); for (let k = 0; k < p.count; k++) { const yy = p.getY(k); p.setXYZ(k, p.getX(k) * (1 + .25 * (R2() - .5)) + .02 * Math.sin(yy * 9 + i), yy, p.getZ(k) * (1 + .25 * (R2() - .5))); }
    g.rotateX(Math.PI); g.rotateZ((RB() - .5) * .12); g.translate(x, y - len / 2, z); colorise(g, y - len, y); g.deleteAttribute('uv');
    const side = Math.abs(x) < J.corner.pivotX ? 0 : x > 0 ? 1 : -1; iceGroups[side].push(g.toNonIndexed()); }
  { const sh = Bd.sheet, g = blockGeo(sh.size, 77, {chamfer: .3, jitter: .15}); g.translate(...sh.at); colorise(g, sh.at[1] - sh.size[1], sh.at[1] + sh.size[1]); iceGroups[0].push(g.index ? g.toNonIndexed() : g); }
  const beardMeshes = [];
  for (const [k, list] of Object.entries(iceGroups)) { if (!list.length) continue; const parent = +k === 0 ? jaw : corners[+k > 0 ? 0 : 1], origin = +k === 0 ? J.pivot : [J.pivot[0] + parent.position.x, J.pivot[1] + parent.position.y, J.pivot[2] + parent.position.z];
    const g = mergeNonIndexed(list, true); g.translate(-origin[0], -origin[1], -origin[2]); const m = new T.Mesh(g, iceM); m.name = 'giantBeard'; m.renderOrder = 4; parent.add(m); beardMeshes.push(m); }

  // PEAKS: sharp rock peaks on the shoulders (the shoulders ARE peaks; the head sits low between them) + a ridge down the back
  const peakMeshes = []; for (const [i, pk] of P.peaks.entries()) { const sp = space(pk.bone, 'giantPeaks' + i), m = place(sp, peakGeo(pk), stoneM, pk.at, [pk.lean[0], 0, pk.lean[1]], [0, 0, 0], 'giantPeak'); peakMeshes.push(m); }

  // PINES (scale cue): CC0 pine instanced on the up-facing faces of the peaks; snowed by the same mask
  const pines = []; { const Pn = P.pines, R = rng(Pn.seed), ray = new T.Raycaster(); root.updateMatrixWorld(true);
    const src = pine ?? standInPine(), parts = []; src.updateMatrixWorld(true); const box = new T.Box3().setFromObject(src), ph = box.max.y - box.min.y;
    src.traverse(o => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.translate(0, -box.min.y, 0); g.scale(1 / ph, 1 / ph, 1 / ph); const mm = [].concat(o.material).map(x => { const c = x.clone(); addSnow(c, {from: .3, to: .7, breakup: .4, amount: .9, scale: 40}); return c; }); parts.push({g, m: mm.length > 1 ? mm : mm[0]}); } });
    const hits = []; let guard = 0; const bb = new T.Box3(); for (const m of peakMeshes) bb.expandByObject(m);
    while (hits.length < Pn.n && guard++ < Pn.n * 40) { const x = lerp(bb.min.x, bb.max.x, R()), z = lerp(bb.min.z, bb.max.z, R()); ray.set(new T.Vector3(x, bb.max.y + 1, z).applyMatrix4(root.matrixWorld), new T.Vector3(0, -1, 0));
      const h = ray.intersectObjects(peakMeshes, false)[0]; if (!h) continue; const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (n.y < Pn.minUp) continue;
      const local = h.object.worldToLocal(h.point.clone()); hits.push({obj: h.object, p: local, s: lerp(Pn.h[0], Pn.h[1], R()), yaw: R() * Math.PI * 2}); }
    const byObj = new Map(); for (const h of hits) { if (!byObj.has(h.obj)) byObj.set(h.obj, []); byObj.get(h.obj).push(h); }
    const q = new T.Quaternion(), M4 = new T.Matrix4(), inv = new T.Quaternion();
    for (const [obj, list] of byObj) { obj.getWorldQuaternion(inv); inv.invert(); const ws = obj.getWorldScale(new T.Vector3()).x / root.scale.x;
      for (const {g, m} of parts) { const im = new T.InstancedMesh(g, m, list.length); im.name = 'giantPine'; list.forEach((h, i) => { q.setFromAxisAngle(new T.Vector3(0, 1, 0), h.yaw).premultiply(inv); M4.compose(h.p, q, new T.Vector3(1, 1, 1).multiplyScalar(h.s / ws)); im.setMatrixAt(i, M4); }); obj.add(im); pines.push(im); } } }

  // SNOW LUMPS (opt-in P.snowLumps, look-dev 3): seeded soft snow pillows (noise-displaced, flattened icospheres) resting on the UP-FACING
  // surfaces of the head, shoulders, back and forearms (raycast down at bind pose; each glued to the bone that carries the hit). Never on the
  // brow ledge, jaw or hands: the hard convex edges stay granite (soft body, hard edges). Same granite+snow code path, all-snow mask.
  const lumps = []; if (P.snowLumps) { const SL = P.snowLumps, R = rng(SL.seed), ray = new T.Raycaster(); body.skeleton.update(); root.updateMatrixWorld(true);
    const snowM = graniteSnowMaterial({...stoneOpts, snowFrom: -2, snowTo: -1.5});
    const okBone = /^(head|chest|spine|shoulder[LR]|upperhand[LR]|arm[LR])$/, names = body.skeleton.bones.map(b => b.name), J = body.geometry.attributes.skinIndex, Wt = body.geometry.attributes.skinWeight;
    const targets = []; const hard = new Set(SL.notOn ?? []); root.traverse(o => { if (o.isMesh && (o === body || (o.material === stoneM && !hard.has(o.name) && !hard.has(o.userData.part)))) targets.push(o); });   // notOn: mesh names / head-block names kept bare
    const bb = new T.Box3().setFromObject(body); for (const m of targets) bb.expandByObject(m);
    const zone = SL.zone ?? {minY: 2.6};   // model space: shoulders / back / head / forearm tops only (no legs, no hands below the zone)
    let guard = 0; while (lumps.length < SL.n && guard++ < SL.n * 200) { const x = lerp(bb.min.x, bb.max.x, R()), z = lerp(bb.min.z, bb.max.z, R());
      ray.set(new T.Vector3(x, bb.max.y + 1, z).applyMatrix4(root.matrixWorld), new T.Vector3(0, -1, 0)); const h = ray.intersectObjects(targets, false)[0]; if (!h) continue;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (n.y < (SL.minUp ?? .6)) continue; const pm = root.worldToLocal(h.point.clone()).divideScalar(1); if (pm.y < zone.minY) continue;
      let parent = h.object; if (h.object === body) { let best = -1, bw = 0; for (let k = 0; k < 4; k++) { const w = Wt.getComponent(h.face.a, k); if (w > bw) { bw = w; best = J.getComponent(h.face.a, k); } } const bn = names[best]; if (!bn || !okBone.test(bn)) continue; parent = body.skeleton.bones[best]; }
      const r = lerp(SL.r[0], SL.r[1], R()), g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, RL = rng(SL.seed * 97 + lumps.length);
      const seedN = [RL() * 6.3, RL() * 6.3, RL() * 6.3]; for (let i = 0; i < p.count; i++) { const v = new T.Vector3().fromBufferAttribute(p, i), k = 1 + .22 * Math.sin(v.x * 3.1 + seedN[0]) * Math.sin(v.y * 2.7 + seedN[1]) + .12 * Math.sin(v.z * 5.3 + seedN[2]); v.multiplyScalar(k); v.y = v.y * (v.y > 0 ? .55 : .25); p.setXYZ(i, v.x, v.y, v.z); }
      g.computeVertexNormals(); const m = new T.Mesh(g, snowM); m.name = 'giantSnowLump'; const ws = root.getWorldScale(new T.Vector3()).x; let inHead = false; for (let o = parent; o; o = o.parent) if (o === face) inHead = true;   // look-dev 4: a lump on the (scaled) stone head shrinks with it
      m.scale.setScalar(r * ws * (.9 + .3 * RL()) * (SL.k ?? 1) * (inHead ? face.scale.x : 1)); m.position.copy(h.point).addScaledVector(n, -.08 * r * ws);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n.clone().lerp(new T.Vector3(0, 1, 0), .5).normalize()); m.rotateY(RL() * 6.3); root.add(m); m.updateMatrixWorld(true); parent.attach(m); lumps.push(m); } }

  root.traverse(o => { if (o.isMesh || o.isSprite) { o.userData.live = true; o.castShadow = false; } });

  // animation: one AnimationMixer, ONE clip at a time, time set absolutely (stateless in t); the hunch + grip are layered on top
  const invBase = body.skeleton.boneInverses.map(m => m.clone());   // look-dev 4: P.boneScale scales a bone's geometry through its inverse
  const bind0 = []; model.traverse(o => { if (o.isBone) bind0.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });   // restored before every pose (the clip may not key every bone)
  // clips sampled DIRECTLY (interpolant.evaluate(t) per track → bone): stateless in t (an AnimationMixer skips unchanged values, which a reset to bind would lose)
  const clips = Object.fromEntries(P.anims.map(n => { const c = gltf.animations.find(a => a.name === n); return [n, c.tracks.map(tr => { const pn = T.PropertyBinding.parseTrackName(tr.name), node = T.PropertyBinding.findNode(model, pn.nodeName); return node ? {node, prop: pn.propertyName, it: tr.createInterpolant(), dur: c.duration} : null; }).filter(Boolean)]; }));
  const sample = (anim, t) => { for (const {node, prop, it, dur} of clips[anim]) { const v = it.evaluate(((t % dur) + dur) % dur); if (prop === 'quaternion') node.quaternion.fromArray(v).normalize(); else if (prop === 'position') node.position.fromArray(v); else if (prop === 'scale') node.scale.fromArray(v); } };
  const box0 = new T.Box3().setFromObject(body), riseFrom = bones['shoulder.L'].getWorldPosition(new T.Vector3()).y / (root.scale.y || 1) - P.rise.fromDrop;
  const q = new T.Quaternion(), qa = new T.Quaternion(), qp = new T.Quaternion(), qm = new T.Quaternion();
  function rotateWorld(b, axis, ang) { model.getWorldQuaternion(qm); b.parent.getWorldQuaternion(qp); b.getWorldQuaternion(q); qa.setFromAxisAngle(new T.Vector3(...axis).applyQuaternion(qm), ang); b.quaternion.copy(qp.invert().multiply(qa).multiply(q)); }   // axis in MODEL space
  function alignWorld(b, from, to) { b.parent.getWorldQuaternion(qp); b.getWorldQuaternion(q); qa.setFromUnitVectors(from.clone().normalize(), to.clone().normalize()); b.quaternion.copy(qp.invert().multiply(qa).multiply(q)); }
  const wpos = o => o.getWorldPosition(new T.Vector3()), toModel = v => model.worldToLocal(v.clone()), toWorld = v => model.localToWorld(v.clone());
  // rest (opt-in, look-dev 4 proportion checker): the pose layer WITHOUT the bend (spine / chest / shoulderLift / headPitch = 0) on the bind skeleton
  function hunch(rest = false) { const Po = P.pose, k = rest ? 0 : 1;
    rotateWorld(bones.spine, [1, 0, 0], k * Po.spine * D2R); root.updateMatrixWorld(true); rotateWorld(bones.chest, [1, 0, 0], k * Po.chest * D2R); root.updateMatrixWorld(true);
    for (const s of [1, -1]) { rotateWorld(bones[s > 0 ? 'shoulder.L' : 'shoulder.R'], [0, 0, 1], k * s * Po.shoulderLift * D2R); }
    root.updateMatrixWorld(true); rotateWorld(bones.head, [1, 0, 0], k * Po.headPitch * D2R); root.updateMatrixWorld(true);
    const hw = toModel(wpos(bones.head)).add(new T.Vector3(...Po.headDrop)), nl = bones.head.parent.worldToLocal(toWorld(hw)); bones.head.position.copy(nl);
    for (const s of ['L', 'R']) for (const n of ['upperhand', 'arm']) bones[n + '.' + s].scale.set(1, Po.armScale, 1);
    // LEGS (opt-in, look-dev 4 R4): pelvisDrop = model-space y the pelvis ('Bone': hips, spine and everything above) sinks so shortened shins
    // still meet the feet (the feet hang off 'master', not the shin); legSplay = degrees each hip.L/R swings out, the feet slide out with the shins.
    if (Po.pelvisDrop) { const pw = toModel(wpos(bones.Bone)); pw.y -= Po.pelvisDrop; bones.Bone.position.copy(bones.Bone.parent.worldToLocal(toWorld(pw))); root.updateMatrixWorld(true); }
    if (Po.footLift) for (const side of ['L', 'R']) { const f = bones['foot.' + side], fw = toModel(wpos(f)); fw.y += Po.footLift; f.position.copy(f.parent.worldToLocal(toWorld(fw))); root.updateMatrixWorld(true); }   // footLift: re-plant scaled feet on the sole line
    if (Po.legSplay) for (const [s, side] of [[1, 'L'], [-1, 'R']]) { const k0 = toModel(wpos(bones['leg2.' + side])); rotateWorld(bones['hip.' + side], [0, 0, 1], s * Po.legSplay * D2R); root.updateMatrixWorld(true);
      const k1 = toModel(wpos(bones['leg2.' + side])), f = bones['foot.' + side], fw = toModel(wpos(f)); fw.x += (k1.x - k0.x) * (Po.footFollow ?? 2); f.position.copy(f.parent.worldToLocal(toWorld(fw))); root.updateMatrixWorld(true); }
    // BONE SCALES (opt-in P.boneScale, look-dev 4 GIANT PROPORTIONS): {bone: [sx, sy, sz]} in the bone's own frame (y = along the bone).
    // The bone's SKINNED GEOMETRY scales about its joint (bone-inverse × S, so nothing leaks down the chain), its child joints move with it
    // (child position × S: a length scale moves the next joint) and what rides on it (shoulder peaks, snow lumps: non-bone children) is
    // scaled with it (matrix = S × base). Bones not listed: unchanged.
    if (P.boneScale) { const sk = body.skeleton; for (const [n, sc] of Object.entries(P.boneScale)) { const b = bones[n]; if (!b) throw Error('ice giant: boneScale: no bone ' + n); const i = sk.bones.indexOf(b), S4 = new T.Matrix4().makeScale(...sc);
        if (i >= 0) sk.boneInverses[i].copy(invBase[i]).premultiply(S4);
        for (const c of b.children) { if (c.isBone) c.position.multiply(new T.Vector3(...sc)); else { c.userData.m0 ??= c.matrix.clone(); c.matrixAutoUpdate = false; c.matrix.copy(c.userData.m0).premultiply(S4); } } } }
    root.updateMatrixWorld(true); }
  function grip(G) { for (const [s, side] of [[1, 'L'], [-1, 'R']]) { const tgt = G[side]; if (!tgt) continue; const A = bones['upperhand.' + side], B = bones['arm.' + side], C = bones['indexf1.' + side];
      const a = toModel(wpos(A)), b = toModel(wpos(B)), c = toModel(wpos(C)), l1 = a.distanceTo(b), l2 = b.distanceTo(c), pole = G.pole ? [s * G.pole[0], G.pole[1], G.pole[2]] : [s * (a.x + 2), a.y - 1, a.z - 2];
      const e = new T.Vector3(...elbowPoint(a.toArray(), tgt, l1, l2, pole));
      alignWorld(A, toWorld(b).sub(toWorld(a)), toWorld(e).sub(toWorld(a))); root.updateMatrixWorld(true);
      const b2 = wpos(B), c2 = wpos(C); alignWorld(B, c2.clone().sub(b2), toWorld(new T.Vector3(...tgt)).sub(b2)); root.updateMatrixWorld(true);
      if (G.curl) for (const f of ['indexf1', 'indexf2', 'widef1', 'widef2', 'thumb1']) { const fb = bones[f + '.' + side]; if (fb) fb.rotateX(G.curl * D2R); }
      root.updateMatrixWorld(true); } }
  let faceNow = null;
  function setFace(f) { faceNow = f; const B = P.head.brow;
    for (const m of eyeMats) m.color.set(f.eye).multiplyScalar(f.eyeK); for (const h of halos) { h.material.color.set(f.eye); h.material.opacity = E.haloOpacity * f.halo; }
    for (const s of [1, -1]) { const b = brows[s]; b.position.copy(b.userData.base); b.position.y -= f.browDrop; b.rotation.set(f.browPitch * D2R, 0, 0); }
    jaw.rotation.set(f.jaw * D2R, 0, 0); corners.forEach((b, i) => b.rotation.set(0, 0, (i ? -1 : 1) * f.smile * P.smile.corner * D2R));
    for (const c of cheeks) { c.position.copy(c.userData.base); c.position.y += f.cheek; c.rotation.set(0, 0, c.userData.side * f.smile * P.smile.cheekRot * D2R); }
    mouthM.color.set(f.mouth).multiplyScalar(f.mouthK); }
  function setState({anim = 'idle', t = 0, face: f = 'neutral', grip: G = null, rest = false} = {}) {
    if (!clips[anim]) throw Error('ice giant: no clip ' + anim + ' (idle | walk | flinch only)');
    for (const [o, p, qq, sc] of bind0) { o.position.copy(p); o.quaternion.copy(qq); o.scale.copy(sc); }
    if (P.boneScale) body.skeleton.boneInverses.forEach((m, i) => m.copy(invBase[i]));
    if (!rest) sample(anim, t); root.updateMatrixWorld(true); hunch(rest); if (G) grip(G);
    setFace(typeof f === 'string' ? P.faces[f === 'smile' ? 'kind' : f] : f); root.updateMatrixWorld(true); }
  setState();
  const eyeWorld = () => eyes[0].getWorldPosition(new T.Vector3()).add(eyes[1].getWorldPosition(new T.Vector3())).multiplyScalar(.5);
  return {root, bones, body, P, setState, faces: P.faces, eyeWorld, standIn, face: () => faceNow, handWorld: side => bones['indexf1.' + side].getWorldPosition(new T.Vector3()),
    parts: {eyes, halos, beard: beardMeshes, peaks: peakMeshes, pines, jaw, brows, lumps}, stoneMaterial: stoneM,
    bind: {minY: box0.min.y, maxY: box0.max.y, riseFrom, span: box0.max.y - riseFrom, eyeY: E.at[1]}};
}

function glowTexture() { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.18, 'rgba(255,255,255,.35)'); g.addColorStop(.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
// LOCAL CODE TESTS ONLY (LESSONS 5): a stacked-cone pine when the CC0 cache is absent (the farm hard-fails instead)
function standInPine() { const g = new T.Group(), m = new T.MeshStandardMaterial({color: '#1f3a2c', roughness: .9, flatShading: true}), tr = new T.MeshStandardMaterial({color: '#3a2a20', roughness: 1});
  const trunk = new T.Mesh(new T.CylinderGeometry(.03, .05, .25, 5), tr); trunk.position.y = .12; g.add(trunk);
  for (let i = 0; i < 4; i++) { const c = new T.Mesh(new T.ConeGeometry(.32 - i * .06, .42 - i * .05, 7), m); c.position.y = .3 + i * .2; g.add(c); } g.name = 'standInPine'; return g; }

function mergeNonIndexed(list, color = false) { const gs = list.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of gs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = color ? new Float32Array(n * 3) : null; let o = 0;
  for (const g of gs) { if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); if (col) out.setAttribute('color', new T.BufferAttribute(col, 3)); return out; }

// AVALANCHE: big soft SHEETS of snow peeling off the shoulder peaks (curved ribbons, soft noisy alpha, wispy lower ends) + a few large slow
// powder billows where they break (never popcorn). Stateless in t: sheet k's shape is a closed form of (k, t). Model space (under g.root).
export function createAvalanche(g, {sheets = [], seed = 7, period = 7, billows = 10, stateless = false} = {}) {   // stateless (SUNSET fix round, opt-in): read the rest grid, not last frame's deformed vertices (no feedback / NaN)
  const grp = new T.Group(); grp.name = 'giantAvalanche'; const R = rng(seed), tex = sheetTexture(seed), puff = puffTexture();
  const mat = new T.MeshStandardMaterial({color: '#eef3fb', map: tex, alphaMap: tex, transparent: true, depthWrite: false, side: T.DoubleSide, roughness: .9, metalness: 0, emissive: '#22344f', emissiveIntensity: .35});
  const NU = 8, NV = 22, list = sheets.map((s, k) => { const geo = new T.PlaneGeometry(1, 1, NU, NV), m = new T.Mesh(geo, mat); m.name = 'avalancheSheet'; m.frustumCulled = false; m.renderOrder = 3; grp.add(m);
    const pf = Array.from({length: billows}, () => { const sp = new T.Sprite(new T.SpriteMaterial({map: puff, color: '#e8eef8', transparent: true, depthWrite: false, opacity: .5})); sp.name = 'avalanchePuff'; grp.add(sp); return {sp, a: R(), b: R(), c: R()}; });
    return {s, geo, m, pf, ph: s.phase ?? R(), rest: stateless ? Float32Array.from(geo.attributes.position.array) : null}; });
  const v = new T.Vector3();
  const anchorOf = s => { if (s.peak === undefined) return new T.Vector3(...s.at); const sp = g.parts.peaks[s.peak]?.parent; if (!sp) throw Error('avalanche: no peak ' + s.peak);   // a point on a shoulder peak (bind model coords) → giant root space, following the bone
    g.root.updateMatrixWorld(true); return g.root.worldToLocal(sp.localToWorld(new T.Vector3(...s.at))).divideScalar(1); };
  function update(t) { for (const {s, geo, pf, ph, rest} of list) { const u = ((t / (s.period ?? period) + ph) % 1 + 1) % 1, p = geo.attributes.position, L = s.len * (.55 + .45 * u), o = anchorOf(s), d = new T.Vector3(...s.dir).normalize(), side = new T.Vector3(...(s.side ?? [1, 0, 0])).normalize();
      for (let i = 0; i < p.count; i++) { const uu = (rest ? rest[i * 3] : p.getX(i)) + .5, vv = .5 - (rest ? rest[i * 3 + 1] : p.getY(i)), a = vv * L, fall = Math.max(0, a - s.slide) ;   // slide along the slope, then curl over and drop
        const w = s.w * (1 + .9 * vv) * (1 + .15 * Math.sin(uu * 6 + k3(s) + t * .7)), lat = (uu - .5) * w;
        v.copy(o).addScaledVector(d, Math.min(a, s.slide)).addScaledVector(side, lat); v.y -= fall * 1.0 + .35 * fall * fall / Math.max(.3, L) ; v.addScaledVector(d, fall * .35);
        v.y += .06 * Math.sin(uu * 9 + vv * 7 + t) * vv; p.setXYZ(i, v.x, v.y, v.z); }
      p.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
      pf.forEach((b, j) => { const vv = .55 + .45 * b.a, a = vv * L, fall = Math.max(0, a - s.slide); v.copy(o).addScaledVector(d, Math.min(a, s.slide) + fall * .35).addScaledVector(side, (b.b - .5) * s.w * 1.6); v.y -= fall + .35 * fall * fall / Math.max(.3, L) - .1;
        b.sp.position.copy(v); b.sp.scale.setScalar(s.puff * (.6 + .8 * b.c) * (.7 + .5 * u)); b.sp.material.opacity = .32 + .25 * b.c; }); } }
  return {group: grp, update};
}
const k3 = s => (s.at[0] * 3.1 + s.at[2] * 1.7) % 6.28;
function sheetTexture(seed) { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'), R = rng(seed + 100), img = x.createImageData(128, 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 128; i++) { const vv = j / 255, edge = Math.min(i, 127 - i) / 40; let n = 0; for (let o = 1; o <= 4; o++) n += Math.sin(i * .09 * o + seed * o) * Math.sin(j * .05 * o + i * .02 * o + o) / o;
    const a = Math.max(0, Math.min(1, (Math.min(1, edge) * (1 - Math.pow(vv, 1.6)) * (.75 + .35 * n)) * 1.4)), k = (j * 128 + i) * 4, w = 225 + 30 * Math.max(0, n); img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.min(255, w); img.data[k + 3] = 255 * a; }
  x.putImageData(img, 0, 0); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(0,0,0,${.12 * R()})`; x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(R() * 128, 128 + R() * 128, 4 + 14 * R(), 0, 7); x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
function puffTexture() { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), R = rng(5);
  for (let i = 0; i < 26; i++) { const px = 30 + 68 * R(), py = 30 + 68 * R(), r = 14 + 26 * R(), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
