// parts/giant2.js — GIANT DESIGN v2 (stories/last-floor/RIG_SCOUT.md, owner 2026-12-09), opt-in: createGiant(T, gltf, {G: GIANT_V2, bark}) (parts/giant.js calls dressV2).
// Our own design, no film reference: a muscular labourer, slightly stooped (centuries of holding the stalk); a weathered old farmer's face (deep wrinkles, a big
// crooked nose broken long ago = the GLB's base face, one old scar across the brow, sun-browned skin with pores and dirt in the creases, deep-set kind eyes,
// one lid lower); a thick tangled grey-brown beard + hair as HAIR CARDS (layered alpha strand strips, alpha-TESTED with depth write: no sorting, no shell look)
// with a few leaf bits caught in it; a patched leather tunic + wide belt over a linen shirt with rolled sleeves; bark plates + vines GROWN on his forearms and
// shoulders (the stalk's own CC0 bark material). Scariness 5/10: no snarl, teeth, warts or gore. Mist = SOFT FOG (unlit particles that fade near geometry by
// depth; never additive, never brighter than the sky behind them).
// The GLB (scripts/v2/giant.py --v2) carries the body, the base face, the 3 face variants (nose + brow morphs) and the second body take (morph bodyB). This file
// adds, per variant, the beard SHAPE (card morphs), so the 3 faces differ at a glance in silhouette (nose, brow, beard). Every map here is drawn by this file
// (procedural canvas: ours, CC0-compatible); the only image assets are the GLB's MakeHuman CC0 textures and the Poly Haven CC0 bark (assets/LICENSES.md).
// Pure part (Node-testable): GIANT_V2, beardLen, beardDir, fogLayout, fogGate. Render part: dressV2(T, kit, ctx) → the kit + {setBody, fog, dress, ...}.

const D = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, f) => a + (b - a) * f, sm = x => x * x * (3 - 2 * x);

export const GIANT_V2 = {
  v2: true, height: 330, kidH: 5.2, palmK: 6, variants: ['faceA', 'faceB', 'faceC'], bodies: ['A', 'B'], shadowLayer: 2,
  // skin: the CC0 skin texture's own shading (luma) re-coloured sun-brown; wrap diffuse + a warm sss tint (the v1 kit shader), less sheen than v1 (weathered)
  skin: {tan: '#94694f', tanDeep: '#6a4a37', keep: .18, tint: '#ffffff', roughness: .66, sheen: .1, wrapDiffuseOnly: true, sheenColor: '#ffd8c0', sheenRoughness: .7, specularIntensity: .25, wrap: .32, sss: '#c8704e', sssK: .2, envMapIntensity: .9,
    normalScale: .7, map: 2048, pores: .55, dirt: .4},
  // face detail in FACE UNITS (a = toward his left eye, b = up; eye line b = 0, mouth b = -1): wrinkles (grooves in the normal map + darker dirt), the scar
  face: {wrinkle: 1, scar: {from: [.28, .30], to: [.50, -.40], w: .04}},
  hair: {tint: '#ffffff', roughness: .74, alphaTest: .42,   // (v1 field names kept: the v1 material pass reads them)
    colours: ['#8e8576', '#6c6356', '#a89f8f', '#544b40', '#c2b9a8', '#7a6f5f'], beardCards: 1500, scalpCards: 950, browCards: 0, seg: 6, leafK: .05,
    beardW: .26, scalpW: .34, scalpLen: [.55, .95], under: '#3a3129'},
  // beard shapes per face variant (× F = eye-to-mouth height): len at the chin centre, side = len at the jaw corner (× len), spread (outward splay), point (tips
  // converge on the centre line), fork (two points), curl (the tip's lift); so the three read apart as black silhouettes
  beards: {faceA: {len: 1.35, side: .75, spread: .45, point: 0, fork: 0, curl: .05, note: 'broad full spade'},
           faceB: {len: 2.3, side: .35, spread: -.1, point: .8, fork: 0, curl: 0, note: 'long pointed'},
           faceC: {len: .85, side: .95, spread: .75, point: 0, fork: .5, curl: .12, note: 'short wide forked'}},
  stoop: {A: 18, B: 9, neckBack: .8},   // deg the spine bows forward (spread over spine05 → spine01); the neck takes back neckBack of it so he still looks ahead
  outfit: {leather: '#6a4a31', leatherDark: '#4a3322', patch: ['#7b5a3c', '#5a3d27', '#86674a', '#4d3826'], stitch: '#d9c9a3', linen: '#b8ab92', belt: '#3a2a1c', buckle: '#8d7d5a',
    hem: .385, beltY: .505, beltW: .028, thick: .007, flare: .05, roughness: .78},
  barkGrowth: {forearm: [.18, .98], shoulderR: .085, thick: .006, gap: .16, cell: 7, vines: 3, vineR: .0045, tint: '#8f9a70'},
  mist: {colour: '#eef1f6', opacity: 0, anchors: []},   // v1 mist cards OFF (they caught the sun: RIG-1 glowing dots); v2 = fog below
  fog: {colour: '#dfe5ec', alpha: .24, size: [.05, .11], soft: .04, near: .12, light: .55, anchors: [['wrist.R', 14, .07], ['lowerarm02.R', 8, .06], ['wrist.L', 10, .07], ['lowerarm02.L', 6, .06], ['spine03', 10, .14], ['pelvis.L', 6, .12], ['pelvis.R', 6, .12]], drift: .015},
  poses: {
    rest: {},
    openHand: {right: {hand: [-.12, .55, .26], palm: [0, 1, 0], curl: 8}},
    hug: {left: {hand: [.035, .62, .17], curl: 70}, right: {hand: [-.035, .63, .17], curl: 70}},
  },
};

// ---- pure: the beard shape. root (dx, dz in F units: |x from the centre line|, height above the mouth) → card length (× F) and its direction tweaks
export function beardLen(B, dx, dz) {
  const c = 1 - clamp(dx / .95), lenC = B.len * lerp(B.side, 1, Math.pow(c, B.point ? 1.6 : .8));   // longest at the chin centre, `side` at the jaw corner
  const fork = B.fork ? 1 - B.fork * Math.exp(-((dx - 0) ** 2) / .02) * .45 : 1;                    // a fork: the centre line a little shorter than both sides
  const must = dz > 0 ? .3 : 1;                                                                     // the moustache hangs short over the lip
  return Math.max(.12, lenC * fork * must);
}
// direction (x = outward sign, y = up, z = forward) for a root at signed dx: down, out by spread, in toward the centre by point, a little forward
export function beardDir(B, sdx, dz) { const out = B.spread * clamp(sdx / .9, -1, 1) * .55, pin = -B.point * clamp(sdx / .9, -1, 1) * .45; return [out + pin, -1, dz > 0 ? .15 : .32]; }
// fog puffs: deterministic per anchor (bone, count, size × height) → [{bone, k, off: [x, y, z] (× height), size, phase}]
export function fogLayout(G = GIANT_V2) { const out = []; let sd = 17; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (const [bone, n, r] of G.fog.anchors) for (let k = 0; k < n; k++) { const a = rnd() * 2 * Math.PI, z = rnd() * 2 - 1, q = Math.sqrt(1 - z * z), rr = r * Math.cbrt(rnd());
    out.push({bone, k, off: [Math.cos(a) * q * rr, z * rr * .7, Math.sin(a) * q * rr], size: lerp(G.fog.size[0], G.fog.size[1], rnd()), phase: rnd() * 2 * Math.PI}); } return out; }
// the fog gate (RIG-2): inside the region round the hands, no 5 × 5 cluster of pixels brighter than the sky there (luma, 0..255); sky = pixels with no geometry
export function fogGate(luma, sky, w, h, region, skyLuma = luma) {   // skyLuma: the reference frame (the same frame without the fog)
  const [x0, y0, x1, y1] = region.map(Math.round); let skyN = 0, skyS = 0, skyMax = 0, worst = 0, at = null; const S = [];
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) { const i = y * w + x; if (sky[i]) { skyN++; skyS += skyLuma[i]; S.push(skyLuma[i]); } }
  S.sort((a, b) => a - b); const skyRef = S.length >= 20 ? S[Math.floor(S.length * .95)] : null;
  if (skyRef == null) { for (let i = 0; i < w * h; i++) if (sky[i]) S.push(skyLuma[i]); S.sort((a, b) => a - b); }
  const ref = skyRef ?? (S.length ? S[Math.floor(S.length * .95)] : 255);
  for (let y = Math.max(2, y0); y < Math.min(h - 2, y1); y++) for (let x = Math.max(2, x0); x < Math.min(w - 2, x1); x++) { let m = 255; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) m = Math.min(m, luma[(y + dy) * w + x + dx]);
    if (m > worst) { worst = m; at = [x, y]; } }
  return {skyRef: ref, skyLocal: skyRef != null, worstCluster: worst, at, pass: worst <= ref + 2};
}

// ---- render part -----------------------------------------------------------------------------------------------------------------------------------------------
export function dressV2(T, kit, {G = GIANT_V2, patch = m => m, bark = null, bonesRaw, rest, W, rotateWorld}) {
  const {group, meshes, bones} = kit, rep = kit.report, V3 = (...a) => new T.Vector3(...a);
  group.updateMatrixWorld(true);
  const body = meshes.find(m => m.isSkinnedMesh && /body/i.test(m.name)) ?? meshes.find(m => m.isSkinnedMesh && m.geometry.attributes.position.count > 5000);
  if (!body) throw new Error('giant v2: no skinned body mesh in the GLB');
  for (const m of meshes) if (/beard|giant_hair|short0/i.test(m.name)) { m.visible = false; m.userData.v1only = true; }   // the RIG-1 GLB's shell beard + mesh hair (dev only)
  const clothes = meshes.find(m => /clothes|worksuit|casualsuit/i.test(m.name)) ?? null;
  const skel = body.skeleton, bi = name => { const b = bones.get(name); return b ? skel.bones.indexOf(b) : -1; };
  const H = G.height, toLocal = p => body.worldToLocal(p.clone()), dirLocal = (p, d) => toLocal(p.clone().add(d)).sub(toLocal(p)).normalize();
  // ---- landmarks (rest pose, world = group space): eyes, the lip ring, F = eye-to-mouth height
  const eL = W(bones.get('eye.L')), eR = W(bones.get('eye.R')), E = eL.clone().add(eR).multiplyScalar(.5), oris = [...bonesRaw.keys()].filter(k => /^oris/.test(k)).map(k => W(bonesRaw.get(k)));
  const M = oris.reduce((a, p) => a.add(p), V3(0, 0, 0)).multiplyScalar(1 / Math.max(1, oris.length)), front = Math.max(...oris.map(p => p.z)), F = E.y - M.y, cx = E.x, headB = W(bones.get('head'));
  const info = {F: +F.toFixed(2), eye: E.toArray().map(v => +v.toFixed(1)), mouth: M.toArray().map(v => +v.toFixed(1))}; rep.v2 = info;
  // body vertex data (local + world at rest), normals, uvs, skin weights, morphs
  const BG = body.geometry, BP = BG.attributes.position, BN = BG.attributes.normal, BU = BG.attributes.uv, SI = BG.attributes.skinIndex, SW = BG.attributes.skinWeight, NB = BP.count;
  const morphNames = Object.keys(body.morphTargetDictionary ?? {}), morphs = BG.morphAttributes.position ?? [], rel = BG.morphTargetsRelative;
  const wpos = new Float32Array(NB * 3); { const v = V3(0, 0, 0); for (let i = 0; i < NB; i++) { v.fromBufferAttribute(BP, i); body.localToWorld(v); wpos.set([v.x, v.y, v.z], i * 3); } }
  const WP = i => V3(wpos[i * 3], wpos[i * 3 + 1], wpos[i * 3 + 2]);
  const wOf = (i, b) => { let w = 0; for (let k = 0; k < 4; k++) if (SI.getComponent(i, k) === b) w += SW.getComponent(i, k); return w; };
  const headI = bi('head'), jawI = bi('jaw');
  const inBeard = p => { const dx = Math.abs(p.x - cx), dz = p.y - M.y, dy = front - p.z;
    if (dz > .24 * F || p.y < M.y - 1.55 * F) return false; if (dy > 1.45 * F) return false; if (p.y < M.y - .8 * F && dy > .9 * F) return false;
    if (dz > .06 * F && dx > .55 * F) return false; if (dx > 1.05 * F) return false; const lip = (dz / (.16 * F)) ** 2 + (dx / (.42 * F)) ** 2 < 1 && dy < .35 * F; return !lip; };
  const inScalp = (p, i) => { if (wOf(i, headI) < .5) return false; const back = p.z < E.z - .55 * F, hair = .95 + .55 * clamp((p.z - (E.z - .9 * F)) / (.9 * F));   // receding at the front
    return p.y > E.y + hair * F || (back && p.y > M.y + .15 * F) || (Math.abs(p.x - cx) > .78 * F && p.y > E.y + .1 * F && p.z < E.z - .25 * F); };
  const beardV = [], scalpV = []; for (let i = 0; i < NB; i++) { const p = WP(i); if (inBeard(p)) beardV.push(i); else if (inScalp(p, i)) scalpV.push(i); }
  info.beardVerts = beardV.length; info.scalpVerts = scalpV.length;
  if (beardV.length < 60 || scalpV.length < 60) throw new Error(`giant v2: hair regions too small (beard ${beardV.length}, scalp ${scalpV.length} verts)`);

  // ---- SKIN: sun-browned albedo (the texture's own luma) + dirt + the hair underlayer, and a detail normal map (pores everywhere, wrinkles + scar on the face)
  const skinMesh = body, oldMat = [].concat(skinMesh.material)[0], img = oldMat.map?.image;
  if (!img) throw new Error('giant v2: the body skin texture is missing in the GLB');
  const MS = G.skin.map, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const uvOf = i => [BU.getX(i), BU.getY(i)];   // glTF uv: v down (flipY = false textures)
  // the face frame in UV: eyes + mouth landmark vertices (nearest body vertex to the bone)
  const nearest = p => { let best = 1e18, bi2 = 0; for (let i = 0; i < NB; i++) { const d = (wpos[i * 3] - p.x) ** 2 + (wpos[i * 3 + 1] - p.y) ** 2 + (wpos[i * 3 + 2] - p.z) ** 2; if (d < best) { best = d; bi2 = i; } } return bi2; };
  const frontOf = p => V3(p.x, p.y, p.z + .02 * H);   // the skin in front of a bone
  const uEL = uvOf(nearest(frontOf(eL))), uER = uvOf(nearest(frontOf(eR))), uM = uvOf(nearest(V3(M.x, M.y, front + .01 * H)));
  const uE = [(uEL[0] + uER[0]) / 2, (uEL[1] + uER[1]) / 2], fU = Math.hypot(uE[0] - uM[0], uE[1] - uM[1]), ex = [(uEL[0] - uER[0]), (uEL[1] - uER[1])], exl = Math.hypot(...ex), exn = [ex[0] / exl, ex[1] / exl];
  const upn = [(uE[0] - uM[0]) / fU, (uE[1] - uM[1]) / fU];
  const FU = (a, b, S) => [(uE[0] + (exn[0] * a + upn[0] * b) * fU) * S, (uE[1] + (exn[1] * a + upn[1] * b) * fU) * S];   // face units → canvas px
  info.faceUV = {eyeL: uEL.map(v => +v.toFixed(3)), eyeR: uER.map(v => +v.toFixed(3)), mouth: uM.map(v => +v.toFixed(3)), fU: +fU.toFixed(3)};
  let sd = 9; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // wrinkle strokes in face units: [points…], depth (0..1), width (face units)
  const WR = []; const wr = (pts, d, w) => WR.push({pts, d, w});
  for (const [k, b] of [.5, .68, .86, 1.04].entries()) { const pts = []; for (let a = -.85; a <= .86; a += .1) pts.push([a, b + .04 * Math.sin(a * 3 + k) - .07 * a * a]); wr(pts, .9 - k * .1, .028); }
  for (const s of [-1, 1]) { wr([[s * .13, .2], [s * .11, .34], [s * .12, .46]], .8, .025);   // frown lines
    for (const t of [-.12, 0, .12]) wr([[s * .78, .02 + t * .3], [s * .9, .02 + t * .9], [s * 1.02, .02 + t * 1.6]], .85, .02);   // crow's feet
    wr([[s * .26, -.36], [s * .4, -.62], [s * .5, -.9], [s * .52, -1.15]], 1, .04);   // nasolabial folds
    wr([[s * .25, -.17], [s * .45, -.24], [s * .66, -.17]], .6, .025);  // under-eye bags
    wr([[s * .3, -1.2], [s * .36, -1.45]], .6, .03); }                  // marionette lines
  const Ssc = G.face.scar;
  // albedo canvas (the texture size), height canvas (MS) → normal canvas
  const AW = img.width, AH = img.height, ac = cv(AW, AH), ax = ac.getContext('2d', {willReadFrequently: true}); ax.drawImage(img, 0, 0); const AI = ax.getImageData(0, 0, AW, AH), A = AI.data;
  { let ml = 0, n = 0; for (let i = 0; i < A.length; i += 16) { const l = .3 * A[i] + .59 * A[i + 1] + .11 * A[i + 2]; if (l > 20) { ml += l; n++; } } ml /= Math.max(1, n);
    const t1 = new T.Color(G.skin.tan), t2 = new T.Color(G.skin.tanDeep), K = G.skin.keep;
    for (let i = 0; i < A.length; i += 4) { const l = .3 * A[i] + .59 * A[i + 1] + .11 * A[i + 2], f = clamp(l / ml, .55, 1.3), x = (i / 4) % AW, y = Math.floor(i / 4 / AW);
      const nse = .5 + .5 * Math.sin(x * .07 + Math.sin(y * .05) * 3) * Math.sin(y * .09 + x * .013), deep = clamp(1.25 - f) * .8 + nse * .25;
      for (let c = 0; c < 3; c++) { const tc = lerp(t1.toArray()[c], t2.toArray()[c], clamp(deep)) * 255 * f; A[i + c] = clamp(A[i + c] * K + tc * (1 - K), 0, 255); } } }
  ax.putImageData(AI, 0, 0);
  // dirt (multiply, soft blotches) + wrinkle creases darker + the scar paler/pinker + the hair underlayer (beard + scalp triangles painted dark grey-brown)
  ax.globalCompositeOperation = 'multiply'; for (let k = 0; k < 900 * G.skin.dirt; k++) { const x = rnd() * AW, y = rnd() * AH, r = 2 + rnd() * 10; ax.fillStyle = `rgba(110,82,58,${.12 + rnd() * .18})`; ax.beginPath(); ax.arc(x, y, r, 0, 7); ax.fill(); }
  const stroke = (g, S, w, style) => { for (const s of WR) { g.strokeStyle = style(s); g.lineWidth = Math.max(1, s.w * fU * S * w); g.lineCap = 'round'; g.beginPath(); s.pts.forEach((p, k) => { const [x, y] = FU(p[0], p[1], S); k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); } };
  ax.filter = 'blur(1.5px)'; stroke(ax, AW, 1.0, s => `rgba(92,64,44,${.3 * s.d})`); ax.filter = 'none';
  ax.globalCompositeOperation = 'source-over';
  { const [x0, y0] = FU(...Ssc.from, AW), [x1, y1] = FU(...Ssc.to, AW); ax.strokeStyle = 'rgba(150,98,84,.5)'; ax.lineWidth = Math.max(2, Ssc.w * fU * AW); ax.lineCap = 'round'; ax.beginPath(); ax.moveTo(x0, y0); ax.quadraticCurveTo((x0 + x1) / 2 + 4, (y0 + y1) / 2, x1, y1); ax.stroke(); }
  const idx = BG.index.array, inB = new Uint8Array(NB); for (const i of beardV) inB[i] = 1; for (const i of scalpV) inB[i] = 2;
  ax.fillStyle = G.hair.under; for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (!inB[a] || !inB[b] || !inB[c]) continue; ax.beginPath(); for (const [k, v] of [a, b, c].entries()) { const [u, w] = uvOf(v); k ? ax.lineTo(u * AW, w * AH) : ax.moveTo(u * AW, w * AH); } ax.closePath(); ax.fill(); }
  const albedo = new T.CanvasTexture(ac); albedo.colorSpace = T.SRGBColorSpace; albedo.flipY = false; albedo.anisotropy = 8;
  // height → normal (pores: fine value noise everywhere; wrinkles = grooves; scar = a raised ridge)
  const hc = cv(MS, MS), hx = hc.getContext('2d', {willReadFrequently: true}); hx.fillStyle = '#808080'; hx.fillRect(0, 0, MS, MS);
  { const HI = hx.getImageData(0, 0, MS, MS), Hd = HI.data; for (let i = 0; i < Hd.length; i += 4) { const v = 128 + (rnd() - .5) * 70 * G.skin.pores; Hd[i] = Hd[i + 1] = Hd[i + 2] = v; } hx.putImageData(HI, 0, 0); hx.filter = 'blur(.8px)'; hx.drawImage(hc, 0, 0); hx.filter = 'none';
    for (let k = 0; k < 2200; k++) { const x = rnd() * MS, y = rnd() * MS; hx.fillStyle = `rgba(60,60,60,${.25 + rnd() * .3})`; hx.beginPath(); hx.arc(x, y, .9 + rnd() * 1.6, 0, 7); hx.fill(); } }   // pores
  hx.filter = 'blur(5px)'; stroke(hx, MS, 1.6, s => `rgba(0,0,0,${.55 * s.d * G.face.wrinkle})`); hx.filter = 'none';   // soft grooves: a steep groove catches the sky as a white streak
  { const [x0, y0] = FU(...Ssc.from, MS), [x1, y1] = FU(...Ssc.to, MS); hx.filter = 'blur(2px)'; hx.strokeStyle = 'rgba(255,255,255,.6)'; hx.lineWidth = Math.max(3, Ssc.w * fU * MS); hx.beginPath(); hx.moveTo(x0, y0); hx.quadraticCurveTo((x0 + x1) / 2 + 8, (y0 + y1) / 2, x1, y1); hx.stroke();
    hx.strokeStyle = 'rgba(0,0,0,.8)'; hx.lineWidth = Math.max(1, Ssc.w * fU * MS * .3); hx.stroke(); hx.filter = 'none'; }
  const nc = cv(MS, MS), nx = nc.getContext('2d'); { const Hd = hx.getImageData(0, 0, MS, MS).data, NI = nx.createImageData(MS, MS), N = NI.data, h = (x, y) => Hd[(((y + MS) % MS) * MS + ((x + MS) % MS)) * 4] / 255, k = 3.5;
    for (let y = 0; y < MS; y++) for (let x = 0; x < MS; x++) { const dx = (h(x + 1, y) - h(x - 1, y)) * k, dy = (h(x, y + 1) - h(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * MS + x) * 4;
      N[i] = (-dx / l * .5 + .5) * 255; N[i + 1] = (-dy / l * .5 + .5) * 255; N[i + 2] = (1 / l * .5 + .5) * 255; N[i + 3] = 255; } nx.putImageData(NI, 0, 0); }
  const nmap = new T.CanvasTexture(nc); nmap.flipY = false; nmap.anisotropy = 8; nmap.wrapS = nmap.wrapT = T.RepeatWrapping;
  { const m = [].concat(skinMesh.material)[0]; m.map = albedo; m.normalMap = nmap; m.normalScale = new T.Vector2(G.skin.normalScale, G.skin.normalScale); m.color = new T.Color(G.skin.tint); m.needsUpdate = true; }
  for (const m of meshes) if (/eyebrow/i.test(m.name)) { const mm = [].concat(m.material)[0]; if (mm.color) mm.color.set('#5a5045'); }   // the brows: grey-brown, darker than the beard

  // ---- HAIR CARDS: strand atlas (8 columns; 6–7 carry leaf bits), one skinned mesh for beard + scalp, root skin weights + root morph deltas + per-variant beard shape
  const atlas = (() => { const S = 1024, c = cv(S, S), x = c.getContext('2d'), cols = 8, cw = S / cols; x.clearRect(0, 0, S, S);
    for (let col = 0; col < cols; col++) { const leafy = col >= 6, x0 = col * cw;
      for (let k = 0; k < 70; k++) { const sx = x0 + cw * (.1 + .8 * rnd()), len = S * (.55 + .45 * rnd()), bend = (rnd() - .5) * cw * .5, wav = (rnd() - .5) * cw * .25;
        const g = leafy ? ['#8e8576', '#6c6356', '#a89f8f', '#544b40'][k % 4] : `hsl(35,6%,${70 + rnd() * 22}%)`; x.strokeStyle = g; x.globalAlpha = .55 + .45 * rnd(); x.lineWidth = 1 + rnd() * 2.4; x.lineCap = 'round';
        x.beginPath(); x.moveTo(sx, S); x.bezierCurveTo(sx + wav, S - len * .35, sx + bend - wav, S - len * .7, sx + bend, S - len); x.stroke(); }
      x.globalAlpha = 1;
      if (leafy) for (let k = 0; k < 2; k++) { const lx = x0 + cw * (.3 + .4 * rnd()), ly = S * (.35 + .35 * rnd()), r = cw * (.16 + .08 * rnd()); x.save(); x.translate(lx, ly); x.rotate((rnd() - .5) * 2);
        x.fillStyle = rnd() < .5 ? '#5d6b36' : '#7a6a3a'; x.beginPath(); x.moveTo(0, -r * 1.5); x.quadraticCurveTo(r, 0, 0, r * 1.5); x.quadraticCurveTo(-r, 0, 0, -r * 1.5); x.fill(); x.strokeStyle = '#3f4a22'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -r * 1.4); x.lineTo(0, r * 1.4); x.stroke(); x.restore(); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const HC = G.hair, seg = HC.seg, cards = [];   // {root vertex, kind, w, col, colour, jitter}
  const pick = (list, n, kind) => { for (let k = 0; k < n; k++) { const i = list[Math.floor(rnd() * list.length)]; cards.push({i, kind, j: [rnd() - .5, rnd() - .5], r: rnd(), r2: rnd(), r3: rnd()}); } };
  pick(beardV, HC.beardCards, 'beard'); pick(scalpV, HC.scalpCards, 'scalp');
  const nV = cards.length * (seg + 1) * 2, CP = new Float32Array(nV * 3), CN = new Float32Array(nV * 3), CU = new Float32Array(nV * 2), CC = new Float32Array(nV * 3), CI = new Uint16Array(nV * 4), CW = new Float32Array(nV * 4), CIdx = [];
  const variantPos = (i, vi) => { const p = V3(BP.getX(i), BP.getY(i), BP.getZ(i)); if (vi >= 0 && morphs[vi]) { const m = morphs[vi]; p.add(V3(m.getX(i), m.getY(i), m.getZ(i))); } return p; };   // body-local
  const shapes = {base: null}; const vIdx = n => morphNames.indexOf(n);
  const build = (variant, out) => {   // card positions (body-local) for a variant's body + its beard shape
    const B = G.beards[variant] ?? G.beards.faceA, vi = vIdx(variant); let o = 0;
    for (const c of cards) { const i = c.i, p0 = variantPos(i, vi), nW = V3(BN.getX(i), BN.getY(i), BN.getZ(i)).transformDirection(body.matrixWorld), wp = WP(i);
      const sdx = (wp.x - cx) / F, dz = (wp.y - M.y) / F; let dir, len, wid;
      if (c.kind === 'beard') { const bd = beardDir(B, sdx, dz); len = beardLen(B, Math.abs(sdx), dz) * F * (.75 + .5 * c.r); dir = V3(bd[0] + c.j[0] * .3, bd[1], bd[2] + c.j[1] * .2).normalize().lerp(nW, .25).normalize(); wid = HC.beardW * F * (.7 + .6 * c.r2); }
      else { const fr = clamp((wp.z - (E.z - .7 * F)) / (.7 * F)), back = V3(0, lerp(-.45, .55, fr), -1).normalize(); /* the hairline sweeps up + back, the back of the head falls down */ dir = back.clone().sub(nW.clone().multiplyScalar(back.dot(nW))).normalize().lerp(nW, .22).add(V3(c.j[0] * .5, 0, 0)).normalize(); len = lerp(HC.scalpLen[0], HC.scalpLen[1], c.r) * F; wid = HC.scalpW * F * (.7 + .6 * c.r2); }
      const side = V3().crossVectors(dir, nW).normalize().applyAxisAngle(dir, (c.r3 - .5) * 1.1), root = wp.clone().addScaledVector(nW, .0008 * H).add(V3(c.j[0], 0, c.j[1]).multiplyScalar(.004 * H));
      let pos = root.clone(), d = dir.clone();
      for (let s = 0; s <= seg; s++) { const u = s / seg, wdt = wid * (1 - .55 * u);
        for (const sgn of [-1, 1]) { const pw = pos.clone().addScaledVector(side, sgn * wdt / 2), pl = body.worldToLocal(pw); if (vi >= 0) pl.add(variantPos(i, vi).sub(V3(BP.getX(i), BP.getY(i), BP.getZ(i)))); out.set([pl.x, pl.y, pl.z], o * 3); o++; }
        d.add(V3(0, c.kind === 'beard' ? -.25 - B.curl : -.18, c.kind === 'beard' ? B.curl * .6 : 0).multiplyScalar(1 / seg)).normalize(); pos.addScaledVector(d, len / seg); } } };
  shapes.base = new Float32Array(nV * 3); build('faceA', shapes.base); CP.set(shapes.base);
  { let o = 0; for (const [ci, c] of cards.entries()) { const i = c.i, n = V3(BN.getX(i), BN.getY(i), BN.getZ(i)), col = c.kind === 'beard' ? (c.r < HC.leafK ? 6 + (ci % 2) : ci % 6) : (c.r < HC.leafK * .6 ? 6 : ci % 6), colour = col >= 6 ? new T.Color('#ffffff') : new T.Color(HC.colours[ci % HC.colours.length]);
      for (let s = 0; s <= seg; s++) for (const sgn of [-1, 1]) { CN.set([n.x, n.y, n.z], o * 3); CU.set([(col + (sgn < 0 ? .02 : .98)) / 8, s / seg], o * 2); CC.set(colour.toArray(), o * 3);
        for (let k = 0; k < 4; k++) { CI[o * 4 + k] = SI.getComponent(i, k); CW[o * 4 + k] = SW.getComponent(i, k); } o++; }
      const b0 = ci * (seg + 1) * 2; for (let s = 0; s < seg; s++) { const a = b0 + s * 2; CIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } }
  const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.BufferAttribute(CP, 3)); cg.setAttribute('normal', new T.BufferAttribute(CN, 3)); cg.setAttribute('uv', new T.BufferAttribute(CU, 2)); cg.setAttribute('color', new T.BufferAttribute(CC, 3));
  cg.setAttribute('skinIndex', new T.Uint16BufferAttribute(CI, 4)); cg.setAttribute('skinWeight', new T.BufferAttribute(CW, 4)); cg.setIndex(CIdx);
  cg.morphTargetsRelative = true; cg.morphAttributes.position = G.variants.map(v => { const a = new Float32Array(nV * 3); build(v, a); for (let k = 0; k < a.length; k++) a[k] -= shapes.base[k]; return new T.BufferAttribute(a, 3); });
  const hairMat = patch(new T.MeshStandardMaterial({map: atlas, vertexColors: true, alphaTest: HC.alphaTest, side: T.DoubleSide, roughness: HC.roughness, metalness: 0, envMapIntensity: .8}));
  const hairCards = new T.SkinnedMesh(cg, hairMat); hairCards.name = 'giant_haircards'; hairCards.frustumCulled = false; hairCards.castShadow = hairCards.receiveShadow = true;
  body.parent.add(hairCards); hairCards.position.copy(body.position); hairCards.quaternion.copy(body.quaternion); hairCards.scale.copy(body.scale); hairCards.bind(skel, body.bindMatrix);
  hairCards.morphTargetDictionary = Object.fromEntries(G.variants.map((v, k) => [v, k])); hairCards.morphTargetInfluences = G.variants.map(() => 0);
  meshes.push(hairCards); info.cards = {beard: HC.beardCards, scalp: HC.scalpCards, tris: CIdx.length / 3};

  // ---- variants + body takes + the stoop
  let variant = G.variants[0], take = 'A';
  function applyMorphs() { for (const m of meshes) if (m.morphTargetDictionary) for (const [n, i] of Object.entries(m.morphTargetDictionary)) m.morphTargetInfluences[i] = n === variant ? 1 : n === 'bodyB' ? (take === 'B' ? 1 : 0) : 0; }
  const setVariant = v => { variant = v; applyMorphs(); }, setBody = b => { take = b; applyMorphs(); };
  info.bodyB = morphNames.includes('bodyB');
  function stoop() { const deg = G.stoop[take] ?? 0, sp = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].filter(n => bones.has(n)); if (!deg || !sp.length) return;
    group.updateMatrixWorld(true); const lat = group.localToWorld(V3(1, 0, 0)).sub(group.localToWorld(V3(0, 0, 0))).normalize();
    for (const n of sp) rotateWorld(bones.get(n), new T.Quaternion().setFromAxisAngle(lat, deg / sp.length * D));
    for (const n of ['neck01', 'neck02'].filter(n => bones.has(n))) rotateWorld(bones.get(n), new T.Quaternion().setFromAxisAngle(lat, -deg * G.stoop.neckBack / 2 * D)); }
  function pose(name) { kit.resetPose(); stoop(); const P = G.poses[name] ?? {}, out = {};
    for (const s of ['left', 'right']) { const q = P[s]; if (!q) continue; out[s] = kit.armIK(s, q.hand); if (q.palm) kit.palmTo(s, q.palm); if (q.curl) kit.curlFingers(s, q.curl); }
    group.updateMatrixWorld(true); return out; }

  const dressed = dressOutfit(T, {G, patch, bark, body, clothes, skel, bones, bi, W, H, rnd, group, meshes, info, E, F, cx});
  const fog = makeFog(T, {G, bones, W, H, group});
  setVariant(variant); pose('rest');
  return {...kit, setVariant, setBody, pose, stoop, fog, hairCards, dressed, F, get variant() { return variant; }, get take() { return take; }};
}

// ---- the outfit + the bark growth (render part) ------------------------------------------------------------------------------------------------------------------
// geometry-only region tests against the rest skeleton (works on skinned and unskinned meshes): the distance to a bone segment and the position along it
function segInfo(p, a, b) { const ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), -.5, 1.5), q = a.clone().addScaledVector(ab, clamp(t)); return {t, d: p.distanceTo(q), q}; }
function dressOutfit(T, ctx) {
  const {G, patch, bark, body, clothes, skel, bones, bi, W, H, rnd, group, meshes, info} = ctx, O = G.outfit, BGv = G.barkGrowth, V3 = (...a) => new T.Vector3(...a), out = {};
  const sideArm = s => ({sh: W(bones.get('upperarm01.' + s)), el: W(bones.get('lowerarm01.' + s)), wr: W(bones.get('wrist.' + s)), cl: W(bones.get('shoulder01.' + s) ?? bones.get('clavicle.' + s))});
  const arms = {L: sideArm('L'), R: sideArm('R')}, pelvis = W(bones.get('spine05') ?? bones.get('root')), chest = W(bones.get('spine02') ?? bones.get('spine03')), neck = W(bones.get('neck01'));
  const isForearm = p => { for (const s of ['L', 'R']) { const A = arms[s], q = segInfo(p, A.el, A.wr); if (q.t > BGv.forearm[0] && q.t < BGv.forearm[1] && q.d < .06 * H) return s; } return null; };
  const isHand = p => { for (const s of ['L', 'R']) { const A = arms[s], q = segInfo(p, A.wr, A.wr.clone().add(A.wr.clone().sub(A.el).multiplyScalar(.75))); if (q.t > -.1 && q.d < .07 * H) return s; } return null; };
  const isArm = p => { for (const s of ['L', 'R']) { const A = arms[s], q = segInfo(p, A.sh, A.el), q2 = segInfo(p, A.el, A.wr); if ((q.t > .12 && q.t <= 1.05 && q.d < .07 * H) || (q2.t >= 0 && q2.d < .065 * H)) return s; } return null; };
  // 1. the sleeves roll up: the clothes' triangles on the forearms are dropped (+ a rolled cuff ring at the elbow)
  if (clothes) { const g = clothes.geometry, P = g.attributes.position, ix = g.index.array, keep = [], v = V3(0, 0, 0), fa = new Uint8Array(P.count); clothes.updateMatrixWorld(true);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); clothes.localToWorld(v); const s = isForearm(v); if (s) { const q = segInfo(v, arms[s].el, arms[s].wr); fa[i] = q.t > .12 ? 1 : 0; } }
    for (let t = 0; t < ix.length; t += 3) if (!(fa[ix[t]] && fa[ix[t + 1]] && fa[ix[t + 2]])) keep.push(ix[t], ix[t + 1], ix[t + 2]);
    info.sleeveTrisCut = (ix.length - keep.length) / 3; g.setIndex(keep);
    const cm = [].concat(clothes.material)[0]; if (cm.color) cm.color.set(O.linen); }
  // helpers: a skinned mesh in the body's space; a ring hull (around an axis point, at heights, radius from nearby vertices) for skirt / belt / cuffs
  const skinnedFrom = (geo, mat, name, rigid = null) => { const n = geo.attributes.position.count;
    if (rigid != null) { const SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4); for (let i = 0; i < n; i++) { SI[i * 4] = rigid; SW[i * 4] = 1; } geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(SW, 4)); }
    const m = new T.SkinnedMesh(geo, mat); m.name = name; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; body.parent.add(m); m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale); m.bind(skel, body.bindMatrix); meshes.push(m); return m; };
  const src = [body, clothes].filter(Boolean).map(m => { const P = m.geometry.attributes.position, pts = []; const v = V3(0, 0, 0); m.updateMatrixWorld(true); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); pts.push(m.localToWorld(v.clone())); } return pts; }).flat();
  const ringR = (c, y, dy, ang, excl = p => isArm(p) || isHand(p)) => { let r = 0; for (const p of src) { if (Math.abs(p.y - y) > dy || (excl && excl(p))) continue; const a = Math.atan2(p.z - c.z, p.x - c.x), da = Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))); if (da < .2) r = Math.max(r, Math.hypot(p.x - c.x, p.z - c.z)); } return r; };
  // 2. leather canvas: patches (other tones), stitches round every patch, creases; + a height → normal map
  const leather = (() => { const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = O.leather; x.fillRect(0, 0, S, S);
    for (let k = 0; k < 2500; k++) { x.fillStyle = `rgba(${rnd() < .5 ? '40,28,18' : '140,110,80'},${.05 + rnd() * .08})`; x.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 30, 1 + rnd() * 4); }
    const patches = []; for (let k = 0; k < 7; k++) { const w = 90 + rnd() * 160, h = 60 + rnd() * 140, px = rnd() * (S - w), py = rnd() * (S - h); patches.push([px, py, w, h]); x.fillStyle = O.patch[k % O.patch.length]; x.globalAlpha = .92; x.fillRect(px, py, w, h); x.globalAlpha = 1;
      for (let j = 0; j < 60; j++) { x.fillStyle = `rgba(30,20,12,${.08 + rnd() * .1})`; x.fillRect(px + rnd() * w, py + rnd() * h, 2 + rnd() * 14, 1 + rnd() * 3); }
      x.strokeStyle = O.stitch; x.lineWidth = 2.2; x.setLineDash([7, 6]); x.strokeRect(px + 6, py + 6, w - 12, h - 12); x.setLineDash([]); x.strokeStyle = 'rgba(25,16,10,.7)'; x.lineWidth = 2; x.strokeRect(px, py, w, h); }
    x.strokeStyle = O.stitch; x.lineWidth = 2.4; x.setLineDash([8, 7]); for (const yy of [S * .25, S * .62]) { x.beginPath(); x.moveTo(0, yy); x.lineTo(S, yy + 6); x.stroke(); } x.setLineDash([]);   // seams
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; })();
  const leatherMat = patch(new T.MeshStandardMaterial({map: leather, roughness: O.roughness, metalness: 0, envMapIntensity: .7, side: T.DoubleSide}));
  // 3. the tunic: a shell over the torso (body + shirt vertices near the spine, never the arms or the neck), offset out, cylindrical UV round the spine; the skirt to the hem = a ring hull
  const hemY = O.hem * H, beltY = O.beltY * H, neckY = neck.y - .015 * H, axis = V3(pelvis.x, 0, pelvis.z);
  { const tris = [], pos = [], uv = [], sk = [], sw = [], map = new Map();
    for (const m of [body, clothes].filter(Boolean)) { const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, ix = g.index.array, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, v = V3(0, 0, 0), ok = new Uint8Array(P.count), wp = [];
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const p = m.localToWorld(v.clone()); wp.push(p); ok[i] = p.y > beltY - .01 * H && p.y < neckY && !isArm(p) && !isHand(p) ? 1 : 0; }
      const nm = new T.Matrix3().getNormalMatrix(m.matrixWorld);
      for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (!(ok[a] && ok[b] && ok[c])) continue;
        for (const i of [a, b, c]) { const key = m.uuid + i; if (!map.has(key)) { const n = V3(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize(), p = wp[i].clone().addScaledVector(n, O.thick * H), lp = body.worldToLocal(p);
            map.set(key, pos.length / 3); pos.push(lp.x, lp.y, lp.z); const ang = Math.atan2(p.z - axis.z, p.x - axis.x); uv.push(ang / (2 * Math.PI) * 3, p.y / (.12 * H));
            for (let k = 0; k < 4; k++) { sk.push(SI ? SI.getComponent(i, k) : (k ? 0 : bi('spine03'))); sw.push(SI ? SW.getComponent(i, k) : (k ? 0 : 1)); } } tris.push(map.get(key)); } } }
    // the skirt: rings from the belt down to the hem, radius = the widest hip / thigh vertex in that direction × (1 + flare)
    const RS = 48, YS = 7, base = pos.length / 3, sp = bi('spine05') >= 0 ? bi('spine05') : 0;
    for (let yk = 0; yk < YS; yk++) { const y = lerp(beltY, hemY, yk / (YS - 1));
      for (let k = 0; k <= RS; k++) { const a = k / RS * 2 * Math.PI, r = Math.max(.05 * H, ringR(axis, y, .02 * H, a)) * (1.04 + O.flare * yk / (YS - 1)) + O.thick * H, p = V3(axis.x + Math.cos(a) * r, y, axis.z + Math.sin(a) * r), lp = body.worldToLocal(p);
        pos.push(lp.x, lp.y, lp.z); uv.push(k / RS * 3, y / (.12 * H)); sk.push(sp, 0, 0, 0); sw.push(1, 0, 0, 0); } }
    for (let yk = 0; yk < YS - 1; yk++) for (let k = 0; k < RS; k++) { const a = base + yk * (RS + 1) + k, b = a + RS + 1; tris.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(sk, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); g.setIndex(tris); g.computeVertexNormals();
    out.tunic = skinnedFrom(g, leatherMat, 'giant_tunic'); info.tunicTris = tris.length / 3; }
  // 4. the wide belt (a ring hull at beltY, dark leather) + a buckle; rolled cuffs at the elbows (linen rings)
  const ring = (c, y, h, rOf, mat, name, rigid) => { const RS = 48, pos = [], uv = [], ix = [];
    for (const [j, yy] of [y - h / 2, y + h / 2].entries()) for (let k = 0; k <= RS; k++) { const a = k / RS * 2 * Math.PI, r = rOf(a, yy), lp = body.worldToLocal(V3(c.x + Math.cos(a) * r, yy, c.z + Math.sin(a) * r)); pos.push(lp.x, lp.y, lp.z); uv.push(k / RS * 4, j); }
    for (let k = 0; k < RS; k++) ix.push(k, k + RS + 1, k + 1, k + 1, k + RS + 1, k + RS + 2);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return skinnedFrom(g, mat, name, rigid); };
  const beltMat = patch(new T.MeshStandardMaterial({color: O.belt, map: leather, roughness: .7, metalness: 0, side: T.DoubleSide}));
  out.belt = ring(axis, beltY, O.beltW * H, (a, y) => Math.max(.05 * H, ringR(axis, y, .02 * H, a)) * 1.06 + O.thick * H * 2.2, beltMat, 'giant_belt', bi('spine05') >= 0 ? bi('spine05') : 0);
  { const r = ringR(axis, beltY, .02 * H, Math.PI / 2) * 1.06 + O.thick * H * 3, bx = new T.BoxGeometry(.045 * H, O.beltW * H * 1.1, .008 * H).translate(axis.x, beltY, axis.z + r), BPp = bx.attributes.position;
    for (let i = 0; i < BPp.count; i++) { const lp = body.worldToLocal(V3(BPp.getX(i), BPp.getY(i), BPp.getZ(i))); BPp.setXYZ(i, lp.x, lp.y, lp.z); } bx.computeVertexNormals(); out.buckle = skinnedFrom(bx, patch(new T.MeshStandardMaterial({color: O.buckle, roughness: .5, metalness: .3})), 'giant_buckle', bi('spine05') >= 0 ? bi('spine05') : 0); }
  // 5. BARK GROWTH: shells of the bare forearm skin + the shoulder tops, offset out, cut into plates (a Voronoi crack mask → alphaTest) with the STALK's bark material
  //    + thin vines spiralling the forearms (rigid on the forearm bone)
  if (!bark?.map) throw new Error('giant v2: the bark growth needs the stalk bark textures (assets/realism.json slot stalk_bark)');
  const crack = (() => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), I = x.createImageData(S, S), pts = []; for (let k = 0; k < BGv.cell * BGv.cell; k++) pts.push([rnd() * S, rnd() * S]);
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) { let d1 = 1e9, d2 = 1e9; for (const [px, py] of pts) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const d = Math.hypot(xx - px - ox, y - py - oy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      const e = (d2 - d1) / (S / BGv.cell), v = e < BGv.gap * .5 ? 0 : 255, i = (y * S + xx) * 4; I.data.set([v, v, v, 255], i); } x.putImageData(I, 0, 0);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
  const barkMat = patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap ?? null, roughnessMap: bark.roughnessMap ?? null, alphaMap: crack, alphaTest: .5, color: new T.Color(BGv.tint), roughness: .92, metalness: 0, side: T.DoubleSide}));
  { const pos = [], uv = [], sk = [], sw = [], tris = [], map = new Map(), g0 = body.geometry, P = g0.attributes.position, N = g0.attributes.normal, ix = g0.index.array, SI = g0.attributes.skinIndex, SW = g0.attributes.skinWeight, v = V3(0, 0, 0), ok = new Uint8Array(P.count), wp = [];
    const nm = new T.Matrix3().getNormalMatrix(body.matrixWorld);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const p = body.localToWorld(v.clone()); wp.push(p); const fa = isForearm(p); let sh = false;
      for (const s of ['L', 'R']) { const A = arms[s]; if (p.distanceTo(A.sh) < BGv.shoulderR * H && p.y > A.sh.y - .01 * H) sh = true; } ok[i] = fa || sh ? 1 : 0; }
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (!(ok[a] && ok[b] && ok[c])) continue;
      for (const i of [a, b, c]) { if (!map.has(i)) { const n = V3(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize(), sh2 = ['L', 'R'].some(q => wp[i].distanceTo(arms[q].sh) < BGv.shoulderR * H), nz = .5 + .5 * Math.sin(wp[i].x * .21 + Math.sin(wp[i].y * .17) * 2) * Math.sin(wp[i].z * .19 + wp[i].y * .07), p = wp[i].clone().addScaledVector(n, BGv.thick * H * (sh2 ? 2.4 : 1.4) * (.55 + .9 * nz)), lp = body.worldToLocal(p);
          map.set(i, pos.length / 3); pos.push(lp.x, lp.y, lp.z); const s = isForearm(wp[i]) ?? (wp[i].x > 0 ? 'L' : 'R'), A = arms[s], ax2 = A.wr.clone().sub(A.el).normalize(), q = segInfo(wp[i], A.el, A.wr), rad = wp[i].clone().sub(q.q), ang = Math.atan2(rad.dot(V3(0, 1, 0).cross(ax2).normalize()), rad.y);
          uv.push(ang / (2 * Math.PI) * 3, q.t * A.el.distanceTo(A.wr) / 13); for (let k = 0; k < 4; k++) { sk.push(SI.getComponent(i, k)); sw.push(SW.getComponent(i, k)); } } tris.push(map.get(i)); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(sk, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); g.setIndex(tris); g.computeVertexNormals();
    out.bark = skinnedFrom(g, barkMat, 'giant_bark'); info.barkTris = tris.length / 3; }
  { const vm = patch(new T.MeshStandardMaterial({map: bark.map, normalMap: bark.normalMap ?? null, color: new T.Color('#6f8250'), roughness: .85, metalness: 0}));
    const g0 = body.geometry, P0 = g0.attributes.position, SI0 = g0.attributes.skinIndex, SW0 = g0.attributes.skinWeight, v0 = V3(0, 0, 0);
    for (const s of ['L', 'R']) { const A = arms[s], axv = A.wr.clone().sub(A.el), L = axv.length(), ax2 = axv.clone().normalize(), up = V3(0, 1, 0).sub(ax2.clone().multiplyScalar(ax2.y)).normalize(), sd2 = V3().crossVectors(ax2, up);
      // the bare forearm skin of this side: (u along the forearm, angle round it, radius, vertex) — the vines lie ON it and take its skin weights
      const fp = []; for (let i = 0; i < P0.count; i++) { v0.fromBufferAttribute(P0, i); const p = body.localToWorld(v0.clone()); if (isForearm(p) !== s) continue; const q = segInfo(p, A.el, A.wr), d = p.clone().sub(q.q); fp.push({u: q.t, a: Math.atan2(d.dot(sd2), d.dot(up)), r: d.length(), i}); }
      if (fp.length < 30) { info['vines' + s] = 'no bare forearm skin'; continue; }
      const surf = (u, a) => { let best = null, bd = 1e9; for (const f of fp) { const da = Math.atan2(Math.sin(f.a - a), Math.cos(f.a - a)), d = ((f.u - u) * L) ** 2 + (da * f.r) ** 2; if (d < bd) { bd = d; best = f; } } return best; };
      for (let k = 0; k < BGv.vines; k++) { const pts = [], ph = k * 2.1 + (s === 'L' ? 0 : 1), turns = 1.2 + k * .45; for (let j = 0; j <= 40; j++) { const u = lerp(.08, .95, j / 40), a = ph + u * turns * 2 * Math.PI, f = surf(u, a), r = (f?.r ?? .03 * H) + BGv.vineR * H * .8;
          pts.push(A.el.clone().addScaledVector(ax2, u * L).addScaledVector(up, Math.cos(a) * r).addScaledVector(sd2, Math.sin(a) * r)); }
        const tg = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, BGv.vineR * H, 6, false), P = tg.attributes.position, n = P.count, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { const w = V3(P.getX(i), P.getY(i), P.getZ(i)), q = segInfo(w, A.el, A.wr), d = w.clone().sub(q.q), f = surf(q.t, Math.atan2(d.dot(sd2), d.dot(up)));
          for (let c = 0; c < 4; c++) { SI[i * 4 + c] = SI0.getComponent(f.i, c); SW[i * 4 + c] = SW0.getComponent(f.i, c); } const lp = body.worldToLocal(w); P.setXYZ(i, lp.x, lp.y, lp.z); }
        tg.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); tg.setAttribute('skinWeight', new T.BufferAttribute(SW, 4)); tg.computeVertexNormals(); skinnedFrom(tg, vm, `giant_vine_${s}${k}`); } } }
  return out;
}
// the limb surface radius round axis point q in direction angle a (max distance of nearby source points in that direction), for the vines
function radialAt(src, q, ax, a, up, sd, maxR = 25) { let r = 0; for (const p of src) { const d = p.clone().sub(q), along = d.dot(ax); if (Math.abs(along) > 2.5) continue; const x = d.dot(up), y = d.dot(sd), ang = Math.atan2(y, x), da = Math.abs(Math.atan2(Math.sin(ang - a), Math.cos(ang - a))), rr = Math.hypot(x, y); if (da < .35 && rr < maxR) r = Math.max(r, rr); } return r; }

// ---- SOFT FOG (render part): camera-facing puffs on bones; unlit; alpha fades where the puff meets geometry (depth of the scene behind it) and near the lens;
// normal blending (never additive). fog.update(camera, depthTexture, w, h, t) each frame (the fixture renders the scene depth first, fog hidden).
function makeFog(T, {G, bones, W, H, group}) {
  const L = fogLayout(G).filter(q => bones.has(q.bone)), n = L.length, geo = new T.InstancedBufferGeometry(); geo.copy(new T.PlaneGeometry(1, 1)); geo.instanceCount = n;
  const off = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n); geo.setAttribute('iOff', new T.InstancedBufferAttribute(off, 3)); geo.setAttribute('iSize', new T.InstancedBufferAttribute(size, 1)); geo.setAttribute('iPh', new T.InstancedBufferAttribute(ph, 1));
  const mat = new T.ShaderMaterial({transparent: true, depthWrite: false, depthTest: true, blending: T.NormalBlending, toneMapped: true,
    uniforms: {tDepth: {value: null}, uRes: {value: new T.Vector2(1, 1)}, uNear: {value: .3}, uFar: {value: 2e4}, uSoft: {value: G.fog.soft * H}, uNearF: {value: (G.fog.near ?? G.fog.soft) * H}, uCol: {value: new T.Color(G.fog.colour).multiplyScalar(G.fog.light)}, uAlpha: {value: G.fog.alpha}, uHasDepth: {value: 0}},
    vertexShader: `attribute vec3 iOff; attribute float iSize; attribute float iPh; varying vec2 vUv; varying float vZ; varying float vPh;
      void main(){ vUv = uv; vPh = iPh; vec4 mv = viewMatrix * vec4(iOff, 1.0); mv.xy += position.xy * iSize; vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `#include <packing>
      uniform sampler2D tDepth; uniform vec2 uRes; uniform float uNear, uFar, uSoft, uNearF, uAlpha, uHasDepth; uniform vec3 uCol; varying vec2 vUv; varying float vZ; varying float vPh;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 c = vUv - 0.5; float r = length(c) * 2.0; float n = vn(c * 3.0 + vPh * 7.0) * 0.6 + vn(c * 7.0 - vPh * 3.0) * 0.4; float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.6);
        float soft = 1.0; if (uHasDepth > 0.5) { float d = texture2D(tDepth, gl_FragCoord.xy / uRes).x; float sz = -perspectiveDepthToViewZ(d, uNear, uFar); soft = clamp((sz - vZ) / uSoft, 0.0, 1.0); }
        float nearFade = clamp((vZ - uNearF) / uNearF, 0.0, 1.0);   /* no veil over the lens: puffs near the camera fade out */ gl_FragColor = vec4(uCol, a * uAlpha * soft * nearFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh = new T.Mesh(geo, mat); mesh.name = 'giant-fog'; mesh.frustumCulled = false; mesh.renderOrder = 6; group.add(mesh);
  // the fog lives in world space: the group's matrix is undone in update (offsets written in world units)
  mesh.matrixAutoUpdate = false;
  function update(camera, depthTex = null, w = 1, h = 1, t = 0) { group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(); mesh.matrix.copy(inv); mesh.matrixWorldNeedsUpdate = true;
    L.forEach((q, i) => { const p = W(bones.get(q.bone)); const dr = G.fog.drift * H; p.add(new T.Vector3(q.off[0] * H + Math.sin(t * .3 + q.phase) * dr, q.off[1] * H + Math.sin(t * .2 + q.phase * 1.3) * dr * .5, q.off[2] * H + Math.cos(t * .25 + q.phase) * dr));
      off.set([p.x, p.y, p.z], i * 3); size[i] = q.size * H; ph[i] = q.phase; });
    geo.attributes.iOff.needsUpdate = geo.attributes.iSize.needsUpdate = geo.attributes.iPh.needsUpdate = true;
    mat.uniforms.tDepth.value = depthTex; mat.uniforms.uHasDepth.value = depthTex ? 1 : 0; mat.uniforms.uRes.value.set(w, h); mat.uniforms.uNear.value = camera.near; mat.uniforms.uFar.value = camera.far; }
  return {mesh, update, layout: L};
}
