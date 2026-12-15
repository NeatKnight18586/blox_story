// engine/cast5.js — SEA-ROPE CAST (owner D16 / D17): R6 characters in REAL Roblox outfits. A cast entry (cast/searope.json) = an R6 preset + a Roblox hair + hat (+ extras) from the R1 cache +
// a classic Roblox SHIRT and PANTS template + a Face Pack expression. The hero keeps his own flat paint outfit (D14: he must stand out), everyone else wears the templates.
//   TEMPLATE            the classic 585 x 559 shirt / pants layout (px rects per body part and face, the CHARACTER's right / left)
//   templateRects(part, anatomical side) → {atlasFace: [sx, sy, sw, sh]}  (pure, node-tested: tests/v2/cast5.test.js)
//   await buildCastActor(T, base, entry, {pack}) → {a, rep}   actor with hair / hat / clothing / face, materials ready (no plastic5 after: it would strip the maps)
//   await clothe(T, base, actor, {shirt, pants, skin, torsoBase})   the template images composited onto each part's paint atlas (engine/paint5.js layout)
import {buildActor} from './actors.js';
import {plastic5} from './look5.js';
import {atlas, DIMS, HERO_PARTS, atlasUV, paintMaterial} from './paint5.js';
import {attachCandidateHead} from './cand5.js';
import {setFace6} from '../avatar-style/faces6.js';
import {MAP_SLOTS} from './look5.js';
import {paintMapFails} from './paint5.js';
import {robloxMapAllowed} from './roblox.js';
import {hiddenSamples} from './hatfit5.js';
import {attachScarf, scarfTier} from '../parts/scarf.js';
import {wardrobeSpec, wardrobeCanvases} from '../parts/wardrobe.js';

// ---- the classic template (shirt and pants share it): [x, y, w, h] in px of the 585 x 559 image ---------------------------------------------------
export const TEMPLATE = {w: 585, h: 559,
  torso: {top: [231, 8, 128, 64], bottom: [231, 204, 128, 64], front: [231, 74, 128, 128], back: [427, 74, 128, 128], right: [165, 74, 64, 128], left: [361, 74, 64, 128]},
  right: {top: [217, 289, 64, 64], bottom: [217, 485, 64, 64], front: [217, 355, 64, 128], outer: [151, 355, 64, 128], back: [85, 355, 64, 128], inner: [19, 355, 64, 128]},   // the character's RIGHT arm / leg (order left→right: inner, back, outer, front)
  left: {top: [308, 289, 64, 64], bottom: [308, 485, 64, 64], front: [308, 355, 64, 128], outer: [374, 355, 64, 128], back: [440, 355, 64, 128], inner: [506, 355, 64, 128]}};   // the character's LEFT arm / leg (front, outer, back, inner)
// our actors face +z: the character's RIGHT side is -x. A part (torso / arm / leg) → for each atlas face (top left front right back bottom) its template rect. `side` = 'right' | 'left' (anatomical) for limbs, ignored for the torso.
export function templateRects(part, side = 'right') {
  if (part === 'torso') { const T = TEMPLATE.torso; return {top: T.top, bottom: T.bottom, front: T.front, back: T.back, left: T.right, right: T.left}; }   // atlas left = -x = the character's right
  const T = TEMPLATE[side];
  return side === 'right' ? {top: T.top, bottom: T.bottom, front: T.front, back: T.back, left: T.outer, right: T.inner}   // right limb at -x: outer = -x = atlas left
    : {top: T.top, bottom: T.bottom, front: T.front, back: T.back, left: T.inner, right: T.outer};
}
// anatomical side of a limb from its x position in the actor's frame (our +z-facing actors: x < 0 = the character's right)
export const sideOfX = x => (x < 0 ? 'right' : 'left');

const img = url => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
const imgCache = new Map();
export async function templateImage(base, tex) {   // tex = {id, file} from the item digest
  if (!tex) return null; const k = tex.file; if (!imgCache.has(k)) imgCache.set(k, img(new URL('assets/roblox/' + k, base).href)); return imgCache.get(k);
}
// mean colour of the opaque pixels of a template region (hex) — the base colour under transparent clothing pixels
function meanHex(image, rect) {
  if (!image) return null; const c = document.createElement('canvas'), [x, y, w, h] = rect; c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(image, x, y, w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
  return n ? '#' + [r, gg, b].map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('') : null;
}
// the clothing atlas of one part: base colour (skin for arms, pants / shirt mean for the torso, pants mean for the legs), then pants, then shirt (Roblox layer order)
export function clothingCanvas(part, side, {shirt, pants, skin, torsoBase, legBase}) {
  const dims = DIMS[part], A = atlas(dims), c = document.createElement('canvas'); c.width = A.w; c.height = A.h; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.fillStyle = part === 'arm' ? skin : part === 'torso' ? torsoBase : legBase; g.fillRect(0, 0, c.width, c.height);
  const rects = templateRects(part === 'arm' ? 'arm' : part === 'leg' ? 'leg' : 'torso', side);
  for (const layer of part === 'arm' ? [shirt] : part === 'leg' ? [pants] : [pants, shirt]) { if (!layer) continue;
    for (const [f, R] of Object.entries(A.faces)) { const s = rects[f]; if (s) g.drawImage(layer, s[0], s[1], s[2], s[3], R.x, R.y, R.w, R.h); } }
  return c;
}
export async function clothe(T, base, actor, {shirt = null, pants = null, skin, ids = {}, torsoBase: tb = null, legBase: lb = null, images = null}) {
  // CAST 3 (opt-in) `images: {shirt, pants, wardrobe}` = our wardrobe kit's template canvases (parts/wardrobe.js), composited by the SAME code as a Roblox template
  const si = images?.shirt ?? (shirt ? await templateImage(base, shirt) : null), pi = images?.pants ?? (pants ? await templateImage(base, pants) : null);
  const rep = {shirt: !!si, pants: !!pi, parts: 0, torsoBase: null, legBase: null};
  const torsoBase = tb ?? meanHex(si, TEMPLATE.torso.front) ?? meanHex(pi, TEMPLATE.torso.front) ?? skin, legBase = lb ?? meanHex(pi, TEMPLATE.right.front) ?? '#6b625a'; rep.torsoBase = torsoBase; rep.legBase = legBase;
  actor.root.updateMatrixWorld(true); const R0 = actor.root.getWorldPosition(new T.Vector3());
  actor.root.traverse(o => { const part = HERO_PARTS[o.name]; if (!part || !o.isMesh) return; const wp = o.getWorldPosition(new T.Vector3()), side = sideOfX(wp.x - R0.x);   // limbs only use `side`
    const dims = DIMS[part], cv = clothingCanvas(part, side, {shirt: si, pants: pi, skin, torsoBase, legBase}), g = atlasUV(o.geometry.clone(), dims), tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter;
    if (images?.wardrobe) tex.userData = {wardrobe: true, src: 'parts/wardrobe.js', id: part === 'leg' ? images.wardrobe.bottom.g : images.wardrobe.top.g};
    else tex.userData = {roblox: true, src: 'assets/roblox/' + (part === 'leg' ? pants?.file : shirt?.file ?? pants?.file ?? ''), id: part === 'leg' ? ids.pants : ids.shirt};
    o.geometry = g; o.material = paintMaterial(T, tex, {name: 'clothing'});
    if (images?.wardrobe) o.material.userData.wardrobe = {top: images.wardrobe.top.g, bottom: images.wardrobe.bottom.g}; else o.material.userData.roblox = {role: 'clothing', id: part === 'leg' ? ids.pants : ids.shirt};
    o.castShadow = true; rep.parts++; });
  if (images?.wardrobe) rep.wardrobe = {top: images.wardrobe.top.g, bottom: images.wardrobe.bottom.g};
  return rep;
}
// a cast entry → an actor. entry: {preset: {tier, scale, skin, build, face}, hair: {id}, hat: {id, scale, lift}, extras: [{id}], shirt: id, pants: id, hatFit, scarf?: 'ROOTS'|'MIST'|'RAIN'|'WHITE'|'GOLD',
//   wardrobe?: {top: {g, c}, bottom: {g, c}} (CAST 3, parts/wardrobe.js: replaces shirt / pants ids)}; `items` = id → digest (loadItem) for the clothing templates
// CAST-2 A: the hero entry of cast/hero.json (the file's HERO block → a cast entry). The ONE place this conversion lives (seacast + the audits use it; the
// CAST-1 audit passed the whole file as the entry = a default body with no hair / hat, the bare-head hero-closeup.png).
export function heroCastEntry(heroFile, {face = 'neutral'} = {}) {
  const H = heroFile?.HERO; if (!H) throw Error('asset_loaded: cast/hero.json has no HERO block');
  const {robloxHair, robloxHat, hatFit, fit, targets, paintSpec: ps, expressions, regions, note, ...preset} = H;
  return {preset: {...preset, paintSpec: ps, regions, face}, hair: robloxHair ?? null, hat: robloxHat ?? null, hatFit, fit, hero: true};
}
// CAST-2 A asset_loaded: every Roblox id a character needs (hair, hat, extras, shirt, pants, + store parts) → {need, missing}. Pure.
export function assetNeeds(entry) {
  const need = []; const add = (id, role) => { if (id != null) need.push({id: String(id), role}); };
  add(entry.hair?.id, 'hair'); add(entry.hat?.id, 'hat'); for (const e of entry.extras ?? []) add(e.id, 'extra');
  if (!entry.preset?.paint && !entry.wardrobe) { add(entry.shirt, 'shirt'); add(entry.pants, 'pants'); }   // CAST 3: a wardrobe outfit is drawn in-repo (no Roblox id)
  return need;
}
export class AssetMissing extends Error { constructor(name, missing) { super(`asset_loaded FAIL ${name}: missing ${missing.map(m => m.role + ' ' + m.id).join(', ')}`); this.missing = missing; } }
export async function buildCastActor(T, base, entry, {name = 'cast', loadItem, strict = false, pack = null}) {
  const p = {tier: 'hero', body: 'v5', hair: null, faceStyle: 'v6', build: 'adult_m', scale: 1, ...entry.preset}, rep = {name};
  if (entry.scarf) scarfTier(entry.scarf);   // CAST 2: a scarf tier typo fails before anything is built
  if (entry.wardrobe) wardrobeSpec(entry.wardrobe);   // CAST 3: an unknown garment / missing colour fails before anything is built
  if (strict) {   // CAST-2 A (opt-in): every part must load BEFORE the actor exists: a missing id is a hard FAIL naming it, never a default body
    const need = assetNeeds(entry), got = await Promise.all(need.map(n => loadItem(base, n.id))), missing = need.filter((n, i) => !(got[i]?.ok && (got[i].mesh || got[i].tex)));
    if (pack && p.face && !(pack.names ?? []).includes(p.face) && !(pack.names ?? []).includes(String(p.face).split('|')[0])) missing.push({id: 'facepack:' + p.face, role: 'face'});
    rep.assets = {need: need.map(n => n.role + ':' + n.id), missing: missing.map(n => n.role + ':' + n.id)};
    if (missing.length) throw new AssetMissing(name, missing); }
  const a = buildActor(p, name);
  await plastic5(T, a.root, {hero: true});
  const [sh, pa] = entry.wardrobe ? [null, null] : await Promise.all([entry.shirt ? loadItem(base, entry.shirt) : null, entry.pants ? loadItem(base, entry.pants) : null]);
  if (p.paint) rep.cloth = {paint: p.paint};
  else if (entry.wardrobe) { const W = wardrobeCanvases(entry.wardrobe);   // CAST 3 (opt-in): our wardrobe kit on the classic template
    rep.cloth = await clothe(T, base, a, {skin: p.skin, images: {shirt: W.shirt, pants: W.pants, wardrobe: W.spec}, torsoBase: entry.torsoBase ?? null, legBase: entry.legBase ?? null}); rep.cloth.measured = W.measured; }   // the hero keeps his flat paint outfit (buildActor painted it, D14): no template
  else rep.cloth = await clothe(T, base, a, {shirt: sh?.ok ? sh.tex : null, pants: pa?.ok ? pa.tex : null, skin: p.skin, ids: {shirt: entry.shirt, pants: entry.pants}, torsoBase: entry.torsoBase ?? null, legBase: entry.legBase ?? null});
  if (entry.hair || entry.hat || entry.extras?.length) rep.head = await attachCandidateHead(T, base, a, {robloxHair: entry.hair ?? null, robloxHat: entry.hat ?? null, extras: entry.extras ?? [], fit: entry.fit, hatFit: entry.hatFit ?? {solve: true, faces: [p.face ?? 'neutral']}});
  if (strict && rep.head?.missing?.length) throw new AssetMissing(name, rep.head.missing.map(id => ({id, role: 'head'})));
  if (entry.scarf) rep.scarf = attachScarf(T, a, entry.scarf);   // CAST 2 (opt-in): the tier scarf (parts/scarf.js) on the torso; an unknown tier throws
  return {a, rep};
}
// the character-surface audit of one cast actor (maps only from the Roblox cache; clothing / hair / hat) + the face visibility (hat / hair / extras vs the face samples of the gated expressions)
export function auditCast(T, a, rep = null) {
  const bad = [], seen = new Set(); let n = 0, meshes = 0, maps = 0;
  a.root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return; meshes++;
    for (const m of [].concat(o.material)) { if (!m || seen.has(m)) continue; seen.add(m); n++; const f = [], mp = MAP_SLOTS.filter(k => m[k] && !(k === 'map' && m.map.userData?.paint) && !(k === 'map' && m.map.userData?.wardrobe && m.userData?.wardrobe) && !robloxMapAllowed(m, k, {hero: false})); if (m.map) maps++;   // CAST 3: our wardrobe map is allowed (drawn in-repo)
      if (mp.length) f.push('maps: ' + mp.join(', ')); if (m.vertexColors) f.push('vertexColors'); if (o.geometry?.attributes?.color) f.push('colour attribute'); if ((m.clearcoat ?? 0) > 0) f.push('clearcoat'); if (m.metalness) f.push('metalness ' + m.metalness);
      if (m.map?.userData?.paint) { const r = paintMapFails(m.map); for (const x of r.fails) f.push('paint: ' + x); }
      if (f.length) bad.push({mesh: o.name || o.parent?.name || '?', material: m.name || m.type, fails: f}); } });
  const ck = a.candKit, half = ([h, n]) => h <= Math.ceil(n * .55);   // hat + hair hide nothing; a face piece (eyepatch / beard) <= 55 % of the eye / brow samples; no head parts = nothing can hide the face
  const face = !ck ? {brow: [0, 0], eye: [0, 0], note: 'no head parts'} : ck.samples?.length ? (() => { const r = hiddenSamples(T, ck.kit, ck.samples, [ck.hat, ck.hair].filter(Boolean)), w = ck.extras?.length ? hiddenSamples(T, ck.kit, ck.samples, [ck.hat, ck.hair, ...ck.extras].filter(Boolean)) : r;
    return {brow: r.brow, eye: r.eye, withPieces: {brow: w.brow, eye: w.eye}, pieces_ok: half(w.brow) && half(w.eye)}; })() : null;
  const B = new T.Box3().setFromObject(a.root); return {materials: n, meshes, textured: maps, bad, face, height: +(B.max.y - B.min.y).toFixed(2), hatFit: rep?.head?.hatFit ?? null, missing: rep?.head?.missing ?? [], cloth: rep?.cloth ?? null};
}
export {setFace6};
