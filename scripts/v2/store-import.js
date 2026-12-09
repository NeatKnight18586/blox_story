// scripts/v2/store-import.js — CAST-2 B: CREATOR STORE CHARACTER IMPORTER (new kit, opt-in; farm only, D6: every Roblox file stays in the farm cache).
// A Creator Store model (rbxm) → one character digest assets/roblox/store/<id>.json + one item digest per accessory / weapon in assets/roblox/items/<key>.json
// (the format engine/roblox.js loadItem + engine/cand5.js already read), geometry in studs, Roblox axes, each piece in the frame of the BODY PART it rides on.
// Kept: the R6 body parts (sizes, CharacterMesh / head FileMesh meshes, head SpecialMesh scale) + BodyColors, Shirt / Pants / ShirtGraphic templates,
// accessories with their attachments, the face decal, worn weapons (swords / pistols / daggers) as at-rest props. Dropped: every script and every effect
// (data/roblox.json store.dropClasses), counted in `dropped`, never copied (no Source property ever reaches a digest: gate no_scripts).
// Pure core: digestCharacter(roots, ctx) with ctx = {meshOf(id), texture(id), bake(mesh, opts), digestParts(parts, frameCF), store} (node-tested with fakes: tests/v2/store6.test.js).
// Network: storeFetch(M, report, helpers) paces the key route (store.pace.ms) and retries 429 with the store.pace.retry429 back-off.

export const STORE_V = 5;   // digest version: a cached digest of another version is re-made
import {brickColorHex} from '../../third_party/blockrig/brickcolor.js';
export const R6_PARTS = {'Head': 'head', 'Torso': 'torso', 'Right Arm': 'leftArm', 'Left Arm': 'rightArm', 'Right Leg': 'leftLeg', 'Left Leg': 'rightLeg'};   // Roblox name → our part (our actors face +z: the character's RIGHT is our -x 'left*' slot)
export const R15_MARKERS = ['UpperTorso', 'LowerTorso', 'LeftUpperArm', 'RightUpperArm', 'LeftUpperLeg'];
export const CHAR_MESH_PART = {0: 'head', 1: 'torso', 2: 'rightArm', 3: 'leftArm', 4: 'rightLeg', 5: 'leftLeg'};   // CharacterMesh.BodyPart (LeftArm = 2 → the character's left = our +x 'rightArm')
export const STANDARD_R6 = {head: [2, 1, 1], torso: [2, 2, 1], leftArm: [1, 2, 1], rightArm: [1, 2, 1], leftLeg: [1, 2, 1], rightLeg: [1, 2, 1]};
// genuine R6 Motor6D joints (Roblox defaults, torso frame, Roblox axes): C0 on the torso, C1 on the limb
export const R6_MOTORS = {'Right Shoulder': {part: 'Right Arm', C0: [1, .5, 0], C1: [-.5, .5, 0]}, 'Left Shoulder': {part: 'Left Arm', C0: [-1, .5, 0], C1: [.5, .5, 0]},
  'Right Hip': {part: 'Right Leg', C0: [1, -1, 0], C1: [.5, 1, 0]}, 'Left Hip': {part: 'Left Leg', C0: [-1, -1, 0], C1: [-.5, 1, 0]}, 'Neck': {part: 'Head', C0: [0, 1, 0], C1: [0, -.5, 0]}};

const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const rotMul = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
const rotT = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const apply = (cf, v) => [0, 1, 2].map(r => cf.rot[r * 3] * v[0] + cf.rot[r * 3 + 1] * v[1] + cf.rot[r * 3 + 2] * v[2] + cf.pos[r]);
export const cfMul = (a, b) => ({rot: rotMul(a.rot, b.rot), pos: apply(a, b.pos)});
export const cfInv = a => { const R = rotT(a.rot); return {rot: R, pos: [0, 1, 2].map(r => -(R[r * 3] * a.pos[0] + R[r * 3 + 1] * a.pos[1] + R[r * 3 + 2] * a.pos[2]))}; };
export const cfRel = (frame, x) => cfMul(cfInv(frame), x);   // x expressed in `frame`
const ID = {rot: I3, pos: [0, 0, 0]};
const r3 = x => Math.round(x * 1000) / 1000;
export const refId = v => { const s = typeof v === 'string' ? v : (v?.Uri ?? v?.uri ?? v?.url ?? ''); const m = /(?:rbxassetid:\/\/|[?&]id=)(\d+)/i.exec(s); return m ? +m[1] : null; };
const nameOf = x => String(x.props?.Name ?? x.className);
const sizeOf = p => (p.size || p.Size || null);
const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');

// the weapon kind of a name (data/roblox.json store.weaponWords) or null
export function weaponKind(name, words) { const n = String(name ?? '').toLowerCase(); for (const [k, ws] of Object.entries(words)) if (ws.some(w => n.includes(w))) return k; return null; }
// blood / injury words in any of the names (whole-word match for short words: 'scar' never matches 'scarf')
export function injuryHits(names, words) { const hits = new Set(); for (const n of names) { const s = ' ' + String(n).toLowerCase() + ' ';
  for (const w of words) { const re = w.length <= 4 ? new RegExp('[^a-z]' + w.trim() + '[^a-z]') : null; if (re ? re.test(s) : s.includes(w)) hits.add(w.trim() + ' in "' + String(n).slice(0, 40) + '"'); } } return [...hits]; }
// remove dropped classes (scripts + effects) from a parsed tree; returns {roots, dropped: {class: n}}. Pure (new objects, no Source kept anywhere).
export function stripTree(roots, dropClasses) {
  const drop = new Set(dropClasses), dropped = {};
  const walk = list => list.filter(x => { if (drop.has(x.className) || /Script$/.test(x.className)) { const count = y => { dropped[y.className] = (dropped[y.className] ?? 0) + 1; y.children.forEach(count); }; count(x); return false; } return true; })
    .map(x => { const props = {...x.props}; delete props.Source; delete props.LinkedSource; return {className: x.className, props, children: walk(x.children)}; });
  return {roots: walk(roots), dropped};
}
// the character model: the Model holding a Humanoid (else the root Model holding a 'Torso' / 'UpperTorso')
export function findCharacter(roots) {
  const all = []; const w = (l, up) => l.forEach(x => { all.push({x, up}); w(x.children, x); }); w(roots, null);
  const hum = all.find(o => o.x.className === 'Humanoid'); if (hum?.up) return hum.up;
  const t = all.find(o => /^(Torso|UpperTorso)$/.test(nameOf(o.x)) && o.up); return t?.up ?? null;
}
const bodyColor = (bc, key) => { if (!bc) return null; const p = bc.props, c3 = p[key + 'Color3']; if (Array.isArray(c3)) return hex(c3.map(v => (v > 1 ? v / 255 : v))); return p[key + 'Color'] != null ? brickColorHex(p[key + 'Color']) : null; };   // BodyColors.<Part>Color = a BrickColor number: the real palette colour
const BC_KEY = {head: 'Head', torso: 'Torso', leftArm: 'RightArm', rightArm: 'LeftArm', leftLeg: 'RightLeg', rightLeg: 'LeftLeg'};
// the long axis of a set of baked points (pos array, part frame) + the tip direction: from the grip (`grip` point) to the farthest point along that axis
export function longAxis(pos, grip = null) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i + k]); hi[k] = Math.max(hi[k], pos[i + k]); }
  const size = hi.map((h, k) => h - lo[k]), ax = size.indexOf(Math.max(...size)), c = lo.map((l, k) => (l + hi[k]) / 2), g = grip ?? c;
  const dir = [0, 0, 0]; dir[ax] = (hi[ax] - g[ax]) >= (g[ax] - lo[ax]) ? 1 : -1;
  return {size: size.map(r3), axis: ax, dir, centre: c.map(r3), grip: g.map(r3), length: r3(size[ax])};
}

// ---- the pure digest ---------------------------------------------------------------------------------------------------------------------------------------------
// roots (parsed, already stripped) → {body, colors, clothing, face, accessories, weapons, loose, notes}; ctx supplies the asset readers (async) + the bakers
export async function digestCharacter(id, roots, ctx) {
  const S = ctx.store, out = {id, kind: 'character', ok: false, body: {source: null, parts: {}}, colors: {}, clothing: {}, face: null, accessories: [], weapons: [], loose: [], extraModels: [], notes: []};
  const ch = findCharacter(roots); if (!ch) { out.why = 'no character (no Humanoid / Torso) in the model'; return out; }
  out.name = nameOf(ch);
  const kids = ch.children, byName = n => kids.find(x => nameOf(x) === n && x.props.CFrame);
  const r15 = R15_MARKERS.some(n => byName(n));
  const torso = byName('Torso') ?? byName('UpperTorso'); if (!torso) { out.why = 'no torso part'; return out; }
  const T0 = torso.props.CFrame;
  // body parts (R6): exact sizes + their offsets from the torso (the genuine proportions) + meshes
  const charMeshes = kids.filter(x => x.className === 'CharacterMesh');
  if (!r15) { out.body.source = 'r6';
    for (const [rn, ours] of Object.entries(R6_PARTS)) { const p = byName(rn); if (!p) { out.body.parts[ours] = {missing: true}; out.notes.push('R6 part ' + rn + ' missing'); continue; }
      const rel = cfRel(T0, p.props.CFrame), sp = p.children.find(c => c.className === 'SpecialMesh'), e = {size: (sizeOf(p.props) ?? STANDARD_R6[ours]).map(r3), at: rel.pos.map(r3), rot: rel.rot.map(r3)};
      if (sp) { e.special = {type: sp.props.MeshType ?? null, scale: (sp.props.Scale ?? [1, 1, 1]).map(r3)}; const mid = sp.props.MeshType === 5 ? refId(sp.props.MeshId) : null;
        if (mid) { const m = await ctx.meshOf(mid, `${id} ${rn} mesh`); if (m) e.mesh = ctx.bake(m, {scale: sp.props.Scale ?? [1, 1, 1], offset: sp.props.Offset ?? [0, 0, 0]}); else { e.meshMissing = mid; out.notes.push(rn + ' FileMesh ' + mid + ' missing'); } } }
      if (p.className === 'MeshPart') { const mid = refId(p.props.MeshId ?? p.props.MeshContent); if (mid) { const m = await ctx.meshOf(mid, `${id} ${rn} meshpart`); if (m) e.mesh = ctx.bake(m, {fit: sizeOf(p.props)}); else e.meshMissing = mid; } }
      out.body.parts[ours] = e; }
    for (const cm of charMeshes) { const part = CHAR_MESH_PART[cm.props.BodyPart]; const mid = refId(cm.props.MeshId) ?? (cm.props.MeshId ? +cm.props.MeshId : null); if (!part || !mid) continue;
      const m = await ctx.meshOf(mid, `${id} CharacterMesh`); const e = out.body.parts[part] ?? (out.body.parts[part] = {size: STANDARD_R6[part]});
      if (m) { e.charMesh = ctx.bake(m, {}); e.charMeshId = mid; } else { e.meshMissing = mid; out.notes.push('CharacterMesh ' + mid + ' missing'); } }
  } else { out.body.source = 'r15'; out.notes.push('R15 source: the genuine R6 rig uses the standard R6 part sizes; clothing, accessories, face and weapons are taken from it'); }
  // the genuine joints measured on the model (R6 only): each Motor6D's C0 / C1 when present, else the Roblox defaults (reported which)
  out.body.motors = {}; for (const [mn, d] of Object.entries(R6_MOTORS)) { const m = torso.children.find(c => /Motor/.test(c.className) && nameOf(c) === mn);
    out.body.motors[mn] = m?.props.C0 ? {C0: m.props.C0.pos.map(r3), C1: m.props.C1?.pos?.map(r3) ?? d.C1, from: 'model'} : {C0: d.C0, C1: d.C1, from: 'default'}; }
  // body colours
  const bc = kids.find(x => x.className === 'BodyColors'); for (const [ours, k] of Object.entries(BC_KEY)) { const c = bodyColor(bc, k); if (c) out.colors[ours] = c; }
  if (!bc) out.notes.push('no BodyColors (the part colours are used)');
  for (const [rn, ours] of Object.entries(R6_PARTS)) { if (out.colors[ours]) continue; const p = byName(rn); if (p) { const c = p.props.Color3uint8 ?? p.props.Color; if (Array.isArray(c)) out.colors[ours] = hex(c.map(v => (v > 1 ? v / 255 : v))); else if (p.props.BrickColor != null) out.colors[ours] = brickColorHex(p.props.BrickColor); } }
  // classic clothing templates
  for (const [cls, key, prop] of [['Shirt', 'shirt', 'ShirtTemplate'], ['Pants', 'pants', 'PantsTemplate'], ['ShirtGraphic', 'tshirt', 'Graphic']]) {
    const c = kids.find(x => x.className === cls); if (!c) continue; const tid = refId(c.props[prop]); if (!tid) { out.notes.push(cls + ' has no template id'); continue; }
    const tex = await ctx.texture(tid, `${id} ${cls}`); out.clothing[key] = {id: tid, name: nameOf(c), tex: tex ?? null, ok: !!tex}; if (!tex) out.notes.push(cls + ' template ' + tid + ' missing'); }
  // the face decal on the head
  const head = byName('Head'); const fd = head?.children.find(c => c.className === 'Decal' && (/face/i.test(nameOf(c)) || c.props.Face === 5 || c.props.Face == null));
  if (fd) { const tid = refId(fd.props.Texture ?? fd.props.TextureContent); const tex = tid ? await ctx.texture(tid, `${id} face`) : null; out.face = {id: tid, tex: tex ?? null, ok: !!tex}; }
  // body-part frames (for accessories / weapons): each R6 part's CFrame (R15: the R15 parts map onto the R6 slots)
  const frames = {}; for (const [rn, ours] of Object.entries(R6_PARTS)) { const p = byName(rn); if (p) frames[ours] = p.props.CFrame; }
  if (r15) { const m = {head: 'Head', torso: 'UpperTorso', leftArm: 'RightUpperArm', rightArm: 'LeftUpperArm', leftLeg: 'RightUpperLeg', rightLeg: 'LeftUpperLeg'}; for (const [o, n] of Object.entries(m)) { const p = byName(n); if (p) frames[o] = p.props.CFrame; } }
  const nearest = cf => { let best = 'torso', bd = 1e9; for (const [k, f] of Object.entries(frames)) { const d = Math.hypot(...f.pos.map((v, i) => v - cf.pos[i])); if (d < bd) { bd = d; best = k; } } return best; };
  const ATT_PART = n => (/^(Hat|Hair|FaceFront|FaceCenter)Attachment$/.test(n) ? 'head' : /^(Neck|BodyFront|BodyBack|Waist(Front|Back|Center)|LeftCollar|RightCollar)Attachment$/.test(n) ? 'torso' : /^RightShoulderAttachment$|^RightGrip/.test(n) ? 'leftArm' : /^LeftShoulderAttachment$|^LeftGrip/.test(n) ? 'rightArm' : null);
  // accessories (Accessory / Hat): each in the frame of its body part (head: the head-centre frame cand5 expects)
  let k = 0;
  for (const acc of kids.filter(x => x.className === 'Accessory' || x.className === 'Hat')) {
    const h = acc.children.find(c => nameOf(c) === 'Handle' && sizeOf(c.props)) ?? acc.children.find(c => c.props.CFrame && sizeOf(c.props));; // GREEK-2: a part with a size (an Attachment also has a CFrame)
    if (!h?.props.CFrame) { out.notes.push('accessory ' + nameOf(acc) + ' has no handle'); continue; }
    const att = h.children.find(c => c.className === 'Attachment'), part = (att && ATT_PART(nameOf(att))) || nearest(h.props.CFrame), frame = frames[part] ?? T0;
    const wk = weaponKind(nameOf(acc) + ' ' + nameOf(h), S.weaponWords);
    const it = await ctx.digestParts([h], frame, {key: `s${id}_${++k}`, name: nameOf(acc), why: `${id} accessory`});
    const e = {key: it.key, name: nameOf(acc), part, attachment: att ? nameOf(att) : null, weapon: wk, ok: it.ok, tris: it.tris, size: it.size, colorHex: it.colorHex ?? null, why: it.why ?? null};
    if (wk) { e.rest = longAxis(it.pos ?? [], it.grip ?? null); out.weapons.push({...e, source: 'worn accessory'}); } else out.accessories.push(e); }
  // tools + loose parts / models (weapons by name; anything else is listed, not used)
  for (const x of kids) {
    if (x.className === 'Accessory' || x.className === 'Hat' || x.className === 'Humanoid' || x.className === 'BodyColors' || x.className === 'CharacterMesh' || /^(Shirt|Pants|ShirtGraphic)$/.test(x.className)) continue;
    if (R6_PARTS[nameOf(x)] || R15_MARKERS.includes(nameOf(x)) || nameOf(x) === 'HumanoidRootPart' || /^(LeftHand|RightHand|LeftLowerArm|RightLowerArm|LeftFoot|RightFoot|LeftLowerLeg|RightLowerLeg)$/.test(nameOf(x))) continue;
    const parts = []; const w = l => l.forEach(y => { if (y.props.CFrame && sizeOf(y.props) && /Part$|Operation$/.test(y.className)) parts.push(y); w(y.children); }); x.props.CFrame && sizeOf(x.props) ? parts.push(x) : null; w(x.children);
    if (!parts.length) continue;
    const allNames = [nameOf(x), ...parts.map(nameOf)].join(' '), nameKind = weaponKind(allNames, S.weaponWords), grip = (parts.find(p => nameOf(p) === 'Handle') ?? parts[0]).props.CFrame;
    const near = nearest(grip), tool = x.className === 'Tool', part = tool ? 'leftArm' : near, frame = frames[part] ?? T0;
    const it = await ctx.digestParts(parts, frame, {key: `s${id}_${++k}`, name: nameOf(x), why: `${id} ${tool ? 'tool' : 'loose piece'}`, grip}); if (!it.ok) { out.loose.push({name: nameOf(x), cls: x.className, parts: parts.length, near, why: it.why ?? 'bake failed'}); continue; }
    // a weapon = named as one, a Tool, or SHAPED like one (long and thin: sword / dagger blades are not always named); kind from the name, else from the length
    const ra = longAxis(it.pos ?? [], it.grip ?? null), thin = ra.length >= 1.2 && ra.size.filter((v, i) => i !== ra.axis).every(v => v <= ra.length * .5), shapeKind = thin && it.fileMeshes > 0 ? (ra.length >= 2 ? 'sword' : 'dagger') : null;   // by shape ONLY for a real mesh: a plain block called Handle (a robot's arm) is not a sword
    const wk = nameKind ?? (tool && thin ? shapeKind : shapeKind && /Part$|Operation$/.test(x.className) ? shapeKind : null);
    if (wk) { out.weapons.push({key: it.key, name: nameOf(x), part, weapon: wk, detected: nameKind ? 'name' : 'shape', source: tool ? 'tool' : 'worn part', ok: true, tris: it.tris, size: it.size, rest: ra, why: null}); continue; }
    if ((near === 'head' || near === 'torso') && parts.length <= 40 && Math.hypot(...grip.pos.map((v, i) => v - frames[near].pos[i])) < 3.5) { out.accessories.push({key: it.key, name: nameOf(x), part: near, attachment: 'welded', weapon: null, ok: true, tris: it.tris, size: it.size, colorHex: it.colorHex ?? null}); continue; }
    out.loose.push({name: nameOf(x), cls: x.className, parts: parts.length, near, length: ra.length}); }
  // Tools stored OUTSIDE the character (StarterPack / Backpack / a sibling Model of the rig): the character's weapon is often only there
  { const seen = new Set(kids), tools = []; const w = (l, inCh) => l.forEach(y => { const here = inCh || y === ch; if (y.className === 'Tool' && !here) tools.push(y); w(y.children, here); }); w(roots, false);
    for (const x of tools) { if (seen.has(x)) continue; const parts = []; const g = l => l.forEach(y => { if (y.props.CFrame && sizeOf(y.props) && /Part$|Operation$/.test(y.className)) parts.push(y); g(y.children); }); g(x.children); if (!parts.length) continue;
      const handle = parts.find(p => nameOf(p) === 'Handle') ?? parts[0], frame = T0, grip = handle.props.CFrame;
      const it = await ctx.digestParts(parts, {rot: grip.rot, pos: grip.pos}, {key: `s${id}_${++k}`, name: nameOf(x), why: `${id} stored tool`, grip}); if (!it.ok) { out.loose.push({name: nameOf(x), cls: 'Tool (stored)', why: it.why}); continue; }
      const ra = longAxis(it.pos ?? [], it.grip ?? null), thin = ra.size.filter((v, i) => i !== ra.axis).every(v => v <= ra.length * .5), wk = weaponKind(nameOf(x) + ' ' + parts.map(nameOf).join(' '), S.weaponWords) ?? (thin && it.fileMeshes > 0 && ra.length >= 1.2 ? (ra.length >= 2 ? 'sword' : 'dagger') : null);
      if (wk) out.weapons.push({key: it.key, name: nameOf(x), part: 'torso', weapon: wk, detected: 'stored tool', source: 'stored tool', ok: true, tris: it.tris, size: it.size, rest: ra, why: null}); else out.loose.push({name: nameOf(x), cls: 'Tool (stored)', length: ra.length}); } }
  // other models next to the character (e.g. the pet duck of #13): listed only
  for (const r of roots) for (const m of [r, ...r.children]) if (m !== ch && m.className === 'Model' && !m.children.includes(ch) && m.children.some(c => c.props.CFrame)) out.extraModels.push(nameOf(m));
  out.ok = !!(Object.keys(out.body.parts).length || r15);
  return out;
}

// ---- farm side: fetch + digest every store model (paced, 429 back-off, cache) ------------------------------------------------------------------------------------------
// helpers from roblox-fetch.js: {getAsset, parseRoots(bytes), meshOf, texture, bake, bakeParts(parts, frameCF, opts) → item, details(id), writeJson(path, obj), exists(path), readJson(path), cache}
export async function storeFetch(M, report, H) {
  const S = M.store, rows = [], excluded = new Set(S.excluded.map(e => e.id));
  for (const mdl of S.models) {
    if (excluded.has(mdl.id)) { rows.push({...mdl, ok: false, why: 'excluded by the owner'}); continue; }
    const cached = H.exists(`store/${mdl.id}.json`) ? H.readJson(`store/${mdl.id}.json`) : null; if (cached?.ok && cached.v === STORE_V) { rows.push(summary(mdl, cached)); continue; }
    const bytes = await H.getAsset(mdl.id, {why: 'store model'});
    if (!bytes) { rows.push({...mdl, ok: false, why: 'not downloadable: ' + JSON.stringify(H.lastLog())}); continue; }
    let roots; try { roots = H.parseRoots(bytes); } catch (e) { rows.push({...mdl, ok: false, why: 'parse: ' + e.message}); continue; }
    const {roots: clean, dropped} = stripTree(roots, S.dropClasses), det = await H.details(mdl.id);
    const ctx = {store: S, meshOf: H.meshOf, texture: H.texture, bake: H.bake, digestParts: async (parts, frame, o) => { const it = await H.bakeParts(parts, frame, o); if (it.ok) H.writeJson(`items/${it.key}.json`, it.item); return it; }};
    let d; try { d = await digestCharacter(mdl.id, clean, ctx); } catch (e) { rows.push({...mdl, ok: false, why: 'digest error: ' + String(e.stack ?? e.message).replace(/\n\s*/g, ' | ').slice(0, 420)}); continue; }   // GREEK-2: one bad model never takes the others down (named, hard FAIL)
    Object.assign(d, {v: STORE_V, n: mdl.n, role: mdl.role, storeName: det?.name ?? mdl.name ?? d.name, creator: det?.creator ?? null, dropped, scriptsImported: 0});
    if (mdl.check === 'no-injury') { const names = []; const w = l => l.forEach(x => { names.push(nameOf(x)); w(x.children); }); w(clean); names.push(det?.name ?? '', det?.desc ?? '');
      d.injury = injuryHits(names, S.injuryWords); d.poolOk = false; d.poolWhy = d.injury.length ? 'blood / injury words: ' + d.injury.join('; ') : 'owner checks it AS-IS on sources.png first (kept out of the crew pool)'; }
    // the clothing templates as item digests (items/<templateId>.json, the format engine/cast5.js clothe() loads)
    for (const [kind, c] of Object.entries(d.clothing)) if (c.ok) H.writeJson(`items/${c.id}.json`, {id: c.id, kind, ok: true, name: c.name, tex: c.tex, source: 'store ' + mdl.id});
    H.writeJson(`store/${mdl.id}.json`, d); rows.push(summary(mdl, d)); }
  report.store = rows; H.writeJson('store/index.json', {models: rows});
  return rows;
}
const summary = (mdl, d) => ({n: mdl.n, id: mdl.id, role: mdl.role, name: d.storeName ?? d.name, creator: d.creator ?? null, ok: !!d.ok, why: d.why ?? null, body: d.body?.source ?? null,
  clothing: Object.fromEntries(Object.entries(d.clothing ?? {}).map(([k, v]) => [k, v.ok ? v.id : 'MISSING ' + v.id])), face: d.face ? (d.face.ok ? d.face.id : 'MISSING ' + d.face.id) : null,
  accessories: (d.accessories ?? []).map(a => `${a.key} ${a.name} @${a.part}${a.ok ? '' : ' MISSING'}`), weapons: (d.weapons ?? []).map(w => `${w.key} ${w.weapon} ${w.name} (${w.source})${w.ok ? '' : ' MISSING'}`),
  dropped: d.dropped ?? {}, notes: d.notes ?? [], extraModels: d.extraModels ?? [], loose: (d.loose ?? []).map(l => `${l.name}(${l.cls},${l.parts ?? ''},near ${l.near ?? ''},len ${l.length ?? ''}${l.why ? ', ' + l.why : ''})`), injury: d.injury ?? null, poolOk: d.poolOk ?? true, poolWhy: d.poolWhy ?? null});
