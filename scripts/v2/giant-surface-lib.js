// scripts/v2/giant-surface-lib.js — Sunset Giant SURFACE (owner brief 2026-12-10): materials + FX on the SAME grey pose form built by
// scripts/v2/giant-pose.js build() (opt-in v.surface; runs in the page). Nothing here changes the form: the silhouette stays the grey one
// except where pines / powder sheets / birds are added on purpose (those carry userData.fx and are left out of the body mask).
//   v.surface = {steps: ['skin', 'beard', 'horns', 'pines', 'value', 'birds'] (cumulative ladder S1..S6), ...params (surface.json)}
//   skin   S1  smooth frost-skin (pale blue-grey, fine frost grain, slight sparkle) + a thick packed-snow coat on up-facing surfaces + dark
//              weathered granite ONLY on the sharp edges (elbows, knuckles, shoulder crest, brow edge). ONE code path: graniteSnowMaterial
//              (parts/granitesnow.js, CC0 giant_granite, its snow mask + sparkle) with the skin blended in where the stone weight is 0.
//   beard  S2  the F2 beard (same SDF mass) surfaced as ice: translucent pale cyan + frost, clustered tapered icicles of mixed length
//   horns  S3  dark weathered keratin (warm grey-brown), raised rings, snow packed in the ring grooves (the only warm material)
//   pines  S4  8-14 CC0 pines (farm cache model city_tree_pine) on the hump + shoulder tops, snowed (addSnow); 2-3 soft powder sheets
//              sliding off the shoulders (fx)
//   value  S5  round-3 C4 options: Giant fog x .5 (as world.js fogScale) + the cinelook sky-glow band centred behind the head/shoulders
//   birds  S6  the world's rig birds (BIRD rig) moved onto the camera -> chest ray of THIS Giant (fx)
import * as T from 'three';
import {graniteSnowMaterial, addSnow, loadSlot} from '/parts/granitesnow.js';

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// fog x k on one material, chaining its own onBeforeCompile (same replace as stories/sunset-game/world.js fogScale)
function fogK(m, k) { if (k === 1) return; const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', T.ShaderChunk.fog_fragment.replace('mix( gl_FragColor.rgb, fogColor, fogFactor )', `mix( gl_FragColor.rgb, fogColor, fogFactor * ${k.toFixed(3)} )`)); };
  m.customProgramCacheKey = () => (key ? key() : '') + '|fogK' + k; m.needsUpdate = true; }

// local (G-space, S units) position of vertex i of mesh m (MarchingCubes or plain mesh, both direct children of G)
const localOf = (m, i, out) => out.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrix);

export async function applySurface({E, scene, camera, G, v, face, blobs, SDF, grey, coarse, headM, eyes, arms, horns, S}) {
  const P = v.surface, steps = new Set(P.steps ?? []), base = new URL('/', location.href), info = {steps: [...steps]}, undo = [], fxK = steps.has('value') ? (P.value?.fogK ?? .5) : 1;
  const body = []; G.children.forEach(o => { if (o.isMesh && o.material === grey) body.push(o); });
  const hornMeshes = body.filter(o => o.name === 'horn'), skinMeshes = body.filter(o => o.name !== 'horn' || !steps.has('horns'));
  // ---- per-vertex weights: aSf = (stone zone, beard) in local space
  const zones = [];   // sharp edges only (owner: NOT ROCKY): elbows, knuckles, shoulder crest, brow edge
  const Z = P.skin?.zones ?? {};
  for (const a of arms) { zones.push({c: a.elbow, r: Z.elbow ?? .085}); zones.push({c: a.target, r: Z.knuckle ?? .08}); }
  for (const p of v.parts.filter(p => p.n.startsWith('deltoid'))) { const sx = Math.sign(p.c[0]); zones.push({c: [p.c[0] + sx * p.r[0] * .55, p.c[1] + p.r[1] * .7, p.c[2] + p.r[2] * .2], r: Z.crest ?? .07}); }
  for (const b of blobs.filter(b => b.n.startsWith('brow') && b.c)) { const r = Array.isArray(b.r) ? b.r : [b.r, b.r, b.r]; zones.push({c: [b.c[0], b.c[1] - r[1] * .25, b.c[2] + r[2] * .55], r: Z.brow ?? .028}); }
  const stoneAt = p => { let w = 0; for (const z of zones) { const d = Math.hypot(p.x - z.c[0], p.y - z.c[1], p.z - z.c[2]); w = Math.max(w, 1 - sstep(z.r * .45, z.r, d)); } return w; };
  const beardRe = /^(beard|moustache)/, q = new T.Vector3();
  // POLISH 2 (owner D2) opt-in by expression data (F2.expr[expr]._mouthIn {color, near}): the open mouth's carved wall is a warm dark
  // (no ice, no icicles inside); expressions without it (neutral = the hook) build exactly as before
  const MI0 = face.expr?.[v.expr ?? 'neutral']?._mouthIn, mouthB = blobs.find(b => b.n === 'mouth'), MI = MI0 && mouthB ? {near: .006, ...MI0} : null; info.mouthIn = !!MI;
  for (const m of body) {
    const n = m.geometry.attributes.position.count, cnt = m === coarse || m === headM ? m.count : n, a = new Float32Array(n * 2);
    for (let i = 0; i < cnt; i++) { localOf(m, i, q); a[i * 2] = m.name === 'horn' ? 0 : stoneAt(q); if (m === headM || m === coarse) a[i * 2 + 1] = beardRe.test(SDF.nearestBlob(blobs, q.x, q.y, q.z)) ? 1 : 0; }
    m.geometry.setAttribute('aSf', new T.BufferAttribute(a, 2)); m.userData.sfStone = true;
    if (MI) { const mi = new Float32Array(n); if (m === headM) for (let i = 0; i < cnt; i++) { localOf(m, i, q); mi[i] = 1 - sstep(MI.near * .4, MI.near, SDF.sdBlob(q.x, q.y, q.z, mouthB)); if (mi[i] > .5) a[i * 2 + 1] = 0; }
      m.geometry.setAttribute('aMi', new T.BufferAttribute(mi, 1)); }
  }
  info.zones = zones.length;

  // ---- S1 SKIN (graniteSnowMaterial + skin blend); before S1 nothing changes (the ladder always starts at skin)
  const SK = {skin: '#9fb0c4', skinRough: .5, frost: .1, sparkle: .5, ice: '#bfe3f4', iceRough: .14, ...(P.skin ?? {})};
  const {tex} = await loadSlot(base, 'giant_granite'); if (!tex) throw Error('surface: missing CC0 granite (farm cache slot giant_granite) — run scripts/v2/fetch-assets.py');
  const U2 = {sfLocal: {value: new T.Matrix4().copy(G.matrixWorld).invert()}, sfSkin: {value: new T.Color(SK.skin)}, sfSkinR: {value: SK.skinRough}, sfFrost: {value: SK.frost}, sfSpark: {value: SK.sparkle},
    sfIce: {value: new T.Color(SK.ice)}, sfIceR: {value: SK.iceRough}, sfBeardOn: {value: steps.has('beard') ? 1 : 0}, sfMask: {value: 0},
    sfThick: {value: SK.thick ?? 0}, sfSF: {value: SK.snowFrom ?? .28}, sfST: {value: SK.snowTo ?? .52},
    // POLISH step 4 (opt-in P.detail): fine frost through roughness + normal only (no colour / value change); 0 = off
    sfMouthC: {value: new T.Color(MI?.color ?? '#000')}, sfDetN: {value: P.detail?.normal ?? 0}, sfDetR: {value: P.detail?.rough ?? 0}, sfDetF: {value: P.detail?.freq ?? 12}};
  // skin DROPPED from the ladder (greyBase): the same material in grey mode = the grey-ref look (grey #8a8f99, rough .9, no snow / stone /
  // frost / sparkle / bump, no fog), so the later steps (ice beard zone, horns, FX) still sit on one mesh
  const greyBase = !steps.has('skin'); info.base = greyBase ? 'grey' : 'skin';
  const skin = graniteSnowMaterial({tex, scale: SK.texScale ?? 7, rock: SK.rock ?? '#3a3f48', crevice: '#121419', snow: SK.snow ?? '#eef3fa', snowShade: SK.snowShade ?? '#a9bcd8',
    snowFrom: SK.snowFrom ?? .28, snowTo: SK.snowTo ?? .52, breakup: SK.breakup ?? .45, sparkle: greyBase ? 0 : SK.snowSparkle ?? .6, bump: greyBase ? 0 : SK.bump ?? .9, strata: .5, env: greyBase ? 1 : .6,
    roughRock: greyBase ? .9 : .82, ...(greyBase ? {snowK: 0} : {})});
  if (greyBase) { skin.color.copy(grey.color); skin.fog = false; U2.sfGreyBase = {value: 1}; U2.sfSpark.value = 0; U2.sfThick.value = 0; } else U2.sfGreyBase = {value: 0};
  const gsCompile = skin.onBeforeCompile; skin.userData.uniforms2 = U2;
  skin.onBeforeCompile = (sh, r) => { gsCompile(sh, r); Object.assign(sh.uniforms, U2);
    const rp = (s, a, b) => { if (!s.includes(a)) throw Error('surface shader: missing ' + a.slice(0, 50)); return s.replace(a, b); };
    sh.vertexShader = (MI ? 'attribute float aMi; varying float vMi;\n#define SF_MI\n' : '') + 'attribute vec2 aSf; varying vec2 vSf; uniform mat4 sfLocal; uniform float sfThick; uniform float sfSF; uniform float sfST;\n' + rp(rp(rp(sh.vertexShader,
      'gsWN = normalize(mat3(modelMatrix) * objectNormal); gsON = normal;', 'gsWN = normalize(transpose(inverse(mat3(modelMatrix))) * objectNormal); gsON = normalize(transpose(inverse(mat3(sfLocal * modelMatrix))) * objectNormal); vSf = aSf;' + (MI ? ' vMi = aMi;' : '')),
      'gsP = position * gsScale;', 'gsP = (sfLocal * modelMatrix * vec4(position, 1.)).xyz * gsScale;'),
      '#include <project_vertex>', `{ mat3 L = mat3(sfLocal * modelMatrix); vec3 nl = normalize(transpose(inverse(L)) * objectNormal); float up = smoothstep(sfSF, sfST, gsWN.y) * (1. - aSf.y);
        transformed += inverse(L) * nl * sfThick * up; }   // packed-snow coat thickness (local S units) on up-facing skin
#include <project_vertex>`);
    let f = (MI ? 'varying float vMi; uniform vec3 sfMouthC;\n' : '') + 'uniform float sfDetN; uniform float sfDetR; uniform float sfDetF; uniform vec3 sfSkin; uniform float sfSkinR; uniform float sfFrost; uniform float sfSpark; uniform vec3 sfIce; uniform float sfIceR; uniform float sfBeardOn; uniform float sfMask; uniform float sfGreyBase; varying vec2 vSf; float sfStoneG; float sfBeardG;\n' + sh.fragmentShader;
    f = rp(f, 'diffuseColor.rgb *= mix(rockC, snowC, gsSnowM);', `float sfB = sfBeardOn * vSf.y; sfBeardG = sfB;
  float sfN = gsF(gsP * 2.7 + 5.3);
  sfStoneG = smoothstep(.4, .7, vSf.x + (sfN - .5) * .5) * (1. - smoothstep(.2, .55, gsSnowM)) * (1. - sfB);
  float frostG = gsN(gsP * 34.) * .6 + gsN(gsP * 71.) * .4;
  vec3 skinC = sfSkin * (1. + sfFrost * (frostG - .5) * 2. + .06 * (n2 - .5));
  vec3 iceC = sfIce * (.8 + .35 * gsN(gsP * vec3(26., 4., 26.)));   // vertical streaks = frozen strands, no comb
  iceC = mix(iceC, vec3(.86, .93, 1.), smoothstep(.6, .82, gsF(gsP * 6. + 3.)) * .55);   // frost patches
  sfStoneG *= 1. - sfGreyBase; vec3 bodyC = mix(mix(mix(skinC, rockC, sfStoneG), vec3(1.), sfGreyBase), iceC / max(vec3(.05), diffuse), sfB);   // diffuse = the material colour (grey in grey mode): the ice is absolute
  gsSnowM *= 1. - .7 * sfB;
  diffuseColor.rgb *= mix(bodyC, snowC, gsSnowM);` + (MI ? ' diffuseColor.rgb = mix(diffuseColor.rgb, sfMouthC, vMi);' : ''));
    f = rp(f, '* gsBumpK * (1. - .75 * gsSnowM)', '* gsBumpK * (1. - .75 * gsSnowM) * mix(.18, 1., sfStoneG)');
    f = f.replace(/(float roughnessFactor = [^\n]*;)/, '$1\n  roughnessFactor = mix(roughnessFactor, mix(sfSkinR, sfIceR, sfBeardG), (1. - sfStoneG) * (1. - gsSnowM));');
    if (P.detail) {   // frost grain height (two octaves of value noise on the local position, so it sticks to the body); beard / ice excluded
      f = f.replace(/(roughnessFactor = mix\(roughnessFactor, mix\(sfSkinR[^\n]*;)/, '$1\n  float sfDetH = (gsN(gsP * sfDetF) * .65 + gsN(gsP * sfDetF * 2.6 + 3.1) * .35) * (1. - vSf.y * sfBeardOn); roughnessFactor = clamp(roughnessFactor + sfDetR * (sfDetH - .5) * 2., .04, 1.);');
      f = rp(f, 'faceDirection);', 'faceDirection);\n  normal = gsBump(-vViewPosition, normal, vec2(dFdx(sfDetH), dFdy(sfDetH)) * sfDetN, faceDirection);'); }
    f = rp(f, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 cl = floor(gsP * 44.); float vw = smoothstep(.3, .9, dot(normal, normalize(vViewPosition)));
    totalEmissiveRadiance += vec3(.75, .88, 1.) * sfSpark * (1. - gsSnowM) * (1. - sfStoneG) * step(.993, gsH(cl)) * (.3 + gsH(cl + 7.)) * vw;
    totalEmissiveRadiance += sfB * vec3(.16, .3, .42) * (.35 + .65 * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.)); }`);   // ice: a cold inner glow strongest at grazing angles (fake translucency)
    f = rp(f, '#include <dithering_fragment>', '#include <dithering_fragment>\n  if (sfMask > .5) gl_FragColor = vec4(vec3(step(.5, sfStoneG)), 1.);');
    sh.fragmentShader = f; };
  skin.customProgramCacheKey = () => 'giantSurfaceSkin|' + fxK + '|' + greyBase + '|' + !!P.detail + '|' + !!MI; if (!greyBase) fogK(skin, fxK);
  for (const m of skinMeshes) m.material = skin;

  // ---- S2 BEARD ICICLES: the beard surface itself made of clustered tapered icicle strands lying along it, tips down (mixed lengths); the
  // F2 beard mass is unchanged (strands sit on its camera-facing surface, embedded at the root), no icicles on the moustache (no fangs)
  if (steps.has('beard')) {
    const B = {clusters: 46, per: [4, 8], len: [.02, .07], rad: [.0035, .009], spread: .045, seed: 11, ...(P.beard ?? {})}, R = rng(B.seed), pts = [];
    const nor = headM.geometry.attributes.normal, nm = new T.Matrix3().getNormalMatrix(headM.matrix), down = new T.Vector3(0, -1, 0);
    for (let i = 0; i < headM.count; i += 3) { if (!headM.geometry.attributes.aSf.array[i * 2 + 1]) continue; const nq = new T.Vector3().fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); if (nq.z < .15) continue;
      const lp = localOf(headM, i, new T.Vector3()); if (!SDF.nearestBlob(blobs, lp.x, lp.y, lp.z).startsWith('beard')) continue; pts.push([lp, nq]); }
    const iceM = new T.MeshStandardMaterial({color: '#cfe7f6', roughness: .08, metalness: 0, transparent: true, opacity: .78, emissive: '#36607e', emissiveIntensity: .45, envMapIntensity: 1.4, fog: true});
    fogK(iceM, fxK); const geos = [];
    for (let c = 0; c < B.clusters && pts.length; c++) { const [cp] = pts[Math.floor(R() * pts.length)], k = Math.round(B.per[0] + R() * (B.per[1] - B.per[0]));
      for (let j = 0; j < k; j++) { let best = null; for (let t = 0; t < 40 && !best; t++) { const cand = pts[Math.floor(R() * pts.length)]; if (cand[0].distanceTo(cp) < B.spread) best = cand; } if (!best) continue;
        const [bp, bn] = best, L = B.len[0] + Math.pow(R(), 1.5) * (B.len[1] - B.len[0]), r0 = B.rad[0] + R() * (B.rad[1] - B.rad[0]), g = new T.ConeGeometry(r0, L, 7, 4, false);
        g.translate(0, L / 2, 0);   // base at the origin, tip at +y
        const tg = down.clone().addScaledVector(bn, -down.dot(bn)).normalize().addScaledVector(bn, .12 + R() * .1).normalize();   // along the surface, tipped slightly off it
        g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), tg)); g.translate(bp.x - bn.x * r0 * .6, bp.y - bn.y * r0 * .6, bp.z - bn.z * r0 * .6); geos.push(g); } }
    if (MI) { const keep = geos.filter(g => { g.computeBoundingSphere(); const c = g.boundingSphere.center; return SDF.sdBlob(c.x, c.y, c.z, mouthB) > g.boundingSphere.radius + MI.near; }); info.iciclesInMouth = geos.length - keep.length; geos.length = 0; geos.push(...keep); }   // D2: none inside the open mouth (same layout otherwise)
    for (const g of geos) { const m = new T.Mesh(g, iceM); m.name = 'giantIcicle'; G.add(m); }
    info.icicles = geos.length;
  }

  // ---- S3 HORNS: keratin with raised rings, snow in the grooves (attribute: u along the horn, ring height 0..1)
  if (steps.has('horns')) {
    const H = {color: '#5d4a3a', ridge: '#8a7360', snow: '#e8eff8', ...(P.horns ?? {})}, hv = v.horns, r0 = hv.r0 ?? .025, rT = hv.rTip ?? .011, ringH = hv.ringH ?? .07;
    const hornM = new T.MeshStandardMaterial({color: '#ffffff', roughness: .58, metalness: 0, fog: true});
    const HU = {hBase: {value: new T.Color(H.color)}, hRidge: {value: new T.Color(H.ridge)}, hSnow: {value: new T.Color(H.snow)}, sfMask: {value: 0}};
    hornM.onBeforeCompile = sh => { Object.assign(sh.uniforms, HU);
      sh.vertexShader = 'attribute vec2 aHn; varying vec2 vHn; varying vec3 vWN; varying vec3 vOP;\n' + sh.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vWN = normalize(transpose(inverse(mat3(modelMatrix))) * objectNormal); vHn = aHn; vOP = position * 40.;');
      sh.fragmentShader = 'uniform vec3 hBase; uniform vec3 hRidge; uniform vec3 hSnow; uniform float sfMask; varying vec2 vHn; varying vec3 vWN; varying vec3 vOP;\nfloat hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }\nfloat hn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }\n' +
        sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float ring = vHn.y, u = vHn.x, streak = hn(vOP * vec3(1., 1., 1.) * 1.3) * .5 + hn(vOP * 4.) * .3;
  vec3 kc = mix(hBase * (.8 + .35 * streak), hRidge * (.9 + .2 * streak), smoothstep(.35, .9, ring)) * mix(.75, 1.1, u);   // darker at the root, weathered paler toward the tip
  float sn = (1. - smoothstep(.15, .5, ring)) * smoothstep(-.1, .45, normalize(vWN).y + (hn(vOP * 2.) - .5) * .5) * step(u, .9);
  diffuseColor.rgb *= mix(kc, hSnow, sn);`).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  if (sfMask > .5) gl_FragColor = vec4(0., 0., 0., 1.);'); };
    hornM.customProgramCacheKey = () => 'giantHorn|' + fxK; fogK(hornM, fxK);
    let hi = 0; for (const m of hornMeshes) { const g = m.geometry, n = g.attributes.position.count, a = new Float32Array(n * 2);
      if (m.geometry.type === 'SphereGeometry') { for (let i = 0; i < n; i++) { a[i * 2] = 1; a[i * 2 + 1] = 1; } }
      else { const hn = horns[hi++], seg = 24; for (let i = 0; i < hn.pts.length; i++) { const u = hn.pts[i].u, rs = rT + (r0 - rT) * Math.pow(1 - u, .9), ring = Math.min(1, Math.max(0, (hn.pts[i].r / rs - 1) / ringH));
        for (let j = 0; j <= seg; j++) { a[(i * (seg + 1) + j) * 2] = u; a[(i * (seg + 1) + j) * 2 + 1] = u > .88 ? 1 : ring; } } }
      g.setAttribute('aHn', new T.BufferAttribute(a, 2)); m.material = hornM; m.userData.sfStone = false; }
    info.hornMat = 'keratin';
  }

  // ---- S4 PINES + POWDER SHEETS (fx)
  if (steps.has('pines')) {
    const PN = {n: 11, h: [.035, .06], minUp: .55, seed: 5, tries: 3000, zones: [{x: [-.3, .3], z: [-.34, -.02]}, {x: [.3, .6], z: [-.2, .14]}, {x: [-.6, -.3], z: [-.2, .14]}], per: [5, 3, 3], ...(P.pines ?? {})};
    const man = await (await fetch(new URL('renders/cache/assets/manifest.json', base))).json(), pe = man?.models?.city_tree_pine; if (!pe) throw Error('surface: missing CC0 pine (farm cache model city_tree_pine)');
    const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js'), src = (await new GLTFLoader().loadAsync(new URL(`renders/cache/assets/${pe.id}/${pe.file}`, base).href)).scene;
    src.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(src), ph = bb.max.y - bb.min.y, parts = [];
    src.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2); g.scale(1 / ph, 1 / ph, 1 / ph);
      const mm = [].concat(o.material).map(x => { const c = x.clone(); if (c.alphaTest && PN.alphaTest != null) c.alphaTest = PN.alphaTest; if (PN.tint) c.color.multiply(new T.Color(PN.tint)); addSnow(c, {from: .25, to: .6, breakup: .45, amount: .85, scale: .35}); fogK(c, fxK); return c; }); parts.push({g, m: mm.length > 1 ? mm : mm[0]}); });
    const R = rng(PN.seed), ray = new T.Raycaster(), targets = body.filter(o => o.name !== 'horn'), placed = [];
    for (const [zi, zn] of PN.zones.entries()) { let k = 0, guard = 0; while (k < PN.per[zi] && guard++ < PN.tries) {
      const x = zn.x[0] + R() * (zn.x[1] - zn.x[0]), z = zn.z[0] + R() * (zn.z[1] - zn.z[0]);
      ray.set(G.localToWorld(new T.Vector3(x, 2, z)), new T.Vector3(0, -1, 0)); const h = ray.intersectObjects(targets, false)[0]; if (!h) continue;
      const nw = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (nw.y < PN.minUp) continue; const lp = G.worldToLocal(h.point.clone());
      if (placed.some(p => Math.hypot(p.x - lp.x, p.z - lp.z) < .035)) continue;
      // seen from camera C (low, looking up) a flat shoulder top hides behind the shoulder's front curve: keep a pine only if the camera ray
      // to a point 45 % up its height reaches it unblocked (the pine's upper half reads above the silhouette)
      const tipW = G.localToWorld(lp.clone().add(new T.Vector3(0, PN.h[0] * (PN.seeAt ?? .45), 0))), cw = camera.getWorldPosition(new T.Vector3()), dir = tipW.clone().sub(cw), dist = dir.length();
      ray.set(cw, dir.normalize()); const occ = ray.intersectObjects(targets.concat(hornMeshes), false)[0]; if (occ && occ.distance < dist - .5) continue;
      placed.push(lp); k++; } }
    for (const lp of placed) { const s = PN.h[0] + R() * (PN.h[1] - PN.h[0]), grp = new T.Group(); grp.position.copy(lp).add(new T.Vector3(0, -s * .06, 0)); grp.rotation.y = R() * 6.28; grp.scale.setScalar(s);
      for (const {g, m} of parts) { const mm = new T.Mesh(g, m); mm.userData.fx = true; mm.name = 'giantPine'; grp.add(mm); } grp.userData.fx = true; G.add(grp);  G.updateMatrixWorld(true); const pb = new T.Box3(); G.children.filter(o => o.userData.fx && o.isGroup).forEach(o => pb.expandByObject(o)); info.pineBox = [pb.min.toArray().map(x => +x.toFixed(1)), pb.max.toArray().map(x => +x.toFixed(1))]; info.pineParts = parts.map(p => [p.g.attributes.position.count, [].concat(p.m).map(x => x.type + ':' + x.transparent + ':' + x.alphaTest + ':' + x.visible)]); }
    info.pines = placed.length; info.pineH = PN.h; info.pineAt = placed.map(p => p.toArray().map(x => +x.toFixed(3)));
    // powder sheets: a ribbon that follows the shoulder surface outward (raycast), then leaves the edge and falls in a soft arc; alpha = fbm
    // billows faded at the edges + soft puff sprites along the falling front
    const SH = P.sheets ?? [{from: [.42, -.06], dir: [.35, 1], w: .17, len: .5}, {from: [-.44, -.04], dir: [-.3, 1], w: .19, len: .55}, {from: [.62, -.02], dir: [.15, 1], w: .12, len: .4}];
    const tcan = document.createElement('canvas'); tcan.width = 128; tcan.height = 256; const tx = tcan.getContext('2d'), id = tx.createImageData(128, 256), Rn = rng(77);
    const grid = Array.from({length: 33 * 65}, () => Rn()), vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, s = t => t * t * (3 - 2 * t), g = (a, b) => grid[(b % 65) * 33 + (a % 33)];
      return (g(i, j) * (1 - s(fx)) + g(i + 1, j) * s(fx)) * (1 - s(fy)) + (g(i, j + 1) * (1 - s(fx)) + g(i + 1, j + 1) * s(fx)) * s(fy); };
    for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const u = x / 127, w = y / 255, n = .55 * vn(u * 8, w * 16) + .3 * vn(u * 16 + 3, w * 32) + .15 * vn(u * 32, w * 64);
      const edge = sstep(0, .3, u) * sstep(1, .7, u), lenF = sstep(0, P.sheetFadeIn ?? .15, w) * sstep(1, .6, w), a = Math.max(0, Math.min(1, (n * 1.4 - .35) * edge * lenF * 1.6));
      const o = (y * 128 + x) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = 255; id.data[o + 3] = a * 255; }
    tx.putImageData(id, 0, 0); const at = new T.CanvasTexture(tcan); at.colorSpace = T.SRGBColorSpace;
    const sheetM = new T.MeshStandardMaterial({color: '#eef4fc', map: at, transparent: true, depthWrite: false, side: T.DoubleSide, roughness: 1, metalness: 0, emissive: '#3a4c66', emissiveIntensity: .35, fog: true}); fogK(sheetM, fxK);
    const puffT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
    const RS = rng(91); let nsh = 0;
    for (const sd of SH) { const d = new T.Vector3(sd.dir[0], 0, sd.dir[1]).normalize(), side = new T.Vector3(-d.z, 0, d.x), N = 28, step = sd.len / N, rows = [];
      let p = new T.Vector3(sd.from[0], 2, sd.from[1]), vy = 0, free = false, y0 = null;
      for (let i = 0; i <= N; i++) { if (!free) { ray.set(G.localToWorld(new T.Vector3(p.x, 2, p.z)), new T.Vector3(0, -1, 0)); const h = ray.intersectObjects(targets, false)[0];
          const hy = h ? G.worldToLocal(h.point.clone()).y : -1; if (y0 === null) y0 = hy; if (h && hy > (rows.length ? rows[rows.length - 1].y : hy) - step * 1.6) p.y = hy + .012; else { free = true; vy = -step * .4; } }
        if (free) { vy -= step * .18; p.y += vy; p.addScaledVector(d, -step * .35); }
        rows.push(p.clone()); p = p.clone().addScaledVector(d, step); }
      const pos = [], uv = [], idx = []; rows.forEach((c, i) => { const w = sd.w * (1 + .8 * i / N); for (const s of [-1, 1]) { const q2 = c.clone().addScaledVector(side, s * w / 2); pos.push(q2.x, q2.y, q2.z); uv.push(s < 0 ? 0 : 1, i / N); } });
      for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, sheetM); m.name = 'powderSheet'; m.userData.fx = true; m.renderOrder = 5; G.add(m); nsh++;
      for (let k = 0; k < (P.puffs ?? 9); k++) { const i = Math.floor(N * (.45 + .55 * RS())), c = rows[i]; const sm = new T.SpriteMaterial({map: puffT, color: new T.Color('#e4edf8'), transparent: true, depthWrite: false, opacity: .55, fog: true});
        const sp = new T.Sprite(sm); sp.position.copy(c).addScaledVector(side, (RS() - .5) * sd.w * 1.4).add(new T.Vector3(0, (RS() - .3) * .03, 0)); sp.scale.setScalar(.05 + RS() * .07); sp.userData.fx = true; sp.name = 'powderPuff'; G.add(sp); } }
    info.sheets = nsh;
  }

  // ---- S5 VALUE: sky-glow band behind the head + shoulders (cinelook spec.skyGlow, already on in frame C) re-centred on THIS head
  if (steps.has('value')) { const prev = scene.userData.skyGlowAt?.clone() ?? null; undo.push(() => { scene.userData.skyGlowAt = prev; });
    scene.userData.skyGlowAt = G.localToWorld(new T.Vector3(v.head.c[0], v.head.c[1] + (P.value?.glowUp ?? .05), v.head.c[2] - .2)); info.fogK = fxK; }

  // ---- S6 BIRDS: the world's rig birds (look-dev 3 BIRD rig) moved onto the camera -> chest ray of this Giant
  let birdSpans = null;
  if (steps.has('birds')) { const bm = []; scene.traverse(o => { if (o.name === 'birds' && o.isMesh) bm.push(o); }); if (!bm.length) throw Error('surface: no world birds (frame C giant.birds)');
    const BD = {d: 150, up: .0, ...(P.birds ?? {})}, cam = camera.getWorldPosition(new T.Vector3()), chest = G.localToWorld(new T.Vector3(0, .72 + BD.up, .2)), aim = cam.clone().add(chest.sub(cam).normalize().multiplyScalar(BD.d));
    for (const m of bm) { const p = m.geometry.attributes.position, c = new T.Vector3(); for (let i = 0; i < p.count; i++) c.add(q.fromBufferAttribute(p, i)); c.divideScalar(p.count);
      const old = [m.visible, m.position.clone()]; undo.push(() => { m.visible = old[0]; m.position.copy(old[1]); }); m.position.copy(aim.clone().sub(c)); m.visible = true; m.userData.fx = true; m.updateMatrixWorld(true); }
    birdSpans = (cam2, W, H, mw) => { const tips = window.__sunset?.birdTips?.(); if (!tips) return null; const off = bm[0].position, pr = w => { const s = w.clone().add(off).project(cam2); return [(s.x + 1) / 2 * W, (1 - s.y) / 2 * H]; };
      return tips.map(([a, b]) => { const A = pr(a), B = pr(b); return +(Math.hypot(A[0] - B[0], A[1] - B[1]) * mw / W).toFixed(1); }); };
    info.birds = bm.length; }

  return {info, birdSpans,
    maskMode: on => { U2.sfMask.value = on ? 1 : 0; },   // stone mask pass: skin meshes write step(.5, stone); horns / eyes / icicles are black there
    dispose: () => { for (const f of undo.reverse()) f(); }};
}
