// scripts/v2/framecheck5.js — S2 CAMERA framecheck for the golden fixture (engine/fixtures/golden): `npm run v2:framecheck -- --golden [--out review/golden/framecheck.json]`
// The format-8 lowWide gates (lens 0.60–0.75 × height, 5–8 studs, pitch ±10°, 28–35 mm, subject 45–65 %, face upper third, headroom,
// second element, never within 4 studs of a face) are RETIRED (owner D2, 2026-12-03): reported as WARN only. FAIL (exit 1) on:
//   palette   every still and every dwell frame of the G5 flight inside its palette bands (engine/camtpl.js paletteJudge)
//   faceCut   the hero's head box partly outside the frame (transitions — whip / lift — are declared and exempt)
//   blob      an untextured / single-colour area > 15 % of the frame (framecheck.js blobShare; open sky has its own palette band; transitions exempt: motion blur)
//   occlusion (fgleak) any face point hidden by nearer geometry, or > 1 of 3 torso points hidden (outside transitions)
//   heroVisible (R2c) the hero is IN every golden picture: ≥ 85 % of his pixels survive the depth test against the world + crowd, and he covers ≥ 0.2 % of the frame (stills + G5 dwell frames); the sweater renders periwinkle (ΔE2000 ≤ 6 vs #8F98BA) on every still where his torso is ≥ 12 px wide and the camera is under 40° down
//   hold      no dead ending: the camera moves ≥ 2 % of its distance to the hero in every 0.5 s window, to the last frame
//   stability camera-nudge flicker (v2:stability metric, 4 mm, ≤ 0.30 %) on the stills and one dwell frame per palette segment, 540 × 960
//   joints    the R6 joint gate (v2:joints jointsReport) + every crowd member assembled (crowd5 memberJoints gap ≤ 0.02 studs, tilt ≤ 0.5°)
import {writeFileSync, mkdirSync} from 'node:fs';
import path from 'node:path';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {blobShare, faceCut} from './blob5.js';
import {flickerCount} from './flicker.js';
import {jointsReport} from './joints.js';
import {memberJoints} from '../../engine/crowd5.js';
import {frameJudge} from '../../engine/flight.js';
import {deltaE2000} from '../../avatar-style/deltae.js';

import {readFileSync as _rf} from 'node:fs';
export const SWEATER = (() => { try { return JSON.parse(_rf('cast/hero.json', 'utf8')).HERO.targets?.sweater; } catch { return null; } })() ?? '#8F98BA', SWEATER_DE = 6;   // D16: the hero cast carries the rendered colour its sweater must hit (default: the old periwinkle)
export const S2 = {heroVis: .85, heroMin: .002, hold: {window: .5, min: .02}, stability: .30, occBody: 1, blobEvery: 6, occEvery: 4, jointGap: .02, tilt: .5};
const boxOf = h => h && {x0: h.x0, x1: h.x1, y0: h.y0, y1: h.y1};
// hold windows over per-frame camera positions + distances: the least travel in any `window` s, as a share of the distance
export function holdJudge(frames, fps, W = S2.hold) {
  const n = Math.round(W.window * fps); let worst = {share: Infinity, t: 0};
  for (let i = 0; i + n < frames.length; i++) { const a = frames[i], b = frames[i + n], d = Math.hypot(b.position[0] - a.position[0], b.position[1] - a.position[1], b.position[2] - a.position[2]), s = d / Math.max(1e-6, a.dist);
    if (s < worst.share) worst = {share: s, t: a.t}; }
  return {min: +worst.share.toFixed(4), at: worst.t, ok: worst.share >= W.min - 1e-9};
}
const downsample = (rgba, w, h, k) => { const W = w / k, H = h / k, out = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { let s = 0; for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) s += rgba[4 * ((y * k + dy) * w + x * k + dx) + c]; out[4 * (y * W + x) + c] = s / (k * k); } return out; };

export async function goldenCheck({out = 'review/golden/framecheck.json', quick = false} = {}) {
  let members = []; const server = await startServer(), browser = await launch(), R = {stills: [], flight: {frames: [], blob: [], occ: [], stab: []}, warn: [], fail: []};
  try {
    const page = await browser.newPage({viewport: {width: 360, height: 640}}), errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(`${server.url}/engine/fixtures/golden/index.html?aa=1`); await page.waitForFunction(() => window.__golden || null, null, {timeout: 1800000});
    const info = await page.evaluate(() => ({shots: window.__golden.shots.map(s => ({id: s.id, palette: s.palette ?? null})), members: window.__golden.members(), flight: !!window.__golden.flight, heroH: window.__golden.stats.hero.height})); members = info.members;
    const getRgba = async (expr, args) => Uint8ClampedArray.from(Buffer.from(await page.evaluate(([e, a]) => { const r = new Function('G', 'a', `return ${e}`)(window.__golden, a); const px = r.rgba ?? r; let s = ''; for (let i = 0; i < px.length; i += 32768) s += String.fromCharCode(...px.subarray(i, i + 32768)); return btoa(s); }, [expr, args]), 'base64'));
    const getMask = async (expr, args) => Uint8Array.from(Buffer.from(await page.evaluate(([e, a]) => { const r = new Function('G', 'a', `return ${e}`)(window.__golden, a); let s = ''; for (let i = 0; i < r.length; i += 32768) s += String.fromCharCode(...r.subarray(i, i + 32768)); return btoa(s); }, [expr, args]), 'base64'));
    R.surface = await page.evaluate(() => window.__golden.surface()); console.log(`${surfaceJudge(R.surface).length ? 'FAIL' : 'PASS'} character surface: ${R.surface.materials} actor materials on ${R.surface.meshes} meshes, ${R.surface.bad.length} off-spec${surfaceJudge(R.surface).length ? ' → ' + surfaceJudge(R.surface).join('; ') : ' (solid colour, roughness .55–.60, metalness 0, specular ≤ .3, no clearcoat, no map other than the face decal)'}`);
    const stab = async expr => { const r = await page.evaluate(e => { const p = new Function('G', `return ${e}`)(window.__golden); const f = x => { let s = ''; for (let i = 0; i < x.length; i += 32768) s += String.fromCharCode(...x.subarray(i, i + 32768)); return btoa(s); }; return {a: f(p.a), b: f(p.b)}; }, expr);
      const a = Buffer.from(r.a, 'base64'), b = Buffer.from(r.b, 'base64'), c = flickerCount(a, b, 540, 960); return +c.gate.toFixed(3); };
    // ---- stills ----
    for (let i = 0; i < info.shots.length; i++) { const s = info.shots[i]; if (!s.palette) continue;
      const p = await page.evaluate(i => window.__golden.palette(i), i), m = p.measure, row = {id: s.id, kind: p.kind, position: p.position, target: p.target, fov: p.fov, dof: p.dof, measure: {face: m.face, eyeY: m.eyeY, faceX: m.faceX, turn: m.turn, layers: m.layers, pitch: m.pitch, sky: m.sky, anchorY: m.anchorY, crowdInFrame: m.crowdInFrame, body: boxOf(m.body)}, fails: [...p.fails]};
      if (faceCut(boxOf(m.head))) row.fails.push('faceCut: the face is cut by a frame edge');
      const rgba = await getRgba('G.still.rgba(a, 540, 960)', i), mask = await getMask('G.still.mask(a, 270, 480)', i), b = blobShare(downsample(rgba, 540, 960, 2), 270, 480, undefined, mask); b.actor = +(mask.reduce((x, v) => x + v, 0) / mask.length).toFixed(3); row.blob = b; if (!b.ok) row.fails.push(`blob: an untextured / single-colour area covers ${(b.share * 100).toFixed(1)} % (≤ 15 %)`);
      const o = await page.evaluate(i => window.__golden.still.occlusion(i), i); row.occlusion = o; if (o.face > 0 || o.body > S2.occBody) row.fails.push(`occlusion: ${o.face}/${o.faceN} face points, ${o.body}/${o.bodyN} torso points hidden (by ${o.by.join(', ')})`);
      const hv = await page.evaluate(i => window.__golden.still.hero(i, 540, 960), i); row.hero = {ratio: hv.ratio, frac: hv.frac, sweater: hv.sweater?.hex ?? null, widthPx: hv.sweater?.widthPx ?? 0}; if (hv.ratio < S2.heroVis || hv.frac < S2.heroMin) row.fails.push(`heroVisible: ${(hv.ratio * 100).toFixed(0)} % of the hero's pixels visible (≥ ${S2.heroVis * 100} %), ${(hv.frac * 100).toFixed(2)} % of the frame (≥ ${S2.heroMin * 100} %)`);
      if (hv.sweater?.hex && hv.sweater.widthPx >= 12 && hv.pitch > -40) { row.hero.deltaE = +deltaE2000(hv.sweater.hex, SWEATER).toFixed(2); if (row.hero.deltaE > SWEATER_DE) row.fails.push(`sweater colour: renders ${hv.sweater.hex}, ΔE ${row.hero.deltaE} vs ${SWEATER} (≤ ${SWEATER_DE})`); }
      row.stability = await stab(`G.still.nudge(${i}, 540, 960)`); if (row.stability > S2.stability) row.fails.push(`stability: ${row.stability} % flicker (≤ ${S2.stability})`);
      const cam = {position: p.position, target: p.target, fov: p.fov};
      row.lowWide = lowWideWarn(cam, m, info.heroH); R.stills.push(row); console.log(`${row.fails.length ? 'FAIL' : 'PASS'} still ${s.id} ${p.kind}: ${JSON.stringify(row.measure)} blob ${(b.share * 100).toFixed(1)} % stability ${row.stability} %${row.fails.length ? '\n     ' + row.fails.join('; ') : ''}${row.lowWide.length ? '\n     WARN (retired lowWide) ' + row.lowWide.join('; ') : ''}`); }
    // ---- G5 flight ----
    if (info.flight) {
      const F = await page.evaluate(() => ({fps: window.__golden.flight.fps, frames: window.__golden.flight.frames, segs: window.__golden.flight.segs}));
      const fr = await page.evaluate(N => Array.from({length: N}, (_, n) => window.__golden.flight.measure(n)), F.frames); R.flight.frames = fr.map(f => ({n: f.n, t: f.t, seg: f.seg, kind: f.kind, transition: f.transition, dist: +f.dist.toFixed(3), position: f.position.map(v => +v.toFixed(3)), head: boxOf(f.head), fails: f.fails}));
      const pal = fr.filter(f => !f.transition && f.fails.length), cut = fr.filter(f => !f.transition && faceCut(boxOf(f.head)));
      R.flight.palette = {frames: fr.filter(f => !f.transition).length, fail: pal.length, first: pal[0] ? {n: pal[0].n, seg: pal[0].seg, fails: pal[0].fails} : null};
      R.flight.faceCut = {frames: fr.filter(f => !f.transition).length, fail: cut.length, first: cut[0]?.n ?? null, exempt: fr.filter(f => f.transition).length};
      R.flight.hold = holdJudge(fr, F.fps);
      for (let n = 0; n < F.frames; n += quick ? 30 : S2.blobEvery) { if (fr[n].transition) continue; const b = blobShare(await getRgba('G.flight.rgba(a, 270, 480)', n), 270, 480, undefined, await getMask('G.flight.mask(a, 270, 480)', n)); R.flight.blob.push({n, seg: fr[n].seg, share: b.share, sky: b.sky, ok: b.ok}); }
      for (let n = 0; n < F.frames; n += quick ? 30 : S2.occEvery) { if (fr[n].transition) continue; const o = await page.evaluate(n => window.__golden.flight.occlusion(n), n); R.flight.occ.push({n, seg: fr[n].seg, ...o, ok: o.face === 0 && o.body <= S2.occBody}); }
      R.flight.heroVis = []; for (let n = 0; n < F.frames; n += quick ? 30 : S2.occEvery * 3) { if (fr[n].transition) continue; const hv = await page.evaluate(n => window.__golden.flight.hero(n, 270, 480), n); R.flight.heroVis.push({n, seg: fr[n].seg, ratio: hv.ratio, frac: hv.frac, ok: hv.ratio >= S2.heroVis && hv.frac >= S2.heroMin}); }
      for (const g of F.segs.filter(g => g.palette)) { const n = Math.round((g.t[0] + g.t[1]) / 2 * F.fps); R.flight.stab.push({n, seg: g.id, pct: await stab(`G.flight.nudge(${n}, 540, 960)`)}); }
      const fb = R.flight.blob.filter(b => !b.ok), fo = R.flight.occ.filter(o => !o.ok), fs = R.flight.stab.filter(s => s.pct > S2.stability);
      console.log(`${pal.length ? 'FAIL' : 'PASS'} flight palette: ${R.flight.palette.frames - pal.length}/${R.flight.palette.frames} dwell frames inside their bands${pal.length ? ` (first ${pal[0].n} ${pal[0].seg}: ${pal[0].fails.join('; ')})` : ''}`);
      console.log(`${cut.length ? 'FAIL' : 'PASS'} flight faceCut: ${cut.length} frames with the face cut by an edge (${R.flight.faceCut.exempt} transition frames exempt)`);
      console.log(`${R.flight.hold.ok ? 'PASS' : 'FAIL'} flight hold: least travel in any 0.5 s ${(R.flight.hold.min * 100).toFixed(1)} % of the distance at ${R.flight.hold.at} s (≥ 2 %)`);
      console.log(`${fb.length ? 'FAIL' : 'PASS'} flight blob: worst ${(Math.max(...R.flight.blob.map(b => b.share)) * 100).toFixed(1)} % over ${R.flight.blob.length} frames (≤ 15 %)`);
      console.log(`${fo.length ? 'FAIL' : 'PASS'} flight occlusion: ${fo.length}/${R.flight.occ.length} frames with the face hidden or > 1 torso point hidden`);
      const fh = R.flight.heroVis.filter(x => !x.ok); console.log(`${fh.length ? 'FAIL' : 'PASS'} flight heroVisible: ${R.flight.heroVis.length - fh.length}/${R.flight.heroVis.length} dwell frames with ≥ ${S2.heroVis * 100} % of the hero visible (least ${(Math.min(...R.flight.heroVis.map(x => x.ratio)) * 100).toFixed(0)} %)`);
      console.log(`${fs.length ? 'FAIL' : 'PASS'} flight stability: ${R.flight.stab.map(s => `${s.seg} ${s.pct} %`).join(', ')} (≤ ${S2.stability} %)`);
      for (const [k, bad] of [['palette', pal.length], ['faceCut', cut.length], ['hold', !R.flight.hold.ok], ['blob', fb.length], ['occlusion', fo.length], ['heroVisible', fh.length], ['stability', fs.length]]) if (bad) R.fail.push('flight ' + k);
    }
    if (errs.length) R.errors = errs.slice(0, 5);
  } finally { await browser.close(); await server.close(); }
  // ---- joints ----
  const J = jointsReport(); R.joints = {r6: {pass: J.pass, maxGap: J.maxGap, maxPen: J.maxPen}, crowd: crowdJoints(members)};
  for (const s of R.stills) if (s.fails.length) R.fail.push(s.id);
  if (surfaceJudge(R.surface).length) R.fail.push('character surface');
  if (!J.pass) R.fail.push('joints r6'); if (!R.joints.crowd.ok) R.fail.push('joints crowd');
  console.log(`${J.pass ? 'PASS' : 'FAIL'} joints: R6 gate gap ${J.maxGap} pen ${J.maxPen}; ${R.joints.crowd.ok ? 'PASS' : 'FAIL'} crowd ${R.joints.crowd.n} members gap ${R.joints.crowd.maxGap} tilt ${R.joints.crowd.maxTilt}°`);
  R.warn = R.stills.filter(s => s.lowWide.length).map(s => `${s.id}: ${s.lowWide.length} retired lowWide targets`);
  R.result = R.fail.length ? 'FAIL' : 'PASS';
  if (out) { mkdirSync(path.dirname(out), {recursive: true}); writeFileSync(out, JSON.stringify(R, null, 1)); }
  console.log(JSON.stringify({stills: R.stills.length, flightFrames: R.flight.frames.length, fail: R.fail.length, warn: R.warn.length, result: R.result}));
  return R;
}
// S2b FAIL "character surface": the audit (golden.js surfaceAudit) lists actor materials with any map besides the face decal, vertex colours, or an off-spec material
export const surfaceJudge = a => !a ? ['character surface not audited'] : a.bad.map(b => `${b.mesh} / ${b.material}: ${b.fails.join(', ')}`);
export function crowdJoints(members) { let gap = 0, tilt = 0; for (const m of members) { const j = memberJoints(m); gap = Math.max(gap, j.gap); tilt = Math.max(tilt, j.tilt); } return {n: members.length, maxGap: +gap.toFixed(4), maxTilt: +tilt.toFixed(3), ok: gap <= S2.jointGap && tilt <= S2.tilt}; }
// the retired format-8 lowWide targets for one camera on the hero (WARN only, owner D2)
export function lowWideWarn(cam, m, H) {
  if (!m.body) return [];
  return frameJudge({dist: m.subjectDepth ?? 0, pitch: m.pitch, h: m.body.y1 - m.body.y0, faceY: m.eyeY, headroom: m.body.y0, fov: cam.fov});
}
