// parts/giant.js — RIG-1 CLOUD GIANT KIT (opt-in; THE LAST FLOOR). The giant = ONE GLB generated on the farm by scripts/v2/giant.py (MPFB / MakeHuman, CC0 only):
// mesh + MakeHuman default skeleton (fingers + face bones) + 3 face variants (morph targets faceA / faceB / faceC) + a grey shell beard. One rig, three uses
// (RIG_SCOUT B): the SHADOW (same mesh, camera-hidden on layer GIANT.shadowLayer, casting onto the cloud tiers), the HANDS (framed close), the FACE.
// Look (owner guardrail): calm, elderly, cloud-pale; soft subsurface = a wrap-diffuse skin + sheen (material of the kit, every shot the same); MIST at the
// silhouette edges = soft fog cards that belong to the kit (anchored on bones, turned to the camera, pushed to the silhouette side), never a per-shot hack.
// No film / TV giant: no warts, armour, crown, two heads or snarl (judged on the look-dev sheet).
// Pure part (Node-testable): GIANT, giantScale, palmCheck, mistLayout, twoBoneElbow. Render part (three): createGiant(T, gltf, {patch}) →
//   {group, height, setVariant(name), bones, bone(name), aimBone, armIK, curlFingers, palm(side), mist(camera), shadowOnly(on), meshes}.

import {dressV2} from './giant2.js';

export const GIANT = {
  height: 330,          // studs, head top to feet (the palm must be ≥ palmK × the kid: 6 × 5.2 = 31.2 studs; the MakeHuman hand is ~9.8 % of the height → giant ≥ ~320)
  kidH: 5.2, palmK: 6,  // engine/look5.js R6P.H = the R6 kid height
  variants: ['faceA', 'faceB', 'faceC'],
  skin: {tint: '#fbf8f8', roughness: .62, sheen: .35, sheenColor: '#fff0ec', sheenRoughness: .65, specularIntensity: .35, wrap: .45, sss: '#f3c9c0', sssK: .22, envMapIntensity: 1},
  hair: {tint: '#d9d9d5', roughness: .75, alphaTest: .35},
  mist: {colour: '#eef1f6', opacity: .34, anchors: [   // bone, size (× height), push (× height, toward the silhouette side), count
    ['upperarm01.L', .10, .05, 2], ['upperarm01.R', .10, .05, 2], ['lowerarm01.L', .08, .04, 1], ['lowerarm01.R', .08, .04, 1],
    ['shoulder01.L', .09, .05, 1], ['shoulder01.R', .09, .05, 1], ['spine03', .16, .09, 3], ['spine05', .18, .10, 3], ['spine01', .20, .10, 3], ['head', .07, .05, 1]]},
  shadowLayer: 2,
  // poses as DATA: arm targets in the giant's own frame (× height; x = his left, y up, z = forward), palm normal wanted, finger curl (deg)
  poses: {
    rest: {},
    openHand: {right: {hand: [-.12, .55, .26], palm: [0, 1, 0], curl: 8}},                       // T12: right palm up in front of the chest, slightly cupped
    hug: {left: {hand: [.035, .62, .17], curl: 70}, right: {hand: [-.035, .63, .17], curl: 70}},  // T13 (row 37): both arms round the stalk in front of the chest
  },
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(...a);
export const giantScale = (rawHeight, H = GIANT.height) => H / rawHeight;
// palm length (wrist → middle-finger tip) vs the kid: pass when ≥ palmK × kidH
export function palmCheck(palmLen, G = GIANT) { const k = palmLen / G.kidH; return {palm: +palmLen.toFixed(2), kid: G.kidH, ratio: +k.toFixed(2), need: G.palmK, pass: k >= G.palmK}; }
// the mist cards: one entry per card (bone, size, push, phase); deterministic
export function mistLayout(G = GIANT) { const out = []; let k = 0; for (const [bone, size, push, n] of G.mist.anchors) for (let i = 0; i < n; i++) out.push({bone, size: size * (1 + .25 * ((k * 37) % 7) / 7), push, phase: (k++ * 2.399963) % (2 * Math.PI), i}); return out; }
// two-bone IK (pure): shoulder S, lengths a (upper), b (lower), target P, pole direction → elbow point (the target is clamped to reach)
export function twoBoneElbow(S, a, b, P, pole) {
  let d = sub(P, S), L = len(d); const Lc = Math.min(Math.max(L, Math.abs(a - b) + 1e-6), a + b - 1e-6); d = d.map(v => v / (L || 1));
  const x = (a * a - b * b + Lc * Lc) / (2 * Lc), h = Math.sqrt(Math.max(0, a * a - x * x));
  let p = sub(pole, d.map(v => v * (pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2]))); const pl = len(p) || 1; p = p.map(v => v / pl);
  return [S[0] + d[0] * x + p[0] * h, S[1] + d[1] * x + p[1] * h, S[2] + d[2] * x + p[2] * h];
}

// ---- render part (three) ------------------------------------------------------------------------------------------------------------------------------------------
export function createGiant(T, gltf, {patch = m => m, G = GIANT, bark = null, leather = null} = {}) {   // leather: RIG-3c opt-in (GIANT_V3C vest grain)
  const root = gltf.scene, group = new T.Group(); group.name = 'giant'; group.add(root);
  // three's GLTFLoader sanitises node names (PropertyBinding: '.', ':', '/', '[', ']' dropped: 'hand.L' → 'handL'), so bones are keyed by the normalised name
  const key = n => String(n).replace(/[\[\]\.:\/\s]/g, ''), meshes = [], bonesRaw = new Map(); let skel = null;
  root.traverse(o => { if (o.isBone) bonesRaw.set(key(o.name), o); if (o.isMesh) { meshes.push(o); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; if (o.skeleton) skel = o.skeleton; } });
  // the MakeHuman 'default' skeleton calls the hand bone wrist.L / wrist.R: the kit's names resolve through these aliases (first present wins)
  const ALIAS = {'hand.L': ['hand.L', 'wrist.L'], 'hand.R': ['hand.R', 'wrist.R']}, res = n => (ALIAS[n] ?? [n]).map(key).find(k => bonesRaw.has(k)) ?? key(n);
  const bones = {get: n => bonesRaw.get(res(n)), has: n => bonesRaw.has(res(n)), get size() { return bonesRaw.size; }, entries: () => bonesRaw.entries(), [Symbol.iterator]: () => bonesRaw.entries()};
  const need = ['hand.L', 'hand.R', 'upperarm01.L', 'upperarm01.R', 'lowerarm01.L', 'lowerarm01.R', 'head', 'jaw', 'finger3-1.R', 'finger3-3.R'];
  const missing = need.filter(n => !bones.has(n)); if (missing.length) throw new Error('giant: bones missing in the GLB: ' + missing.join(', ') + ' (GLB bones: ' + [...bonesRaw.keys()].slice(0, 200).join(' ') + ')');
  // scale to GIANT.height (raw = the bind-pose bounding box)
  root.updateMatrixWorld(true); const bb = new T.Box3(); for (const m of meshes) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
  const raw = bb.max.y - bb.min.y, k = giantScale(raw, G.height); root.scale.setScalar(k); root.position.y = -bb.min.y * k; group.updateMatrixWorld(true);
  // ---- materials: skin (wrap diffuse + sss tint + sheen), hair / brows / lashes / beard (grey, alpha-tested), eyes untouched
  // soft subsurface (kit material): wrap diffuse (light bleeds past the terminator) + a warm sss tint near the terminator; sheen for the soft rim
  const S = G.skin, LINE = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', wrapOk = T.ShaderChunk.lights_physical_pars_fragment.includes(LINE);
  const wrapSkin = m => { m.onBeforeCompile = sh => { sh.uniforms.uWrap = {value: S.wrap}; sh.uniforms.uSss = {value: new T.Color(S.sss)}; sh.uniforms.uSssK = {value: S.sssK};
      sh.fragmentShader = 'uniform float uWrap; uniform vec3 uSss; uniform float uSssK;\n' + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace(LINE, S.wrapDiffuseOnly
        // opt-in (RIG-2, G.skin.wrapDiffuseOnly): the wrap feeds the DIFFUSE only; the specular keeps the true N·L (a wrapped N·L lit the GGX past the terminator → white beads on silhouettes)
        ? 'float dotNLr = dot( geometryNormal, directLight.direction ); float dotNL = saturate( dotNLr ); reflectedLight.directDiffuse += ( saturate( ( dotNLr + uWrap ) / ( 1.0 + uWrap ) ) - dotNL ) * directLight.color * BRDF_Lambert( material.diffuseColor ) + uSssK * uSss * directLight.color * BRDF_Lambert( material.diffuseColor ) * smoothstep( -0.4, 0.0, dotNLr ) * ( 1.0 - smoothstep( 0.0, 0.5, dotNLr ) );'
        : 'float dotNLr = dot( geometryNormal, directLight.direction ); float dotNL = saturate( ( dotNLr + uWrap ) / ( 1.0 + uWrap ) ); reflectedLight.directDiffuse += uSssK * uSss * directLight.color * BRDF_Lambert( material.diffuseColor ) * smoothstep( -0.4, 0.0, dotNLr ) * ( 1.0 - smoothstep( 0.0, 0.5, dotNLr ) );')); };
    m.customProgramCacheKey = () => S.wrapDiffuseOnly ? 'giantskin2' : 'giantskin'; return m; };
  const report = {raw: +raw.toFixed(4), scale: +k.toFixed(3), meshes: meshes.map(m => m.name), morphs: [], wrapPatched: wrapOk};
  for (const m of meshes) { const old = m.material, n = /beard|hair|eyebrow|eyelash/i.test(m.name) ? 'hair' : /eye(?!brow|lash)/i.test(m.name) ? 'eye' : 'skin';
    if (n === 'eye') { m.material = patch(old); continue; }
    if (n === 'hair') { m.material = patch(new T.MeshStandardMaterial({map: old.map, color: G.hair.tint, roughness: G.hair.roughness, metalness: 0, alphaTest: G.hair.alphaTest, transparent: false, side: T.DoubleSide})); continue; }
    const mat = new T.MeshPhysicalMaterial({map: old.map, normalMap: old.normalMap ?? null, color: new T.Color(S.tint), roughness: S.roughness, metalness: 0, sheen: S.sheen, sheenColor: new T.Color(S.sheenColor), sheenRoughness: S.sheenRoughness, specularIntensity: S.specularIntensity, envMapIntensity: S.envMapIntensity});
    m.material = patch(wrapSkin(mat)); }
  for (const m of meshes) if (m.morphTargetDictionary) for (const n of Object.keys(m.morphTargetDictionary)) if (!report.morphs.includes(n)) report.morphs.push(n);
  const missV = G.variants.filter(v => !report.morphs.includes(v)); if (missV.length) throw new Error('giant: face variants missing in the GLB: ' + missV.join(', '));
  function setVariant(name) { for (const m of meshes) if (m.morphTargetDictionary) for (const [n, i] of Object.entries(m.morphTargetDictionary)) m.morphTargetInfluences[i] = n === name ? 1 : 0; }
  // ---- posing (generic, axis-free): bones are turned in WORLD space so their head → child-head direction points where asked; works for any bone roll
  const rest = new Map(); for (const [n, b] of bonesRaw) rest.set(n, b.quaternion.clone());
  const W = o => o.getWorldPosition(new T.Vector3()), WQ = o => o.getWorldQuaternion(new T.Quaternion());
  const childOf = (b, prefer) => (prefer && bones.get(prefer)) || b.children.find(c => c.isBone) || null;
  function rotateWorld(b, q) { const pq = b.parent ? WQ(b.parent) : new T.Quaternion(), wq = WQ(b); b.quaternion.copy(pq.clone().invert().multiply(q).multiply(wq)); b.updateMatrixWorld(true); }
  function aimBone(name, target, childName = null) { const b = bones.get(name), c = childOf(b, childName); if (!c) return; group.updateMatrixWorld(true); const p = W(b), d0 = W(c).sub(p).normalize(), d1 = target.clone().sub(p).normalize(); rotateWorld(b, new T.Quaternion().setFromUnitVectors(d0, d1)); }
  const local = (v) => group.localToWorld(new T.Vector3(v[0] * G.height, v[1] * G.height, v[2] * G.height));
  function resetPose() { for (const [n, b] of bonesRaw) b.quaternion.copy(rest.get(n)); group.updateMatrixWorld(true); }
  // palm normal in the hand's frame, captured at rest: the A-pose palms face the body midline (MakeHuman rest) → normal = toward x = 0 in the giant's frame
  const palmLocal = {}; for (const s of ['L', 'R']) { group.updateMatrixWorld(true); const h = bones.get('hand.' + s), hp = group.worldToLocal(W(h)), toMid = group.localToWorld(new T.Vector3(-hp.x, 0, 0)).sub(group.localToWorld(new T.Vector3(0, 0, 0))).normalize();
    palmLocal[s] = toMid.applyQuaternion(WQ(h).invert()); }
  const side = s => s === 'left' ? 'L' : 'R';
  function armIK(s, targetLocal, pole = [0, -.3, -1]) {
    const X = side(s), up = bones.get('upperarm01.' + X), lo = bones.get('lowerarm01.' + X), hand = bones.get('hand.' + X); group.updateMatrixWorld(true);
    const S0 = W(up), E0 = W(lo), H0 = W(hand), a = S0.distanceTo(E0), b = E0.distanceTo(H0), P = local(targetLocal), pw = group.localToWorld(new T.Vector3(...pole)).sub(group.localToWorld(new T.Vector3())).normalize();
    const E = twoBoneElbow(S0.toArray(), a, b, P.toArray(), pw.toArray());
    aimBone('upperarm01.' + X, new T.Vector3(...E), 'lowerarm01.' + X); aimBone('lowerarm01.' + X, P, 'hand.' + X);
    return {reach: +(P.distanceTo(W(hand)) / G.height).toFixed(4)}; }
  // turn the hand about the forearm so the palm faces `want` (giant frame), keeping the hand's direction
  function palmTo(s, want) { const X = side(s), h = bones.get('hand.' + X); group.updateMatrixWorld(true); const n = palmLocal[X].clone().applyQuaternion(WQ(h)), ax = W(childOf(h, 'finger3-1.' + X)).sub(W(h)).normalize();
    const wv = group.localToWorld(new T.Vector3(...want)).sub(group.localToWorld(new T.Vector3())).normalize(), pr = v => v.clone().sub(ax.clone().multiplyScalar(v.dot(ax))).normalize();
    const a = pr(n), c = pr(wv); let ang = Math.acos(Math.max(-1, Math.min(1, a.dot(c)))); if (new T.Vector3().crossVectors(a, c).dot(ax) < 0) ang = -ang; rotateWorld(h, new T.Quaternion().setFromAxisAngle(ax, ang)); }
  // curl every finger joint (deg) toward the palm, about the hand's lateral axis
  function curlFingers(s, deg) { const X = side(s), h = bones.get('hand.' + X); group.updateMatrixWorld(true); const n = palmLocal[X].clone().applyQuaternion(WQ(h)), fwd = W(bones.get('finger3-1.' + X)).sub(W(h)).normalize(), lat = new T.Vector3().crossVectors(fwd, n).normalize();
    for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) { const b = bones.get(`finger${f}-${j}.${X}`); if (!b) continue; group.updateMatrixWorld(true);
      const q = new T.Quaternion().setFromAxisAngle(lat, (f === 1 ? .5 : 1) * deg * Math.PI / 180); const c = childOf(b), p0 = c ? W(c) : null; rotateWorld(b, q);
      if (c) { const p1 = W(c), dn = p1.clone().sub(p0).dot(n); if (dn < 0 && deg > 0) rotateWorld(b, q.clone().invert().multiply(q.clone().invert())); } } }   // the curl must move the tip toward the palm side
  function palm(s) { const X = side(s); group.updateMatrixWorld(true); const h = W(bones.get('hand.' + X)); let tip = W(bones.get('finger3-3.' + X)); const t3 = bones.get('finger3-3.' + X), c = childOf(t3); if (c) tip = W(c); else tip.add(tip.clone().sub(W(bones.get('finger3-2.' + X))));
    const n = palmLocal[X].clone().applyQuaternion(WQ(bones.get('hand.' + X))); return {wrist: h, tip, centre: h.clone().lerp(W(bones.get('finger3-1.' + X)), .55), normal: n, len: h.distanceTo(tip)}; }
  function pose(name) { resetPose(); const P = G.poses[name] ?? {}; const out = {};
    for (const s of ['left', 'right']) { const q = P[s]; if (!q) continue; out[s] = armIK(s, q.hand); if (q.palm) palmTo(s, q.palm); if (q.curl) curlFingers(s, q.curl); }
    group.updateMatrixWorld(true); return out; }
  // ---- mist cards (kit): soft noise discs, lit like the clouds, turned to the camera and pushed to the silhouette side of their bone
  const mt = (() => { const S2 = 256, c = document.createElement('canvas'); c.width = c.height = S2; const x = c.getContext('2d'), im = x.createImageData(S2, S2); let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const blobs = Array.from({length: 18}, () => [rnd() * .6 + .2, rnd() * .6 + .2, .12 + rnd() * .2]);
    for (let y = 0; y < S2; y++) for (let xx = 0; xx < S2; xx++) { const u = xx / S2, v = y / S2; let a = 0; for (const [bx, by, br] of blobs) a += Math.max(0, 1 - Math.hypot(u - bx, v - by) / br) ** 2; a = Math.min(1, a * .55) * Math.max(0, 1 - Math.hypot(u - .5, v - .5) / .5); const g = Math.round(a * 255), i = (y * S2 + xx) * 4; im.data.set([g, g, g, 255], i); }
    x.putImageData(im, 0, 0); return new T.CanvasTexture(c); })();
  const mistMat = patch(new T.MeshStandardMaterial({color: G.mist.colour, roughness: 1, metalness: 0, transparent: true, opacity: G.mist.opacity, alphaMap: mt, depthWrite: false, side: T.DoubleSide}));
  const cards = mistLayout(G).filter(c => bones.has(c.bone)).map(c => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), mistMat); m.renderOrder = 5; m.userData = c; m.name = 'giant-mist'; group.add(m); return m; });
  function mist(camera) { group.updateMatrixWorld(true); const ctr = W(bones.get('spine03')), cp = camera.position;
    for (const m of cards) { const c = m.userData, p = W(bones.get(c.bone)), view = cp.clone().sub(p).normalize(), out = p.clone().sub(ctr); out.sub(view.clone().multiplyScalar(out.dot(view)));
      if (out.lengthSq() < 1e-6) out.set(Math.cos(c.phase), Math.sin(c.phase), 0); out.normalize(); const sz = c.size * G.height;
      m.position.copy(p).addScaledVector(out, c.push * G.height).add(new T.Vector3(Math.cos(c.phase), Math.sin(c.phase) * .6, 0).multiplyScalar(sz * .25)); m.scale.set(sz * 1.6, sz, 1); m.lookAt(cp); m.rotateZ(c.phase); } }
  // the shadow use: the giant is drawn only into the sun's shadow map (camera layers exclude it)
  function shadowOnly(on, light = null) { const L = on ? G.shadowLayer : 0; group.traverse(o => o.layers.set(L)); if (light) light.shadow.camera.layers.enable(G.shadowLayer); }
  const out = {group, height: G.height, bones, bone: n => bones.get(n), setVariant, aimBone, armIK, palmTo, curlFingers, palm, pose, resetPose, mist, cards, shadowOnly, meshes, report, skeleton: skel};
  if (G.v2) return dressV2(T, out, {G, patch, bark, leather, bonesRaw, rest, W, rotateWorld});
  setVariant(G.variants[0]);
  return {group, height: G.height, bones, bone: n => bones.get(n), setVariant, aimBone, armIK, palmTo, curlFingers, palm, pose, resetPose, mist, cards, shadowOnly, meshes, report, skeleton: skel};
}
