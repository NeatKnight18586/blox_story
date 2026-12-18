// scripts/v2/lf-motion-test.js — THE LAST FLOOR MOTION TEST 2 (MOTION WIRE: the board acts played through the LOCKED R2c stack, docs/MOTION.md; NOT the episode). Writes:
//   stories/last-floor/board/motion-test.json          the board (layout v3: 7 tiny shots in the real sets, acts per cast entry; shots 101-107 = no hook / insert tables)
//   stories/last-floor/board/motion-test-cues.json     real VO lines of stories/last-floor/cues.json, retimed back to back (the acts are keyed to these words)
//   stories/last-floor/board/motion-test.episode.json  the spec (engine/lflayout.js layoutSpecLF, the same adapter as the reel) — render.js --spec
//   stories/last-floor/board/motion-test-voice.json    the voice splice (source window → test time) for the review mp4
//   review/last-floor/motion-test2/movegate.{txt,json}  scripts/v2/movegate.js on the clip library + actsGate on EVERY actor of every shot (60 fps, what the test plays)
//   Cameras that can JUDGE: A the hero walks 6 studs TOWARD the camera (rbx_walk gait, lands on the mark) · B a town kid climbs 4 studs, 3/4 side (hands + feet on
//   the bark) · C hero + Crest turn and SHAKE HANDS, 3/4 front, both faces + the clasp · D the Gold crowd framed clear (crowdLife), the gold kid cheers (rbx_cheer) ·
//   E0 / E the hero's face under the first leaf, light.fill 0 vs .6 (spring6 nod) · F captions over shot A again (the only shot with captions burned in).
//   node scripts/v2/lf-motion-test.js [--check]   (--check: plan with the real clips when the cache is there; exit 1 on a plan error or a movegate FAIL)
import {readFileSync, writeFileSync} from 'node:fs';
import {layoutSpecLF, camAt, boxCorners, projectBox, projectPoint, camBasis} from '../../engine/lflayout.js';
import {mkdirSync} from 'node:fs';
import * as K from '../../engine/acts.js';
import {loadRbx, moveGate, actsGate} from './movegate.js';
const RB = loadRbx(), REG = RB.found ? RB.reg : null;   // the locked R2c registry (gitignored TSE cache, D6); stand-ins without it (logged)

const DIR = 'stories/last-floor/board', cues = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8'));
// ---- the VO: [shot, [[line, from word, to word (exclusive)], ...], shot length s, the board's VO text (CAPS = stressed)] ----
const VO = [[101, [[47, 0, 7]], 2.4, 'Now every kid starts at the ROOTS.'], [102, [[30, 0, 5]], 2.8, 'Everybody panicked and climbed HIGHER.'],
  [103, [[43, 0, 5], [44, 0, 3]], 3.4, 'I held out my HAND. He TOOK it.'], [104, [[22, 0, 3]], 2.4, 'Crest reached GOLD.'],
  [105, [[12, 0, 6]], 1.9, 'But down here, you NOTICE things.'], [106, [[12, 0, 6]], 1.9, 'But down here, you NOTICE things.'], [107, [[8, 0, 5], [9, 0, 2]], 2.4, "Root kids get the MUD. That's ME."]];
const lines = [], voice = []; let T = 0;
for (const [shot, parts, len] of VO) { let t = T; const ws = [];
  for (const [li, a, b] of parts) { const L = cues.lines[li].words.slice(a, b), o = L[0].start; for (const w of L) ws.push({w: w.w, start: +(t + w.start - o).toFixed(3), end: +(t + w.end - o).toFixed(3)});
    voice.push({src: [+(o - .04).toFixed(3), +(L.at(-1).end + .08).toFixed(3)], at: +(t - .04).toFixed(3)}); t = ws.at(-1).end + .35; }
  lines.push({shot, words: ws}); T += len; }
const testCues = {story: 'last-floor', audio: 'motion-test (spliced from voice.flac)', duration: +T.toFixed(3), method: 'retimed from stories/last-floor/cues.json', lines: lines.map(l => ({words: l.words}))};

// ---- the board ----
const C = (pos, look, vfov, roll = 0) => ({pos, look, vfov, roll});
const town = (pos, yaw, face = 'open') => ({who: 'town', pos, yaw, scale: 1, pose: 'stand', face});
const H = K.handshakeMarks([0, 1.3, -160], 90, {cheat: 20});   // Crest = A (yaw 110), the hero = B (yaw 250): both cheated 20° toward the camera (-z), the anatomical right hands meet
const leafHero = [19.9, 0, -141.6], leafCam = [19.47, 4.4, -147.1], walkA = [0, 0, -144], walkEnd = [0, 0, -150], camA = C([-1.4, 4.9, -161], [0, 3.4, -149], 50);
const extrasA = [town([5, 0, -139], 200), town([-6, 0, -140], 160, 'smile'), town([9, 0, -136], 215), town([-10.5, 0, -135], 150, 'smile'), town([4, 0, -133], 190)];
const heroE = (fill, shot) => ({shot, scene: 'RT', size: 'MCU', move: 'push in', captions: false, props: ['firstleaf'], light: {fill, key: 'front'}, camera: C(leafCam, [leafHero[0], 4.3, leafHero[2]], 40),
  cast: [{who: 'hero', pos: leafHero, yaw: +K.yawTo(leafHero, leafCam).toFixed(1), scale: 1, pose: 'stand', face: 'determined', act: [{t: 'gesture', clip: 'nod', word: 'down'}, {t: 'face', face: 'wide', word: 'notice'}]}],
  note: `MOTION TEST E${fill ? '' : '0'}: the hero's face under the first leaf, level camera at eye height (the leaf above the frame), light.fill ${fill} (key front); a spring6 nod on DOWN, blinks`});
const shots = [
  {shot: 101, scene: 'RT', size: 'MS', move: 'push in', captions: false, camera: camA,
    cast: [{who: 'hero', pos: walkA, yaw: 180, scale: 1, pose: 'stand', face: 'calm', act: [{t: 'walk', to: walkEnd, word: 'now'}, {t: 'gesture', clip: 'wave', word: 'roots'}, {t: 'face', face: 'smile', word: 'starts'}]}, ...extrasA],
    note: 'MOTION TEST A: the hero walks 6 studs straight TOWARD the camera (rbx_walk gait, planted feet, lands on the mark), rbx_wave on ROOTS; the extras on rbx_idle + spring6 idle variants'},
  {shot: 102, scene: 'RT', size: 'MS', move: 'rise', captions: false, camera: C([.9, 8.2, -141.2], [9.65, 7.6, -138.1], 62),
    cast: [{who: 'town', pos: [9.65, 3, -138.06], yaw: 0, scale: 1, pose: 'climb', face: 'determined', act: [{t: 'climb', dy: 4, word: 'everybody'}, {t: 'face', face: 'scared', word: 'higher'}]}],
    note: 'MOTION TEST B: a town kid (the NEW13 actor) climbs 4 studs up the bark on rbx_climb, the root travelling up (hands + feet on the bark ≤ .3 stud), seen 3/4 from the side'},
  {shot: 103, scene: 'TI-gold', size: 'MS', move: 'push in', captions: false, hideNear: 8, camera: C([.4, 5.2, -174.5], [-.4, 3.9, -159.6], 44),
    cast: [{who: 'hero', pos: H.B.pos, yaw: 215, scale: 1, pose: 'stand', face: 'calm', act: [{t: 'turn', yaw: H.B.yaw, lookAt: 'crest', word: 'held'}, {t: 'gesture', clip: 'reach', word: 'out'}, {t: 'gesture', clip: 'handshake', with: 'crest', word: 'took'}, {t: 'face', face: 'smile', word: 'took'}]},
      {who: 'crest', pos: H.A.pos, yaw: 145, scale: 1, pose: 'stand', face: 'sad', act: [{t: 'turn', yaw: H.A.yaw, lookAt: 'hero', word: 'held'}, {t: 'face', face: 'smile', word: 'it'}]}],
    note: 'MOTION TEST C: the hero and Crest turn to face each other (cheated 20° to the lens, both faces), the hero reaches on OUT, they SHAKE HANDS on TOOK (aimArm on the clip channels, the anatomical right hands meet, pump)'},
  {shot: 104, scene: 'TI-gold', size: 'MWS', move: 'push in', captions: false, hideNear: 10, camera: C([-4, 7.6, -158.5], [-4, 3.4, -178], 50),
    cast: [{who: 'goldkid', pos: [-4, 1.3, -172], yaw: 0, scale: 1, pose: 'stand', face: 'smile', act: [{t: 'gesture', clip: 'cheer', word: 'gold'}, {t: 'face', face: 'happy', word: 'reached'}]},
      town([2, 1.3, -180], 330, 'smile'), town([-10, 1.3, -182], 20), town([-2, 1.3, -184], 0, 'smile'), town([6, 1.3, -186], 340), town([-14, 1.3, -178], 40, 'smile'), town([-6.5, 1.3, -188], 10)],
    note: 'MOTION TEST D: the Gold crowd framed clear from above (crowdLife: rbx_idle + spring6 crowdTracks, ≤ 10 % moving) while the gold kid cheers (rbx_cheer) on GOLD'},
  heroE(0, 105), heroE(.6, 106),
  {shot: 107, scene: 'RT', size: 'MS', move: 'push in', camera: camA,
    cast: [{who: 'hero', pos: walkA, yaw: 180, scale: 1, pose: 'stand', face: 'calm', act: [{t: 'walk', to: walkEnd, word: 'root'}, {t: 'gesture', clip: 'wave', word: 'me'}, {t: 'face', face: 'smile', word: 'mud'}]}, ...extrasA],
    note: 'MOTION TEST F: shot A again on another line with the CAPTIONS burned in (word by word, 1-3 words, the 58-70 % band, off the faces; MUD / ME pop)'},
].map(s => ({...s, vo: VO.find(v => v[0] === s.shot)[3], props: s.props ?? [], beats: []}));

// expect (first frame, start marks) + expectEnd (last frame, end marks): the body box (torso + legs + head, 2 × 5.25 × 1) of every acting cast member, projected
const GATES = [];
const words = shot => lines.find(l => l.shot === shot).words, t0 = shot => words(shot)[0].start, lenOf = shot => VO.find(v => v[0] === shot)[2];
for (const s of shots) { const W = words(s.shot).map(w => ({w: w.w, t: w.start - t0(s.shot)})), dur = lenOf(s.shot);
  const cast = s.cast.filter(c => c.act).map(c => ({...c, who: c.who === 'town' ? 'new13' : c.who})), R = K.planCast(cast, {words: W, dur, seed: s.shot, reg: REG});
  const AG = actsGate(R.plans, {dur, reg: REG ?? undefined, label: `${s.shot}`}); GATES.push(AG); if (!AG.pass && process.argv.includes('--check')) process.exitCode = 1;
  if (R.errors.length) { console.error(`shot ${s.shot}: ${R.errors.join('; ')}`); if (process.argv.includes('--check')) process.exitCode = 1; }
  const clip01 = b => { if (!b) return null; const x0 = Math.max(0, b[0]), y0 = Math.max(0, b[1]), x1 = Math.min(1, b[0] + b[2]), y1 = Math.min(1, b[1] + b[3]); return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null; };   // the part in frame (the render measures visible pixels: an MCU cuts the legs)
  const box = (m, cam) => clip01(projectBox(cam, boxCorners({c: [m.pos[0], m.pos[1] + 2.625, m.pos[2]], s: [2, 5.25, 1], yaw: m.yaw}))?.box)?.map(v => +v.toFixed(3));
  const G = K.gateMarks(R.plans), c0 = camAt(s.camera, s.move, 0), c1 = camAt(s.camera, s.move, 1);
  s.expect = Object.keys(G.first).map(id => ({id, box: box(G.first[id], c0), minVisible: .6})).filter(e => e.box);
  s.expectEnd = Object.keys(G.last).map(id => ({id, box: box(G.last[id], c1), minVisible: .6})).filter(e => e.box);
  console.log(`shot ${s.shot}: ${cast.map(c => `${c.who} ${c.act.map(a => a.t + (a.clip ? ':' + a.clip : '')).join('+')}`).join(' · ')} | end ${Object.entries(G.last).map(([k, v]) => `${k} ${v.pos.map(x => +x.toFixed(2))} yaw ${(+v.yaw).toFixed(0)}`).join(' · ')}${R.soft.length ? ' | ' + R.soft.join('; ') : ''}`);
  console.log(`  movegate ${s.shot}: ${AG.pass ? 'PASS' : 'FAIL ' + AG.fails.join('; ')} | ${Object.entries(AG.actors).map(([w, o]) => `${w} [${o.clips.join(',')}] gap ${o.gap} pen ${o.pen}${o.slideFrames ? ` slide ${o.slideCm} cm (${o.slideFrames} f)` : ''}${o.stance != null ? ` climb hand ${o.hand} foot ${o.foot}` : ''}`).join(' · ')}${AG.handshake ? ' | hands ' + AG.handshake.map(h => h.hands.join('-')).join(',') : ''}`); }
const board = {title: 'THE LAST FLOOR — MOTION TEST', version: 'motion test 2 (MOTION WIRE: the locked R2c stack, 2026-12-18; not the episode)', v2: true, v3: true, captions: true, clear: 40, hideNear: 6,
  units: 'studs, BOARD scene-local (world.json units; yaw 0 = facing +z, three Ry)', acts: 'docs/MOTION.md (cast act: [...], shot light, episode captions); engine/acts.js', shots};
const {spec, errors, soft} = layoutSpecLF(board, testCues, {slug: 'last-floor'});
if (errors.length) { console.error('spec errors:', errors); process.exitCode = 1; }
spec.note = 'MOTION TEST spec, written by scripts/v2/lf-motion-test.js from stories/last-floor/board/motion-test.json + motion-test-cues.json (engine/lflayout.js, layout v3 = engine/acts.js). Not the episode.';
spec.voice = {splice: `${DIR}/motion-test-voice.json`, source: 'stories/last-floor/voice.flac'};
writeFileSync(`${DIR}/motion-test.json`, JSON.stringify(board, null, 1) + '\n'); writeFileSync(`${DIR}/motion-test-cues.json`, JSON.stringify(testCues, null, 1) + '\n');
writeFileSync(`${DIR}/motion-test.episode.json`, JSON.stringify(spec, null, 1) + '\n'); writeFileSync(`${DIR}/motion-test-voice.json`, JSON.stringify({source: 'stories/last-floor/voice.flac', duration: testCues.duration, end: spec.end, parts: voice}, null, 1) + '\n');
// the review hints for scripts/v2/lf-motion-collect.py: every acting face's screen box per frame (board camera + the plan, pure) and the blink frames (engine/acts.js
// blinkTimes, the same seeds as the page: planCast seed = the shot number) → the 2x face-crop strip; the crowd shot's frames → the 6x4 crowd strip
const HINTS = {fps: spec.fps ?? 30, faces: {}, blinks: [], crowd: null, letters: {101: 'A walk', 102: 'B climb', 103: 'C handshake', 104: 'D crowd + cheer', 105: 'E0 fill 0', 106: 'E fill .6', 107: 'F captions'}};
for (const z of spec.shots) { const L = z.lay, f0 = Math.round(z.at * HINTS.fps), f1 = Math.round((z.at + L.shotDur) * HINTS.fps), b = shots.find(q => q.shot === L.n);
  const cast = b.cast.filter(c => c.act).map(c => ({...c, who: c.who === 'town' ? 'new13' : c.who})), R = K.planCast(cast, {words: (L.words ?? []).map(w => ({n: w.n, t: w.t - L.shotT0})), dur: L.shotDur, seed: L.n, reg: REG});
  if (L.n === 104) HINTS.crowd = [f0, f1 - 1];
  for (let f = f0; f < f1; f++) { const t = f / HINTS.fps - L.shotT0, cam = camAt(L.cam, L.move, Math.min(1, Math.max(0, t / L.shotDur)), {fovK: L.fovK}), Cm = {...cam, basis: camBasis(cam)};
    HINTS.faces[f] = Object.values(R.plans).map(P => [P.who, K.headBox(q => projectPoint(Cm, q), K.posAt(P, t), P.k)]).filter(x => x[1]).map(([w, bx]) => [w, bx.map(v => +v.toFixed(4))]); }
  for (const P of Object.values(R.plans)) for (const bt of K.blinkTimes(P.seed, 0, L.shotDur)) HINTS.blinks.push({shot: L.n, who: P.who, frame: f0 + Math.round(bt * HINTS.fps), t: +bt.toFixed(3)}); }
writeFileSync(`${DIR}/motion-test-hints.json`, JSON.stringify(HINTS) + '\n'); console.log(`hints: ${HINTS.blinks.length} blink(s) ${HINTS.blinks.map(b => `${b.shot}/${b.who}@${b.t}`).join(' ')}; crowd frames ${HINTS.crowd}`);
// the movegate report: the clip library (moveGate) + what the test plays (actsGate per shot)
const MG = moveGate(), MD = 'review/last-floor/motion-test2'; mkdirSync(MD, {recursive: true});
const mgLine = `${MG.pass ? 'PASS' : 'FAIL'} R2b move gate (library): clips ${Object.keys(MG.clips).length} (${Object.values(MG.sources).join(', ')}), poses ${Object.keys(MG.poses).length}; slide ${Object.entries(MG.slide).map(([k, o]) => `${k} ${o.maxCm} cm`).join(', ')}; crowd ${MG.crowd.maxMoving}/${MG.crowd.n}${MG.fails.length ? ' | ' + MG.fails.join('; ') : ''}`;
const agLines = GATES.map(g => `${g.pass ? 'PASS' : 'FAIL'} shot ${g.label}: ${Object.entries(g.actors).map(([w, o]) => `${w} [${o.clips.join(',')}] gap ${o.gap} pen ${o.pen}${o.slideFrames ? ` slide ${o.slideCm} cm` : ''}${o.stance != null ? ` climb hand ${o.hand} foot ${o.foot}` : ''}`).join(' · ')}${g.handshake ? ' | handshake ' + g.handshake.map(h => `${h.a}-${h.b} ${h.hands.join('..')} stud`).join(', ') : ''}${g.fails.length ? ' | ' + g.fails.join('; ') : ''}`);
if (!MG.pass && process.argv.includes('--check') && RB.found) process.exitCode = 1;
writeFileSync(`${MD}/movegate.txt`, [mgLine, ...agLines, RB.found ? 'clips: the TSE r6.json cache (locked R2c registry)' : 'NO CLIP CACHE: stand-ins planned (farm only, D6)'].join('\n') + '\n');
writeFileSync(`${MD}/movegate.json`, JSON.stringify({library: MG, shots: GATES}, null, 1)); console.log(mgLine);
console.log(`motion test: ${shots.length} shots, ${spec.shots.length} cuts, ${spec.end} s, locations ${spec.locations.join(', ')}${soft.length ? '; soft: ' + soft.join('; ') : ''}`);
