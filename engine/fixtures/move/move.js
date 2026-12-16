// engine/fixtures/move/move.js — R2b MOVEMENT fixture (scripts/v2/movesheet.js drives it). Roblox clips + face pack come from the gitignored
// cache (D6): the farm has them; a local run without the cache says so (clips missing → the sheet shows r6clips stand-ins).
//   ?mode=sheet : studio backdrop, the HERO (cast/hero.json) and ONE crowd actor (calm colours, Roblox hair, pack face) side by side;
//                 __move.tile(item, k, w, h) renders frame k (0..3) of a clip (engine/rbxclips.js registry) or a spring pose (engine/spring6.js)
//   ?mode=clip  : the golden plaza (engine/fixtures/golden/plaza.json, CC0 world) + 30 idling crowd actors (≤ 10 % moving, spring6 crowdTracks)
//                 + the hero: walks in (rbx_walk, travel = the stride travel: feet planted), stops, a spring pose on a word, waves;
//                 mouth flaps on (talk: true, visemes from the scene's word timings). __move.clip.png(n, w, h) renders frame n (60 fps).
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildActor} from '../../actors.js';
import {applyPoseSample} from '../../poses.js';
import {setFaceSet6, setDashBrows6, setFace6} from '../../../avatar-style/faces6.js';
import {HEAD} from '../../../avatar-style/body.js';
import {outfitRegions} from '../../../avatar-style/body5.js';
import {LOOK5, plastic5} from '../../look5.js';
import {preloadHeroHair, HAIR_GLB} from '../../../avatar-style/herohead.js';
import {crowdRows} from '../../crowd5.js';
import {steadyProxy, deadStuds, STEADY} from '../../steadycam.js';
import {loadManifest, loadItem, robloxHair} from '../../roblox.js';
import {loadFacePack, faceName} from '../../facepack.js';
import {rbxRegistry, RBX_NAMES, gait, GAIT} from '../../rbxclips.js';
import {samplePerformance, POSE_NAMES, crowdTracks, movingAt} from '../../spring6.js';
import {sampleClips, CLIPS} from '../../r6clips.js';
import {visemeTrack, visemeAt} from '../../visemes6.js';
import {jointGaps, limbPenetration} from '../../r6.js';

const base = new URL('../../../', import.meta.url), q = new URLSearchParams(location.search), MODE = q.get('mode') ?? 'sheet';
const json = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.json(); };
setFaceSet6('classic'); setDashBrows6(true);
const M = await loadManifest(base), FP = await loadFacePack(base).catch(() => ({loaded: 0, missing: ['pack'], mapped: []}));
// the Roblox clips (cache only): TSE r6.json + KeyframeSequences by id
const tse = await json(new URL('assets/roblox/anims/r6.json', base)).catch(() => null), byId = {};
for (const e of Object.values(M.animations.play)) if (e?.id) { const c = await json(new URL(`assets/roblox/anims/${e.id}.json`, base)).catch(() => null); if (c) byId[e.id] = c; }
const OLD = q.get('old'), REG = rbxRegistry({tse, byId}, M.animations.play, OLD === '1' ? {} : OLD === '2' ? {r2b2: true} : {r2c: true}), HAVE = Object.keys(REG._sources);   // R2c (owner 2026-12-04): constant travel; ?old=2 = R2b2, ?old=1 = R2b; ?cam=raw = the raw-root follow camera (the 'before' of review/move/cam-curves.png)
const REG_OLD = MODE === 'side' ? rbxRegistry({tse, byId}, M.animations.play) : null;
const stand = {rbx_idle: 'idle', rbx_walk: 'walk', rbx_run: 'run', rbx_jump: 'jump', rbx_sit: 'sit', rbx_climb: 'climb', rbx_wave: 'wave', rbx_point: 'point', rbx_cheer: 'cheer', rbx_dance: 'cheer', rbx_laugh: 'shrug'};
const clipName = n => REG[n] ? n : stand[n] ?? 'idle';

const renderer = new T.WebGLRenderer({antialias: MODE === 'sheet', preserveDrawingBuffer: true}); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 1600);

// ---- actors -----------------------------------------------------------------------------------------------------------------------
await preloadHeroHair(new URL(HAIR_GLB, base).href);
const heroCast = (await json(new URL('cast/hero.json', base))).HERO, SWEATER_T = heroCast.targets?.sweater ?? '#8F98BA', hero = buildActor({...heroCast, faceStyle: 'v6', face: 'neutral'}, 'hero');
await plastic5(T, hero.root, {hero: true}); if (heroCast.robloxHat || heroCast.robloxHair) await (await import('../../cand5.js')).attachCandidateHead(T, base, hero, heroCast);   // D16: Roblox hair + beanie (the head kit rides the head pivot)
scene.add(hero.root);
const rbHair = []; for (const h of M.hair.filter(h => h.use)) { const it = await loadItem(base, h.id); if (it?.ok && it.mesh) rbHair.push({...robloxHair(T, base, it), tone: h.tone}); }
const KIDS = crowdRows({rect: {x0: 0, x1: 400, z0: 0, z1: 2.4}, face: [200, 100], n: 400, colors: 'calm14', blueAround: [{at: [0, 1], r: 1e6}], paint: true, seed: 11});
const calm = c => c;   // R2c D14: light / mid tones, and no blue top at all here (every actor is near the hero)
async function crowdActor(i, {scale = .92, dark = false} = {}) {
  const pool = dark ? KIDS.filter(k => !/^#(e|d|c|b)/i.test(k.shirt)) : KIDS, m = pool[(i * 7 + 3) % pool.length], a = buildActor({tier: 'mid', body: 'v5', build: 'youth', scale, skin: m.skin, faceStyle: 'v6', face: 'neutral',
    regions: outfitRegions({recipe: m.sleeve ? 'classic' : 'tee', main: calm(m.shirt), legs: calm(m.pants)}, m.skin)}, 'crowd' + i);   // v5 colours = regions (calm crowd palette)
  a.root.traverse(o => { if (o.isMesh && Array.isArray(o.material)) o.userData.noBevel = true; });   // plastic5's bevel cannot regroup a multi-material box (non-indexed RoundedBox)
  await plastic5(T, a.root, {});
  if (rbHair.length) { const h = rbHair[(i * 5 + 2) % rbHair.length], mesh = new T.Mesh(h.geo, h.mat); mesh.position.y = HEAD.centre; mesh.castShadow = true; a.pivots.head.add(mesh); }
  setFace6(a, 'neutral'); return a;
}
const pose = (a, s, at, yaw) => { applyPoseSample(a, s, {position: at, yaw}); };
const gates = {gap: 0, pen: 0, frames: 0};
const measure = (s, build) => { gates.frames++; gates.gap = Math.max(gates.gap, ...Object.values(jointGaps(s, build))); gates.pen = Math.max(gates.pen, limbPenetration(s, build).max); };

// ======================================================================================================================================
if (MODE === 'sheet') {
  scene.background = new T.Color('#b9c6d3'); scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5;
  renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = 1.15;
  scene.add(new T.HemisphereLight('#e4f0ff', '#c4b2a3', 1.55));
  const sun = new T.DirectionalLight('#fff3e2', 2.7); sun.position.set(-4, 9, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, {left: -6, right: 6, top: 8, bottom: -2, near: .5, far: 40}); scene.add(sun, sun.target);
  const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({color: '#a7a297', roughness: .9})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const kid = await crowdActor(1, {dark: true}); scene.add(kid.root);   // the sheet crowd actor in a mid / dark outfit (reads against the backdrop)
  hero.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); kid.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const HX = -1.9, KX = 1.9;
  // items: every played clip (4 frames over one cycle / its duration) + every spring pose (before · snap peak · settled · held 1 s)
  const items = [...RBX_NAMES.map(n => ({kind: 'clip', name: n, label: n + (REG._sources[n] ? '' : ' (stand-in)')})), ...POSE_NAMES.map(n => ({kind: 'pose', name: n, label: 'pose ' + n}))];
  const frameT = (it, k) => { if (it.kind === 'pose') return [.1, .2 + 3.5 / 60, .2 + 12 / 60, 1.2][k]; const c = REG[clipName(it.name)] ?? CLIPS[clipName(it.name)]; const L = c.loop ? c.T : c.dur; return .02 + L * k / 4 * (c.loop ? 1 : 1.0) + (c.loop ? 0 : L / 8); };
  const sampleOf = (it, t, seed, build) => it.kind === 'pose' ? samplePerformance({clips: [[0, clipName('rbx_idle')]], poses: [[.2, it.name]]}, t, {seed, build, clips: REG}).sample
    : sampleClips([[0, clipName(it.name)]], t, {seed, build, clips: REG, variant: 0, phase: 0}).sample;
  function tile(i, k, w = 200, h = 128) {
    const it = items[i], t = frameT(it, k), sh = sampleOf(it, t, 3, heroCast.build ?? 'adult_m'), sk = sampleOf(it, t, 9, 'youth');
    measure(sh, heroCast.build ?? 'adult_m'); measure(sk, 'youth');
    pose(hero, sh, [HX, 0, 0], .35); pose(kid, sk, [KX, 0, 0], -.35); hero.heroHead?.update(t);
    setFace6(hero, it.name === 'rbx_laugh' || it.name === 'rbx_cheer' ? 'happy' : it.name === 'handsUp' || it.name === 'recoil' ? 'shocked' : 'neutral');
    camera.aspect = w / h; camera.fov = 30; camera.updateProjectionMatrix(); camera.position.set(0, 4.9, 16.5); camera.lookAt(0, 4.35, 0);
    if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png');
  }
  async function sheet(cols = 8, w = 200, h = 128, cap = 14) {   // two items per row (4 frames each), a caption strip above each item
    const per = cols / 4, rows = Math.ceil(items.length / per), cv = document.createElement('canvas'); cv.width = cols * w; cv.height = rows * (h + cap); const g = cv.getContext('2d');
    g.fillStyle = '#20252b'; g.fillRect(0, 0, cv.width, cv.height); g.font = '11px sans-serif';
    for (let i = 0; i < items.length; i++) { const r = Math.floor(i / per), c0 = (i % per) * 4;
      g.fillStyle = '#fff'; g.fillText(`${items[i].label}  ·  hero | crowd  ·  4 frames`, c0 * w + 4, r * (h + cap) + 11);
      for (let k = 0; k < 4; k++) { const im = await new Promise(res => { const m = new Image(); m.onload = () => res(m); m.src = tile(i, k, w, h); }); g.drawImage(im, (c0 + k) * w, r * (h + cap) + cap, w, h); } }
    return cv.toDataURL('image/png');
  }
  const surface = () => { const bad = []; for (const a of [hero, kid]) a.root.traverse(o => { if (!o.isMesh || o.name === 'face_decal') return; for (const m of [].concat(o.material)) if (m?.map && !m.map.userData?.paint && !m.userData?.roblox) bad.push(o.name); }); return {bad, faceDecalIsPack: !!hero.faceLayer?.material?.userData?.facePack}; };
  window.__move = {mode: MODE, items: items.map(x => x.label), have: HAVE, sources: REG._sources, pack: {loaded: FP.loaded, missing: FP.missing, visemes: FP.visemes ?? []}, sheet, tile, gates, surface};
}

// ======================================================================================================================================
if (MODE === 'clip') {
  const {buildLocation, mergeLocation} = await import('../../../parts/location.js'), {createPost} = await import('../../lookv3.js');
  const gdir = new URL('../golden/', import.meta.url); let loc = await json(new URL('plaza.json', gdir)); if (loc.extends) loc = mergeLocation(await json(new URL(loc.extends, gdir)), loc);
  const manifest = await json(new URL('renders/cache/assets/manifest.json', base)).catch(() => ({materials: {}, hdri: {}, models: {}})), S = await json(new URL('shots.json', gdir)), fallbacks = [];
  if ((loc.backdrop?.type === 'groundedSkybox' || loc.backdrop?.type === 'hdri') && !manifest.hdri?.[loc.backdrop.hdri]) { fallbacks.push('hdri: gradient sky'); loc.backdrop = {type: 'sky', top: '#6f9fd8', horizon: '#dfe8ef', ground: '#8a8478'}; loc.sun = {...loc.sun, az: 200, el: 48}; }
  const L = await buildLocation(scene, renderer, loc, {base, manifest}); L.sun.shadow.radius = 3; L.sun.intensity *= 1.35; scene.add(new T.HemisphereLight('#e4f0ff', '#c4b2a3', .5));
  // R2c: the move-test light (owner: fix the light, not the exposure; round 1 measured luma .378 / colourfulness 27.9 at the plaza's sun): sun x1.35 + a weak sky fill
  // R2c: no per-clip exposure lift (R2b raised it 1.75x to rescue a dark crowd); the D14 light / mid crowd passes lookmetrics at the default exposure
  const post = createPost(renderer), FPS = 60, DUR = 10, MARK = [-2, 0, 24.5];
  // ---- the hero's performance (times in seconds). The narration line is a test line; its word timings drive the pose and the flaps.
  const cues = {lines: [{line: 1, text: 'In this town, nobody waves back.', start: 2.5, end: 4.6, words: [['In', 2.5, 2.62], ['this', 2.62, 2.84], ['town,', 2.84, 3.2], ['nobody', 3.36, 3.82], ['waves', 3.82, 4.16], ['back.', 4.16, 4.6]].map(([w, s, e]) => ({w, start: s, end: e}))}]};
  const WALK0 = .2, WALK1 = 2.0, walk = REG.rbx_walk, G = REG._r2b2 && walk?.gPhase ? gait(REG, 'rbx_walk', {t0: WALK0, t1: WALK1}) : null;   // R2b2: ramp up, stop on a foot plant, blend to idle
  const D = G ? G.D : walk?.travel ? walk.travel(WALK1 - WALK0) : (WALK1 - WALK0) * 6, start = [MARK[0] - D, 0, MARK[2]], STOP = G ? G.tStop : WALK1;
  const perf = {clips: [[0, clipName('rbx_idle')], ...(G ? G.items : [[WALK0, clipName('rbx_walk'), {blend: .15}], [WALK1, clipName('rbx_idle'), {blend: .2}]]), [5.5, clipName('rbx_wave')], [8.0, clipName('rbx_idle')]],
    poses: [[{word: 'nobody'}, 'point', {face: 'determined'}], [5.3, null, {face: 'happy'}]]};
  const vis = visemeTrack(cues);
  const travelAt = t => G ? G.travel(t) : t <= WALK0 ? 0 : t >= WALK1 ? D : (walk?.travel ? walk.travel(t - WALK0) : (t - WALK0) * 6);
  const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  // the follow camera: the x of the lens at time t. Steady (default): the critically damped proxy of the planned ground path (tau .6 s, led, no vertical bob, a dead zone of 8 % of the frame width at the subject)
  const CAM_RAW = q.get('cam') === 'raw', FOLLOW = {dist: 19, fov: 40}, frameH = 2 * FOLLOW.dist * Math.tan(FOLLOW.fov * Math.PI / 360);
  const prox = CAM_RAW ? null : steadyProxy(t => [start[0] + travelAt(t), 0, MARK[2]], DUR, {dead: deadStuds(frameH, 9 / 16, STEADY.dead)});
  const camX = t => (CAM_RAW ? Math.max(start[0] + 4.5, Math.min(MARK[0], start[0] + travelAt(t))) : prox.at(t)[0]) + .4;
  const yawAt = t => Math.PI / 2 * (1 - smooth((t - STOP + .05) / .35));   // walking +X (screen right), turns to the camera after the stop
  // ---- crowd: 30 actors in loose rows behind the mark, facing the hero / camera; idle variety, offset phases, ≤ 10 % moving
  const N = 30, crowd = [], tracks = crowdTracks(N, DUR, {seed: 5, idle: 'idle'}).map(tr => tr.map(([t, c]) => [t, c === 'idle' ? 'idle' : clipName(c)]));
  for (let i = 0; i < N; i++) { const a = await crowdActor(i, {scale: .86 + .1 * ((i * 37) % 10) / 10}), r = Math.floor(i / 10), c = i % 10;
    const at = [-15 + c * 2.7 + (r % 2) * 1.2 + Math.sin(i * 2.3) * .3, 0, 19.2 - r * 2.6 + Math.cos(i * 1.7) * .3], yaw = Math.atan2(MARK[0] - at[0], MARK[2] - at[2]) * .6;
    a.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(a.root); crowd.push({a, at, yaw, seed: 11 + i}); }
  hero.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  L.fit(new T.Vector3(MARK[0] - 4, 0, 20), 22);
  let heroLog = [];
  function setFrame(n) {
    const t = n / FPS, r = samplePerformance(perf, t, {seed: 3, build: heroCast.build ?? 'adult_m', clips: REG, cues}), x = start[0] + travelAt(t);
    pose(hero, r.sample, [x, 0, MARK[2]], yawAt(t)); hero.heroHead?.update(t); measure(r.sample, heroCast.build ?? 'adult_m');
    const v = visemeAt(vis, t), talking = t >= cues.lines[0].start && t <= cues.lines[0].end + .05, expr = r.face ?? 'neutral';
    setFace6(hero, talking && v && FP.loaded ? faceName(expr, v) : expr);
    for (let i = 0; i < N; i++) { const c = crowd[i], s = sampleClips(tracks[i], t, {seed: c.seed, build: 'youth', clips: REG}).sample; pose(c.a, s, c.at, c.yaw); if (n % 5 === 0) measure(s, 'youth'); }
    // camera: lens at face height, phone 9:16. R2c (D15): it follows the smoothed PROXY of the planned path, never the raw root (?cam=raw = the old follow, for the before / after curves)
    const cx = camX(t); camera.fov = 40; camera.aspect = 9 / 16; camera.updateProjectionMatrix(); camera.position.set(cx, 4.2, MARK[2] + 19); camera.lookAt(cx - .3, 3.2, MARK[2] - 2);
    heroLog.push({n, x: +x.toFixed(3), clip: r.clip, posing: r.posing, face: talking && v ? faceName(expr, v) : expr, moving: movingAt(tracks, t)});
    return {t, clip: r.clip};
  }
  function png(n, w = 540, h = 960) { setFrame(n); if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false); post.render(scene, camera, {w, h, exposure: S.exposure ?? 1, dofK: 0, focus: camera.position.distanceTo(hero.root.position), bloom: .5, tone: LOOK5.tone, agxLook: S.agxLook ?? LOOK5.agxLook, vignette: LOOK5.vignette, fxaa: true});
    return renderer.domElement.toDataURL('image/png'); }
  // R2c: the sweater's RENDERED colour (look5 post) at frame n: a 7 x 7 patch at the torso centre of the final phone frame (the gate compares it with #8F98BA, dE2000 <= 6)
  function sweater(n, w = 540, h = 960) { png(n, w, h); let box = null; hero.root.updateMatrixWorld(true); hero.root.traverse(o => { if (o.isMesh && /^torso/.test(o.name) && !(o.parent?.name === 'hero2_head')) { const b = new T.Box3().setFromObject(o); box = box ? box.union(b) : b; } });
    if (!box) return null; camera.updateMatrixWorld(true); const c = box.getCenter(new T.Vector3()).project(camera), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.drawImage(renderer.domElement, 0, 0);
    const cx = Math.round((c.x + 1) / 2 * w), cy = Math.round((1 - c.y) / 2 * h), D = g.getImageData(cx - 3, cy - 3, 7, 7).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < D.length; i += 4) { r += D[i]; gg += D[i + 1]; b += D[i + 2]; }
    const k = D.length / 4, hx = v => Math.round(v / k).toString(16).padStart(2, '0'); return {hex: '#' + hx(r) + hx(gg) + hx(b), at: [cx, cy]}; }
  // R2c HERO FILL (same rule as the golden fixture): the plaza sun leaves his chest in shade; a flat sweater-coloured emissive on his torso + arms, bisected on the RENDER until the
  // torso patch at 5 s has the luma of #8F98BA. His spec, the sun and the character-surface rule are untouched (no map).
  const fillMeshes = []; hero.root.traverse(o => { if (o.isMesh && /^(torso|leftArm|rightArm)$/.test(o.name)) fillMeshes.push(o); });
  for (const o of fillMeshes) for (const m of [].concat(o.material)) if (m?.emissive) { m.emissive.set(SWEATER_T); m.emissiveIntensity = 0; }
  const setFill = k => { for (const o of fillMeshes) for (const m of [].concat(o.material)) if (m?.emissive) m.emissiveIntensity = k; };
  const lumaHex = hx => { const n = parseInt(hx.slice(1), 16); return (.2126 * (n >> 16 & 255) + .7152 * (n >> 8 & 255) + .0722 * (n & 255)) / 255; };
  let fillK = 0; { const want = lumaHex(SWEATER_T), samp = k => { setFill(k); const r = sweater(300, 270, 480); return r?.hex ? lumaHex(r.hex) : null; }, l0 = samp(0);
    if (l0 != null && l0 < want) { let lo = 0, hi = 2.5; for (let it = 0; it < 12; it++) { const mid = (lo + hi) / 2, l = samp(mid); if (l == null) break; if (l < want) lo = mid; else hi = mid; } fillK = +((lo + hi) / 2).toFixed(4); } setFill(fillK); }
  const camPoses = () => Array.from({length: DUR * FPS}, (_, n) => { const cx = camX(n / FPS); return {p: [+cx.toFixed(5), 4.2, MARK[2] + 19], t: [+(cx - .3).toFixed(5), 3.2, MARK[2] - 2]}; }), rootX = () => ({x: Array.from({length: DUR * FPS}, (_, n) => +(start[0] + travelAt(n / FPS)).toFixed(5)), cruise: G ? {from: Math.ceil((WALK0 + GAIT.lead + .25 + .05) * FPS), to: Math.floor((G.ts - .02) * FPS)} : {}});
  window.__move = {mode: MODE, have: HAVE, sources: REG._sources, pack: {loaded: FP.loaded, missing: FP.missing, visemes: FP.visemes ?? []}, fallbacks: [...fallbacks, ...L.stats.fallbacks], clip: {fps: FPS, frames: DUR * FPS, png, setFrame, cams: camPoses, root: rootX, sweater, fillK}, gates, log: () => heroLog, crowdMax: () => Math.max(...heroLog.map(x => x.moving)), cap: Math.floor(.1 * N), walk: {D, speed: walk?.speed ?? null, r2b2: !!REG._r2b2, gait: G ? {ts: G.ts, Td: G.Td, tStop: G.tStop, rate: G.rate} : null}};
}

// ======================================================================================================================================
// ?mode=side (R2b2 review): review/move/walk-side.png — the hero walking, side view, 12 evenly spaced frames from the walk start to after
// the stop, BEFORE (R2b registry, the R2b move-test track: dead stop at 2.0 s) over AFTER (R2b2 gait); a 1-stud floor grid shows the travel.
if (MODE === 'side') {
  scene.background = new T.Color('#c9d3dc'); scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5;
  renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = 1.15; scene.add(new T.HemisphereLight('#e4f0ff', '#c4b2a3', 1.3));
  const sun = new T.DirectionalLight('#fff3e2', 2.2); sun.position.set(-3, 9, 8); scene.add(sun, sun.target);
  const floor = new T.Mesh(new T.PlaneGeometry(80, 20), new T.MeshStandardMaterial({color: '#aaa59a', roughness: .9})); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const grid = new T.GridHelper(80, 80, '#6d6a64', '#7f7b74'); grid.position.y = .002; scene.add(grid);
  const W0 = .2, W1 = 2.0, T0 = .2, T1 = 2.9, N = 12;
  const runs = [];
  for (const [label, reg] of [['before (R2b): the R2b walk + dead stop at 2.0 s', REG_OLD], ['after (R2b2): smooth keys, ±42° hips, ramp up, stop on a foot plant', REG]]) {
    const w = reg.rbx_walk; if (!w) continue; let track, travel;
    if (reg._r2b2) { const g = gait(reg, 'rbx_walk', {t0: W0, t1: W1}); track = [[0, 'rbx_idle'], ...g.items]; travel = g.travel; }
    else { const Dw = w.travel(W1 - W0); track = [[0, 'rbx_idle'], [W0, 'rbx_walk', {blend: .15}], [W1, 'rbx_idle', {blend: .2}]]; travel = t => t <= W0 ? 0 : t >= W1 ? Dw : w.travel(t - W0); }
    runs.push({label, reg, track, travel}); }
  function cell(r, k, w = 130, h = 200) {
    const t = T0 + (T1 - T0) * k / (N - 1), s = sampleClips(r.track, t, {seed: 3, build: heroCast.build ?? 'adult_m', clips: r.reg, variant: 0, phase: 0}).sample, x = r.travel(t) - 4;
    measure(s, heroCast.build ?? 'adult_m'); pose(hero, s, [x, 0, 0], Math.PI / 2); hero.heroHead?.update(t);
    camera.aspect = w / h; camera.fov = 26; camera.updateProjectionMatrix(); camera.position.set(x, 3.0, 15.5); camera.lookAt(x, 2.8, 0);
    if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false); renderer.render(scene, camera); return {png: renderer.domElement.toDataURL('image/png'), t};
  }
  async function sheet(w = 130, h = 200, cap = 18) {
    const cv = document.createElement('canvas'); cv.width = N * w; cv.height = runs.length * (h + cap * 2); const g = cv.getContext('2d'); g.fillStyle = '#20252b'; g.fillRect(0, 0, cv.width, cv.height);
    for (let r = 0; r < runs.length; r++) { const y0 = r * (h + cap * 2); g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(runs[r].label, 6, y0 + 13);
      for (let k = 0; k < N; k++) { const c = cell(runs[r], k, w, h), im = await new Promise(res => { const m = new Image(); m.onload = () => res(m); m.src = c.png; }); g.drawImage(im, k * w, y0 + cap, w, h);
        g.fillStyle = '#cfd6dd'; g.font = '11px sans-serif'; g.fillText(c.t.toFixed(2) + ' s', k * w + 4, y0 + cap + h + 13); } }
    return cv.toDataURL('image/png');
  }
  window.__move = {mode: MODE, have: HAVE, runs: runs.map(r => r.label), sheet, gates};
}
