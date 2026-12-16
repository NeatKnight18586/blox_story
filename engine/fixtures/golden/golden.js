// engine/fixtures/golden/golden.js — S1 LOOK golden set (docs/STUDY_VOLZE.md §9): the Downtown plaza in look5 (code = glue; the plaza is data).
// plaza.json → parts/location.js (CC0 PBR palette, HDRI grounded sky, sun from the HDRI, AO × sun bake, CC0 glTF props);
// shots.json → the hero (cast/hero.json HERO, classic face), an instanced posed crowd and the spectacle bust (beasts/DEER.json), four cameras.
// Post: engine/lookv3.js createPost with tone 'agx' (look5), DOF by shot size, no grain / outline / vignette.
// Local runs without the farm cache fall back to procedural maps + a gradient sky (stats.fallbacks says so); the golden numbers come from the farm.
// S2 CAMERA: a shot with `palette` (engine/camtpl.js PALETTE kind) is SOLVED from the hero's head / feet, the anchor module's box (plaza.json
// data) and the crowd (never typed coordinates); S.flight = the G5 flight (palette segments + whip / lift transitions, 60 fps), see flightCam.
// window.__golden = {shots, stats, render(i, w, h) → ms, png(i, w, h), frame(i), palette(i), flight: {…}}
import * as T from 'three';
import {buildLocation, mergeLocation} from '../../../parts/location.js';
import {buildActor} from '../../actors.js';
import {samplePose, applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6} from '../../../avatar-style/faces6.js';
import {preloadHeroHair, HAIR_GLB} from '../../../avatar-style/herohead.js';
import {createPost} from '../../lookv3.js';
import {LOOK5, dof5, plastic5, buildCrowd, crowdLayout, beastBust, R6P, MAP_SLOTS} from '../../look5.js';
import {crowdRows, buildCrowd5, fabric5, minGap, vinyl5} from '../../crowd5.js';
import {paintMapFails} from '../../paint5.js';   // H1d clothing paint
import * as B from '../../beast.js';
import {solvePalette, paletteMeasure, paletteJudge, whipPose, PALETTE} from '../../camtpl.js';
import {aimAt, lensFov} from '../../cine.js';
import {screenSpeed, blurOn, blurCount, FLIGHT} from '../../flight.js';
import {robloxMapAllowed} from '../../roblox.js';

const q = new URLSearchParams(location.search), here = new URL('./', import.meta.url), base = new URL('../../../', import.meta.url);
const json = async u => (await fetch(u)).json();
let loc = await json(new URL(q.get('loc') ?? 'plaza.json', here));
if (loc.extends) loc = mergeLocation(await json(new URL(loc.extends, here)), loc);
const manifest = await json(new URL('renders/cache/assets/manifest.json', base)).catch(() => ({materials: {}, hdri: {}, models: {}}));
const fallbacks = [];
if ((loc.backdrop?.type === 'groundedSkybox' || loc.backdrop?.type === 'hdri') && !manifest.hdri?.[loc.backdrop.hdri]) {   // local: no farm cache
  fallbacks.push(`hdri ${loc.backdrop.hdri}: gradient sky`); loc.backdrop = {type: 'sky', top: '#6f9fd8', horizon: '#dfe8ef', ground: '#8a8478'}; loc.sun = {...loc.sun, az: 200, el: 48};
}
const S = await json(new URL('shots.json', here));

const renderer = new T.WebGLRenderer({antialias: false, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 9 / 16, .2, 1600);
const L = await buildLocation(scene, renderer, loc, {base, manifest}); L.sun.shadow.radius = 3; L.sun.shadow.camera.far = 220;
L.stats.fallbacks.unshift(...fallbacks);

// hero: saturated (V2), soft plastic + bevel, classic face unchanged
setFaceSet6('classic'); setDashBrows6(true);   // H1b: dash eyebrows on every face (hero + crowd)
// R2a D11 (shots.json `facePack: true`): AltiWyre's Face Pack is the face set of everyone, hero included (engine/facepack.js; images from the cache only, D6)
const FPK = S.facePack ? await (await import('../../facepack.js')).loadFacePack(base) : null;
const heroCast = (await json(new URL('cast/hero.json', base))).HERO;
if (heroCast.headKit === 'hero2') await preloadHeroHair(new URL(HAIR_GLB, base).href);   // H1b: the shipped hero is HERO v2 (cast/hero.json)
const hero = buildActor({...heroCast, faceStyle: 'v6', face: S.hero.face ?? 'smile'}, 'hero');
applyPoseSample(hero, samplePose('idle', 0), {position: S.hero.at, yaw: 0}); hero.root.rotation.y = (S.hero.yaw ?? 0) * Math.PI / 180;
// S2b (STUDY_VOLZE V10): solid-colour plastic, every map stripped; fabric5 / vinyl5 only when shots.json asks (hero.fabric / hero.vinyl), never by default
const heroInfo = await plastic5(T, hero.root, {hero: true}); if (S.hero.fabric) Object.assign(heroInfo, fabric5(T, hero.root, S.hero.fabric, S.hero.fabricOpts)); if (S.hero.vinyl) Object.assign(heroInfo, vinyl5(T, hero.root, S.hero.vinyl === true ? {} : S.hero.vinyl)); if (heroCast.robloxHat || heroCast.robloxHair) heroInfo.candidate = await (await import('../../cand5.js')).attachCandidateHead(T, base, hero, heroCast);   // D16: the hero's Roblox hair + beanie (kit after plastic5: the Roblox maps are kept); the hat pose is solved on the real face pixels
scene.add(hero.root); hero.root.updateMatrixWorld(true);
// H1b: the head kit (hat + propeller + hair) is NOT part of the body height or of the head box: it would scale the crowd and pull the camera, and the close-up
// must frame the FACE (eyes + mouth), never the hat. Hat / propeller may be cropped at the top, the face never.
const inKit = o => { for (let p = o; p; p = p.parent) if (p.name === 'hero2_head') return true; return false; };
const heroBox = new T.Box3(); hero.root.traverse(o => { if (o.isMesh && o.name !== 'face_decal' && !inKit(o)) heroBox.union(new T.Box3().setFromObject(o)); }); const heroH = heroBox.max.y - heroBox.min.y;
let face = null; hero.root.traverse(o => { if (o.name === 'face_decal' && !face) face = o; });
// R2a: the whole head kit (hat + propeller + hair) box, for the volzeCU kit framing (the hat + propeller stay whole in frame)
const kitBox = (() => { const b = new T.Box3(); hero.root.traverse(o => { if (o.isMesh && o.name !== 'face_decal' && inKit(o)) b.union(new T.Box3().setFromObject(o)); }); return b.isEmpty() ? null : b; })();
const headBox = (() => { let hb = null; hero.root.traverse(o => { if (o.isMesh && /head/i.test(o.name + (o.parent?.name ?? '')) && o.name !== 'face_decal' && !inKit(o)) { const b = new T.Box3().setFromObject(o); hb = hb ? hb.union(b) : b; } });
  return hb ?? new T.Box3().setFromCenterAndSize(face ? face.getWorldPosition(new T.Vector3()) : new T.Vector3(...S.hero.at).add(new T.Vector3(0, heroH - .6, 0)), new T.Vector3(1.2, 1.2, 1.2)); })();

const V = (a) => new T.Vector3(...a);
const modBox = name => { const b = new T.Box3(); for (const e of loc.layout) if (e.module === name) for (const p of loc.modules[name].parts) {
    const at = new T.Vector3(...p.at).add(V(e.at)); if (p.box) b.union(new T.Box3().setFromCenterAndSize(at, V(p.box))); else if (p.cyl) b.union(new T.Box3().setFromCenterAndSize(at, V([2 * p.cyl[0], p.cyl[1], 2 * p.cyl[0]]))); }
  return {min: b.min.toArray(), max: b.max.toArray()}; };
// the 8 corners of the kit box + its top centre (world), re-read each call (the hero is moved per shot)
const kitWiden = heroCast.kitWiden ?? 1, widen = P => { if (kitWiden === 1) return P; const c = face ? face.getWorldPosition(new T.Vector3()) : new T.Vector3(); return P.map(p => [c.x + (p[0] - c.x) * kitWiden, p[1], c.z + (p[2] - c.z) * kitWiden]); };   // D16 opt-in framing margin (cast/hero.json kitWiden): the beanie kit is far narrower than the old wide-brim kit, so the width-solved close-up would crowd in (face 38 % > the 24-32 % band); the kit points are spread about the head axis (framing only, nothing renders differently)
const kitPts = () => { hero.root.updateMatrixWorld(true); const v = new T.Vector3(), P = []; hero.root.traverse(o => { if (o.isMesh && o.name !== 'face_decal' && inKit(o)) { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) P.push(v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).toArray()); } });
  const dirs = []; for (let i = 0; i < 48; i++) { const y = 1 - 2 * (i + .5) / 48, r = Math.sqrt(1 - y * y), th = i * 2.399963; dirs.push([r * Math.cos(th), y, r * Math.sin(th)]); }   // 48 extreme points of the kit's vertices (a convex-hull sample)
  return widen([...new Set(dirs.map(d => { let b = P[0], bv = -1e9; for (const p of P) { const t = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; if (t > bv) { bv = t; b = p; } } return P.indexOf(b); }))].map(i => P[i])); };
// R2a kit framing: the kit cameras are solved BEFORE the crowd (hero as built, hall layers only), so the crowd leaves the lens position + the sight line to the hero clear
// (an avoid disc every 1.4 studs along the camera -> hero line, r 1.2, and one at the lens, r 2.4); solved() below hands these poses back (same numbers, nothing re-solved).
const PRE = new Map(), kitClear = [];
{ const kitShots = [...S.shots.filter(s => s.kit), ...(S.flight?.segs ?? []).filter(g => g.kit).map(g => ({...g, id: 'flight:' + g.id}))];
  if (kitShots.length && kitBox) { const hall = modBox('hall'); hero.root.updateMatrixWorld(true);
    for (const s of kitShots) { const Sx = {...subjectNow(), kit: kitPts()}, P = solvePalette('volzeCU', {subject: Sx, layers: [{name: 'hall', p: [(hall.min[0] + hall.max[0]) / 2, (hall.min[1] + hall.max[1]) / 2, hall.max[2]]}, {name: 'hallTop', p: [(hall.min[0] + hall.max[0]) / 2, hall.max[1], (hall.min[2] + hall.max[2]) / 2]}], ...(s.opts ?? {})}, {aspect: 9 / 16, ...(s.opts ?? {})});
      PRE.set(s.id, P); const a = P.position, b = Sx.eyes, L = Math.hypot(b[0] - a[0], b[2] - a[2]);
      kitClear.push({at: [a[0], a[2]], r: 2.4}); for (let d = 1.4; d < L - 1.6; d += 1.4) kitClear.push({at: [a[0] + (b[0] - a[0]) * d / L, a[2] + (b[2] - a[2]) * d / L], r: 1.2}); } } }
// instanced posed crowd (muted), scaled to the hero's height
// S1b (S.crowd.kit 'rows'): engine/crowd5.js formation facing the Hall, hair4 meshes, fabric outfits; else the S1 look5 crowd
const kH = heroH / R6P.H, rows = S.crowd.kit === 'rows';
// R1 ROBLOX (opt-in shots.json `roblox`, owner D8 / D9): curated Roblox hair on the crowd (never the hero, D7) + Roblox props at real height;
// the crowd clears each prop (an avoid circle), items load from the gitignored cache assets/roblox/ (engine/roblox.js)
const RB = S.roblox ? await import('../../roblox.js') : null, RBM = RB ? await RB.loadManifest(base) : null, rbProps = S.roblox?.props ?? [];
const crowdAvoid = [...(S.crowd.avoid ?? []), ...kitClear, ...rbProps.map(p => ({at: [p.at[0], p.at[1]], r: p.clear ?? 2.2}))];
const members = rows ? crowdRows({...S.crowd, avoid: crowdAvoid, paint: !!S.crowd.paint, scale: (S.crowd.scale ?? [.86, 1]).map(v => v * kH)}) : crowdLayout({...S.crowd}).map(m => ({...m, scale: +(m.scale * kH).toFixed(4)}));
const rbHair = [], rbStats = {hairs: 0, props: [], missing: []};
if (RB && S.roblox.hair) for (const h of RBM.hair.filter(h => h.use)) { const it = await RB.loadItem(base, h.id); if (it?.ok && it.mesh) rbHair.push({...RB.robloxHair(T, base, it), tone: h.tone ?? null}); else rbStats.missing.push(h.id); }
const crowd = rows ? await buildCrowd5(T, members, {fabrics: !!S.crowd.fabrics, brows: true, paint: !!S.crowd.paint, robloxHair: rbHair, hairSeed: S.roblox?.hairSeed ?? 5, facePack: FPK?.loaded ? {faces: FPK.faces, mix: FPK.mix, seed: 5} : null}) : await buildCrowd(T, members); scene.add(crowd);
const rbGroup = new T.Group(); rbGroup.name = 'roblox-props'; scene.add(rbGroup);
for (const p of rbProps) { const row = RBM.props.find(q => q.id === p.id) ?? {}, it = await RB.loadItem(base, p.id); if (!it?.ok) { rbStats.missing.push(p.id); continue; }
  const g = RB.robloxProp(T, base, it, {height: p.height ?? row.height}); g.position.set(p.at[0], p.y ?? 0, p.at[1]); g.rotation.y = (p.yaw ?? 0) * Math.PI / 180; rbGroup.add(g); rbStats.props.push({id: p.id, name: row.name ?? it.name, size: g.userData.size.map(v => +v.toFixed(2))}); }
rbStats.hairs = crowd.userData?.robloxHairs ?? 0;

// spectacle bust (V7): the DEER kit's head, hyperreal
// (S1b: G4 dropped by the owner — the bust is built only when shots.json still has a spectacle)
let bust = new T.Group(), bustBox = new T.Box3(new T.Vector3(), new T.Vector3());
if (S.spectacle) { const P = await json(new URL(`beasts/${S.spectacle.beast}.json`, base));
  bust = await beastBust(T, P, B); { const bb = new T.Box3().setFromObject(bust), c = bb.getCenter(new T.Vector3()); for (const ch of bust.children) ch.position.sub(c); }
  bust.scale.setScalar(S.spectacle.scale); bust.position.set(...S.spectacle.at); bust.rotation.y = (S.spectacle.yaw ?? 0) * Math.PI / 180; scene.add(bust); bust.updateMatrixWorld(true);
  bustBox = new T.Box3().setFromObject(bust); }
// S1b per-shot hero placement (shot.hero {at, yaw}) + sky rim light (shot.rim {from: offset from the head, color, intensity})
const heroAt = (at, yaw) => { hero.root.position.set(...at); hero.root.rotation.y = yaw * Math.PI / 180; hero.root.updateMatrixWorld(true);
  const hb = new T.Box3(); hero.root.traverse(o => { if (o.isMesh && /head/i.test(o.name + (o.parent?.name ?? '')) && o.name !== 'face_decal' && !inKit(o)) hb.union(new T.Box3().setFromObject(o)); }); if (!hb.isEmpty()) headBox.copy(hb); };
const hero0 = {at: hero.root.position.toArray(), yaw: S.hero.yaw ?? 0};
const rim = new T.DirectionalLight('#dfeaff', 0); rim.name = 'skyRim'; scene.add(rim, rim.target);
// S2: a per-shot KEY light on the hero's head (shot.key {from: offset from the head, color, intensity}): close-ups get real light shaping (a lit side, a terminator, a highlight)
const key = new T.DirectionalLight('#fff1dc', 0); key.name = 'heroKey'; scene.add(key, key.target);
const fill = new T.DirectionalLight('#dfe6f2', 0); fill.name = 'heroFill'; scene.add(fill, fill.target);   // S2 fix 1: shot.fill lifts the shadow side (the charcoal jacket's weave read as one flat blob)
const lightOn = (Lt, spec, def) => { const hc = headBox.getCenter(new T.Vector3()); Lt.intensity = spec?.intensity ?? 0; Lt.color.set(spec?.color ?? def); Lt.position.copy(hc).add(V(spec?.from ?? [0, 8, -8])); Lt.target.position.copy(hc); Lt.target.updateMatrixWorld(); };

// static props/world receive no real-time map; actors, crowd, props and the bust cast onto the catcher (contact shadows)
const post = createPost(renderer);
function frame(i, w, h) {
  const s = S.shots[i]; camera.fov = s.fov; camera.aspect = w / h; camera.up.set(...(s.up ?? [0, 1, 0]));
  heroAt(s.hero?.at ?? hero0.at, s.hero?.yaw ?? hero0.yaw); setFill(s.heroFill ? fillK[s.heroFill] ?? 0 : 0);
  lightOn(rim, s.rim, '#dfeaff'); lightOn(key, s.key, '#fff1dc'); lightOn(fill, s.fill, '#dfe6f2');
  if (s.palette || s.cam) { const c = s.cam ?? solved(s); camera.fov = c.fov; camera.up.set(...(c.up ?? [0, 1, 0])); const pos = V(c.position), look = V(c.target);
    camera.position.copy(pos); camera.lookAt(look); camera.updateProjectionMatrix(); bust.visible = false; const F = fitOf(s); L.fit(V(F.at), F.r);
    return {s: {...s, dof: c.dof, size: s.size}, focus: s.focusAt === 'anchor' ? pos.distanceTo(look) : pos.distanceTo(headBox.getCenter(new T.Vector3())), pos: c.position.map(v => +v.toFixed(2)), look: c.target.map(v => +v.toFixed(2))}; }
  let pos = V(s.pos), look = V(s.look);
  if (s.focusOn === 'hero' && face) {   // worm's-eye CU: keep the camera's bearing from the face, bisect the distance so the head's front centre line covers s.headFrac of the frame height
    const fc = headBox.getCenter(new T.Vector3()), dir = pos.clone().sub(look).normalize(), want = s.headFrac ?? .5; look = fc.clone().add(V(s.lookOff ?? [0, 0, 0]));
    let d = 30; for (; d > 1; d -= .02) { camera.position.copy(look).addScaledVector(dir, d); camera.lookAt(look); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); if (headSpan() >= want) break; }
    pos = look.clone().addScaledVector(dir, d);   // walk in from far: the first distance where the head reaches the wanted share
  }
  if (s.focusOn === 'spectacle') { const c = bustBox.getCenter(new T.Vector3()); look = c.clone().add(V(s.lookOff ?? [0, 0, 0])); if (s.rel) pos = c.clone().add(V(s.rel)); }
  camera.position.copy(pos); camera.lookAt(look); camera.updateProjectionMatrix();
  bust.visible = !!s.show; L.fit(V(s.fit), s.fitR ?? 20);
  const focus = s.focusAt === 'hero' ? pos.distanceTo(headBox.getCenter(new T.Vector3())) : pos.distanceTo(look);
  return {s, focus, pos: pos.toArray().map(v => +v.toFixed(2)), look: look.toArray().map(v => +v.toFixed(2))};
}

// ---- S2 palette scene descriptor: everything from positions (hero head / feet, plaza.json module boxes, crowd members) ----

function subjectNow() {
  const hb = headBox, c = hb.getCenter(new T.Vector3()), f = face ? face.getWorldPosition(new T.Vector3()) : c, yaw = hero.root.rotation.y;
  return {foot: hero.root.position.toArray(), top: [f.x, hb.max.y, f.z], chin: [f.x, hb.min.y, f.z], eyes: [c.x, f.y + (hero.preset?.faceDrop ? .08 : 0), c.z], face: [Math.sin(yaw), Math.cos(yaw)], headW: hb.max.x - hb.min.x, H: heroH};
}
const crowdHeads = members.map(m => [m.x, 4.6 * m.scale, m.z]);
function sceneFor(s) {
  const S0 = subjectNow(), anchor = s.anchor ? modBox(s.anchor) : null, hall = modBox('hall');
  const near = crowdHeads.filter(p => Math.hypot(p[0] - S0.foot[0], p[2] - S0.foot[2]) < 14).slice(0, 40);
  return {subject: s.kit && kitBox ? {...S0, kit: kitPts()} : S0, anchor, crowd: crowdHeads, layers: [...near.map((p, k) => ({name: 'crowd' + k, p})), {name: 'hall', p: [(hall.min[0] + hall.max[0]) / 2, (hall.min[1] + hall.max[1]) / 2, hall.max[2]]}, {name: 'hallTop', p: [(hall.min[0] + hall.max[0]) / 2, hall.max[1], (hall.min[2] + hall.max[2]) / 2]}]};
}
const fitOf = s => s.fit ? {at: s.fit, r: s.fitR ?? 20} : s.palette === 'volzeCU' || s.palette === 'ecu' ? {at: hero.root.position.toArray(), r: 14} : {at: [0, 0, -4], r: 50};
const SOLVED = new Map();
function solved(s) {   // the palette pose for a still / a flight segment (memoised per id: the hero is placed first)
  if (SOLVED.has(s.id)) return SOLVED.get(s.id);
  if (PRE.has(s.id)) { SOLVED.set(s.id, PRE.get(s.id)); return PRE.get(s.id); }
  const sc = sceneFor(s), P = solvePalette(s.palette, sc, {aspect: 9 / 16, minCrowd: s.minCrowd, ...(s.opts ?? {})}); SOLVED.set(s.id, P); return P;
}
function palette(i) { const s = S.shots[i]; heroAt(s.hero?.at ?? hero0.at, s.hero?.yaw ?? hero0.yaw); if (!s.palette) return null; const P = solved(s), sc = sceneFor(s), m = paletteMeasure(s.palette, P, sc, 9 / 16);
  return {kind: s.palette, position: P.position.map(v => +v.toFixed(2)), target: P.target.map(v => +v.toFixed(2)), fov: +P.fov.toFixed(2), dof: P.dof, measure: strip(m), fails: paletteJudge(s.palette, m, {dof: P.dof, minCrowd: s.minCrowd})}; }
const strip = m => JSON.parse(JSON.stringify(m, (k, v) => k === 'q' ? undefined : typeof v === 'number' ? +v.toFixed(4) : v));

// ---- S2 G5 flight: palette segments (each solved at its middle, drifting ± so it never holds still) joined by a whip and a lift ----
// S.flight = {fps, dur, segs: [{id, palette, t: [a, b], drift: 'truck' | 'orbit' | 'slide', k}, {move: 'whip' | 'lift', t: [a, b]}]}
const FL = S.flight ?? null;
const ease = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2, A3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], M3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k], S3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function segPose(g, u) {   // u ∈ [0, 1] inside a palette segment
  const P = solved({...g, id: 'flight:' + g.id}), Sx = subjectNow(), x = u - .5, f = S3(P.target, P.position), fl = Math.hypot(f[0], f[2]) || 1, fh = [f[0] / fl, 0, f[2] / fl], right = [-fh[2], 0, fh[0]], dist = Math.hypot(...S3(Sx.eyes, P.position));
  if (g.drift === 'truck') { const d = A3(M3(right, x * g.k * dist), [0, x * .3 * g.k * dist, 0]); return {...P, position: A3(P.position, d), target: A3(P.target, d)}; }
  if (g.drift === 'orbit') { const a = (x + (g.bias ?? 0)) * g.k * Math.PI / 180, r = S3(P.position, Sx.eyes), c = Math.cos(a), sn = Math.sin(a), push = 1 - x * (g.push ?? .06), rr = [(r[0] * c + r[2] * sn) * push, r[1] * push, (-r[0] * sn + r[2] * c) * push], pos = A3(Sx.eyes, rr);
    if (g.kit) { const t = S3(P.target, Sx.eyes), tr = [(t[0] * c + t[2] * sn) * push, t[1] * push, (-t[0] * sn + t[2] * c) * push]; return {...P, position: pos, target: A3(Sx.eyes, tr)}; }   // R2a kit framing: the solved aim turns with the orbit (the hat stays whole)
    return {...P, position: pos, target: aimAt(pos, Sx.eyes, 0, 1 - 2 * PALETTE.volzeCU.eyeLine, P.fov, 9 / 16)}; }
  if (g.drift === 'slide') { const d = A3(M3(fh, x * g.k * dist), M3(right, x * .4 * g.k * dist)); return {...P, position: A3(P.position, d), target: A3(P.target, d)}; }
  return P;
}
function flightCam(t) {   // the camera at flight time t (s) → {position, target, fov, dof, seg, kind, blur?}
  const segs = FL.segs, i = Math.max(0, segs.findIndex(g => t >= g.t[0] - 1e-9 && t < g.t[1] - 1e-9)), g = segs[i === -1 ? segs.length - 1 : i] ?? segs[segs.length - 1], gg = t >= segs[segs.length - 1].t[1] ? segs[segs.length - 1] : g;
  const u = Math.min(1, Math.max(0, (t - gg.t[0]) / (gg.t[1] - gg.t[0])));
  if (gg.palette) return {...segPose(gg, u), seg: gg.id, kind: gg.palette, fitOf: fitOf(gg), fillGroup: gg.heroFill ?? null};
  const a = segs[segs.indexOf(gg) - 1], b = segs[segs.indexOf(gg) + 1], A = segPose(a, 1), Bp = segPose(b, 0);
  if (gg.move === 'whip') { const w = whipPose(A, Bp, u); return {...w, dof: A.dof + (Bp.dof - A.dof) * ease(u), seg: gg.id, kind: 'whip', fitOf: fitOf(u < .5 ? a : b), fillGroup: (u < .5 ? a : b).heroFill ?? null, transition: true}; }
  // lift: a crane up (arc: the height leads, the horizontal follows) with the view direction slerped; the fov eased in tan space
  const hm = (x, m1) => (-2 * x ** 3 + 3 * x ** 2) + (x ** 3 - x ** 2) * m1, e = hm(u, .6), eh = hm(u, .5), pos = [A.position[0] + (Bp.position[0] - A.position[0]) * e, A.position[1] + (Bp.position[1] - A.position[1]) * eh, A.position[2] + (Bp.position[2] - A.position[2]) * e];
  const w = whipPose(A, Bp, u); return {position: pos, target: A3(pos, S3(w.target, w.position)), fov: w.fov, dof: A.dof + (Bp.dof - A.dof) * e, seg: gg.id, kind: 'lift', fitOf: fitOf(u < .5 ? a : b), fillGroup: (u < .5 ? a : b).heroFill ?? null, transition: true};
}
let flightHero = false;
function flightSetup() { heroAt(FL.hero?.at ?? hero0.at, FL.hero?.yaw ?? hero0.yaw); flightHero = true; }
function flightFrame(n, w, h, dt = 0) {   // place the camera for frame n (+ dt s for a blur sub-frame)
  flightSetup(); const c = flightCam(n / FL.fps + dt); camera.fov = c.fov; camera.aspect = w / h; camera.up.set(0, 1, 0); camera.position.set(...c.position); camera.lookAt(V(c.target)); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  setFill(c.fillGroup ? fillK[c.fillGroup] ?? 0 : 0); bust.visible = false; const g = FL.segs.find(x => x.id === c.seg); lightOn(rim, g?.rim, '#dfeaff'); lightOn(key, g?.key, '#fff1dc'); lightOn(fill, g?.fill, '#dfe6f2');
  L.fit(V(c.fitOf.at), c.fitOf.r); return c; }
const accum = {buf: null, gl: null};
function flightRender(n, w = 270, h = 480) {   // one 60 fps frame, motion-blurred (sub-frame average) when the screen speed > FLIGHT.blur.speed
  if (size !== `${w}x${h}`) { renderer.setSize(w, h, false); size = `${w}x${h}`; }
  const c0 = flightCam(n / FL.fps), c1 = flightCam((n + 1) / FL.fps), sp = screenSpeed(c0, c1, 9 / 16), blur = blurOn(sp), k = blur ? Math.max(blurCount(sp, w), Math.min(16, Math.ceil(sp * w / 2))) : 1, gl = renderer.getContext(), px = new Uint8Array(w * h * 4), acc = new Float32Array(w * h * 4);
  for (let j = 0; j < k; j++) { const c = flightFrame(n, w, h, k > 1 ? ((j + .5) / k - .5) / FL.fps : 0), hc = headBox.getCenter(new T.Vector3());
    post.render(scene, camera, {w, h, exposure: S.exposure ?? 1, dofK: c.dof ?? 0, focus: c.kind === 'highDrone' ? camera.position.distanceTo(hc) : camera.position.distanceTo(hc), bloom: .5, tone: LOOK5.tone, agxLook: S.agxLook ?? LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: q.get('aa') !== '0'});
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let i = 0; i < px.length; i++) acc[i] += px[i]; }
  const out = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) out[y * w * 4 + x] = acc[(h - 1 - y) * w * 4 + x] / k;   // GL rows are bottom-up
  flightFrame(n, w, h); return {rgba: out, blur, sub: k, speed: +sp.toFixed(4)};
}
function flightPng(n, w = 270, h = 480) { const r = flightRender(n, w, h), cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(new ImageData(r.rgba, w, h), 0, 0); return {png: cv.toDataURL('image/png'), blur: r.blur, sub: r.sub, speed: r.speed}; }
// per frame numbers for the S2 framecheck (pure camera + projected boxes): kind, transition, distance to the hero's eyes, head + body boxes, palette fails
function flightMeasure(n) {
  flightSetup(); const c = flightCam(n / FL.fps), sc = sceneFor({anchor: (FL.segs.find(g => g.id === c.seg) ?? {}).anchor, kit: (FL.segs.find(g => g.id === c.seg) ?? {}).kit}), kind = c.transition ? null : c.kind, m = paletteMeasure(kind ?? 'whip', c, sc, 9 / 16);
  return {n, t: +(n / FL.fps).toFixed(4), seg: c.seg, kind: c.kind, transition: !!c.transition, position: c.position, dist: Math.hypot(...S3(sc.subject.eyes, c.position)), head: strip(m.head), body: strip(m.body), fails: kind ? paletteJudge(kind, m, {dof: c.dof}) : [], measure: strip(m)};
}
// subject occlusion (fgleak): rays from the camera to the hero's head (5 points) + torso (3 points); a hit nearer than the point (not the hero) = occluded
const ray = new T.Raycaster(), heroMeshes = new Set(); hero.root.traverse(o => heroMeshes.add(o));
function occlusion() {
  camera.updateMatrixWorld(true); const hc = headBox.getCenter(new T.Vector3()), r = (headBox.max.x - headBox.min.x) / 2 * .8, right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const torso = hero.root.position.clone().add(V([0, heroH * .55, 0])), pts = [hc, hc.clone().addScaledVector(right, r), hc.clone().addScaledVector(right, -r), hc.clone().addScaledVector(up, r), hc.clone().addScaledVector(up, -r), torso, torso.clone().addScaledVector(right, 1.2), torso.clone().addScaledVector(right, -1.2)];
  const hits = pts.map((p, k) => { const d = p.clone().sub(camera.position), L0 = d.length(); ray.set(camera.position, d.normalize()); ray.far = L0 - .08; const h = ray.intersectObjects(scene.children, true).find(x => !heroMeshes.has(x.object) && x.object.visible && !(x.object.material?.transparent && x.object.material.opacity < .5));
    const ndc = p.clone().project(camera), on = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1; return {k, on, hit: on && !!h, by: h?.object?.name ?? null}; });
  const head = hits.slice(0, 5).filter(x => x.on), body = hits.slice(5).filter(x => x.on);
  return {face: head.filter(x => x.hit).length, faceN: head.length, body: body.filter(x => x.hit).length, bodyN: body.length, by: [...new Set(hits.filter(x => x.hit).map(x => x.by))]};
}
// stability (v2:stability metric): the frame vs the same frame with the camera nudged 4 mm along right + up + back
function nudgePair(draw, w, h) { const gl = renderer.getContext(), a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4); draw(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
  const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), back = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 2), dlt = right.add(up).add(back).normalize().multiplyScalar(.004);
  draw(dlt); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return {a, b}; }
function stillRgba(i, w, h, nudge = null) { if (size !== `${w}x${h}`) { renderer.setSize(w, h, false); size = `${w}x${h}`; } const f = frame(i, w, h), s = f.s; if (nudge) { camera.position.add(nudge); camera.updateMatrixWorld(true); }
  post.render(scene, camera, {w, h, exposure: s.exposure ?? S.exposure ?? 1, dofK: s.dof ?? dof5(s.size), focus: f.focus, bloom: .5, tone: LOOK5.tone, agxLook: S.agxLook ?? LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: q.get('aa') !== '0'}); }
function grab(w, h) { const gl = renderer.getContext(), px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); const out = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) out.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); return out; }

// ---- S2b: character-surface audit + actor id mask --------------------------------------------------------------------------------
const actorRoots = [hero.root, crowd, bust], isDecal = o => o.name === 'face_decal' || /:(faces|brows)(:|$)/.test(o.name);
const actorMeshes = () => { const out = []; for (const r of actorRoots) r.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
// FAIL "character surface": any map other than the face decal on an actor material, vertex colours / a colour attribute (strand shading), or a material off the spec (roughness .55–.60, metalness 0, no clearcoat, specular ≤ .3)
function surfaceAudit() {
  const bad = [], seen = new Set(), paints = [], R = LOOK5.plastic.roughnessRange; let n = 0, meshes = 0;
  for (const o of actorMeshes()) { if (isDecal(o)) continue; meshes++;
    for (const m of [].concat(o.material)) { if (!m || seen.has(m)) continue; seen.add(m); n++; const f = [], hero = heroMeshes.has(o), maps = MAP_SLOTS.filter(k => m[k] && !(k === 'map' && m.map.userData?.paint) && !robloxMapAllowed(m, k, {hero}));
      // R1: a Roblox texture map is allowed on hair / accessory / prop meshes from the Roblox cache only (engine/roblox.js robloxMapAllowed); never on the hero (D7)
      if (m.userData?.roblox && hero && !m.userData.roblox.candidate) f.push('roblox item on the hero (D7)');   // D16: the hero's own hair + beanie are candidate-flagged Roblox items
      if (m.map?.userData?.paint) { const r = paintMapFails(m.map); paints.push({mesh: o.name || o.parent?.name || '?', colours: r.colours, noise: r.noise}); for (const x of r.fails) f.push('paint: ' + x); }   // H1d: a clothing PAINT map passes only on its own pixels (≤ 12 flat colours, no noise)
     
      if (maps.length) f.push('maps: ' + maps.join(', ')); if (m.vertexColors) f.push('vertexColors'); if (o.geometry?.attributes?.color) f.push('colour attribute');
      if (m.roughness < R[0] - 1e-6 || m.roughness > R[1] + 1e-6) f.push('roughness ' + m.roughness); if (m.metalness) f.push('metalness ' + m.metalness); if ((m.clearcoat ?? 0) > 0) f.push('clearcoat'); if ((m.specularIntensity ?? 1) > LOOK5.plastic.specularIntensity + 1e-6) f.push('specular ' + m.specularIntensity);
      if (f.length) bad.push({mesh: o.name || o.parent?.name || '?', material: m.name || m.type, fails: f}); } }
  return {materials: n, meshes, bad, paints};
}
// actor id mask at the current camera (frame() / flightFrame() first): 1 = an actor pixel (hero, crowd, hair, face decals), top row first. Flat white vs black basic materials, no fog / sky / post.
function actorMask(w, h) {
  if (size !== `${w}x${h}`) { renderer.setSize(w, h, false); size = `${w}x${h}`; }
  const act = new Set(actorMeshes()), saved = [], white = new T.MeshBasicMaterial({color: '#fff', fog: false, toneMapped: false, side: T.DoubleSide}), black = new T.MeshBasicMaterial({color: '#000', fog: false, toneMapped: false, side: T.DoubleSide});
  scene.traverse(o => { if (o.isMesh) { saved.push([o, o.material, o.visible]); o.material = act.has(o) ? white : black; } });
  const bg = scene.background, fog = scene.fog, env = scene.environment, tm = renderer.toneMapping, cc = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha(); scene.background = null; scene.fog = null; scene.environment = null; renderer.toneMapping = T.NoToneMapping; renderer.setClearColor('#000', 1);
  renderer.render(scene, camera); const gl = renderer.getContext(), px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; scene.fog = fog; scene.environment = env; renderer.toneMapping = tm; renderer.setClearColor(cc, ca);
  const out = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = px[4 * ((h - 1 - y) * w + x)] > 127 ? 1 : 0; return out;
}
// ---- R2c: HERO VISIBLE + the sweater's RENDERED colour ------------------------------------------------------------------------------
// heroPixels: id-masked renders at the current camera (frame() / flightFrame() first) — the hero white vs everything else black in ONE depth-tested frame (visible),
// then the hero alone (total): visible / total ≥ 85 % is E9 (nothing blocks the subject), and a hero under 0.2 % of the frame is "not in the picture" (the open bug since C1).
function heroPixels(w, h) {
  if (size !== `${w}x${h}`) { renderer.setSize(w, h, false); size = `${w}x${h}`; }
  const white = new T.MeshBasicMaterial({color: '#fff', fog: false, toneMapped: false, side: T.DoubleSide}), black = new T.MeshBasicMaterial({color: '#000', fog: false, toneMapped: false, side: T.DoubleSide});
  const bg = scene.background, fog = scene.fog, env = scene.environment, tm = renderer.toneMapping, cc = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha(), gl = renderer.getContext(), px = new Uint8Array(w * h * 4);
  const count = hideRest => { const saved = []; scene.traverse(o => { if (o.isMesh) { saved.push([o, o.material, o.visible]); const mine = heroMeshes.has(o); o.material = mine ? white : black; if (hideRest && !mine) o.visible = false; } });
    scene.background = null; scene.fog = null; scene.environment = null; renderer.toneMapping = T.NoToneMapping; renderer.setClearColor('#000', 1); renderer.render(scene, camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; scene.fog = fog; scene.environment = env; renderer.toneMapping = tm; renderer.setClearColor(cc, ca);
    let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) n++; return n; };
  const visible = count(false), total = count(true); return {visible, total, ratio: total ? +(visible / total).toFixed(3) : 0, frac: +(total / (w * h)).toFixed(5)};
}
// the rendered colour of the sweater: the mean of a 7 × 7 patch at the torso's centre (post-processed final frame, rgba top row first) + the torso's projected width in px
function sweaterAt(rgba, w, h) {
  let box = null; hero.root.updateMatrixWorld(true); hero.root.traverse(o => { if (o.isMesh && /^torso/.test(o.name) && !inKit(o)) { const b = new T.Box3().setFromObject(o); box = box ? box.union(b) : b; } }); if (!box) return null;
  camera.updateMatrixWorld(true); const c = box.getCenter(new T.Vector3()).project(camera), x0 = new T.Vector3(box.min.x, c.y, box.min.z).project(camera), x1 = new T.Vector3(box.max.x, c.y, box.max.z).project(camera);
  const cx = Math.round((c.x + 1) / 2 * w), cy = Math.round((1 - c.y) / 2 * h); let r = 0, g = 0, b = 0, n = 0;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = 4 * (y * w + x); r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; n++; }
  const hx = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); return {hex: n ? '#' + hx(r / n) + hx(g / n) + hx(b / n) : null, widthPx: Math.round(Math.abs(x1.x - x0.x) / 2 * w), onScreen: Math.abs(c.x) < 1 && Math.abs(c.y) < 1 && c.z < 1};
}
// ---- R2c: HERO FILL (shots.json `heroFill: <group>`, flight seg `heroFill`) ---------------------------------------------------------------
// The sweater must read periwinkle in EVERY shot. In the wides the sun leaves his chest in shade (G1 farm render: the front torso #2A3E6A, a navy that melts into the crowd).
// A flat emissive of the sweater colour on his torso + arms (a fill that touches the hero only; his spec and the sun are untouched) is calibrated on the RENDER: per group, the
// emissive intensity is bisected until the torso-centre patch of the post-processed frame has the luma of #8F98BA. Spec, materials and the character-surface rule are unchanged (no map).
const SWEATER = heroCast.targets?.sweater ?? '#8F98BA', fillMeshes = [], fillK = {};
hero.root.traverse(o => { if (o.isMesh && /^(torso|leftArm|rightArm)$/.test(o.name)) fillMeshes.push(o); });
for (const o of fillMeshes) for (const m of [].concat(o.material)) if (m?.emissive) { m.emissive.set(SWEATER); m.emissiveIntensity = 0; }
const setFill = k => { for (const o of fillMeshes) for (const m of [].concat(o.material)) if (m?.emissive) m.emissiveIntensity = k; };
const lumaHex = hx => { const n = parseInt(hx.slice(1), 16); return (.2126 * (n >> 16 & 255) + .7152 * (n >> 8 & 255) + .0722 * (n & 255)) / 255; };
let size = '';
function render(i, w = 540, h = 960) {
  const t0 = performance.now(); if (size !== `${w}x${h}`) { renderer.setSize(w, h, false); size = `${w}x${h}`; }
  const f = frame(i, w, h), s = f.s;
  post.render(scene, camera, {w, h, exposure: s.exposure ?? S.exposure ?? 1, dofK: s.dof ?? dof5(s.size), focus: f.focus, bloom: .5, tone: LOOK5.tone, agxLook: S.agxLook ?? LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: q.get('aa') !== '0'});
  const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t0;
}
// fraction of the frame height the hero's head covers: its front centre line (top → chin) projected, for the G2 solve + check
function headSpan() { const c = headBox.getCenter(new T.Vector3()), f = face ? face.getWorldPosition(new T.Vector3()) : c, top = new T.Vector3(f.x, headBox.max.y, f.z).project(camera), bot = new T.Vector3(f.x, headBox.min.y, f.z).project(camera);
  return Math.abs(top.y - bot.y) / 2; }
function headFrac(i) { frame(i, 1080, 1920); camera.updateMatrixWorld(); return +headSpan().toFixed(3); }
function triangles() { let t = 0; scene.traverse(o => { if (o.isMesh && o.visible) { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; t += o.isInstancedMesh ? n * o.count : n; } }); return t; }
renderer.compile(scene, camera);
// calibrate each heroFill group on its first shot (540 x 960, the gate's size): bisect the emissive intensity until the sweater's rendered luma = #8F98BA's
const fillLog = {};
for (const [i, sh] of S.shots.entries()) { const gname = sh.heroFill; if (!gname || fillK[gname] != null) continue; let lo = 0, hi = 2.5; const want = lumaHex(SWEATER), samp = k => { fillK[gname] = k; stillRgba(i, 540, 960); const r = sweaterAt(grab(540, 960), 540, 960); return r?.hex ? lumaHex(r.hex) : null; };
  const l0 = samp(0); if (l0 == null || l0 >= want) { fillK[gname] = 0; fillLog[gname] = {k: 0, luma0: l0}; continue; }
  for (let it = 0; it < 12; it++) { const mid = (lo + hi) / 2, l = samp(mid); if (l == null) break; if (l < want) lo = mid; else hi = mid; } fillK[gname] = +((lo + hi) / 2).toFixed(4); fillLog[gname] = {k: fillK[gname], luma0: +l0.toFixed(3), shot: sh.id}; }
window.__golden = {fill: {k: fillK, log: fillLog}, loc: loc.name, shots: S.shots, stats: {...L.stats, roblox: RB ? rbStats : null, facePack: FPK ? {loaded: FPK.loaded, missing: FPK.missing, names: FPK.names} : null, hero: {...heroInfo, height: +heroH.toFixed(2), head: headBox.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(2))}, crowd: members.length, crowdKit: crowd.userData, crowdMinGap: rows ? +minGap(members).toFixed(3) : null, bust: {eyes: bust.userData.eyes, box: bustBox.getSize(new T.Vector3()).toArray().map(v => +v.toFixed(1))}},
  render, frame, headFrac, triangles, png: (i, w, h) => { render(i, w, h); return renderer.domElement.toDataURL('image/png'); },
  surface: surfaceAudit, heroNames: () => { const o = []; hero.root.traverse(m => { if (m.isMesh) o.push([m.name, m.parent?.name, [].concat(m.material).map(x => !!x?.map + ':' + x?.color?.getHexString()).join(',')]); }); return o; },
  palette, members: () => members.map(m => ({x: m.x, z: m.z, yaw: m.yaw, scale: m.scale, pose: m.pose})),
  still: {rgba: (i, w, h) => { stillRgba(i, w, h); return grab(w, h); }, hero: (i, w, h) => { stillRgba(i, w, h); const rgba = grab(w, h), d = new T.Vector3(); camera.getWorldDirection(d); return {...heroPixels(w, h), sweater: sweaterAt(rgba, w, h), pitch: +(Math.asin(d.y) * 180 / Math.PI).toFixed(1)}; }, mask: (i, w, h) => { frame(i, w, h); return actorMask(w, h); }, occlusion: i => { frame(i, 1080, 1920); return occlusion(); },
    nudge: (i, w, h) => nudgePair(d => stillRgba(i, w, h, d), w, h)},
  flight: FL && {mask: (n, w, h) => { flightFrame(n, w, h); return actorMask(w, h); }, hero: (n, w, h) => { flightFrame(n, w, h); return heroPixels(w, h); }, cam: n => { flightSetup(); const c = flightCam(n / FL.fps); return {p: c.position.map(v => +v.toFixed(4)), t: c.target.map(v => +v.toFixed(4)), fov: +c.fov.toFixed(3), seg: c.seg}; }, fps: FL.fps, dur: FL.dur, frames: Math.round(FL.dur * FL.fps), segs: FL.segs, png: flightPng, rgba: (n, w, h) => flightRender(n, w, h), measure: flightMeasure,
    occlusion: n => { flightFrame(n, 270, 480); return occlusion(); }, nudge: (n, w, h) => nudgePair(d => { if (size !== `${w}x${h}`) { renderer.setSize(w, h, false); size = `${w}x${h}`; } const c = flightFrame(n, w, h); if (d) { camera.position.add(d); camera.updateMatrixWorld(true); }
      post.render(scene, camera, {w, h, exposure: S.exposure ?? 1, dofK: c.dof ?? 0, focus: camera.position.distanceTo(headBox.getCenter(new T.Vector3())), bloom: .5, tone: LOOK5.tone, agxLook: S.agxLook ?? LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: q.get('aa') !== '0'}); }, w, h)}};
