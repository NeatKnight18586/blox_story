// engine/fixtures/fleet/fleet.js — SHIP-1b FLEET KIT lookdev (farm job `fleet`; code = glue, shots.json = data). The 3 owner-picked Roblox ships UNTOUCHED
// (geometry + colours + maps exactly as digested from the farm cache, D6) at one uniform scale each (scripts/v2/fleet-prep.js → items/<id>.ship.json),
// on the parts/shipkit.js side-by-side spiral, floating on parts/ocean.js (floatPose + a varied bob), full model only for the ships nearest the camera
// (LOD = the same merged geometry, vertex-clustered), ADDED objects only (lanterns, rope lines, washing lines, net hammocks, flags, R6 placeholders).
// window.__fleet = {shots, stats, render(i, w, h) → ms, png(i, w, h), flight: {fps, frames, png(n, w, h)}, float(t), ready}
import * as T from 'three';
import {createOcean, floatPose, OCEAN} from '../../../parts/ocean.js';
import {FLEET} from '../../../parts/fleet.js';
import {SHIPKIT, shipFleet, hullFrame, clusterDecimate, lodNear, bobAt, FLAGS, rectCorners, distinctColours, SAIL_TINTS, isSailMaterial} from '../../../parts/shipkit.js';
import {loadItem, robloxTexture} from '../../roblox.js';
import {halo} from '../../look4.js';
import {createPost} from '../../lookv3.js';
import {LOOK5, dof5, plastic5, hslToHex} from '../../look5.js';
import {atmosphereFog, postOptions, lanternPool, sway, rbxMaterialClass, HERO_SET} from '../../../parts/rbxlook.js';
import {materialFiles} from '../../../parts/location.js';
import {createFleet} from './world.js';

const {here, base, S, QS, OLD, RB, TODS, TODN, TOD, todOn, REAL, LIST, RBL, LIFE, HAZE, SHAD, renderer, rbxPost, EXPO, post, scene, camera, sunRays, draw, OC, st, errors, mats, HERO_ID, heroTex, heroStat, isWoodMaterial, lifeShader, pbrTexCache, pbrLoader, pbrTex, pbrMaterial, matFor, texLum, partGeo, merge, lodOf, a0, lodMats, lodMat, models, vgrid, col, blocked, flatNear, walk, rotO, figFits, propFits, spot, railAt, bandAt, ptTri, meshDist, P, FL, TINT, FLAGC, flagOf, sailMats, sailMat, lanMat, poleMat, ropeMat, crateMat, barrelMat, clothCols, box, sagLine, poolTex, poolMat, flags, pools, gate, attach, dressShip, skin, cs0, cs1, cl0, cl1, shirt, pants, IDLE, r6, crewMats, r6p, ships, hero, crewOn, SEG, ropeMesh, ropeEnds, ropePts, _m, _q, _z, _s, ROPEK, placeRopes, E, placeShips, lamps, fill, ENV, envFor, FILL, lightNow, mergeLight, useLight, aim, setPitchYaw, W, nb, hL, hd, crewC, crewAll, deckYAt, nbSide, gapEdge, ropeNb, sideOf, ropeCam, hullSide, CANDS, IDEAL, townC, f1Cam, candCam, maskRT, white, black, maskWhite, subjectOf, maskShare, clearance, insideHull, headCheck, rc, deck3Check, candCache, candGate, best, refShip, refCam, refVis, focusFor, meshesOf} = await createFleet();
async function stage(i) {
  const s = S.shots[i]; let fog = s.fog; const t = s.t, cd = OLD && s.candOld ? s.candOld : !REAL && s.candRoblox ? s.candRoblox : s.cand;   // ?old = the SHIP-1c pick
  if (cd) { let k = cd[1] === 'best' ? await best(cd[0], t) : cd[1];
    if (REAL && cd[1] !== 'best' && cd[0] !== 'F1' && !s.ownerPick && !(await candGate(cd[0], k, t)).pass) { const from = k; k = await best(cd[0], t); s.repick = {from: from + 1, to: k + 1, why: 'the SHIP-2 pick fails the clearance gate on the new hulls'}; }   // SHIP-3: re-pick from the candidates only when a camera now fails
    s.picked = k + 1; if (cd[0] === 'F1' || cd[1] === 'best' || cd[0] === 'DECK2' || s.ownerPick) { const G = await candGate(cd[0], k, t); if (cd[0] === 'F1') fog = G.fog; s.gate = G; } s._k = k; }
  await useLight(s.light, fog); OC.setSwirl(s.swirl ? {at: [0, 0], radius: 260, t0: 0, ...s.swirl} : null); OC.state.t = t;
  for (let pass = 0; pass < 2; pass++) {   // two passes: the camera depends on the floating hull, the LOD on the camera
    if (cd) candCam(cd[0], s._k, camera.aspect); else if (s.pyaw) setPitchYaw(s.pyaw[0], s.pyaw[1], s.pyaw[2], s.fov); else if (s.ref) refCam(s);
    placeShips(t, s); }
  refVis(s); s.focus = focusFor(s);   // SHIP-3e: the reference shot hides everything but its ship; look5 DOF focus = the distance to the subject
  OC.update(t, camera); return t;
}
const size = (w, h) => { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
const FLT = S.flight, sm = x => x * x * (3 - 2 * x); let lifeCam = null;
function flightCam(n) { const f = n / Math.max(1, FLT.fps * FLT.seconds - 1), e = sm(f), a = FLT.from, b = FLT.to, L = (x, y) => x + (y - x) * e;
  return {p: [L(a.p[0], b.p[0]), L(a.p[1], b.p[1]), L(a.p[2], b.p[2])], pitch: L(a.pitch, b.pitch), yaw: L(a.yaw, b.yaw), t: FLT.t0 + n / FLT.fps}; }
const shot = () => renderer.domElement.toDataURL('image/png');
function tris() { return renderer.info.render.triangles; }
// as-built re-check: every placed figure fits again at its final spot (feet on a hit within .2, body clear of the geometry)
for (const sh of ships) for (const c of sh.crew) { const f = figFits(sh.md, c.x, c.z, c.fig.rotation.y); if (!f || Math.abs(f.y - c.y) > .2) gate.inside++; }
// deck gate (as built): every figure's feet within .2 of a deck hit, none inside geometry (figFits), every prop / rope end on a hit
gate.crew = {hero: hero.crew.length, neighbours: [ships[hero.i - 1], ships[hero.i + 1]].filter(Boolean).map(q => q.crew.length)}; gate.crewOk = hero.crew.length >= 15 && hero.crew.length <= 20 && gate.crew.neighbours.every(n => n >= 4 && n <= 8);
gate.verdict = gate.maxFootErr <= .2 && gate.inside === 0 && gate.propsUnattached === 0 && gate.ropeEnds.none === 0 && gate.figures > 0 && gate.crewOk ? 'PASS' : 'FAIL';
// ---- SHIP-3 CONTRAST GATE (owner, Volze): the world is realistic, the characters stay plastic Roblox. In the D5 frame the mean HSV saturation of the crew pixels must be higher than the ship pixels.
// Masks by id (crew white / ships white, everything else black = occluder), same technique as the clearance gate, at the frame's own size. SHIP-3e: measured only (no ship grade); the look5 crowd palette + plastic5 give the contrast.
const maskRTs = new Map();
function maskPixels(sub, w, h, withSea = false) { const key = w + 'x' + h; let rt = maskRTs.get(key); if (!rt) maskRTs.set(key, rt = new T.WebGLRenderTarget(w, h)); const saved = [], keep = new Set([ropeMesh, ...ships.map(q => q.group), ...(withSea ? [OC.mesh] : [])]), vis = [];
  for (const o of [...scene.children, ...camera.children]) if (!keep.has(o) && o !== camera) { vis.push([o, o.visible]); o.visible = false; }
  scene.traverse(o => { if (o.isSprite || o.isPoints) { vis.push([o, o.visible]); o.visible = false; } else if (o.isMesh) { saved.push([o, o.material]); o.material = sub.has(o) ? maskWhite : black; } });
  const bg = scene.background, fog = scene.fog, sh = renderer.shadowMap.enabled; scene.background = new T.Color(0); scene.fog = null; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera);
  const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.shadowMap.enabled = sh;
  for (const [o, m] of saved) o.material = m; for (const [o, v] of vis) o.visible = v; scene.background = bg; scene.fog = fog; return px; }

async function measureSat(i, w, h) {
  await autoExpo(i); size(w, h); await stage(i); renderer.info.reset(); draw(w, h, S.shots[i].size, S.shots[i].focus);
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d', {willReadFrequently: true}); x.drawImage(renderer.domElement, 0, 0); const img = x.getImageData(0, 0, w, h).data;
  const crewM = maskPixels(meshesOf(ships.flatMap(q => q.crew.map(c => c.fig))), w, h), shipM = maskPixels(meshesOf(ships.flatMap(q => [q.full, q.lod])), w, h), out = {};
  for (const [name, M] of [['crew', crewM], ['ship', shipM]]) { let n = 0, sum = 0, ls = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let r = 0; r < h; r++) for (let cx = 0; cx < w; cx++) { const f = (r * w + cx) * 4, m = ((h - 1 - r) * w + cx) * 4; if (M[m] < 128) continue; const R = img[f] / 255, G = img[f + 1] / 255, B = img[f + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B); if (mx < .04) continue; n++; sum += (mx - mn) / mx; ls += .299 * R + .587 * G + .114 * B; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (r < y0) y0 = r; if (r > y1) y1 = r; }
    out[name] = n ? +(sum / n).toFixed(4) : null; out[name + 'Px'] = n; out[name + 'Luma'] = n ? +(ls / n).toFixed(4) : null; out[name + 'Box'] = n ? [x0, y0, x1, y1] : null; }
  return out; }
// ---- SHIP-3b look metrics (same definitions as scripts/v2/lookmetrics.py: luma = mean gray, rms = std of gray, sat = mean HSV saturation) + auto exposure + the black-hull / sail-luma gates
function frameCanvas(w, h) { const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d', {willReadFrequently: true}); x.drawImage(renderer.domElement, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; }
function frameStats(w = 270, h = 480) { const d = frameCanvas(w, h), n = w * h; let l = 0, l2 = 0, sat = 0; for (let i = 0; i < d.length; i += 4) { const R = d[i] / 255, G = d[i + 1] / 255, B = d[i + 2] / 255, g = .299 * R + .587 * G + .114 * B, mx = Math.max(R, G, B), mn = Math.min(R, G, B); l += g; l2 += g * g; if (mx > 0) sat += (mx - mn) / mx; }
  const m = l / n; return {luma: +m.toFixed(4), rms: +Math.sqrt(Math.max(0, l2 / n - m * m)).toFixed(4), sat: +(sat / n).toFixed(4)}; }
// SHIP-3e: no auto exposure: one exposure (EXPO.v = look5 default) for every shot, nothing per shot
async function autoExpo() { EXPO.v = TOD?.exposure ?? LOOK5.exposure ?? 1; return null; }   // KRAKEN-1d: a ?tod preset brings its ONE exposure
// lit wood pixels (wood-material id mask, unoccluded): circular mean hue (deg), mean saturation, share with hue < 15 or > 340 (pink / red), pixel count; "lit" = max channel >= .12, saturation >= .06
function woodStats(w = 270, h = 480) { const d = frameCanvas(w, h), set = new Set(); for (const sh of ships) for (const g of [sh.full, sh.lod]) for (const q of g.children) if (q.userData.wood) set.add(q);
  const M = maskPixels(set, w, h); let n = 0, sx = 0, sy = 0, sat = 0, pink = 0, ls = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (M[((h - 1 - y) * w + x) * 4] < 128) continue; const f = (y * w + x) * 4, R = d[f] / 255, G = d[f + 1] / 255, B = d[f + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), dd = mx - mn; if (mx < .12 || dd / mx < .06) continue;
    let hu = mx === R ? ((G - B) / dd) % 6 : mx === G ? (B - R) / dd + 2 : (R - G) / dd + 4; hu = (hu * 60 + 360) % 360; n++; sx += Math.cos(hu * Math.PI / 180); sy += Math.sin(hu * Math.PI / 180); sat += dd / mx; ls += .299 * R + .587 * G + .114 * B; if (hu < 15 || hu > 340) pink++; }
  return n ? {hue: +((Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360).toFixed(1), sat: +(sat / n).toFixed(4), pink: +(pink / n).toFixed(4), px: n, luma: +(ls / n).toFixed(4)} : {hue: null, sat: null, pink: null, px: 0, luma: null}; }
// sea pixels only (id mask of the ocean mesh, ships / crew as occluders): mean HSV saturation + luma of the water; sky band above the horizon: luma std (land / buildings would show as structure)
function seaStats(w = 270, h = 480) { const d = frameCanvas(w, h), M = maskPixels(new Set([OC.mesh]), w, h, true); let n = 0, sat = 0, l = 0; const top = new Array(w).fill(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (M[((h - 1 - y) * w + x) * 4] < 128) continue; const f = (y * w + x) * 4, R = d[f] / 255, G = d[f + 1] / 255, B = d[f + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B); n++; sat += mx > 0 ? (mx - mn) / mx : 0; l += .299 * R + .587 * G + .114 * B; if (y < top[x]) top[x] = y; }
  const hz = top.filter(v => v < h).sort((a, b) => a - b), hy = hz.length ? hz[hz.length >> 1] : null; let sn = 0, s1 = 0, s2 = 0;
  // SHIP-3d: ship / mast / rigging / crew / rope pixels (id mask, dilated 2 px) are not sky: only the open sky band above the horizon is measured
  let SM = null; if (hy != null && hy > 12) { const set = meshesOf(ships.map(q => q.group)); ropeMesh && ropeMesh.traverse(o => o.isMesh && set.add(o)); SM = maskPixels(set, w, h); }
  const shipAt = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < w && yy >= 0 && yy < h && SM[((h - 1 - yy) * w + xx) * 4] >= 128) return true; } return false; };
  if (hy != null && hy > 12) for (let y = Math.max(0, hy - 30); y < hy - 3; y++) for (let x = 0; x < w; x++) { if (shipAt(x, y)) continue; const f = (y * w + x) * 4, g = (.299 * d[f] + .587 * d[f + 1] + .114 * d[f + 2]) / 255; sn++; s1 += g; s2 += g * g; }
  const mu = sn ? s1 / sn : 0; return {seaSat: n ? +(sat / n).toFixed(4) : null, seaLuma: n ? +(l / n).toFixed(4) : null, seaPx: n, horizonRow: hy, skyBandStd: sn ? +Math.sqrt(Math.max(0, s2 / sn - mu * mu)).toFixed(4) : null, skyHdrVisible: !!st.skyHdrVisible, skyBandPx: sn}; }
// ship pixels (id mask) of the frame just drawn: blocks of 15 px where >= 50 % of the pixels are ship and the mean luma < .03 = a black hull region; the ship mean luma
function shipDark(w = 270, h = 480) { const d = frameCanvas(w, h), M = maskPixels(meshesOf(ships.flatMap(q => [q.full, q.lod])), w, h), B = 15; let px = 0, ls = 0, blocks = 0, minBlock = 1;
  for (let by = 0; by + B <= h; by += B) for (let bx = 0; bx + B <= w; bx += B) { let n = 0, l = 0; for (let y = by; y < by + B; y++) for (let x = bx; x < bx + B; x++) { if (M[((h - 1 - y) * w + x) * 4] < 128) continue; const f = (y * w + x) * 4; n++; l += .299 * d[f] / 255 + .587 * d[f + 1] / 255 + .114 * d[f + 2] / 255; }
    px += n; ls += l; if (n >= B * B / 2) { const m = l / n; minBlock = Math.min(minBlock, m); if (m < .03) blocks++; } }
  return {blackBlocks: blocks, shipPx: px, shipLuma: px ? +(ls / px).toFixed(4) : null, minBlockLuma: +minBlock.toFixed(4)}; }
// mean luma of the sail pixels (life clip flicker gate)
function sailLuma(w = 270, h = 480) { const sails = new Set(); for (const sh of ships) for (const g of [sh.full, sh.lod]) for (const q of g.children) if (q.userData.sail) sails.add(q); const d = frameCanvas(w, h), M = maskPixels(sails, w, h); let n = 0, l = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (M[((h - 1 - y) * w + x) * 4] < 128) continue; const f = (y * w + x) * 4; n++; l += .299 * d[f] / 255 + .587 * d[f + 1] / 255 + .114 * d[f + 2] / 255; } return {px: n, luma: n ? +(l / n).toFixed(4) : null}; }
const ensure = async () => null, tuneGrade = null;   // SHIP-3e: kept as no-ops for scripts/v2/fleet.js (grade() / sat())
window.__fleet = {
  shots: S.shots,
  async grade() { return {auto: false, sat: 1, note: 'SHIP-3e: no ship grade'}; },
  async sat(i, w, h) { await ensure(); const r = await measureSat(i, w, h); return {...r, grade: 1, id: S.shots[i].id, pass: r.crew != null && r.ship != null && r.crew > r.ship}; },
  stats: {layout: S.layout ?? 'spiralPetal', ships: ships.length, ropes: FL.ropes.length, r0: FL.r0, b: FL.b, armSpacing: FL.armSpacing, turns: FL.turns, rArmEnd: FL.rArmEnd, rOuter: FL.rOuter, gaps: FL.gaps, overlaps: (FL.overlaps ?? []).length,
    models: FL.models.join(''), clashes: FL.clashes, spokes: FL.spokes, deckGate: gate, deckY: models.map(m => ({key: m.key, deckY: +m.deckY.toFixed(2), freeEstimate: +m.dims.free.toFixed(2)})),
    perModel: models.map(m => ({id: m.id, key: m.key, trisFull: m.trisFull, trisLod: m.trisLod, lodRatio: +(m.trisLod / m.trisFull).toFixed(3), materials: m.full.children.length, deck: +m.dims.L.toFixed(2), beam: +m.dims.B.toFixed(2), overallL: +m.dims.overallL.toFixed(2)})),
    rbx: RB ? {preset: 'rbxlook', life: !!RB.life, lanterns: !!RB.lanterns, heroTex: RB.heroTex ? heroStat : false, heroSets: Object.fromEntries(Object.entries(heroTex).map(([k, v]) => [k, v ? v.set + (v.map ? '' : ' (no albedo)') : 'missing'])), pools: pools.length, lamps: lamps.length, flags: flags.length} : null, real: REAL, shipsKind: REAL ? 'polyhaven' : OLD ? 'roblox-ship1c' : 'roblox', sail: models.map(m => ({key: m.key, how: m.sailHow, groups: [...m.sailGroups.keys()].length})), tintFlag: {tint: TINT.col.join(''), flag: FLAGC.col.join(''), tintClashes: TINT.clashes.length, flagClashes: FLAGC.clashes.length, tints: new Set(TINT.col).size, flags: new Set(FLAGC.col).size}, shadows: SHAD, old: OLD, droppedTris: merge.dropped ?? 0, oceanTris: OC.triangles(), fft: st.fft ? {n: st.fft.n} : null, fftFallback: st.fftFallback ?? null, skyFallback: st.skyFallback, errors},
  cands: Object.fromEntries(Object.entries(CANDS).map(([k, v]) => [k, v.length])),
  // one candidate: gate + picture (w × h)
  async candidate(kind, k, w, h, t = 6) { await ensure(); const g = await candGate(kind, k, t); { const di = S.shots.findIndex(q => q.id === 'DECK'); await autoExpo(di); }
    size(w, h); await useLight('dusk', g.fog ?? null); OC.setSwirl({at: [0, 0], radius: 260, t0: 0, strength: .2}); OC.state.t = t;
    for (let pass = 0; pass < 2; pass++) { candCam(kind, k, w / h); placeShips(t, kind === 'F1' ? {lanterns: 'high', hullRefl: false, cheapRefl: true} : {}); }
    OC.update(t, camera); renderer.info.reset(); draw(w, h); return {...g, png: shot()}; },
  async render(i, w, h) { await ensure(); await autoExpo(i); size(w, h); await stage(i); renderer.info.reset(); const t0 = performance.now(); draw(w, h, S.shots[i].size, S.shots[i].focus);
    renderer.getContext().readPixels(0, 0, 1, 1, renderer.getContext().RGBA, renderer.getContext().UNSIGNED_BYTE, new Uint8Array(4)); return {ms: performance.now() - t0, tris: tris(), calls: renderer.info.render.calls}; },
  async png(i, w, h) { await ensure(); const ex = await autoExpo(i); size(w, h); await stage(i); renderer.info.reset(); draw(w, h, S.shots[i].size, S.shots[i].focus);
    const near = ships.filter(s => s.full.visible).map(s => s.i), look = {...frameStats(), expo: EXPO.v, ...(REAL ? seaStats() : {}), ...(REAL ? shipDark() : {}), light: S.shots[i].light, wood: REAL ? woodStats() : null, env: ENV.info};
    return {look, png: shot(), tris: tris(), near, picked: S.shots[i].picked ?? null, gate: S.shots[i].gate ?? null, cam: {p: camera.position.toArray(), fwd: camera.getWorldDirection(new T.Vector3()).toArray(), fov: camera.fov}}; },
  flight: {fps: FLT.fps, frames: Math.round(FLT.seconds * FLT.fps), async png(n, w, h) { await ensure(); size(w, h); const c = flightCam(n); await useLight(FLT.light, FLT.fog); OC.setSwirl(FLT.swirl ? {at: [0, 0], radius: 260, t0: 0, ...FLT.swirl} : null); OC.state.t = c.t;
    setPitchYaw(c.p, c.pitch, c.yaw, FLT.fov); placeShips(c.t, FLT); OC.update(c.t, camera); renderer.info.reset(); const t0 = performance.now(); draw(w, h); const png = shot(); return {png, ms: performance.now() - t0, tris: tris()}; }},
  // SHIP-2 life clip: the H4 framing fixed in the world (the hulls roll under it), 4 s, 60 fps, a slow 4 % push-in
  life: {fps: 60, frames: 240, async png(n, w, h) { await ensure(); { const hi = S.shots.findIndex(q => q.id === 'HERO34'); await autoExpo(hi); } size(w, h); const t = 6 + n / 60; await useLight('dusk'); OC.setSwirl({at: [0, 0], radius: 260, t0: 0, strength: .2}); OC.state.t = t;
    if (!lifeCam) { for (let pass = 0; pass < 2; pass++) { candCam('HERO34', 3, w / h); placeShips(6, {shadows: true}); } candCam('HERO34', 3, w / h); lifeCam = {p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov}; }
    const e = sm(n / 239), fw = new T.Vector3(0, 0, -1).applyQuaternion(lifeCam.q); camera.position.copy(lifeCam.p).addScaledVector(fw, .04 * hd.overallL * e); camera.quaternion.copy(lifeCam.q); camera.fov = lifeCam.fov; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    placeShips(t, {shadows: true}); OC.update(t, camera); renderer.info.reset(); const t0 = performance.now(); { const hs = S.shots.find(q => q.id === 'HERO34'); draw(w, h, hs.size, camera.position.distanceTo(new T.Vector3(...W(hero, 0, hL.deckY, 0)))); } const png = shot(), ms = performance.now() - t0, sail = REAL && n % 2 === 0 ? sailLuma() : null, lk = n % 24 === 0 ? {...frameStats(), ...(REAL ? shipDark() : {}), ...(REAL ? seaStats() : {})} : null; return {png, ms, tris: tris(), sail, lk, expo: EXPO.v}; }},
  // floating as rendered: hull waterline vs the sea under the hull centre, every ship (fleet gate; the maths version runs in fleet-prep.js)
  float(t) { placeShips(t); return ships.map(s => ({i: s.i, model: s.model, y: s.pose.y, sea: st.heightAt(s.at[0], s.at[1], t), pitch: s.pose.pitch, roll: s.pose.roll})); },
  OC, scene, ships, ready: !QS.has('kraken') && !QS.has('sea2'), tod: () => TOD && {name: TOD.name, slot: TOD.slot, exposure: TOD.exposure, ...(ENV.tod ?? {}), hdrSun: st.hdrSun ?? null},
};
// KRAKEN-1b (opt-in `?kraken`): the tentacle kit (parts/kraken.js) in this scene, on this look5 path (the same HDRI env, sun, exposure, post); engine/fixtures/fleet/kraken.js
if (QS.has('kraken')) { const {mountKraken} = await import('./kraken.js');
  window.__fleet.kraken = await mountKraken({T, scene, camera, OC, st, ships, hero, nb, hL, hd, W, candCam, placeShips, useLight, draw, size, shot, frameStats, meshDist, insideHull, renderer, base, SHAD, EXPO, ENV}); window.__fleet.ready = true; }
// SEA-2 (opt-in `?sea2`): UNDERWATER (parts/underwater.js) + WHIRLPOOL (parts/whirlpool.js, the ocean funnel + swirl preset) review shots for picture lock F10 / F11
if (QS.has('sea2')) { const {mountSea2} = await import('./sea2.js');
  window.__fleet.sea2 = await mountSea2({T, scene, camera, OC, st, ships, hero, nb, hL, hd, W, placeShips, useLight, draw, size, shot, frameStats, renderer, base, SHAD, EXPO, ENV, fleetP: P, ropeEnds, ropeHook: f => { ROPEK.fn = f; }, meshDist, insideHull, candCam}); window.__fleet.ready = true; }
