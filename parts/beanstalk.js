// parts/beanstalk.js — RIG-1 BEANSTALK KIT (opt-in; nothing loads it unless asked). "THE LAST FLOOR": one colossal bean stalk from the Roots to the Last Floor.
// ONE CODE PATH (LESSONS 7): the stalk IS the kraken arm chain (parts/kraken.js armSpec / radiusAt / fkJoints / helixJoints / spine / surfaceAt on the rig bones of
// parts/kraken-arm.json, "Octopus rig" by Dirk.z, CC-BY-4.0, credited in docs/LIBRARY.md) stood upright at stalk scale. Nothing of the kraken's look is reused:
// no suckers, no eye, no skin, no water. kraken.js is imported, never changed.
//   · shape: 17 rig bones × STALK.scale.sub joints, L = lengthK × deckL studs, base radius = beam / 2, one gentle continuous taper (kraken cone mode, tipR floor),
//     a round cross-section (the rig ring clamped to STALK.scale.round) + shallow lengthwise fibre ridges (render part);
//   · surface: Poly Haven CC0 bark (assets/realism.json slot `stalk_bark`, scripts/v2/fetch-assets.py) tinted green-brown (STALK.bark.tint), look5 PBR;
//   · leaves: one big leaf per cloud tier (a platform just under the tier) + the FIRST LEAF near the ground + small leaves between (phyllotaxis 137.5°), on the surface;
//   · vine: a thin second vine spirals the stalk = kraken helixJoints in the stalk's rest frame, mapped onto the posed stalk (it rides the lean / bend);
//   · cloud tiers: five discs (Mist, Rain, White, Gold, Last Floor) centred on the chain at their arc s, normal = the chain tangent there → they tilt with the lean;
//   · motion: presets as DATA (STALK.motion: still, lean, sway (wind), bend (load at the top), straighten) blended by a timeline, pure in t (LESSONS 10).
// Pure part (Node-testable): STALK, stalkSpec, vineSpec, stalkParams, stalkJoints, stalkStill, stalkSpine, tierFrames, leafLayout, leafPlace, vineRest, vinePoints, tipOffset.
// Render part (three): createStalk(T, {arm, patch, bark}) → {group, spec, set(J) → {F, tiers, leaves, vine}, materials}.
import {armSpec, radiusAt, profileAt, fkJoints, helixJoints, spine, surfaceAt, EASE} from './kraken.js';

export const STALK = {
  // L = 12 × 100 = 1200 studs (the hero R6 ≈ 5 studs: ~230 hero heights), base Ø 48 studs, gentle taper (≈ .5 × the base radius under the Last Floor), never below tipR.
  // Scale set by the cloud giant (~300 studs, palm ≥ 6 × the kid): his arms must close round the stalk under the Last Floor (row 37), so the top stays ≥ Ø 20.
  scale: {deckL: 100, lengthK: 12, beam: 48, sub: 4, cone: .28, tipR: 6, tipFrom: .7, round: [.97, 1.03]},
  mesh: {rings: 480, seg: 96, ridges: 11, ridgeK: .035, uvAround: 4},
  bark: {slot: 'stalk_bark', tint: '#9aa877', roughness: .92, normalScale: 1.1, envMapIntensity: 1},   // green-brown: the CC0 bark albedo × a moss-green multiply (material colour, no grade)
  // five cloud tiers ringing the stalk (names = the story's clouds; colour read only from tint, no labels)
  tiers: [
    {name: 'mist',  s: .20, r: 130, tint: '#c3c8cc'},
    {name: 'rain',  s: .38, r: 150, tint: '#a9b3bd'},
    {name: 'white', s: .56, r: 160, tint: '#f4f4f2'},
    {name: 'gold',  s: .74, r: 150, tint: '#f1dcaa'},
    {name: 'last',  s: .92, r: 120, tint: '#fbfbfa'},
  ],
  cloud: {layers: 3, thick: 8, puffs: 90, puffR: [5, 11], opacity: .92},
  leaves: {bigLen: 40, smallLen: [9, 16], perGap: 7, firstS: .005, below: .012, golden: 137.508, colour: '#4d6a2c', vein: '#6f8a43', back: '#5e7a3a', roughness: .6},
  vine: {lengthK: 19, beam: 4.5, cone: .3, tipR: .8, sub: 16, pitchK: 40, stopS: .955, gap: .55},   // vine radius × gap = how far its axis sits outside the bark
  // FK parameter poses (kraken fkJoints vocabulary): lean (deg from vertical toward yaw), curl (total bend deg toward the top, weights (i+1)^bias), twist, sway (deg,
  // travelling wave per bone; the stalk has 68 bones so a tenth of a degree is a visible wind), swayHz. out = 1 always: the whole stalk stands above the ground.
  motion: {
    rest:       {to: {lean: 0, curl: 0, bias: 2, twist: 0, sway: 0, swayHz: .12}},
    still:      {dur: 1, ease: 'inOut', to: {lean: 0, curl: 0, sway: 0}},
    lean:       {dur: 3, ease: 'inOut', to: {lean: 4, sway: .03}},                // the year's lean: pose {lean: deg} (C1 birthday photos: 2°, 4°, 7° …)
    sway:       {dur: 2, ease: 'inOut', to: {sway: .05, swayHz: .1}},           // wind; a climbing day = a bigger sway (C3)
    bend:       {dur: 2.5, ease: 'inOut', to: {curl: 24, bias: 3.4, sway: .05}},  // load at the top (Crest's palace, the crisis): the top bows over
    straighten: {dur: 4, ease: 'out', to: {lean: 0, curl: 0, sway: .02}},         // the payoff: back to straight
  },
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- specs (pure): the kraken armSpec at stalk / vine scale
export const stalkSpec = (arm, o = {}) => armSpec(arm, {...STALK.scale, ...o});
export const vineSpec = (arm, o = {}) => { const V = {...STALK.vine, ...o}; return armSpec(arm, {deckL: 100, lengthK: V.lengthK, beam: V.beam, cone: V.cone, tipR: V.tipR, sub: V.sub, tipFrom: .7, round: [1, 1]}); };

// ---- timeline (pure): seq = [{preset, t0, dur?, pose?}] → the FK parameters at t. Each segment eases from the previous segment's end pose to its own.
const paramsOf = seg => ({...STALK.motion.rest.to, ...(STALK.motion[seg.preset]?.to ?? {}), ...(seg.pose ?? {})});
export function stalkParams(seq, t) {
  if (!seq?.length) return {...STALK.motion.rest.to};
  for (const s of seq) if (!STALK.motion[s.preset]) throw new Error('beanstalk: unknown motion preset ' + s.preset);
  let k = 0; while (k + 1 < seq.length && t >= seq[k + 1].t0) k++;
  const seg = seq[k], M = STALK.motion[seg.preset], to = paramsOf(seg); if (k === 0 && t >= seg.t0) return to;
  if (t < seg.t0) return paramsOf({preset: 'rest'});   // before the first segment: rest
  const from = paramsOf(seq[k - 1]), u = clamp((t - seg.t0) / (seg.dur ?? M.dur ?? 1)), e = (EASE[seg.ease ?? M.ease] ?? EASE.inOut)(u), p = {};
  for (const key of Object.keys(to)) p[key] = lerp(from[key] ?? to[key], to[key], e);
  return p;
}
// the joints at t: kraken fkJoints with out = 1 (the base on the ground at y = ground, the whole chain above it)
export function stalkJoints(spec, seq, t, {anchor = [0, 0], yaw = 0, ground = 0} = {}) { return fkJoints(spec, {...stalkParams(seq, t), out: 1}, {anchor, yaw, wl: ground, t}); }
// a still pose as a one-segment sequence (look-dev, birthday photos): stalkStill({lean: 4})
export const stalkStill = (pose = {}) => [{preset: 'still', t0: -1e6, pose}];

// ---- the swept spine (pure): kraken spine(spec, J) = the centre line (centripetal Catmull-Rom through the joints) + radius per ring. The stalk has no underside,
// so its ring frames are re-derived by parallel transport from world +x (kraken's curvature-following normal is undefined on a perfectly straight chain, and would
// turn the bark and the vine whenever the lean changes): the same bark / leaf / vine angle θ sits at the same place at lean 0, 4 and 8°.
export function stalkSpine(spec, J, rings = STALK.mesh.rings) {
  const F = spine(spec, J, rings); let n = null;
  for (const f of F) { const t = f.t, ref = n ?? (Math.abs(t[0]) > .9 ? [0, 0, 1] : [1, 0, 0]); n = nrm(sub(ref, mul(t, dot(ref, t)))); f.n = n; f.b = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]; }
  return F;
}
// ---- frames on the swept spine F (stalkSpine) at arc fraction s (pure)
function frameAt(F, s) { const x = clamp(s) * (F.length - 1), i = Math.min(F.length - 2, Math.floor(x)), f = x - i, A = F[i], B = F[i + 1];
  return {c: add(A.c, mul(sub(B.c, A.c), f)), t: nrm(add(mul(A.t, 1 - f), mul(B.t, f))), n: nrm(add(mul(A.n, 1 - f), mul(B.n, f))), r: lerp(A.r, B.r, f), s}; }
// the cloud tiers: centre on the chain, normal = the chain tangent (they tilt with the lean); tiltDeg = the angle from level
export function tierFrames(F, tiers = STALK.tiers) { return tiers.map(T0 => { const f = frameAt(F, T0.s); return {...T0, c: f.c, normal: f.t, rStalk: f.r, tiltDeg: Math.acos(clamp(f.t[1], -1, 1)) * 180 / Math.PI}; }); }

// ---- leaves (pure): layout in (s, θ, size); placement on the posed surface
export function leafLayout(spec, tiers = STALK.tiers, o = STALK.leaves) {
  const out = [], G = o.golden * Math.PI / 180; let th = .4, k = 0;
  const big = s => { out.push({s, th, len: o.bigLen, big: true, k: k++}); th += G; };
  big(o.firstS);   // the FIRST LEAF: barely off the ground (row 2)
  const ss = [o.firstS, ...tiers.map(q => q.s - o.below)];
  for (let i = 0; i < tiers.length; i++) {
    const a = ss[i], b = ss[i + 1];
    for (let j = 1; j <= o.perGap; j++) { const s = a + (b - a) * j / (o.perGap + 1), r = radiusAt(spec, s) / spec.R0, f = ((k * 7919) % 97) / 97;   // deterministic size jitter
      out.push({s, th, len: lerp(o.smallLen[0], o.smallLen[1], f) * (.7 + .3 * r), big: false, k: k++}); th += G; }
    big(b);   // one big leaf per tier, just under the cloud
  }
  return out;
}
// attach point on the bark (kraken surfaceAt), the blade direction (radial out, lifted 18°) and the stalk tangent there
export function leafPlace(spec, F, L) {
  const p = surfaceAt(spec, F, L.s, L.th, 0), f = frameAt(F, L.s), radial = nrm(sub(sub(p, f.c), mul(f.t, dot(sub(p, f.c), f.t)))), lift = 18 * Math.PI / 180;
  return {p, out: nrm(add(mul(radial, Math.cos(lift)), mul(f.t, Math.sin(lift)))), up: f.t, radial, len: L.len, big: L.big, s: L.s};
}

// ---- the vine (pure): kraken helixJoints round the stalk axis in the REST frame (straight, vertical, axis at the origin), then mapped onto the posed spine:
// a rest point (x, y, z) → arc s = y / L, angle θ round the axis → the posed bark at (s, θ) + the vine's own radius × gap (it rides the lean and the bend).
export function vineRest(spec, vspec, o = STALK.vine) {
  const {helix} = helixJoints(vspec, {at: [0, 0], y0: 0, r: spec.R0, from: [1, 0], dir: 1}, {startS: 0, pitchK: o.pitchK, squeeze: 0});
  return helix.map(([x, y, z]) => ({s: y / spec.L, th: Math.atan2(z, x)})).filter(q => q.s <= o.stopS);
}
export function vinePoints(spec, vspec, F, rest, o = STALK.vine) {
  return rest.map((q, i) => { const vr = radiusAt(vspec, i / Math.max(1, rest.length - 1)); return {p: surfaceAt(spec, F, q.s, q.th, vr * o.gap), r: vr, s: q.s}; });
}
// the top's horizontal offset from the base (studs) — the lean you read on screen
export function tipOffset(J) { const a = J[0], b = J[J.length - 1]; return Math.hypot(b[0] - a[0], b[2] - a[2]); }

// ---- render part (three) ------------------------------------------------------------------------------------------------------------------------------------------
// bark = {map, normalMap, roughnessMap} THREE textures from the CC0 cache (strict: createStalk throws naming the slot when a map is missing; LESSONS 4)
export function createStalk(T, {arm, patch = m => m, bark, opts = {}} = {}) {
  if (!bark?.map || !bark?.normalMap) throw new Error('beanstalk: bark textures missing (assets/realism.json slot ' + STALK.bark.slot + ')');
  const spec = stalkSpec(arm, opts.scale), vspec = vineSpec(arm, opts.vine), group = new T.Group(); group.name = 'beanstalk';
  const B = STALK.bark, M = STALK.mesh;
  for (const t of [bark.map, bark.normalMap, bark.roughnessMap].filter(Boolean)) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; }
  const barkMat = patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap, roughnessMap: bark.roughnessMap ?? null, color: new T.Color(B.tint), roughness: B.roughness, metalness: 0,
    normalScale: new T.Vector2(B.normalScale, B.normalScale), envMapIntensity: B.envMapIntensity}));
  // ---- the stalk tube (rings × seg), swept on the kraken spine each set(J); radius = radiusAt × profileAt × (1 + fibre ridges)
  const RN = M.rings, SG = M.seg, nv = RN * (SG + 1), pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [], rf = new Float32Array(nv);
  { let vcum = 0; for (let r = 0; r < RN; r++) { const s = r / (RN - 1); if (r) vcum += spec.L / (RN - 1) / radiusAt(spec, s);
      for (let k = 0; k <= SG; k++) { const i = r * (SG + 1) + k, th = k / SG * 2 * Math.PI; uv[i * 2] = k / SG * M.uvAround; uv[i * 2 + 1] = vcum * M.uvAround / (2 * Math.PI);
        rf[i] = profileAt(spec, s, th) * (1 + M.ridgeK * Math.sin(M.ridges * th + 2.1 * Math.sin(s * 9.3)) * (.6 + .4 * Math.sin(s * 41 + k * .7))); } } }
  for (let r = 0; r < RN - 1; r++) for (let k = 0; k < SG; k++) { const a = r * (SG + 1) + k, b = a + SG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nv * 3), 3)); g.setIndex(idx);
  const stalk = new T.Mesh(g, barkMat); stalk.name = 'stalk'; stalk.frustumCulled = false; group.add(stalk);
  // ---- the vine: a tube through vinePoints (same bark, darker + greener)
  const vineMat = patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap, roughnessMap: bark.roughnessMap ?? null, color: new T.Color('#7f9560'), roughness: B.roughness, metalness: 0, normalScale: new T.Vector2(.8, .8), envMapIntensity: B.envMapIntensity}));
  const vineRestPts = vineRest(spec, vspec), VS = 10; let vine = null;
  // ---- leaves: one blade geometry (bean leaf: heart-ovate, pointed tip, cupped, midrib + veins in a canvas normal / colour map), instanced
  const leafCanvas = (() => { const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), L = STALK.leaves;
    x.fillStyle = L.colour; x.fillRect(0, 0, W, H); x.strokeStyle = L.vein; x.lineCap = 'round';
    x.lineWidth = 10; x.beginPath(); x.moveTo(W / 2, H); x.lineTo(W / 2, 0); x.stroke();   // midrib (v = along the blade)
    x.lineWidth = 4; for (let k = 1; k <= 7; k++) { const y = H - k * H / 8.3; for (const sgn of [-1, 1]) { x.beginPath(); x.moveTo(W / 2, y); x.quadraticCurveTo(W / 2 + sgn * W * .2, y - 30, W / 2 + sgn * W * .46, y - 70); x.stroke(); } }
    let sd = 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; x.globalAlpha = .08; for (let k = 0; k < 900; k++) { x.fillStyle = rnd() < .5 ? '#2f4419' : '#86a258'; x.fillRect(rnd() * W, rnd() * H, 3 + rnd() * 9, 3 + rnd() * 9); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const leafGeo = (() => { const NU = 24, NV = 28, P = [], U = [], I = [];   // blade along +x (0..1), width ±w(x) along z, cupped (y) and drooping toward the tip
    for (let j = 0; j <= NV; j++) { const x = j / NV, w = .42 * Math.pow(Math.sin(Math.PI * Math.min(1, x * 1.08)), .85) * (1 - .25 * x) + (x < .06 ? .05 * (1 - x / .06) : 0);
      for (let i = 0; i <= NU; i++) { const v = i / NU * 2 - 1, z = v * w, y = .12 * v * v * w * 2 - .16 * x * x; P.push(x, y, z); U.push(i / NU, x); } }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals(); return q; })();
  const leafMat = patch(new T.MeshStandardMaterial({map: leafCanvas, color: '#ffffff', roughness: STALK.leaves.roughness, metalness: 0, side: T.DoubleSide, envMapIntensity: .9}));
  const layout = leafLayout(spec), leaves = new T.InstancedMesh(leafGeo, leafMat, layout.length); leaves.name = 'leaves'; leaves.frustumCulled = false; group.add(leaves);
  // a petiole (short stem) per leaf, instanced
  const petGeo = new T.CylinderGeometry(.5, .7, 1, 10, 1).translate(0, .5, 0), pets = new T.InstancedMesh(petGeo, vineMat, layout.length); pets.frustumCulled = false; group.add(pets);
  // ---- cloud tiers: stacked soft discs (radial alpha + noise) + puffs on the rim; each tier is a group oriented by its frame
  const cloudTex = (() => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S);
    const hash = (i, j) => { const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); }, vn = (u, v) => { const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, s = q => q * q * (3 - 2 * q);
      return lerp(lerp(hash(i, j), hash(i + 1, j), s(fu)), lerp(hash(i, j + 1), hash(i + 1, j + 1), s(fu)), s(fv)); };
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { const u = xx / S * 2 - 1, v = yy / S * 2 - 1, r = Math.hypot(u, v); let n = 0, a = .5, f = 4; for (let o = 0; o < 5; o++) { n += a * vn(u * f + 9, v * f + 3); a *= .5; f *= 2; }
      const edge = 1 - clamp((r - .55 - .3 * (n - .5)) / .3), al = clamp(edge * (.55 + .7 * n)), i = (yy * S + xx) * 4, gv = Math.round(al * 255); im.data.set([gv, gv, gv, 255], i); }
    x.putImageData(im, 0, 0); return new T.CanvasTexture(c); })();
  const C = STALK.cloud, tierGroups = STALK.tiers.map((q, ti) => { const tg = new T.Group(); tg.name = 'tier-' + q.name;
    const mat = patch(new T.MeshStandardMaterial({color: q.tint, roughness: 1, metalness: 0, transparent: true, alphaMap: cloudTex, opacity: C.opacity, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1.1}));
    for (let l = 0; l < C.layers; l++) { const d = new T.Mesh(new T.CircleGeometry(q.r * (1 - l * .12), 96).rotateX(-Math.PI / 2), mat); d.position.y = (l - (C.layers - 1) / 2) * C.thick; d.rotation.y = l * 1.7; d.renderOrder = 3; tg.add(d); }
    const pm = patch(new T.MeshStandardMaterial({color: q.tint, roughness: 1, metalness: 0, envMapIntensity: 1.1})), pg = new T.IcosahedronGeometry(1, 3), puffs = new T.InstancedMesh(pg, pm, C.puffs), m4 = new T.Matrix4();
    let sd = 11 + ti * 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < C.puffs; k++) { const a = rnd() * 2 * Math.PI, rr = q.r * (.45 + .5 * Math.sqrt(rnd())), R = lerp(C.puffR[0], C.puffR[1], rnd()) * (q.r / 50);
      m4.compose(new T.Vector3(Math.cos(a) * rr, (rnd() - .4) * C.thick, Math.sin(a) * rr), new T.Quaternion(), new T.Vector3(R * 1.3, R * .45, R)); puffs.setMatrixAt(k, m4); }
    puffs.frustumCulled = false; tg.add(puffs); group.add(tg); return tg; });
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _y = new T.Vector3(0, 1, 0), _x = new T.Vector3(1, 0, 0);
  function set(J) {
    const F = stalkSpine(spec, J, RN);
    for (let r = 0; r < RN; r++) { const f = F[r]; for (let k = 0; k <= SG; k++) { const th = k / SG * 2 * Math.PI, i = r * (SG + 1) + k, rr = f.r * rf[i], c = Math.cos(th), s = Math.sin(th);
        for (let q = 0; q < 3; q++) pos[i * 3 + q] = f.c[q] + (f.n[q] * c + f.b[q] * s) * rr; } }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    { const N = g.attributes.normal.array; for (let r = 0; r < RN; r++) { const a0 = r * (SG + 1) * 3, a1 = (r * (SG + 1) + SG) * 3; for (let c = 0; c < 3; c++) { const v = (N[a0 + c] + N[a1 + c]) / 2; N[a0 + c] = N[a1 + c] = v; } } g.attributes.normal.needsUpdate = true; }
    g.computeBoundingSphere();
    // vine
    const vp = vinePoints(spec, vspec, F, vineRestPts); if (vine) { group.remove(vine); vine.geometry.dispose(); }
    { const curve = new T.CatmullRomCurve3(vp.map(q => new T.Vector3(...q.p))), segs = vp.length * 2, tg = new T.TubeGeometry(curve, segs, 1, VS, false), P = tg.attributes.position, Nn = tg.attributes.normal;
      for (let i = 0; i <= segs; i++) { const f = i / segs, r = radiusAt(vspec, f) * (vp.length - 1) / Math.max(1, vp.length - 1), c = curve.getPointAt(f); for (let k = 0; k <= VS; k++) { const j = i * (VS + 1) + k; P.setXYZ(j, c.x + Nn.getX(j) * r, c.y + Nn.getY(j) * r, c.z + Nn.getZ(j) * r); } }
      P.needsUpdate = true; tg.computeBoundingSphere(); vine = new T.Mesh(tg, vineMat); vine.name = 'vine'; vine.frustumCulled = false; group.add(vine); }
    // leaves: blade +x → out, blade normal ≈ the plane spanned by out and the stalk tangent's horizontal side
    const placed = layout.map(L => leafPlace(spec, F, L));
    placed.forEach((L, i) => { const o = new T.Vector3(...L.out), side = new T.Vector3().crossVectors(new T.Vector3(...L.up), o).normalize(), up = new T.Vector3().crossVectors(o, side).normalize();
      const basis = new T.Matrix4().makeBasis(o, up, side.negate()); _q.setFromRotationMatrix(basis);
      _m.compose(new T.Vector3(...L.p).addScaledVector(o, -.4), _q, new T.Vector3(L.len, L.len, L.len)); leaves.setMatrixAt(i, _m);
      const pl = Math.max(1, L.len * .14), pr = Math.max(.12, L.len * .025); _q.setFromUnitVectors(_y, o); _m.compose(new T.Vector3(...L.p).addScaledVector(o, -.6), _q, new T.Vector3(pr, pl + .6, pr)); pets.setMatrixAt(i, _m); });
    leaves.instanceMatrix.needsUpdate = true; pets.instanceMatrix.needsUpdate = true;
    // cloud tiers
    const tf = tierFrames(F); tf.forEach((q, i) => { tierGroups[i].position.set(...q.c); tierGroups[i].quaternion.setFromUnitVectors(_y, new T.Vector3(...q.normal)); });
    return {F, tiers: tf, leaves: placed, vine: vp};
  }
  return {group, spec, vspec, set, stalk, leaves, tiers: tierGroups, layout, materials: {barkMat, vineMat, leafMat}, get vine() { return vine; }};
}
