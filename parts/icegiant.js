// parts/icegiant.js — Sunset Giant (ICE GIANT) kit: ONE code path for the look-dev tiles and the episode (LESSONS 7). Data = parts/icegiant.json.
// Base mesh + rig + idle/walk/flinch clips = "Fire/Ice/Stone Golem" by umask007 (CC-BY 3.0) from "GOLEM" by hendori-sama (CC-BY 4.0), textures
// Yughues (assets/LICENSES.md; glTF by scripts/v2/icegiant-import.py). Ours on top, all rigid on rig bones: ONE big centred pale-blue glowing eye
// (sclera HDR glow → bloom under post 'cine', iris + pupil, gaze bone), upper + lower lid bones, a heavy two-slab frost BROW on brow bones
// (inner-up = sad), cheek bones, a mouth ribbon driven by three mouth bones (corners up = smile, down = sad), a parted frost beard + jaw
// icicles on the jaw bone, snow caps (head + shoulders, placed by raycast on the bind mesh), a faded orange scarf patch. Face states are DATA
// (preset.faces neutral | tired | smile), `mixFace` blends them; clips idle | walk | flinch only (never attack / die); `rise` = arms-down pose.
// Everything is a pure function of (t, state): setState({anim, t, face, rise}). Meshes are userData.live (never baked).
import * as T from 'three';

export const CLIPS = ['idle', 'walk', 'flinch'];
const D2R = Math.PI / 180;
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }   // pure, seeded
const lerp = (a, b, w) => a + (b - a) * w;
// pure: blend two face states (numbers + gaze pair)
export function mixFace(a, b, w) { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = Array.isArray(a[k] ?? b[k]) ? (a[k] ?? b[k]).map((v, i) => lerp(a[k]?.[i] ?? v, b[k]?.[i] ?? v, w)) : lerp(a[k] ?? 0, b[k] ?? 0, w); return o; }
// pure: lid edge elevation (radians, + = above the eye's equator) for an upper-lid closure c (0 open → 1 shut) and a lower-lid raise l
export const upperEdge = c => (62 - 142 * c) * D2R;
export const lowerEdge = l => (-75 + 70 * l) * D2R;
// pure: the model-space span used for the "rise" scale (shoulder line → top of the mesh) and the scale that makes it frac × mountain height
export const riseScale = (span, mountainH, frac = .6) => frac * mountainH / span;

export async function preloadIceGiant(base, file = 'parts/icegiant.json') {
  const P = await (await fetch(new URL(file, base))).json();
  const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(new URL(P.model, base).href);   // LESSONS 4: a missing model throws (no stand-in)
  for (const c of P.anims) if (!gltf.animations.some(a => a.name === c)) throw Error('ice giant: missing clip ' + c);
  return {P, gltf};
}

function material(M, pattern, color, opts = {}) {   // LIBRARY procedural PBR surfaces (parts/materials.js std: snow / ice / crystal)
  const m = M?.std ? M.std(pattern, color, {hero: true}) : new T.MeshStandardMaterial({color});
  Object.assign(m, opts); return m; }

function facet(geo, seed, amt) { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, R = rng(seed), key = new Map();   // seeded jitter, welded by position
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!key.has(k)) key.set(k, [(R() - .5) * amt, (R() - .5) * amt, (R() - .5) * amt]); const d = key.get(k); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]); }
  g.computeVertexNormals(); return g; }

export function buildIceGiant({P, gltf}, {M = null} = {}) {
  const root = new T.Group(); root.name = 'iceGiant';
  const model = gltf.scene; root.add(model); root.updateMatrixWorld(true);
  const bones = {}; let body = null; model.traverse(o => { if (o.isBone) { bones[o.name] = o; bones[o.name.replace(/\./g, '')] = o; } if (o.isSkinnedMesh) body = o; });   // GLTFLoader drops the dots (shoulder.L → shoulderL)
  for (const o of Object.values(bones)) if (/^(shoulder|upperhand|arm|eyebrow\d|hip|leg\d|foot)(L|R)$/.test(o.name)) bones[o.name.replace(/(L|R)$/, '.$1')] = o;
  if (!body) throw Error('ice giant: no skinned mesh');
  const need = ['head', 'jaws', 'chest', 'shoulder.L', 'shoulder.R', 'upperhand.L', 'upperhand.R']; for (const n of need) if (!bones[n]) throw Error('ice giant: missing bone ' + n);
  // body: the golem's own ice maps, cooled + muted
  const b0 = body.material, bm = new T.MeshPhysicalMaterial({map: b0.map, normalMap: b0.normalMap, side: b0.side, clearcoat: P.body.clearcoat ?? 0, clearcoatRoughness: P.body.clearcoatRoughness ?? .2}); body.material = bm; bm.name = 'giantIce';   // glossy ice (clear coat over the golem's ice maps)
  bm.color = new T.Color(P.body.tint); bm.roughness = P.body.roughness; bm.metalness = 0; bm.envMapIntensity = P.body.envMapIntensity;
  if (bm.normalScale) bm.normalScale.set(P.body.normalScale, P.body.normalScale); if (P.body.emissive) { bm.emissive = new T.Color(P.body.emissive); bm.emissiveIntensity = P.body.emissiveIntensity ?? .4; }   // faint cold inner glow (ice translucency) body.frustumCulled = false; body.name = 'giantBody';
  const iceM = material(M, 'ice', P.icicles.color, {roughness: .15, transparent: true, opacity: .82, envMapIntensity: 1.2});
  const glowOf = o => o.emissive ? {emissive: new T.Color(o.emissive), emissiveIntensity: o.emissiveIntensity ?? .3} : {};   // cold bounce on frost under a warm key
  const frostM = material(M, 'crystal', P.brow.color, {roughness: .45, envMapIntensity: 1.0, flatShading: true, ...glowOf(P.brow)});
  const beardM = material(M, 'snow', P.beard.color, {roughness: .9, side: T.DoubleSide, ...glowOf(P.beard)});
  const snowM = material(M, 'snow', P.snowColor, {roughness: .85, ...(P.snowEmissive ? {emissive: new T.Color(P.snowEmissive[0]), emissiveIntensity: P.snowEmissive[1]} : {})});
  const skinM = bm.clone(); skinM.name = 'giantLid';

  // spaces: an Object3D at the model origin with identity world rotation, re-parented onto a bone (keeps world) → children use model coordinates
  const space = (bone, name) => { const o = new T.Object3D(); o.name = name; root.add(o); root.updateMatrixWorld(true); bones[bone].attach(o); return o; };
  const face = space('head', 'giantFace'), jaw = space('jaws', 'giantJaw'), chest = space('chest', 'giantChest');
  const bone = (parent, name, at) => { const b = new T.Bone(); b.name = name; b.position.set(...at); parent.add(b); b.userData.base = b.position.clone(); return b; };

  // EYE: one big centred eye replaces the golem's two slits; sclera glows (HDR colour → bloom), iris + pupil caps give the gaze
  const E = P.eye, eye = bone(face, 'eye', E.at), lidU = bone(face, 'lid', E.at), lidL = bone(face, 'lowerLid', E.at);
  const glowCol = new T.Color(E.glow).multiplyScalar(E.hdr), eg = new T.SphereGeometry(E.r, 48, 32), sc = [], sp = eg.attributes.position;   // sclera: brightest facing out, deeper blue to the rim
  for (let i = 0; i < sp.count; i++) { const f = Math.max(0, sp.getZ(i) / E.r), k = .45 + .55 * f ** .6; sc.push(glowCol.r * k, glowCol.g * k, glowCol.b * (.8 + .2 * k)); } eg.setAttribute("color", new T.Float32BufferAttribute(sc, 3));
  const sclera = new T.Mesh(eg, new T.MeshBasicMaterial({vertexColors: true}));
  sclera.name = 'giantEye'; eye.add(sclera);
  const irisTex = (() => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = rng(91);   // radial streaks + a dark limbal ring
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const a = R() * Math.PI * 2, l = .25 + .75 * R(); x.strokeStyle = `rgba(${R() < .5 ? '30,70,130' : '200,235,255'},${.15 + .25 * R()})`; x.lineWidth = 1 + 2 * R(); x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * 128 * l, 128 + Math.sin(a) * 128 * l); x.stroke(); }
    const g = x.createRadialGradient(128, 128, 90, 128, 128, 128); g.addColorStop(0, 'rgba(10,30,60,0)'); g.addColorStop(1, 'rgba(10,30,60,.85)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const cap = (r, ang, col, k = 1, map = null) => { const g = new T.SphereGeometry(r, 48, 8, 0, Math.PI * 2, 0, ang); g.rotateX(Math.PI / 2);
    if (map) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / (2 * r * Math.sin(ang)), .5 + p.getY(i) / (2 * r * Math.sin(ang))); }
    return new T.Mesh(g, new T.MeshBasicMaterial({color: new T.Color(col).multiplyScalar(k), map})); };
  const iris = cap(E.r * 1.004, Math.asin(E.irisR / E.r), E.iris, E.irisK ?? 1.25, irisTex), pupil = cap(E.r * 1.008, Math.asin(E.pupilR / E.r), E.pupil); iris.name = 'giantIris'; pupil.name = 'giantPupil'; eye.add(iris, pupil);
  const cornea = new T.Mesh(new T.SphereGeometry(E.r * 1.02, 40, 24), new T.MeshStandardMaterial({color: '#ffffff', transparent: true, opacity: .08, roughness: .04, metalness: 0, envMapIntensity: .25, depthWrite: false})); cornea.name = 'giantCornea'; eye.add(cornea);   // wet highlight
  const lidGeo = (lower) => new T.SphereGeometry(E.r * E.lidPad, 40, 14, 0, Math.PI * 2, lower ? Math.PI / 2 : 0, Math.PI / 2);
  lidU.add(Object.assign(new T.Mesh(lidGeo(false), skinM), {name: 'giantLidU'})); lidL.add(Object.assign(new T.Mesh(lidGeo(true), skinM), {name: 'giantLidL'}));
  // eye socket rim: a faceted ice ring that frames the eye (reads at 390 px)
  const rim = new T.Mesh(facet(new T.TorusGeometry(E.socket?.[0] ?? E.r * 1.1, E.socket?.[1] ?? E.r * .16, 7, 24), 3, .02), skinM);   // heavy socket: also covers the golem's own eye slits rim.position.set(...E.at); rim.position.z += E.r * .25; rim.name = 'giantSocket'; face.add(rim);

  // BROW: two heavy frost slabs, each pivoting at its OUTER end (bones brow.L / brow.R); spikes of frost on top
  const B = P.brow, brows = {}, browM = material(M, 'snow', P.brow.color, {roughness: .85, ...glowOf(P.brow)});   // frost 'hair' like the beard (smooth), crystal spikes on top
  const browSpikeM = frostM;
  for (const s of [1, -1]) { const b = bone(face, s > 0 ? 'brow.L' : 'brow.R', [s * B.half, B.y, B.z]), R = rng(s > 0 ? 21 : 22);
    const g = new T.SphereGeometry(1, 28, 14), p = g.attributes.position;   // lumpy frost ridge, thicker at the inner end, heavy overhang toward the eye
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .14 * Math.sin(x * 9 + s) * Math.sin(z * 7), inner = .75 + .35 * (1 - x) / 2;
      p.setXYZ(i, -s * (B.len + x * B.len) * 1, y * B.thick * inner * k + (y < 0 ? -.02 * z : 0), z * B.depth * k); }
    g.computeVertexNormals(); const parts = [g.toNonIndexed()];
    for (let i = 0; i < B.spikes; i++) { const c = new T.ConeGeometry(.035 + .02 * R(), .16 + .12 * R(), 5); c.rotateX(-.7 - .4 * R()); c.rotateZ(s * (.2 + .3 * R())); c.translate(-s * B.len * (.4 + 1.4 * i / B.spikes), B.thick * .8, -.04 - .05 * R()); parts.push(c.toNonIndexed()); }
    const m = new T.Mesh(parts[0], browM), sp = new T.Mesh(mergeNonIndexed(parts.slice(1)), browSpikeM); m.name = sp.name = 'giantBrow'; b.add(m, sp); brows[s] = b; }

  // CHEEKS: faceted ice mounds under the eye, lifted by the smile
  const C = P.cheeks, cheeks = [1, -1].map(s => { const b = bone(face, s > 0 ? 'cheek.L' : 'cheek.R', [s * C.x, C.y, C.z]); b.add(Object.assign(new T.Mesh(facet(new T.IcosahedronGeometry(C.r, 1), 30 + s, .03), skinM), {name: 'giantCheek'})); b.scale.set(1.2, .8, .7); return b; });

  // MOUTH: three bones (corners + centre); a dark lens ribbon (rebuilt from the bones each state) + a pale lower-lip ridge
  const Mo = P.mouth, mL = bone(face, 'mouth.L', [Mo.half, Mo.y, Mo.z]), mC = bone(face, 'mouth.C', [0, Mo.y, Mo.z]), mR = bone(face, 'mouth.R', [-Mo.half, Mo.y, Mo.z]);
  const mouthGeo = new T.BufferGeometry(), NM = 24, mouth = new T.Mesh(mouthGeo, new T.MeshBasicMaterial({color: Mo.color, side: T.DoubleSide})); mouth.name = 'giantMouth'; face.add(mouth);
  const lipGeo = new T.BufferGeometry(), lip = new T.Mesh(lipGeo, skinM); lip.name = 'giantLip'; face.add(lip);
  const zAt = x => Mo.z - (Mo.bend ?? 1.0) * x * x;
  function rebuildMouth(open) {
    const a = mR.position, c = mC.position, b = mL.position, up = [], dn = [];
    for (let i = 0; i <= NM; i++) { const u = i / NM, x = lerp(a.x, b.x, u), w = 4 * u * (1 - u), yLine = (1 - u) * (1 - u) * a.y + 2 * u * (1 - u) * (2 * c.y - (a.y + b.y) / 2) + u * u * b.y;   // quadratic through the 3 bones
      up.push([x, yLine + w * Mo.r * .6, zAt(x) + .015]); dn.push([x, yLine - w * (Mo.r * .6 + open * .12), zAt(x) + .015]); }
    const pos = []; for (let i = 0; i < NM; i++) pos.push(...up[i], ...dn[i], ...up[i + 1], ...up[i + 1], ...dn[i], ...dn[i + 1]);
    mouthGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); mouthGeo.computeBoundingSphere();
    const lp = [], rr = Mo.r * .9; for (let i = 0; i < NM; i++) for (const [p, q] of [[dn[i], dn[i + 1]]]) { const p0 = [p[0], p[1] - rr * .7, p[2]], q0 = [q[0], q[1] - rr * .7, q[2]], p1 = [p[0], p[1] - rr * 1.6, p[2] - rr * .6], q1 = [q[0], q[1] - rr * 1.6, q[2] - rr * .6];
      lp.push(...p, ...p0, ...q, ...q, ...p0, ...q0, ...p0, ...p1, ...q0, ...q0, ...p1, ...q1); }
    lipGeo.setAttribute('position', new T.Float32BufferAttribute(lp, 3)); lipGeo.computeVertexNormals(); lipGeo.computeBoundingSphere(); }

  // BEARD (parted: the chin + mouth stay clear) + jaw ICICLES, on the jaw bone
  // FROST BEARD: one combed sheet hanging from under the mouth, following the face's curve, bulging out, vertical grooves, a jagged row of
  // pointed strand tips, parted in the middle (chin + mouth stay clear)
  const Bd = P.beard, shards = []; { const NU = 64, NV = 18, pos = [], uvs = [], idx = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = i / NU * 2 - 1, v = j / NV, x = u * Bd.half, tipAt = .5 + .5 * Math.cos(u * Math.PI * Bd.tips), len = (1 - .35 * u * u) * (1 + Bd.tip * (tipAt - .5)),
        part = Math.abs(u) < Bd.part / Bd.half ? 1 - Bd.partDepth * (1 - Math.abs(u) / (Bd.part / Bd.half)) : 1, vv = v * len * part;
      const y = Bd.top - vv * (Bd.top - Bd.bottom) - .1 * u * u, z = Bd.z - Bd.curve * x * x + Bd.bulge * Math.sin(Math.PI * Math.min(1, v * .9)) + Bd.groove * Math.sin(u * Bd.grooves * Math.PI) * (.3 + v) - .05 * v * v;
      pos.push(x + .06 * u * v * v, y, z); uvs.push(u * 2, v * 3); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a0 = j * (NU + 1) + i, b0 = a0 + 1, c0 = a0 + NU + 1, d0 = c0 + 1; idx.push(a0, c0, b0, b0, c0, d0); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); shards.push(g.toNonIndexed()); }
  const beard = new T.Mesh(mergeNonIndexed(shards), beardM); beard.name = 'giantBeard'; face.add(beard);   // on the head (the clip's jaw swings)
  const Ic = P.icicles, RI = rng(Ic.seed), icis = [];
  for (let i = 0; i < Ic.n; i++) { const s = i % 2 ? 1 : -1, len = lerp(Ic.len[0], Ic.len[1], RI()), g = new T.ConeGeometry(lerp(Ic.rad[0], Ic.rad[1], RI()), len, 6); g.rotateX(Math.PI); g.translate(s * lerp(Ic.x[0], Ic.x[1], RI()), Ic.y - len / 2 + .12 * RI(), Ic.z - .1 * RI()); icis.push(g.toNonIndexed()); }
  const icicles = new T.Mesh(mergeNonIndexed(icis), iceM); icicles.name = 'giantIcicles'; face.add(icicles);

  // SNOW caps on head + shoulders: raycast down onto the bind mesh, a soft lumpy flattened blob, re-parented to its bone
  const ray = new T.Raycaster(); body.updateMatrixWorld(true); body.geometry.computeBoundingSphere();
  const caps = [];
  P.snow.forEach((sn, k) => { const Rs = rng(60 + k);   // a cluster of soft lumps, each dropped onto the bind mesh (conforms; never a floating plate)
    for (let j = 0; j < (sn.lumps ?? 1); j++) { const a = j / (sn.lumps ?? 1) * Math.PI * 2 + Rs(), rr = j ? sn.spread * (.6 + .4 * Rs()) : 0, ox = sn.at[0] + Math.cos(a) * rr, oz = sn.at[1] + Math.sin(a) * rr * .7;
      ray.set(new T.Vector3(ox, 12, oz), new T.Vector3(0, -1, 0)); const hit = ray.intersectObject(body, false).find(h => h.point.y < (sn.maxY ?? 99)); if (!hit) { if (j) continue; throw Error('ice giant: snow cap ' + k + ' missed the mesh'); }
      const r = sn.r * (j ? .65 + .3 * Rs() : 1), g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, ph = [Rs() * 6, Rs() * 6];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = Math.max(p.getY(i), -.2), z = p.getZ(i), n = 1 + .15 * Math.sin(x * 4 + ph[0]) * Math.sin(z * 3.5 + ph[1]); p.setXYZ(i, x * r * n, y * r * .55 * n, z * r * n); }
      g.computeVertexNormals(); const m = new T.Mesh(g, snowM); m.name = 'giantSnow'; m.position.copy(hit.point); m.position.y += r * .05; root.add(m); root.updateMatrixWorld(true); bones[sn.bone].attach(m); caps.push(m); } });

  // SCARF: one faded orange knitted band tied round the left upper arm (+ two short tails): the one warm, worn thing it keeps
  const Sc = P.scarf, sg = []; { const hitAt = (o, d) => { ray.set(new T.Vector3(...o), new T.Vector3(...d)); return ray.intersectObject(body, false)[0]?.point ?? null; };
    const x = Sc.x, top = hitAt([x, 12, .4], [0, -1, 0]), bot = hitAt([x, -5, .4], [0, 1, 0]), fr = hitAt([x, 3.6, 12], [0, 0, -1]), bk = hitAt([x, 3.6, -12], [0, 0, 1]);
    if (!top || !bot || !fr || !bk) throw Error('ice giant: scarf arm probe missed');
    const cy = (top.y + bot.y) / 2, cz = (fr.z + bk.z) / 2, ry = (top.y - bot.y) / 2 * Sc.pad, rz = (fr.z - bk.z) / 2 * Sc.pad, N = 24;
    for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, mid = (a0 + a1) / 2, len = Math.hypot(ry * (Math.cos(a1) - Math.cos(a0)), rz * (Math.sin(a1) - Math.sin(a0))) * 1.1;
      const seg = new T.BoxGeometry(Sc.w * (1 + .1 * Math.sin(i * 1.9)), len, .09); seg.rotateX(mid); seg.translate(x + .03 * Math.sin(i * 2.7), cy + Math.cos(mid) * ry * 0 + Math.sin(mid) * ry, cz + Math.cos(mid) * rz); sg.push(seg.toNonIndexed()); }
    for (const k of [0, 1]) { const tl = new T.BoxGeometry(Sc.tail.w, Sc.tail.len * (1 - .25 * k), .08); tl.translate(0, -Sc.tail.len * (1 - .25 * k) / 2, 0); tl.rotateZ(.25 - .5 * k); tl.rotateX(-.15); tl.translate(x + (k ? .08 : -.08), cy - ry * .2, cz + rz * 1.02); sg.push(tl.toNonIndexed()); } }
  const scarfM = new T.MeshStandardMaterial({color: Sc.color, roughness: .95}); if (M?.std) { const f = M.std('woodPlanks', Sc.color, {hero: true}); scarfM.normalMap = f.normalMap; scarfM.normalScale = new T.Vector2(.35, .35); }
  const armSpace = space(Sc.bone, 'giantArmBand'), scarf = new T.Mesh(mergeNonIndexed(sg), scarfM); scarf.name = 'giantScarf'; armSpace.add(scarf);

  root.traverse(o => { if (o.isMesh) { o.userData.live = true; o.castShadow = false; o.frustumCulled = o.isSkinnedMesh ? false : o.frustumCulled; } });

  // animation: one AnimationMixer, ONE clip at a time, time set absolutely (stateless in t)
  const bindQ = new Map(); model.traverse(o => { if (o.isBone) bindQ.set(o, o.quaternion.clone()); });
  const armBones = P.armsDown ? Object.values(bones).filter((o, i, a) => a.indexOf(o) === i && P.armsDown.bones.some(n => o.name.replace(/\.?(L|R)$/, '') === n)) : [];
  const mixer = new T.AnimationMixer(model), actions = Object.fromEntries(P.anims.map(n => [n, mixer.clipAction(gltf.animations.find(a => a.name === n))])); let cur = null;
  const box0 = new T.Box3().setFromObject(body), riseFrom = bones[P.rise.from === 'shoulder' ? 'shoulder.L' : P.rise.from].getWorldPosition(new T.Vector3()).y - P.rise.fromDrop;
  const q = new T.Quaternion(), qa = new T.Quaternion(), qp = new T.Quaternion();
  const qm = new T.Quaternion();
  function rotateWorld(b, axis, ang) { model.getWorldQuaternion(qm); b.parent.getWorldQuaternion(qp); b.getWorldQuaternion(q); qa.setFromAxisAngle(new T.Vector3(...axis).applyQuaternion(qm), ang); b.quaternion.copy(qp.invert().multiply(qa).multiply(q)); }   // axis in MODEL space (survives the giant's yaw)
  function setFace(f) {
    eye.rotation.set(-(f.gaze?.[1] ?? 0) * D2R, (f.gaze?.[0] ?? 0) * D2R, 0);
    lidU.rotation.x = -upperEdge(f.lid); lidL.rotation.x = -lowerEdge(f.lower);
    for (const s of [1, -1]) { const b = brows[s]; b.rotation.z = -s * (f.browInner + B.tilt) * D2R; b.position.copy(b.userData.base); b.position.y += f.browY; }
    for (const [k, b] of cheeks.entries()) { b.position.copy(b.userData.base); b.position.y += .07 * f.cheek; b.position.z += .02 * f.cheek; b.scale.set(1.2 + .15 * f.cheek, .8 + .15 * f.cheek, .7); }
    for (const [b, s] of [[mL, 1], [mR, -1]]) { b.position.copy(b.userData.base); b.position.y += .09 * f.corner; b.position.x -= s * .025 * Math.abs(f.corner); }
    mC.position.copy(mC.userData.base); mC.position.y -= .025 * f.corner;
    rebuildMouth(f.open); }
  function setState({anim = 'idle', t = 0, face: f = 'neutral', rise = false} = {}) {
    if (!actions[anim]) throw Error('ice giant: no clip ' + anim + ' (idle | walk | flinch only)');
    if (cur !== anim) { mixer.stopAllAction(); actions[anim].play(); cur = anim; }
    mixer.setTime(t); root.updateMatrixWorld(true);
    if (P.armsDown && anim === 'idle') { const A = P.armsDown; for (const b of armBones) b.quaternion.copy(bindQ.get(b)); root.updateMatrixWorld(true);   // the clip's idle curls the forearms (rig skinning): arms hang from bind instead
      for (const s of [1, -1]) { const side = s > 0 ? 'L' : 'R'; rotateWorld(bones['shoulder.' + side], [0, 0, 1], -s * A.shoulder * D2R); root.updateMatrixWorld(true); rotateWorld(bones['upperhand.' + side], [0, 0, 1], -s * A.upperhand * D2R); root.updateMatrixWorld(true); } }
    setFace(typeof f === 'string' ? P.faces[f] : f); root.updateMatrixWorld(true); }
  setState();
  return {root, bones, body, P, setState, faces: P.faces, eyeWorld: () => sclera.getWorldPosition(new T.Vector3()), parts: {sclera, iris, pupil, mouth, beard, icicles, scarf, caps},
    bind: {minY: box0.min.y, maxY: box0.max.y, riseFrom, span: box0.max.y - riseFrom, eyeY: E.at[1]}};
}

function mergeNonIndexed(list) { const gs = list.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of gs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of gs) { if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('uv', new T.BufferAttribute(uv, 2)); return out; }

// SNOW SLIDE: powder + clumps falling from the giant's shoulder caps (stateless in t: particle i's path is a closed form of (i, t))
export function createSnowFall(g, {n = 420, seed = 5, period = 3.2, size = .12} = {}) {
  const R = rng(seed), src = g.parts.caps.filter(m => /shoulder|upperhand|chest/.test(m.parent?.name ?? '')), P0 = [];
  for (let i = 0; i < n; i++) P0.push({c: i % Math.max(1, src.length), dx: (R() - .5) * 1.1, dz: (R() - .5) * .8, ph: R(), vx: (R() - .5) * .5, vz: .2 + .5 * R(), s: .5 + R()});
  const geo = new T.BufferGeometry(), pos = new Float32Array(n * 3); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const tex = (() => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const pts = new T.Points(geo, new T.PointsMaterial({color: '#f4f8ff', size, map: tex, transparent: true, depthWrite: false, opacity: .9, sizeAttenuation: true}));
  pts.name = 'giantSnowFall'; pts.userData.live = true; pts.frustumCulled = false;
  const v = new T.Vector3(), inv = new T.Matrix4();
  function update(t) { if (!src.length) return; pts.parent?.updateMatrixWorld(true); inv.copy(pts.parent?.matrixWorld ?? new T.Matrix4()).invert();
    for (let i = 0; i < n; i++) { const p = P0[i], u = ((t / period + p.ph) % 1 + 1) % 1, tt = u * period; src[p.c].getWorldPosition(v); v.applyMatrix4(inv);   // in the parent (giant model) space
      pos[i * 3] = v.x + p.dx + p.vx * tt; pos[i * 3 + 1] = v.y - .5 * 2.2 * tt * tt * p.s; pos[i * 3 + 2] = v.z + p.dz + p.vz * tt; }
    geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere(); }
  return {points: pts, update};
}
