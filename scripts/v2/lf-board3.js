// scripts/v2/lf-board3.js — BOARD v3 builder (THE LAST FLOOR): layout2.json + stories/last-floor/board/shots3.js (the DP's per-setup changes from INTENT-v3.md)
// -> stories/last-floor/board/layout3.json (v2 + v3, hooks: false, cutGate, captionStyle pop-shorts-v7, 45 setups, same VO + beat words).
// Per setup: the marks are resolved (bark-relative marks from world.json: barkAt + standoff), the acts planned on the locked R2c registry when the TSE clip cache is
// there (farm; stand-ins locally, logged), and every CUT's first / last frame boxes projected from that cut's own camera (move + punch + tilt) and the plan's marks
// at that frame (climbers on the bark: radial, as the page places them) -> shot expect / expectEnd (base cut) and beat expect / expectEnd. Then movegate actsGate
// on every planned actor -> review/last-floor/clay-<ver>-movegate.{txt,json}. A per-cut framing report (subject box, face in the Shorts UI zone) is printed.
//   node scripts/v2/lf-board3.js [--ver v3] [--only 4,9] [--quiet]
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {layoutSpecLF, camAt, boxCorners, projectBox, projectPoint, camBasis, barkAt, CLIMB_OFF} from '../../engine/lflayout.js';
import * as K from '../../engine/acts.js';
import {loadRbx, moveGate, actsGate} from './movegate.js';
import {SHOTS3} from '../../stories/last-floor/board/shots3.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const VER = arg('--ver', 'v3'), ONLY = arg('--only', null)?.split(',').map(Number), QUIET = process.argv.includes('--quiet');
const DIR = 'stories/last-floor/board', L2 = JSON.parse(readFileSync(`${DIR}/layout2.json`, 'utf8')), WORLD = JSON.parse(readFileSync(`${DIR}/world.json`, 'utf8'));
const cues = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8')), RB = loadRbx(), REG = RB.found ? RB.reg : null, D = Math.PI / 180;
const clone = o => JSON.parse(JSON.stringify(o)), r3 = v => +(+v).toFixed(3), azOf = p => Math.atan2(p[0], p[2]) / D;
const stalkOf = sc => WORLD.scenes[sc]?.stalk, barkR = (sc, y, az) => barkAt(stalkOf(sc), y, az);
// bark-relative mark {bark: d (studs off the bark at chest height), tan (studs along the circle), y} at azimuth az
function markOf(sc, m, az) { if (Array.isArray(m)) return m; const y = m.y ?? 0, r0 = barkR(sc, y + 2.5, az) + (m.bark ?? 1.2), a = az + (m.tan ?? 0) / r0 / D;
  const r = barkR(sc, y + 2.5, a) + (m.bark ?? 1.2); return [r3(Math.sin(a * D) * r), y, r3(Math.cos(a * D) * r)]; }
// camera relative to a subject mark: rel / look = [out, tan, up] in the subject's (radial out, tangent, up) frame
function camRel(c, p) { if (!c?.rel) return c; const az = azOf(p), o = [Math.sin(az * D), Math.cos(az * D)], t = [Math.cos(az * D), -Math.sin(az * D)];
  const at = q => [r3(p[0] + o[0] * q[0] + t[0] * q[1]), r3(p[1] + q[2]), r3(p[2] + o[1] * q[0] + t[1] * q[1])]; return {pos: at(c.rel), look: at(c.look), vfov: c.vfov, roll: c.roll ?? 0}; }

const out = clone(L2); delete out.expectFix;
Object.assign(out, {version: 'board v3 (2026-12-19, set in-engine by the DP session from INTENT-v3.md; cameras from layout2 / the clay frames that passed)', v3: true, hooks: false, cutGate: true,
  captionStyle: 'pop-shorts-v7', hideNear: 6, acts: 'docs/MOTION.md (cast act: [...], shot light); engine/acts.js; built by scripts/v2/lf-board3.js from layout2.json + shots3.js'});
const CHANGED = {};
for (const S of out.shots) { const V = SHOTS3[S.shot] ?? {}; if (V.changed) CHANGED[S.shot] = V.changed;
  if (V.scene) S.scene = V.scene; if (V.move) S.move = V.move; if (V.light) S.light = V.light; if (V.props) S.props = V.props; if (V.hideNear != null) S.hideNear = V.hideNear; if (V.tilt) S.tilt = V.tilt;
  delete S.expect; delete S.cuts; S.beats = (V.beats ?? (S.beats ?? []).filter(b => b.camera || b.punch != null).map(b => { const c = {...b}; delete c.cast; return c; }));
  if (V.cast) S.cast = clone(V.cast).concat(V.keepTown ? S.cast.filter(c => c.who === 'town') : []);
  const az0 = V.az ?? (S.cast[0] ? azOf(S.cast[0].pos) : 180);
  for (const c of S.cast) { const P = V.castPatch?.[c.who]; if (P) Object.assign(c, clone(P)); if (V.acts?.[c.who]) c.act = clone(V.acts[c.who]);
    if (!Array.isArray(c.pos)) c.pos = markOf(S.scene, c.pos, az0); }
  // climbers 26 / 39: new13, mom, dad take the first three bark marks (up / down, staggered on the shot's words); the rest stay dressed extras on the bark
  if (V.climbers) { const who = ['new13', 'mom', 'dad'], ws = V.climbers === 'up' ? ['on', 'big', 'everyone'] : ['the', 'whole', 'town'], dy = V.climbers === 'up' ? 3 : -3; let k = 0;
    for (const c of S.cast) if (c.who === 'town' && k < 3) { Object.assign(c, {who: who[k], face: V.climbers === 'up' ? 'smile' : 'determined', act: [{t: 'climb', dy, word: ws[k]}]}); k++; } }
  if (V.handshake) { const H = K.handshakeMarks([0, 1.3, -160], 90, {cheat: 20}); S.camera = {pos: [.4, 5.2, -174.5], look: [-.4, 3.9, -159.6], vfov: 44, roll: 0};
    const start = [r3(H.B.pos[0] + 1.5), 1.3, r3(H.B.pos[2] + .2)];
    S.cast = [{who: 'hero', pos: start, yaw: 270, scale: 1, pose: 'stand', face: 'calm', act: [{t: 'walk', to: H.B.pos.map(r3), word: 'held'}, {t: 'turn', yaw: r3(H.B.yaw), lookAt: 'crest', word: 'out'}, {t: 'gesture', clip: 'reach', word: 'hand'}, {t: 'face', face: 'smile', word: 'first'}, {t: 'gesture', clip: 'handshake', with: 'crest', word: 'took'}]},
      {who: 'crest', pos: H.A.pos.map(r3), yaw: 145, scale: 1, pose: 'stand', face: 'sad', act: [{t: 'turn', yaw: r3(H.A.yaw), lookAt: 'hero', word: 'hand'}, {t: 'gesture', clip: 'look-down', word: 'first', dur: 1.1}, {t: 'face', face: 'smile', word: 'took'}]}];
    S.beats = [{word: 'first', punch: .15}, {word: 'took', punch: .12}]; }
  // walk targets given bark-relative
  for (const c of S.cast) for (const a of c.act ?? []) if (a.to && !Array.isArray(a.to)) a.to = markOf(S.scene, a.to, azOf(c.pos));
  const subj = S.cast.find(c => c.who !== 'town') ?? S.cast[0];
  if (V.camera) S.camera = camRel(V.camera, subj?.pos); for (const b of S.beats) if (b.camera?.rel) b.camera = camRel(b.camera, subj?.pos);
  for (const b of S.beats) if (b.camera && b.camera.vfov != null && b.camera.fov == null) { b.camera.fov = b.camera.vfov; delete b.camera.vfov; }
  for (const c of S.cast) { if (c.yaw === 'bark') c.yaw = r3(((azOf(c.pos) + 180) % 360 + 360) % 360); else if (c.yaw === 'cam') c.yaw = r3(K.yawTo(c.pos, S.camera.pos)); else if (c.yaw === 'out') c.yaw = r3(azOf(c.pos));
    for (const a of c.act ?? []) if (a.t === 'turn') { if (a.yaw === 'cam') a.yaw = r3(K.yawTo(c.pos, S.camera.pos)); else if (a.yaw === 'out') a.yaw = r3(azOf(c.pos)); } }
  if (V.note) S.note = V.note; S.note3 = V.changed ?? 'as INTENT-v3'; }

// ---- plan + per-cut boxes ----
const {spec, errors, soft} = layoutSpecLF(out, cues, {slug: 'last-floor', hideNear: 6, townFaces: true}); if (errors.length) { console.error('spec errors:', errors); process.exitCode = 1; }
const fps = spec.fps ?? 30, GATES = [], REPORT = [], PROBLEMS = [];
const clip01 = b => { if (!b) return null; const x0 = Math.max(0, b[0]), y0 = Math.max(0, b[1]), x1 = Math.min(1, b[0] + b[2]), y1 = Math.min(1, b[1] + b[3]); return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null; };
for (const S of out.shots) { if (ONLY && !ONLY.includes(S.shot)) continue;
  const cuts = spec.shots.filter(z => z.lay.n === S.shot), z0 = cuts[0]?.lay; if (!z0) continue; const words = (z0.words ?? []).map(w => ({n: w.n, t: w.t - z0.shotT0})), dur = z0.shotDur;
  const acting = S.cast.filter(c => c.who !== 'giant' && (c.who !== 'town' || c.act?.length)).map(c => ({...c, who: c.who === 'town' ? 'new13' : c.who}));
  const R = K.planCast(acting, {words, dur, seed: S.shot, reg: REG}); for (const e of R.errors) { PROBLEMS.push(`${S.shot}: ACTS ${e}`); process.exitCode = 1; }
  const AG = actsGate(R.plans, {dur, reg: REG ?? undefined, label: `${S.shot}`}); GATES.push(AG); if (!AG.pass) PROBLEMS.push(`${S.shot}: movegate ${AG.fails.join('; ')}`);
  const sc = S.scene, statics = S.cast.filter(c => c.who === 'town' && !c.act?.length), oneTown = statics.length === 1 && !acting.some(c => c.who === 'new13') && [6, 7].includes(S.shot);
  const markAt = (P, t) => { let pos = K.posAt(P, t), yaw = K.yawAt(P, t); if (P.climber || P.moves.some(m => m.kind === 'climb' && t >= m.t0)) { const az = azOf(pos), r = barkR(sc, pos[1] + 2.5, az) + CLIMB_OFF; pos = [Math.sin(az * D) * r, pos[1], Math.cos(az * D) * r]; yaw = az + 180; } return {pos, yaw}; };
  const giantHead = sc === 'LF' && (S.giant || z0.giant) ? WORLD.scenes.LF.giant?.poses?.[S.giant === 'wave' ? 'wave' : 'hug']?.head : null;
  for (const z of cuts) { const L = z.lay, t0 = z.at - L.shotT0, nx = spec.shots[spec.shots.indexOf(z) + 1], t1 = (nx ? nx.at : spec.end) - 1 / fps - L.shotT0;
    const camF = tt => { const P = camAt(L.cam, L.move, Math.min(1, Math.max(0, tt / L.shotDur)), {fovK: L.fovK, tiltTo: L.tilt?.to ?? null, uLand: L.tilt?.uLand ?? 1}); return {...P, basis: camBasis(P)}; };
    const boxes = tt => { const cam = camF(tt), E = [];
      const body = (id, m, k = 1) => { const raw = projectBox(cam, boxCorners({c: [m.pos[0], m.pos[1] + 2.625 * k, m.pos[2]], s: [2 * k, 5.25 * k, 1 * k], yaw: m.yaw}))?.box, b = clip01(raw);
        if (!b || !raw) return; const inFrac = (b[2] * b[3]) / (raw[2] * raw[3]); if (inFrac < .3 || b[3] < .04) return; E.push({id, box: b.map(r3), minVisible: S.minVis?.[id] ?? .6, face: K.headBox(q => projectPoint(cam, q), m.pos, k)}); };
      for (const P of Object.values(R.plans)) { const cr = S.cast.find(c => (c.who === 'town' ? 'new13' : c.who) === P.who)?.pose === 'crouch'; body(P.who, markAt(P, tt), P.k * (cr ? .76 : 1)); }
      if (oneTown) body('town', {pos: statics[0].pos, yaw: statics[0].yaw});
      if (giantHead) { const raw = projectBox(cam, boxCorners(giantHead))?.box, b = clip01(raw); if (b && raw && (b[2] * b[3]) / (raw[2] * raw[3]) > .5) E.push({id: 'giant.head', box: b.map(r3), minVisible: .5}); }
      return E; };
    const A = boxes(t0), B = boxes(t1), strip = E => E.map(({face, ...e}) => e);
    const FX = L2.expectFix?.[z.id]; if (FX) for (const [id, b] of Object.entries(FX)) { A.push({id, box: b, minVisible: .6}); B.push({id, box: b, minVisible: .6}); }   // 5: the engine's own box (clay v2d), camera unchanged
    const tgt = L.beat ? S.beats[L.beat - 1] : S; tgt.expect = strip(A); tgt.expectEnd = strip(B);
    const ui = E => E.filter(e => e.face && (e.face[1] + e.face[3] / 2 > .8 || e.face[0] + e.face[2] / 2 > .85)).map(e => e.id);
    REPORT.push(`${z.id} ${L.word ?? ''} ${(t1 - t0 + 1 / fps).toFixed(2)}s | first ${A.map(e => `${e.id} [${e.box.map(v => v.toFixed(2))}]`).join(' ') || '-'} | last ${B.map(e => `${e.id} [${e.box.map(v => v.toFixed(2))}]`).join(' ') || '-'}${ui(A).length || ui(B).length ? ' | FACE IN UI ZONE ' + [...new Set([...ui(A), ...ui(B)])].join(',') : ''}`); }
  if (R.soft.length && !QUIET) REPORT.push(`   soft ${S.shot}: ${R.soft.join('; ')}`); }
writeFileSync(`${DIR}/layout3.json`, JSON.stringify(out, null, 1) + '\n');
const MG = moveGate(), MD = 'review/last-floor'; mkdirSync(MD, {recursive: true});
const mgLine = `${MG.pass ? 'PASS' : 'FAIL'} move gate (library): clips ${Object.keys(MG.clips).length}; slide ${Object.entries(MG.slide).map(([k, o]) => `${k} ${o.maxCm} cm`).join(', ')}${MG.fails.length ? ' | ' + MG.fails.join('; ') : ''}`;
const agLines = GATES.map(g => `${g.pass ? 'PASS' : 'FAIL'} shot ${g.label}: ${Object.entries(g.actors).map(([w, o]) => `${w} [${o.clips.join(',')}] gap ${o.gap} pen ${o.pen}${o.slideFrames ? ` slide ${o.slideCm} cm` : ''}${o.stance != null ? ` climb hand ${o.hand} foot ${o.foot}` : ''}`).join(' · ') || 'no actor'}${g.handshake ? ' | handshake ' + g.handshake.map(h => `${h.a}-${h.b} ${h.hands.join('..')} stud`).join(', ') : ''}${g.fails.length ? ' | ' + g.fails.join('; ') : ''}`);
writeFileSync(`${MD}/clay-${VER}-movegate.txt`, [mgLine, ...agLines, RB.found ? 'clips: the TSE r6.json cache (locked R2c registry)' : 'NO CLIP CACHE: stand-ins planned (local; the farm run uses the real clips)'].join('\n') + '\n');
writeFileSync(`${MD}/clay-${VER}-movegate.json`, JSON.stringify({library: MG, shots: GATES}, null, 1));
writeFileSync(`${DIR}/layout3-changes.json`, JSON.stringify(CHANGED, null, 1) + '\n');
console.log(REPORT.join('\n')); console.log(mgLine); console.log(`movegate: ${GATES.filter(g => g.pass).length}/${GATES.length} shots PASS`);
console.log(`board v3: ${out.shots.length} setups, ${spec.shots.length} cuts${soft.length ? '; soft: ' + soft.length : ''}${PROBLEMS.length ? '\nPROBLEMS:\n' + PROBLEMS.join('\n') : ''}`);
