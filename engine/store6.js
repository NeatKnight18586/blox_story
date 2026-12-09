// engine/store6.js — CAST-2 CREATOR STORE CHARACTERS on GENUINE R6 (new kit, opt-in: a cast entry with `kit: 'store6'`, parts/seacast.js `seaCast.kit: 'store6'`).
// A cast entry is a RECIPE over imported Creator Store models (scripts/v2/store-import.js; digests in the farm cache only, D6):
//   {kit: 'store6', rig: 'r6genuine', preset: {tier, body: 'v5', build, scale, skin, face, faceStyle: 'v6'}, body: {from: modelId} (genuine part sizes / meshes / BodyColors),
//    shirt: templateId, pants: templateId, tshirt: templateId, hair: {id}, hat: {id, scale, lift, tilt}, extras: [{id}], bodyAcc: [{key, part}], weapons: [{key, kind}], captain: {...} (engine/captain6.js)}
// Head accessories (hat / hair / extras) go through engine/cand5.js (the hat fit solved on the real face pixels); clothing through engine/cast5.js clothe(); faces = the Face Pack (D11).
// r6genuine (opt-in rig option): the parts take the imported Roblox R6 sizes + offsets (torso centre 3.0 over the 2.0 hips, arms centred at x ±1.5, neck 4.0), a CharacterMesh replaces
//   a part's block (its UVs sample the classic template directly), the joints sit at the real R6 Motor6D pivots (shoulder = torso side .5 below the top, hip = leg top, neck = torso top)
//   and the limb geometry hangs from them, so a rotation never detaches a limb (gate `r6Gaps`).
// WEAPONS (owner, family-safe, C): every sword / pistol / dagger is a REST prop: re-placed on the belt / hip, tip pointing down (sheathed, belted, holstered), parented to the TORSO,
//   never to an arm, never aimed. `weaponRestCheck` is the gate on the posed, rendered figure.
// Strict (no silent fallbacks): every referenced digest / item / template must load, else AssetMissing naming the ids. Nothing is ever replaced by a default.
import {buildCastActor, AssetMissing, assetNeeds} from './cast5.js';

// ---- pure: the rest slots (our axes: the actor faces +z, the character's LEFT is +x) -------------------------------------------------------------------------------
export const REST = {maxFromDown: 40, maxLen: {sword: 1.9, pistol: 1.1, dagger: .9},   // a weapon longer than its slot is scaled down to it (reported): a 4-stud tool sword would drag on the deck
  slots: {sword: {at: [1.08, -.78, .05], tip: [.18, -1, -.42]},     // sheathed on the character's left hip, tip down and back
          pistol: {at: [-1.08, -.72, .12], tip: [-.08, -1, .1]},   // holstered on the right hip, muzzle straight down
          dagger: {at: [.48, -.92, .56], tip: [.12, -1, .08]}}};    // in the belt, front left, tip down
const norm = v => { const L = Math.hypot(...v) || 1; return v.map(x => x / L); };
// placement of a weapon: parent 'torso', anchor point, the target tip direction (unit) — tipWorld = that direction for an un-rotated standing actor
export function restPlacement(kind, axisInfo = null) { const s = REST.slots[kind] ?? REST.slots.sword; return {parent: 'torso', at: s.at, tip: norm(s.tip), tipWorld: norm(s.tip), kind, from: axisInfo}; }
// the gate: a weapon passes when it rides the torso / a leg (never an arm = never held / aimed) and its tip points within REST.maxFromDown of straight down
export function weaponRestCheck(tipWorld, parent) {
  const t = norm(tipWorld), deg = Math.acos(Math.max(-1, Math.min(1, -t[1]))) * 180 / Math.PI, arm = /Arm$/.test(parent ?? '');
  return {pass: !arm && deg <= REST.maxFromDown, fromDown: +deg.toFixed(1), parent, why: arm ? 'held in a hand' : deg > REST.maxFromDown ? 'not pointing down (aimed / raised)' : null};
}
// genuine R6 layout (our axes, root frame, unscaled): part centres + pivots, from the model's torso-relative offsets when present (Roblox axes → ours: x, z negated)
export const GENUINE = {hipY: 2, torso: [0, 3, 0], head: [0, 4.5, 0], leftArm: [-1.5, 3, 0], rightArm: [1.5, 3, 0], leftLeg: [-.5, 1, 0], rightLeg: [.5, 1, 0]};
export function genuineLayout(body = null) {
  const P = body?.parts ?? {}, size = k => P[k]?.size ?? (k === 'torso' ? [2, 2, 1] : k === 'head' ? [2, 1, 1] : [1, 2, 1]);
  const tc = [0, GENUINE.hipY + size('torso')[1] / 2, 0], at = k => (P[k]?.at ? [-P[k].at[0] + tc[0], P[k].at[1] + tc[1], -P[k].at[2] + tc[2]] : GENUINE[k]);
  const out = {torso: {centre: tc, size: size('torso')}};
  for (const k of ['leftArm', 'rightArm', 'leftLeg', 'rightLeg']) { const c = at(k), s = size(k); out[k] = {centre: c, size: s, pivot: [c[0], c[1] + s[1] / 2, c[2]]}; }   // the limb hangs from its top centre
  out.head = {centre: at('head'), size: size('head'), pivot: [0, tc[1] + size('torso')[1] / 2, 0]};
  return out;
}
// limbs attached: the inner face of each arm touches the torso side, each leg top meets the torso bottom (≤ tol studs)
export function r6Gaps(L, tol = .03) {
  const t = L.torso, half = t.size[0] / 2, gaps = {};
  for (const k of ['leftArm', 'rightArm']) { const c = L[k]; gaps[k] = +(Math.abs(c.centre[0]) - c.size[0] / 2 - half).toFixed(3); }
  for (const k of ['leftLeg', 'rightLeg']) { const c = L[k]; gaps[k] = +((t.centre[1] - t.size[1] / 2) - (c.centre[1] + c.size[1] / 2)).toFixed(3); }
  return {gaps, pass: Object.values(gaps).every(g => Math.abs(g) <= tol)};
}
// every asset a store recipe needs (ids for items/, `store:` for a model digest)
export function storeNeeds(entry) {
  const need = assetNeeds({...entry, shirt: entry.preset?.paint ? null : entry.shirt, pants: entry.preset?.paint ? null : entry.pants});
  if (entry.tshirt) need.push({id: String(entry.tshirt), role: 'tshirt'});
  if (entry.body?.from) need.push({id: 'store:' + entry.body.from, role: 'body'});
  for (const b of entry.bodyAcc ?? []) need.push({id: String(b.key), role: 'body accessory'});
  for (const w of entry.weapons ?? []) need.push({id: String(w.key), role: 'weapon'});
  return need;
}

// ---- browser ------------------------------------------------------------------------------------------------------------------------------------------------------------------
// resolves null when the texture's image is decoded and not black all over, else the reason (pure of three: only reads t.image)
export async function textureReady(t, {timeout = 30000} = {}) {
  const t0 = Date.now(); while (!t.image && Date.now() - t0 < timeout) await new Promise(r => setTimeout(r, 25));
  const im = t.image; if (!im) return 'not loaded (timeout / 404)'; if (!(im.width > 0)) return 'empty image';
  try { const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data; let seen = 0, lum = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { seen++; lum += (d[i] + d[i + 1] + d[i + 2]) / 765; }
    if (seen > 20 && lum / seen < .035) return 'black all over'; } catch (e) { return null; }
  return null; }
const storeCache = new Map();
export async function loadStore(base, id) { const k = String(id); if (!storeCache.has(k)) storeCache.set(k, fetch(new URL(`assets/roblox/store/${k}.json`, base)).then(r => (r.ok ? r.json() : null)).catch(() => null)); return storeCache.get(k); }
// GENUINE ASSETS ONLY: a store digest must be a real import (version stamp), a store piece must carry source 'store' (the importer's own mark): a local test stand-in never loads here, it FAILS (asset_loaded)
const STORE_V = 5, isStorePiece = id => /^s\d+_\d+$/.test(id);
async function loadNeed(base, n, loadItem) { if (n.id.startsWith('store:')) { const d = await loadStore(base, n.id.slice(6)); return d?.ok && d.v >= STORE_V && d.kind === 'character' ? d : null; }
  const it = await loadItem(base, n.id); if (!it?.ok || !(it.mesh || it.tex || it.meshes?.length)) return null; if (isStorePiece(n.id) && it.source !== 'store') return null; return it; }

export async function buildStoreCastActor(T, base, entry, {name = 'cast', loadItem, strict = true, pack = null} = {}) {
  if (entry.kit !== 'store6') return buildCastActor(T, base, entry, {name, loadItem, strict, pack});
  const need = storeNeeds(entry), got = await Promise.all(need.map(n => loadNeed(base, n, loadItem))), missing = need.filter((n, i) => !got[i]);
  if (strict && missing.length) throw new AssetMissing(name, missing);
  const body = entry.body?.from ? got[need.findIndex(n => n.id === 'store:' + entry.body.from)] : null;
  // clothing base colours from the model's BodyColors (where the templates are transparent)
  const colors = body?.colors ?? {}, hx = c => (typeof c === 'string' ? c : null);
  const e2 = {...entry, torsoBase: entry.torsoBase ?? hx(colors.torso), legBase: entry.legBase ?? hx(colors.leftLeg), preset: {...entry.preset, skin: entry.preset.skin ?? hx(colors.head) ?? undefined}};
  const {a, rep} = await buildCastActor(T, base, e2, {name, loadItem, strict, pack});
  rep.assets = {need: need.map(n => n.role + ':' + n.id), missing: missing.map(n => n.role + ':' + n.id)};
  if (entry.rig === 'r6genuine') rep.r6 = await genuineR6(T, base, a, body, entry);
  const {meshGeometry, robloxTexture} = await import('./roblox.js');
  // CAST-3 2: a piece's texture is AWAITED (the TextureLoader is async: a texture not yet uploaded draws BLACK = the black squares on the crew chests of CAST-2); a texture that never loads, or that is
  // black all over, is a hard FAIL naming its file (asset_loaded), never a black block
  const texFails = [];
  const piece = async (it, role) => { const g = new T.Group(); g.name = role + ':' + it.id;
    for (const m of it.meshes ?? (it.mesh ? [{...it.mesh, tex: it.tex, color: it.color}] : [])) { const map = robloxTexture(T, base, m.tex); if (map) { const why = await textureReady(map); if (why) texFails.push({id: `${role}:${it.id} texture ${m.tex?.file ?? m.tex?.id}: ${why}`, role: 'texture'}); }
      const mat = new T.MeshPhysicalMaterial({color: map ? 0xffffff : new T.Color().setRGB(...(m.color ?? [.5, .5, .5]), T.SRGBColorSpace), map, roughness: .58, metalness: 0, specularIntensity: .3, alphaTest: map ? .5 : 0, side: T.DoubleSide});
      mat.name = 'roblox-' + role + ':' + it.id; mat.userData.roblox = {role: role === 'weapon' ? 'prop' : 'accessory', id: it.id}; const mesh = new T.Mesh(meshGeometry(T, m), mat); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); }
    return g; };
  // body accessories (belts, sashes, coats' collars, back items) ride their part, as worn in the model
  rep.bodyAcc = [];
  for (const b of entry.bodyAcc ?? []) { const it = got[need.findIndex(n => n.id === String(b.key))]; if (!it) continue; const part = a.parts[b.part] ?? a.parts.torso, g = await piece(it, 'accessory'); part.add(g); rep.bodyAcc.push({key: b.key, part: b.part}); }
  // weapons at REST (C): torso-parented, tip down; the import's own grip + long axis orient them
  rep.weapons = []; a.weapons = [];
  for (const w of entry.weapons ?? []) { const it = got[need.findIndex(n => n.id === String(w.key))]; if (!it) continue;
    const g = await piece(it, 'weapon'), pl = restPlacement(w.kind), ax = w.rest ?? null, inner = g;
    // our axes: the importer's tip dir (Roblox axes) with x, z negated; grip moved to the anchor
    const tip0 = ax ? new T.Vector3(-ax.dir[0], ax.dir[1], -ax.dir[2]) : new T.Vector3(0, -1, 0), grip = ax?.grip ? new T.Vector3(-ax.grip[0], ax.grip[1], -ax.grip[2]) : new T.Vector3();
    for (const c of inner.children) c.position.sub(grip);
    const holder = new T.Group(); holder.name = 'weapon_rest:' + w.kind; holder.add(inner); holder.quaternion.setFromUnitVectors(tip0.normalize(), new T.Vector3(...pl.tip));
    const len = ax?.length ?? 0, fit = len > (REST.maxLen[w.kind] ?? 1.9) ? (REST.maxLen[w.kind] ?? 1.9) / len : 1; holder.scale.setScalar((w.scale ?? 1) * fit); holder.position.set(...pl.at); a.parts.torso.add(holder); a.weapons.push({holder, kind: w.kind, tipLocal: tip0.clone()});
    rep.weapons.push({key: w.key, kind: w.kind, parent: 'torso', slot: pl.at, length: len || null, scaled: +fit.toFixed(3)}); }
  rep.assets.textures = {failed: texFails.map(f => f.id)}; if (texFails.length) { if (strict) throw new AssetMissing(name, texFails); rep.assets.missing.push(...texFails.map(f => f.role + ':' + f.id)); }
  if (entry.captain) { const {dressCaptain} = await import('./captain6.js'); rep.captain = await dressCaptain(T, base, a, entry.captain, {loadItem}); }
  a.root.updateMatrixWorld(true);
  return {a, rep};
}
// the rest gate on a posed actor (world space): every weapon's tip direction
export function weaponsAtRest(T, a) {
  a.root.updateMatrixWorld(true); const out = [];
  for (const w of a.weapons ?? []) { const q = w.holder.getWorldQuaternion(new T.Quaternion()), d = w.tipLocal.clone().normalize().applyQuaternion(q); let p = w.holder.parent, parent = 'torso'; while (p && p !== a.root) { if (/Arm$/.test(p.name)) parent = p.name; p = p.parent; }
    out.push({kind: w.kind, ...weaponRestCheck([d.x, d.y, d.z], parent)}); }
  return {pass: out.every(o => o.pass), weapons: out};
}
// r6genuine: move the parts to the genuine R6 layout (sizes / offsets of the imported body, standard R6 otherwise), CharacterMesh limbs where the model has them
async function genuineR6(T, base, a, body, entry) {
  const L = genuineLayout(body), rep = {source: body ? body.body?.source ?? 'r6' : 'standard R6 (no body model)', parts: {}, gaps: r6Gaps(L)};
  const {RoundedBoxGeometry} = await import('three/addons/geometries/RoundedBoxGeometry.js'), {LOOK5} = await import('./look5.js'), {atlasUV, DIMS} = await import('./paint5.js');
  const PIV = {leftArm: 'leftShoulder', rightArm: 'rightShoulder', leftLeg: 'leftHip', rightLeg: 'rightHip'};
  for (const k of ['leftArm', 'rightArm', 'leftLeg', 'rightLeg']) { const pv = a.pivots[PIV[k]], m = a.parts[k], l = L[k]; if (!pv || !m) continue;
    pv.position.set(...l.pivot); m.position.set(0, -l.size[1] / 2, 0); a.restPositions[PIV[k]] = pv.position.toArray(); rep.parts[k] = {size: l.size, pivot: l.pivot.map(v => +v.toFixed(3))}; }
  const t = a.parts.torso; t.position.set(...L.torso.centre); rep.parts.torso = {size: L.torso.size, centre: L.torso.centre};
  if (a.pivots.head) { a.pivots.head.position.set(...L.head.pivot); a.restPositions.head = a.pivots.head.position.toArray(); }
  // non-standard sizes: a new rounded block of the imported size (the house bevel, LOOK5), UVs re-laid for the clothing atlas
  for (const k of ['torso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']) { const s = L[k].size, std = k === 'torso' ? [2, 2, 1] : [1, 2, 1];
    if (s.some((v, i) => Math.abs(v - std[i]) > 1e-3)) { const m = a.parts[k], g = atlasUV(new RoundedBoxGeometry(...s, 4, Math.min(LOOK5.bevel, Math.min(...s) / 2 - 1e-3)), DIMS[k === 'torso' ? 'torso' : /Arm/.test(k) ? 'arm' : 'leg']); m.geometry = g; rep.parts[k].resized = true; } }
  // CharacterMesh limbs: the mesh's own UVs sample the classic template (shirt over pants on the torso, shirt on arms, pants on legs)
  const P = body?.body?.parts ?? {};
  for (const k of ['torso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']) { const cm = P[k]?.charMesh; if (!cm) continue; const {meshGeometry} = await import('./roblox.js'), m = a.parts[k];
    m.geometry = meshGeometry(T, cm); const map = await templateMap(T, base, k, entry); if (map) { m.material = m.material.clone(); m.material.map = map; m.material.needsUpdate = true; }
    rep.parts[k].charMesh = P[k].charMeshId; }
  a.rig = 'r6'; a.r6genuine = L;
  return rep;
}
async function templateMap(T, base, part, entry) {
  const {loadItem} = await import('./roblox.js'), {templateImage} = await import('./cast5.js'), layers = part === 'torso' ? [entry.pants, entry.shirt] : /Arm/.test(part) ? [entry.shirt] : [entry.pants];
  const ims = (await Promise.all(layers.filter(Boolean).map(async id => templateImage(base, (await loadItem(base, id))?.tex)))).filter(Boolean); if (!ims.length) return null;
  const c = document.createElement('canvas'); c.width = 585; c.height = 559; const g = c.getContext('2d'); for (const im of ims) g.drawImage(im, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.userData = {roblox: true, src: 'template', id: layers.join('+')}; return t;
}
