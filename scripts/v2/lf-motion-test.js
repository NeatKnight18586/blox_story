// scripts/v2/lf-motion-test.js — THE LAST FLOOR MOTION TEST (the MOTION KIT proof, docs/MOTION.md; NOT the episode). Writes:
//   stories/last-floor/board/motion-test.json          the board (layout v3: 6 tiny shots in the real sets, acts per cast entry; shots 101-106 = no hook / insert tables)
//   stories/last-floor/board/motion-test-cues.json     real VO lines of stories/last-floor/cues.json, retimed back to back (the acts are keyed to these words)
//   stories/last-floor/board/motion-test.episode.json  the spec (engine/lflayout.js layoutSpecLF, the same adapter as the reel) — render.js --spec
//   stories/last-floor/board/motion-test-voice.json    the voice splice (source window → test time) for the review mp4
//   A the hero walks 4 studs across the Roots square toward the camera · B a town kid climbs 4 studs up the bark at the Roots · C the hero and Crest turn to face
//   each other on the Gold deck and SHAKE HANDS · D the Gold crowd idles (alive layer) while the gold kid cheers · E the hero under the first leaf, light.fill .6 ·
//   F captions over shot A (A again on another line; the only shot with captions burned in).
//   node scripts/v2/lf-motion-test.js [--check]   (--check: plan every shot's acts with engine/acts.js and print the plan errors; exit 1 on a hard one)
import {readFileSync, writeFileSync} from 'node:fs';
import {layoutSpecLF, camAt, boxCorners, projectBox} from '../../engine/lflayout.js';
import * as K from '../../engine/acts.js';

const DIR = 'stories/last-floor/board', cues = JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8'));
// ---- the VO: [shot, [[line, from word, to word (exclusive)], ...], shot length s, the board's VO text (CAPS = stressed)] ----
const VO = [[101, [[47, 0, 7]], 2.2, 'Now every kid starts at the ROOTS.'], [102, [[30, 0, 5]], 2.6, 'Everybody panicked and climbed HIGHER.'],
  [103, [[43, 0, 5], [44, 0, 3]], 3.2, 'I held out my HAND. He TOOK it.'], [104, [[22, 0, 3]], 1.9, 'Crest reached GOLD.'],
  [105, [[12, 0, 6]], 1.9, 'But down here, you NOTICE things.'], [106, [[8, 0, 5], [9, 0, 2]], 2.2, "Root kids get the MUD. That's ME."]];
const lines = [], voice = []; let T = 0;
for (const [shot, parts, len] of VO) { let t = T; const ws = [];
  for (const [li, a, b] of parts) { const L = cues.lines[li].words.slice(a, b), o = L[0].start; for (const w of L) ws.push({w: w.w, start: +(t + w.start - o).toFixed(3), end: +(t + w.end - o).toFixed(3)});
    voice.push({src: [+(o - .04).toFixed(3), +(L.at(-1).end + .08).toFixed(3)], at: +(t - .04).toFixed(3)}); t = ws.at(-1).end + .35; }
  lines.push({shot, words: ws}); T += len; }
const testCues = {story: 'last-floor', audio: 'motion-test (spliced from voice.flac)', duration: +T.toFixed(3), method: 'retimed from stories/last-floor/cues.json', lines: lines.map(l => ({words: l.words}))};

// ---- the board ----
const C = (pos, look, vfov, roll = 0) => ({pos, look, vfov, roll});
const town = (pos, yaw, face = 'open') => ({who: 'town', pos, yaw, scale: 1, pose: 'stand', face});
const H = K.handshakeMarks([0, 1.3, -160], 90);   // Crest = A (faces +x), the hero = B (faces -x), the right hands lined up
const leafHero = [19.9, 0, -141.6], leafCam = [19.2, 2.6, -150.5];
const shots = [
  {shot: 101, scene: 'RT', size: 'MS', move: 'push in', captions: false, camera: C([-1.2, 5.6, -161], [0, 3.2, -149], 58),
    cast: [{who: 'hero', pos: [0, 0, -146], yaw: 180, scale: 1, pose: 'stand', face: 'calm', act: [{t: 'walk', to: [0, 0, -150], word: 'every'}, {t: 'gesture', clip: 'wave', word: 'roots'}, {t: 'face', face: 'smile', word: 'starts'}]},
      town([5, 0, -139], 200), town([-6, 0, -140], 160, 'smile'), town([9, 0, -136], 215), town([-10.5, 0, -135], 150, 'smile'), town([2, 0, -133], 190)],
    note: 'MOTION TEST A: the hero walks 4 studs toward the camera across the Roots square (planted feet, stops on the mark), waves on ROOTS; the extras alive'},
  {shot: 102, scene: 'RT', size: 'MS', move: 'rise', captions: false, camera: C([6.6, 6.2, -150.5], [9.6, 7.4, -138], 54),
    cast: [{who: 'town', pos: [9.65, 3, -138.06], yaw: 0, scale: 1, pose: 'climb', face: 'determined', act: [{t: 'climb', dy: 4, word: 'everybody'}, {t: 'face', face: 'scared', word: 'higher'}]}],
    note: 'MOTION TEST B: a town kid (the NEW13 actor: the instanced crowd cannot climb) climbs 4 studs up the bark at the Roots, hands alternating'},
  {shot: 103, scene: 'TI-gold', size: 'MS', move: 'push in', captions: false, camera: C([.2, 4.3, -170.2], [0, 3.5, -160], 52),
    cast: [{who: 'hero', pos: H.B.pos, yaw: 200, scale: 1, pose: 'stand', face: 'calm', act: [{t: 'turn', yaw: H.B.yaw, lookAt: 'crest', word: 'held'}, {t: 'gesture', clip: 'reach', word: 'hand'}, {t: 'gesture', clip: 'handshake', with: 'crest', word: 'took'}, {t: 'face', face: 'smile', word: 'took'}]},
      {who: 'crest', pos: H.A.pos, yaw: 160, scale: 1, pose: 'stand', face: 'sad', act: [{t: 'turn', yaw: H.A.yaw, lookAt: 'hero', word: 'held'}, {t: 'face', face: 'smile', word: 'it'}]}],
    note: 'MOTION TEST C: the hero and Crest turn to face each other (head leads, eyelines), the hero reaches on HAND, they SHAKE HANDS on TOOK (the palms meet at the midpoint and pump)'},
  {shot: 104, scene: 'TI-gold', size: 'MWS', move: 'push in', captions: false, camera: C([-5.5, 4.2, -163], [-4.5, 4.4, -176], 62),
    cast: [{who: 'goldkid', pos: [-4, 1.3, -172], yaw: 355, scale: 1, pose: 'stand', face: 'smile', act: [{t: 'gesture', clip: 'cheer', word: 'gold'}, {t: 'face', face: 'happy', word: 'reached'}]},
      town([2, 1.3, -180], 330, 'smile'), town([-10, 1.3, -182], 20), town([-2, 1.3, -184], 0, 'smile'), town([6, 1.3, -186], 340), town([-14, 1.3, -178], 40, 'smile'), town([-6.5, 1.3, -188], 10)],
    note: 'MOTION TEST D: the Gold crowd idles (alive layer: 4+ variants, talkers, lookers toward the gold kid) while the gold kid cheers on GOLD (a natural V)'},
  {shot: 105, scene: 'RT', size: 'MCU', move: 'push in', captions: false, props: ['firstleaf'], light: {fill: .6, key: 'front'}, camera: C(leafCam, [leafHero[0], 4.6, leafHero[2]], 50),
    cast: [{who: 'hero', pos: leafHero, yaw: +K.yawTo(leafHero, leafCam).toFixed(1), scale: 1, pose: 'stand', face: 'determined', act: [{t: 'gesture', clip: 'look-up', word: 'notice'}, {t: 'face', face: 'wide', word: 'notice'}]}],
    note: 'MOTION TEST E: the hero under the first leaf, the face lit by the per-shot fill (light.fill .6, key front); looks up on NOTICE'},
  {shot: 106, scene: 'RT', size: 'MS', move: 'push in', camera: C([-1.2, 5.6, -161], [0, 3.2, -149], 58),
    cast: [{who: 'hero', pos: [0, 0, -146], yaw: 180, scale: 1, pose: 'stand', face: 'calm', act: [{t: 'walk', to: [0, 0, -150], word: 'kids'}, {t: 'gesture', clip: 'wave', word: 'me'}, {t: 'face', face: 'smile', word: 'mud'}]},
      town([5, 0, -139], 200), town([-6, 0, -140], 160, 'smile'), town([9, 0, -136], 215), town([-10.5, 0, -135], 150, 'smile'), town([2, 0, -133], 190)],
    note: 'MOTION TEST F: shot A again on another line with the CAPTIONS burned in (word by word, 1-3 words, the 58-70 % band, off the faces; MUD / ME pop)'},
].map(s => ({...s, vo: VO.find(v => v[0] === s.shot)[3], props: s.props ?? [], beats: []}));

// expect (first frame, start marks) + expectEnd (last frame, end marks): the body box (torso + legs + head, 2 × 5.25 × 1) of every acting cast member, projected
const words = shot => lines.find(l => l.shot === shot).words, t0 = shot => words(shot)[0].start, lenOf = shot => VO.find(v => v[0] === shot)[2];
for (const s of shots) { const W = words(s.shot).map(w => ({w: w.w, t: w.start - t0(s.shot)})), dur = lenOf(s.shot);
  const cast = s.cast.filter(c => c.act).map(c => ({...c, who: c.who === 'town' ? 'new13' : c.who})), R = K.planCast(cast, {words: W, dur});
  if (R.errors.length) { console.error(`shot ${s.shot}: ${R.errors.join('; ')}`); if (process.argv.includes('--check')) process.exitCode = 1; }
  const box = (m, cam) => projectBox(cam, boxCorners({c: [m.pos[0], m.pos[1] + 2.625, m.pos[2]], s: [2, 5.25, 1], yaw: m.yaw}))?.box.map(v => +v.toFixed(3));
  const G = K.gateMarks(R.plans), c0 = camAt(s.camera, s.move, 0), c1 = camAt(s.camera, s.move, 1);
  s.expect = Object.keys(G.first).map(id => ({id, box: box(G.first[id], c0), minVisible: .6})).filter(e => e.box);
  s.expectEnd = Object.keys(G.last).map(id => ({id, box: box(G.last[id], c1), minVisible: .6})).filter(e => e.box);
  console.log(`shot ${s.shot}: ${cast.map(c => `${c.who} ${c.act.map(a => a.t + (a.clip ? ':' + a.clip : '')).join('+')}`).join(' · ')} | end ${Object.entries(G.last).map(([k, v]) => `${k} ${v.pos.map(x => +x.toFixed(2))} yaw ${(+v.yaw).toFixed(0)}`).join(' · ')}${R.soft.length ? ' | ' + R.soft.join('; ') : ''}`); }
const board = {title: 'THE LAST FLOOR — MOTION TEST', version: 'motion test (MOTION KIT proof, 2026-12-18; not the episode)', v2: true, v3: true, captions: true, clear: 40, hideNear: 6,
  units: 'studs, BOARD scene-local (world.json units; yaw 0 = facing +z, three Ry)', acts: 'docs/MOTION.md (cast act: [...], shot light, episode captions); engine/acts.js', shots};
const {spec, errors, soft} = layoutSpecLF(board, testCues, {slug: 'last-floor'});
if (errors.length) { console.error('spec errors:', errors); process.exitCode = 1; }
spec.note = 'MOTION TEST spec, written by scripts/v2/lf-motion-test.js from stories/last-floor/board/motion-test.json + motion-test-cues.json (engine/lflayout.js, layout v3 = engine/acts.js). Not the episode.';
spec.voice = {splice: `${DIR}/motion-test-voice.json`, source: 'stories/last-floor/voice.flac'};
writeFileSync(`${DIR}/motion-test.json`, JSON.stringify(board, null, 1) + '\n'); writeFileSync(`${DIR}/motion-test-cues.json`, JSON.stringify(testCues, null, 1) + '\n');
writeFileSync(`${DIR}/motion-test.episode.json`, JSON.stringify(spec, null, 1) + '\n'); writeFileSync(`${DIR}/motion-test-voice.json`, JSON.stringify({source: 'stories/last-floor/voice.flac', duration: testCues.duration, end: spec.end, parts: voice}, null, 1) + '\n');
console.log(`motion test: ${shots.length} shots, ${spec.shots.length} cuts, ${spec.end} s, locations ${spec.locations.join(', ')}${soft.length ? '; soft: ' + soft.join('; ') : ''}`);
