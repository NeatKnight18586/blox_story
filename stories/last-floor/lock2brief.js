// node stories/last-floor/lock2brief.js — BRIEF.md from PICTURE_LOCK.md (the creative truth) + cues.json, MECHANICALLY (as stories/fearbell/lock2brief.py).
// One BEATS row per SHOT: the 50 lock rows → 45 shots by the owner's merges 4+5, 8+9, 21+22, 42+43, 45+46 (PREFLIGHT "PROCESS CHANGE"). Per shot:
//   cue = the first word of its first lock row → the first word of the next shot (the last shot ends at the voice end); VO = the lock rows' script lines with
//   the SYNC word(s) marked *…*; size from the lock's shot type (DRONE WIDE → wide, GROUP → medium, CLOSE-UP → close, DETAIL → insert, TOP-DOWN → wide + `shot: TD`);
//   notes = place (the 4 locations), the SETUP (an existing fixed camera / staging on that location's page: the approved hook cameras R1a / R2b / R3b, the
//   W-SETS 2 tier tiles, the locked giant tiles), the cast swap / pose, the sync word, MUST SEE verbatim, and `standin:` = what the frame shows INSTEAD of a
//   missing piece (LESSONS 0: no new kit before the reel; every stand-in goes on reel-1-fixlist.md).
// The DIRECTION table below is the session's choice (assumptions, listed in the report); the script text is never changed. Re-run after the real voice: the
// cue times follow cues.json, nothing else changes.
import {readFileSync, writeFileSync} from 'node:fs';

// shot direction: rows, setup (→ page via engine/presets/lastfloor.js SETUPS), then = a second setup cut in at the sync word, move, swap (who stands in the
// tile's actor slot), pose (engine/poses.js clip), mood, standin (the missing piece this frame stands in for)
export const DIRECTION = [
  {rows: [1], setup: 'R1a', move: 'static', mood: 'awe'},
  {rows: [2], setup: 'R2b', move: 'tile', mood: 'tension'},
  {rows: [3], setup: 'R3b', move: 'tile', mood: 'awe'},
  {rows: [4, 5], setup: 'R1a', move: 'push', swap: 'new13', pose: 'cheer', mood: 'fun', standin: 'birthday kid at the base in the ladder wide: no balloons, no town ring watching, no hand-on-leaf / wrist-scarf insert (merged 4+5)'},
  {rows: [6], setup: 'MIST_W1', move: 'drift', mood: 'fun', standin: 'no rope-bridge kids (one Mist kid only)'},
  {rows: [7], setup: 'RAIN_G', move: 'push', pose: 'lift', mood: 'comedy', standin: 'no sock wringing (arms-up lift pose), no dripping balcony (Rain has no balconies)'},
  {rows: [8, 9], setup: 'WHITE_W1', then: 'GOLD_W1', move: 'drift', mood: 'awe', standin: 'tilt White→Gold = a cut between the two tier wides at "Gold"; no family on a porch (one kid)'},
  {rows: [10], setup: 'R3b', move: 'push', mood: 'fun', standin: 'TOP-DOWN from Gold to the muddy Roots: the approved high view across (not straight down)'},
  {rows: [11], setup: 'FREF', move: 'static', pose: 'wave', mood: 'fun', standin: 'hero CU on the meadow (no mud at his feet in frame)'},
  {rows: [12], setup: 'R2a', move: 'push', mood: 'emotion', standin: 'first leaf from the hook set: no birthday crowd below, no look-down move'},
  {rows: [13], setup: 'R1a', move: 'push', swap: 'mom', pose: 'raise', mood: 'comedy', standin: 'Mom in the ladder wide: no stepladder, the hero not up on the stalk, no town watching'},
  {rows: [14], setup: 'FREF', move: 'push', pose: 'lookUp', mood: 'emotion'},
  {rows: [15], setup: 'R2c', move: 'push', mood: 'tension', standin: 'palm flat on the bark DETAIL: the first-leaf hug CU (no palm insert, no tremble)'},
  {rows: [16], setup: 'R1a', move: 'push', pose: 'kneel', mood: 'tension', standin: 'no puddle, no rings, no climber on the stalk behind'},
  {rows: [17], setup: 'TILT_0', then: 'TILT_8', move: 'push', mood: 'tension', standin: 'photo wall: no wall / frames; the lean shown on the Gold deck (lean 0 → 8°) instead'},
  {rows: [18], setup: 'GOLD_W1', move: 'drift', mood: 'awe', standin: 'one Gold kid at the rope line (not kids), the stalk into the ceiling above not framed'},
  {rows: [19], setup: 'GOLD_G', move: 'push', pose: 'lookUp', mood: 'tension', standin: 'no giant shadow sweep across her face / the ceiling'},
  {rows: [20], setup: 'H7', move: 'push', mood: 'tension', standin: 'the giant chest-up: no hand the size of a barn out of the clouds, no kid above Gold, no other hand on the stalk'},
  {rows: [21, 22], setup: 'R1a', move: 'push', swap: 'goldkid', pose: 'sit', mood: 'comedy', standin: 'the kid set down at the base: no hay pile, no fingers lifting away, no town gathered round (merged 21+22)'},
  {rows: [23], setup: 'GOLD_G', move: 'push', swap: 'crest', pose: 'armsCrossed', mood: 'comedy', standin: 'Crest on the Gold deck (no balcony)'},
  {rows: [24], setup: 'R2c', move: 'drift', mood: 'fun', standin: 'no climbing notches in the bark (bark close shot of the first-leaf set)'},
  {rows: [25], setup: 'TILT_0', move: 'drift', mood: 'awe', standin: 'grey castle (not a golden palace), the roof tub too small to read, no servant kid in the foreground'},
  {rows: [26], setup: 'GOLD_G', move: 'push', swap: 'crest', pose: 'pointUp', mood: 'comedy'},
  {rows: [27], setup: 'FREF', move: 'push', pose: 'thinker', mood: 'tension', standin: 'no two whispering kids beside him, no soft shadow from above'},
  {rows: [28], setup: 'FREF', move: 'static', swap: 'dad', pose: 'lift', mood: 'comedy', standin: 'Dad CU on the meadow: no turnip cart, no turnip in his hand'},
  {rows: [29], setup: 'LADDER_MIST', move: 'rise', mood: 'tension', standin: 'crowds on the stem / every tier: none (empty tiers), no climbing kid in the foreground'},
  {rows: [30], setup: 'R2a', move: 'push', mood: 'tension', standin: 'hero pressed to the stem (first-leaf set): no empty Roots, no roots shifting in the mud'},
  {rows: [31], setup: 'TILT_8', then: 'TILT_B', move: 'static', mood: 'tension', standin: 'the stalk bend as a cut lean 8° → bend; Crest\'s pool tub doesn\'t slide off yet; no floaties / towel; no clinging kid'},
  {rows: [32], setup: 'RAIN_G', move: 'rise', pose: 'climb', mood: 'tension', standin: 'climbers scrambling up the stem: one kid in a climb pose on the deck (no climb cycle, no crowd on the stem)'},
  {rows: [33], setup: 'R2b', move: 'push', mood: 'emotion', standin: 'hero CU = the approved first-leaf hug (no determined grab, no climb cycle)'},
  {rows: [34], setup: 'LADDER_MIST', then: 'LADDER_RAIN', move: 'rise', mood: 'awe', standin: 'rise with the hero through Mist → Rain: a cut between the two ladder frames, the hero not on the stem (no climb cycle)'},
  {rows: [35], setup: 'R3c', move: 'push', mood: 'comedy', standin: 'TOP-DOWN past his sneakers: the high view across (no sneakers, not straight down)'},
  {rows: [36], setup: 'WHITE_G', move: 'rise', swap: 'hero', pose: 'lookUp', mood: 'awe', standin: 'the hero on a deck (White tier set), not rising out of the top cloud'},
  {rows: [37], setup: 'H2', move: 'push', mood: 'awe', standin: 'the giant 3/4 head + shoulders: no both-arms hug of the stalk, no straining, no hero tiny in the foreground'},
  {rows: [38], setup: 'H1', move: 'push', mood: 'emotion'},
  {rows: [39], setup: 'H4', move: 'push', mood: 'emotion', standin: 'fingers trembling round the stalk: the giant profile instead (no hand insert, no tremble)'},
  {rows: [40], setup: 'R3b', move: 'push', mood: 'tension', standin: 'straight down the BENT stalk with crowds on every tier: the straight stalk high view, no crowds'},
  {rows: [41], setup: 'GOLD_G', move: 'push', swap: 'hero', pose: 'cheer', mood: 'emotion', standin: 'palm on the stalk / eyes closed → eyes open: one pose (cheer) on the Gold deck'},
  {rows: [42, 43], setup: 'LADDER_GOLD', then: 'GOLD_G', move: 'push', pose: 'wave', mood: 'payoff', standin: 'from behind the hero at the top: the Gold ladder frame (no hero, no faces on the tiers turning up); the Gold kid waves (no nod, no starting down) (merged 42+43)'},
  {rows: [44], setup: 'R1a', move: 'static', mood: 'awe', standin: 'THE LADDER WIDE reversed: no town streaming down the stalk, no Crest on a balcony'},
  {rows: [45, 46], setup: 'GOLD_G', move: 'push', swap: 'crest', pose: 'holdHands', mood: 'emotion', standin: 'Crest alone holding a hand out: the hero not in frame, no two hands clasping (merged 45+46)'},
  {rows: [47], setup: 'TILT_B', then: 'TILT_0', move: 'static', mood: 'payoff', standin: 'the straightening = a cut bend → lean 0 (no continuous straighten), no people on the tier in the foreground'},
  {rows: [48], setup: 'H6', move: 'tile', mood: 'payoff', standin: 'the giant\'s head turn strip: no wave of one hand, no small smile (approved as an expression, not built)'},
  {rows: [49], setup: 'FREF', move: 'push', swap: 'new13', pose: 'raise', mood: 'emotion', standin: 'the new 13-year-old CU on the meadow: no palm on the bark, no hero beside her, no other kids'},
  {rows: [50], setup: 'R1a', move: 'static', mood: 'payoff', standin: 'the bookend: the ladder wide held (no rise up the straight stalk to the giant\'s calm silhouette)'},
];
const SIZE = {'DRONE WIDE': 'wide', GROUP: 'medium', 'CLOSE-UP': 'close', DETAIL: 'insert', 'TOP-DOWN': 'wide'}, CODE = {'DRONE WIDE': 'DW', GROUP: 'GR', 'CLOSE-UP': 'CU', DETAIL: 'DE', 'TOP-DOWN': 'TD'};
const SUBJECT = {new13: 'new13', mom: 'mom', dad: 'dad', crest: 'crest', goldkid: 'goldkid', hero: 'hero'};
const norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, '');
const cellsOf = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
export function lockRows(md) { return md.split(/\r?\n/).filter(l => /^\|\s*\d+\s*\|/.test(l)).map(cellsOf).map(c => ({n: +c[0], line: c[1], see: c[2], sync: c[3], shot: c[4]})); }
// each lock row's words located in the cue words (in order); the sync phrase's word indices
export function locate(rows, cues) {
  const W = cues.lines.flatMap(l => l.words); let k = 0;
  return rows.map(r => { const ws = r.line.split(/\s+/).map(norm).filter(Boolean), i0 = W.findIndex((w, i) => i >= k && norm(w.w) === ws[0] && ws.every((x, j) => norm(W[i + j]?.w) === x));
    if (i0 < 0) throw Error(`lock row ${r.n}: script line not found in cues.json from word ${k}: "${r.line}"`); k = i0 + ws.length;
    const sy = r.sync.split(/\s+/).map(norm), s0 = ws.findIndex((x, j) => sy.every((y, q) => ws[j + q] === y)); if (s0 < 0) throw Error(`lock row ${r.n}: SYNC "${r.sync}" not in its line`);
    return {...r, w0: i0, w1: k, s0: i0 + s0, s1: i0 + s0 + sy.length, words: W}; });
}
const fmt = x => x.toFixed(2);
export function buildBrief(lockMd, cues) {
  const L = locate(lockRows(lockMd), cues), byN = Object.fromEntries(L.map(r => [r.n, r])), W = L[0].words;
  if (L.length !== 50) throw Error(`expected 50 lock rows, got ${L.length}`);
  const used = DIRECTION.flatMap(d => d.rows); if (used.length !== 50 || new Set(used).size !== 50) throw Error('DIRECTION must cover rows 1–50 once');
  const out = DIRECTION.map((d, i) => { const rs = d.rows.map(n => byN[n]), first = rs[0], next = DIRECTION[i + 1] ? byN[DIRECTION[i + 1].rows[0]] : null;
    const t0 = i === 0 ? 0 : W[first.w0].start, t1 = next ? W[next.w0].start : cues.duration;
    const vo = rs.map(r => r.line.split(/\s+/).map((tok, j) => (r.w0 + j >= r.s0 && r.w0 + j < r.s1) ? `*${tok.replace(/[.,!?]+$/, '')}*${tok.match(/[.,!?]+$/)?.[0] ?? ''}` : tok).join(' ')).join(' ');
    const shot = first.shot, notes = [`place: ${PLACE[d.setup] ?? '?'}`, `setup: ${d.setup}`, ...(d.then ? [`then: ${d.then}`] : []), ...(d.swap ? [`swap: ${d.swap}`] : []), `shot: ${CODE[shot]}`,
      `rows: ${d.rows.join('+')}`, ...rs.map(r => `sync: ${r.sync} @ ${fmt(W[r.s0].start)}`), ...rs.map(r => `MUST SEE ${r.n}: ${r.see.replace(/[|;]/g, ',')}`), ...(d.standin ? [`standin: ${d.standin.replace(/[|;]/g, ',')}`] : [])];
    const subj = d.swap ? SUBJECT[d.swap] : SUBJECT_OF[d.setup] ?? 'hero';
    return `| ${i + 1} | ${fmt(t0)}–${fmt(t1)} | ${vo} | ${d.mood} | ${SIZE[shot]} | ${d.move} | ${subj} | ${d.pose ?? '-'} | - | none | ${notes.join(' · ')} |`; });
  return HEAD(cues) + out.join('\n') + '\n' + TAIL;
}
// which of the four locations each setup films (engine/presets/lastfloor.js SETUPS holds the page; kept in step by tests/v2/lastfloor-reel.test.js)
export const PLACE = {R1a: 'ROOTS', R2a: 'STALK', R2b: 'STALK', R2c: 'STALK', FREF: 'ROOTS', R3a: 'STALK', R3b: 'STALK', R3c: 'STALK',
  MIST_W1: 'TIERS', MIST_G: 'TIERS', RAIN_W1: 'TIERS', RAIN_G: 'TIERS', WHITE_W1: 'TIERS', WHITE_G: 'TIERS', GOLD_W1: 'TIERS', GOLD_G: 'TIERS',
  LADDER_MIST: 'TIERS', LADDER_RAIN: 'TIERS', LADDER_WHITE: 'TIERS', LADDER_GOLD: 'TIERS', TILT_0: 'TIERS', TILT_8: 'TIERS', TILT_B: 'TIERS',
  H1: 'LAST FLOOR', H2: 'LAST FLOOR', H3: 'LAST FLOOR', H4: 'LAST FLOOR', H5: 'LAST FLOOR', H6: 'LAST FLOOR', H7: 'LAST FLOOR'};
const SUBJECT_OF = {MIST_W1: 'new13', MIST_G: 'new13', RAIN_W1: 'new13', RAIN_G: 'new13', WHITE_W1: 'new13', WHITE_G: 'new13', GOLD_W1: 'goldkid', GOLD_G: 'goldkid',
  LADDER_MIST: 'stalk', LADDER_RAIN: 'stalk', LADDER_WHITE: 'stalk', LADDER_GOLD: 'stalk', TILT_0: 'stalk', TILT_8: 'stalk', TILT_B: 'stalk', R3a: 'stalk', R3b: 'stalk', R3c: 'stalk',
  H1: 'giant', H2: 'giant', H3: 'giant', H4: 'giant', H5: 'giant', H6: 'giant', H7: 'giant'};
const HEAD = cues => `# EPISODE BRIEF: last-floor (REEL 1; mechanical conversion of stories/last-floor/PICTURE_LOCK.md by stories/last-floor/lock2brief.js; the lock is the creative truth)

## META
- slug: last-floor
- title: Beanstalk World… but I'm Scared of Heights 🌱 #shorts #roblox
- pinned comment: Who's holding up YOUR town? Did you find the loophole before me?
- comment question: Who's holding up YOUR town?
- length target: ${fmt(cues.duration)} (${cues.synthetic ? 'SYNTHETIC cues.json, no voice yet: stories/last-floor/make_cues.js' : 'voice'})
- SPEC FLAGS: \`preset: lastfloor\`

## PREMISE
- feeling: awe
- rule line: "In this town, how high you climb is who you are."
- hero weakness: scared of heights (he listens instead of climbing)
- loved one: the whole town · (no troupe slot: this episode's cast is cast/lastfloor.json)
- loophole: the giant isn't throwing kids down; he is holding the stalk up
- clue plants: row 15 (the stalk hums) · row 17 (every photo leans more, wider)
- twist line: He was holding us up.
- last line: Someone has to listen to what's holding us up.

## CAST
Locked (stories/last-floor/CAST.md): built by engine/cast5.js strict from cast/lastfloor.json look a; the hero = cast/hero-beanie.json.
- HERO (fixed, \`cast/hero-beanie.json\`): red bear beanie, outfit unchanged
- crest → CREST · gold scarf
- mom → MOM
- dad → DAD
- goldkid → GOLDKID · gold scarf
- new13 → NEW13
- giant → creature GIANT_V3D (parts/giant2.js, LOCKED; never filmed from behind)

## WORLD
- setting: THE LAST FLOOR beanstalk world (look5, one HDRI + one sun + one exposure per page; haze presets lastfloor3 / lastfloor3k2)
- locations: ROOTS · STALK · TIERS · LAST FLOOR
  - ROOTS: the W1 farm village at the base (asset 89668928964280), mud, meadow, horizon: the hook page rows 1–2 (setups R1a, R2a–c, FREF)
  - STALK: the locked natural-tangle beanstalk (parts/beanstalk.js), cloud decks, the high view across: the hook page row 3 (setups R3a–c, lastfloor3k2 + green4)
  - TIERS: one tier-deck set (parts/tierdeck.js islands) with presets MIST #1 (84549432 + 17811728329) · RAIN #1 (100180827708289) · WHITE #3 (138194213064990) · GOLD #1 (11882184982 castle + Crest's roof tub): the W-SETS 2 page (setups <TIER>_W1, <TIER>_G, LADDER_<TIER>, TILT_0 / TILT_8 / TILT_B)
  - LAST FLOOR: the locked giant GIANT_V3D on the stalk (setups H1–H7, H6 = the head-turn strip)
- palette: Roots brown + meadow green · Mist grey · Rain blue-grey · White · Gold warm; the beanie is the only strong red
- COLOUR SCRIPT: S1–S5 clear morning · S6 bright noon → stormy tilt · S7–S8 high clear light

## BEATS
Mechanical: one row per SHOT (lock rows merged 4+5, 8+9, 21+22, 42+43, 45+46). size from the lock's shot type; move = a preset move on the setup's camera (static · push · drift · rise · tile = the setup's own approved move); subject = who the frame is about; action verb = an engine/poses.js clip on the setup's actor (\`swap:\` puts a cast role in that actor's place); notes = place, setup, then (a second setup cut in at the next row's sync), shot code, lock rows, sync words with their times, MUST SEE verbatim, and standin (what the frame shows instead of a missing piece → reel-1-fixlist.md).

| # | cue start–end (s) | VO words | mood | size | move | subject | action verb | expression + word it lands on | effect | notes |
|---|---|---|---|---|---|---|---|---|---|---|
`;
const TAIL = `
## PAYOFF SHOT
- shows: the ladder wide bookend (row 50): the hero at the base, the straight stalk climbing out of the top of the frame
- hold length: 2.0
- light: the same one sun + HDRI; the clearest frame of the reel

## CHECKS
- [x] hero on screen by 0:05 (rows 1–2)
- [ ] loved one named and on screen by 0:40 (n/a: the town)
- [x] clue shown twice (rows 15, 17; the second wider)
- [ ] final shot not wide (row 50 is the owner's ladder-wide bookend: kept as locked)
- [x] last line ≠ first line
`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const md = buildBrief(readFileSync('stories/last-floor/PICTURE_LOCK.md', 'utf8'), JSON.parse(readFileSync('stories/last-floor/cues.json', 'utf8')));
  writeFileSync('stories/last-floor/BRIEF.md', md); console.log('BRIEF.md:', DIRECTION.length, 'shots');
}
