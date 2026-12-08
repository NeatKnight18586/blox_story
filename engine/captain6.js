// engine/captain6.js — CAST-2 F: THE CAPTAIN (owner): an ORIGINAL charismatic rogue captain dressed on top of a store6 actor (engine/store6.js, entry.captain; design data cast/captain.json).
// Built from Creator Store model 148476815 (body, clothing, hat) + the parts pool (the sword) + our own simple pieces, styled after no existing film character:
//   long weathered coat in DEEP TEAL (the model's shirt recoloured, hue only, luminance kept + coat tails to the shins, darker lining), the model's wide hat worn at an angle (roll)
//   with an ivory feather plume, a muted burgundy sash with a tail on the hip, the pool's sword at REST in the sash (store6 weapons), a brass spyglass on the belt, ONE gold tooth in the grin.
// Poses (cast/captain.json poses: pivot Euler degrees): 'stand', 'lean' (on the rail), 'hatTip' (slow hat tip, the keyframe at the brim), face 'smug' = the confident smirk.
// dressCaptain(T, base, a, cfg) → report; captainPose(a, name, poses) → applied pivots. Pure: coatTailPanels(cfg), goldToothBox(mouthBox).

export const CAPTAIN = {coat: '#1F5659', lining: '#173F41', trim: '#8A7A5A', sash: '#6A3434', plume: '#E9E2D2', brass: '#A8834E', brassDark: '#7C5F36', gold: '#D9AE3E', hatRoll: 9, tailTo: -2.35};
// the coat tails (torso frame, our axes, the actor faces +z): back panel + two side panels + two open front flaps, from the torso bottom (y -1) down to `tailTo`
export function coatTailPanels({tailTo = CAPTAIN.tailTo, flare = .16, t = .06} = {}) {
  const y0 = -.96, h = y0 - tailTo, cy = y0 - h / 2;
  return [{name: 'coat_back', size: [2.12 + flare, h, t], at: [0, cy, -.53 - flare / 3], tilt: [-.06, 0, 0]},
    {name: 'coat_side_l', size: [t, h, 1.04], at: [1.06 + flare / 2, cy, 0], tilt: [0, 0, -.07]}, {name: 'coat_side_r', size: [t, h, 1.04], at: [-1.06 - flare / 2, cy, 0], tilt: [0, 0, .07]},
    {name: 'coat_front_l', size: [.62, h, t], at: [.74, cy, .53 + flare / 3], tilt: [.06, 0, 0]}, {name: 'coat_front_r', size: [.62, h, t], at: [-.74, cy, .53 + flare / 3], tilt: [.06, 0, 0]}];
}
// the gold tooth on the face image: under the upper edge of the mouth, on the raised (smirk) side. mouthBox = {x0, y0, x1, y1} px of the mouth layer
export function goldToothBox({x0, y0, x1, y1}, {side = .66} = {}) { const w = x1 - x0, h = Math.max(6, y1 - y0), tw = Math.max(10, w * .11), th = Math.max(12, Math.min(h * .55, tw * 1.5)); return {x: x0 + w * side - tw / 2, y: y0 + h * .42, w: tw, h: th}; }

// sRGB 0-255 <-> HSL 0-1 (pure; no colour management involved: the canvas holds sRGB)
export const hexRgb = h => [1, 3, 5].map(i => parseInt(String(h).replace('#', '').padStart(6, '0').slice(i - 1, i + 1), 16));
export function rgbHsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : mx === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6; return [h, s, l]; }
export function hslRgb(h, s, l) { if (!s) return [l * 255, l * 255, l * 255]; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]; }
function mat(T, hex, name) { const m = new T.MeshPhysicalMaterial({color: new T.Color(hex), roughness: .58, metalness: 0, specularIntensity: .3, clearcoat: 0}); m.name = 'captain:' + name; return m; }
async function rbox(T, s, r = .04) { const {RoundedBoxGeometry} = await import('three/addons/geometries/RoundedBoxGeometry.js'); return new RoundedBoxGeometry(...s, 3, Math.min(r, Math.min(...s) / 2 - 1e-3)); }

export async function dressCaptain(T, base, a, cfg = {}) {
  const C = {...CAPTAIN, ...(cfg.colors ?? {})}, rep = {pieces: []}, torso = a.parts.torso;
  // 1) the coat: recolour the clothing atlases (torso + arms) to deep teal, hue + saturation only (the template's own shading / seams kept), skin untouched
  const sk = hexRgb(a.skin ?? '#d9a98b'), th = rgbHsl(...hexRgb(C.coat)); let recol = 0;
  for (const k of ['torso', 'leftArm', 'rightArm']) { const m = a.parts[k]?.material, img = m?.map?.image; if (!img || !img.getContext) continue;
    const g = img.getContext('2d', {willReadFrequently: true}), d = g.getImageData(0, 0, img.width, img.height), px = d.data;
    for (let i = 0; i < px.length; i += 4) { if (Math.abs(px[i] - sk[0]) + Math.abs(px[i + 1] - sk[1]) + Math.abs(px[i + 2] - sk[2]) < 30) continue; const [, s0, l0] = rgbHsl(px[i], px[i + 1], px[i + 2]);
      if (l0 > .93 || l0 < .04) continue;   // keep the brightest highlights (buttons, trims) and the darkest lines
      const [r, gg, b] = hslRgb(th[0], Math.min(.6, th[1] * (.8 + s0 * .4)), Math.min(.4, Math.max(.08, th[2] * (.55 + l0 * .9)))); px[i] = r; px[i + 1] = gg; px[i + 2] = b; recol++; }   // deep teal (sRGB HSL): the target lightness modulated by the template's own shading
    g.putImageData(d, 0, 0); m.map.needsUpdate = true; }
  rep.coatRecoloured = recol;
  // 2) coat tails (to the shins), lining inside; the tails ride the torso (idle / lean / hat tip: the legs stand)
  const coatM = mat(T, C.coat, 'coat');
  for (const p of coatTailPanels(cfg)) { const m = new T.Mesh(await rbox(T, p.size, .02), p.name === 'coat_back' ? coatM : coatM); m.name = p.name; m.position.set(...p.at); m.rotation.set(...p.tilt); m.castShadow = m.receiveShadow = true; torso.add(m); rep.pieces.push(p.name); }
  const col = new T.Mesh(await rbox(T, [2.2, .22, 1.16], .06), coatM); col.name = 'coat_collar'; col.position.set(0, .98, -.04); torso.add(col); rep.pieces.push('coat_collar');
  // 3) the sash (waist band + a tail on the character's left hip)
  const sashM = mat(T, C.sash, 'sash'), band = new T.Mesh(await rbox(T, [2.1, .34, 1.1], .05), sashM); band.name = 'sash'; band.position.set(0, -.74, 0); torso.add(band);
  const tail = new T.Mesh(await rbox(T, [.3, .8, .08], .03), sashM); tail.name = 'sash_tail'; tail.position.set(.62, -1.2, .56); tail.rotation.z = -.12; torso.add(tail); rep.pieces.push('sash', 'sash_tail');
  // 4) the brass spyglass on the belt (character's right hip, angled down; 3 telescoping tubes + lens rims)
  const sg = new T.Group(); sg.name = 'spyglass'; const brass = mat(T, C.brass, 'brass'), dark = mat(T, C.brassDark, 'brassDark');
  [[.11, .5, 0], [.095, .42, .42], [.08, .34, .78]].forEach(([r, l, y], i) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, l, 20), i === 1 ? dark : brass); m.position.y = -(y + l / 2); sg.add(m); });
  for (const y of [0, -1.12]) { const ring = new T.Mesh(new T.TorusGeometry(.105, .022, 8, 20), dark); ring.rotation.x = Math.PI / 2; ring.position.y = y; sg.add(ring); }
  sg.position.set(-.86, -.7, .56); sg.rotation.set(.25, 0, -.32); torso.add(sg); rep.pieces.push('spyglass');
  // 5) the hat at an angle + the feather plume (a tapered curved ribbon with a second, shorter vane)
  const hat = a.candKit?.hat;
  if (hat) { hat.rotation.z = (cfg.hatRoll ?? C.hatRoll) * Math.PI / 180 * -1; hat.updateMatrix();
    hat.geometry.computeBoundingBox(); const B = hat.geometry.boundingBox, plume = featherGeometry(T, {len: (B.max.x - B.min.x) * .62}), pm = mat(T, C.plume, 'plume'); pm.side = T.DoubleSide;
    for (const [s, k] of [[1, 0], [.72, 1]]) { const f = new T.Mesh(plume, pm); f.name = 'plume' + k; f.scale.setScalar(s); f.position.set(B.max.x * .55, B.max.y * .82, -.1 - k * .08); f.rotation.set(-.35, .3 + k * .25, -.5); hat.add(f); }
    rep.hat = {roll: cfg.hatRoll ?? C.hatRoll, plume: true}; } else rep.hat = {missing: true};
  // 6) the gold tooth (on the face image: one gold block under the smirk's raised corner)
  rep.tooth = goldTooth(T, a, C.gold);
  return rep;
}
function featherGeometry(T, {len = 1.4, w0 = .2} = {}) {
  const pts = [], n = 14; for (let i = 0; i <= n; i++) { const t = i / n, x = -t * len, y = Math.sin(t * Math.PI * .9) * len * .28, w = w0 * Math.sin(Math.PI * Math.min(1, t * 1.15 + .05)) * (1 - t * .35); pts.push([x, y, w]); }
  const pos = [], idx = []; pts.forEach(([x, y, w], i) => { pos.push(x, y + w / 2, 0, x, y - w / 2, 0); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function goldTooth(T, a, gold) {
  const fl = a.faceLayer, mp = fl?.material?.map, img = mp?.image; if (!img) return {ok: false, why: 'no face image'};
  const w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, Math.floor(h * .55), w, Math.floor(h * .4)).data, ww = w, hh = Math.floor(h * .4); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) if (d[(y * ww + x) * 4 + 3] > 160) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return {ok: false, why: 'no mouth pixels'};
  const b = goldToothBox({x0, y0: y0 + h * .55, x1, y1: y1 + h * .55}); g.fillStyle = gold; g.fillRect(b.x, b.y, b.w, b.h); g.fillStyle = 'rgba(120,80,20,.55)'; g.fillRect(b.x, b.y + b.h * .82, b.w, b.h * .18);
  const t = new T.CanvasTexture(c); t.colorSpace = mp.colorSpace; t.flipY = mp.flipY; t.userData = {...(mp.userData ?? {}), tooth: true}; const m = fl.material.clone(); m.map = t; fl.material = m; a.captainFace = m;
  return {ok: true, box: Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v)]))};
}
// a named pose (cast/captain.json poses): pivot Euler degrees + an optional root pitch / face
export function captainPose(a, name, poses) {
  const P = poses?.[name]; if (!P) throw Error('captain pose ' + name + ' not in cast/captain.json');
  for (const [pv, e] of Object.entries(P.pivots ?? {})) { const p = a.pivots[pv]; if (p) p.rotation.set(...e.map(v => v * Math.PI / 180)); }
  if (P.rootPitch) a.root.rotation.x = P.rootPitch * Math.PI / 180;
  if (a.captainFace && a.faceLayer) a.faceLayer.material = a.captainFace;
  a.root.updateMatrixWorld(true); return {name, face: P.face ?? null};
}
