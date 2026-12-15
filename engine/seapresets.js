// engine/seapresets.js — SEA-ROPE PRESETS the production line can NAME (REEL, owner 2026-12-16). Pure data + pure functions, no three.js.
// Nothing here is a new kit: every entry points at a frame / view / clip that already exists and is owner-approved.
//   GOLDEN   the 5 golden deck shots (tests/v2/golden-shots.json: DS-Ad, DS-A2d, DS-B, DS-C, DS-E2) as camera TEMPLATES: setup + yaw + screen numbers are copied from the saved
//            golden file (golden test stays green: tests/v2/seapresets.test.js compares them); the camera is composed from the subject's own eyes by engine/shotkit.js setupCamera.
//   SPECTACLE the approved spectacle cameras with their worlds: fleet H4 · F3 · D5 · R8, kraken D1 · M1 · E1, dive B2 (under), whirlpool F11 (+ F11b).
//   DECK     the deck set (stories/sea-rope/sets.json set DECKSET) + its stage marks as a LOCATION brief2spec can place actors on: actors HERO · SISTER · KNOTMASTER · CREW01,
//            named marks (set coordinates a = camera-right, b = toward the rail, turn = degrees toward the camera's right).
//   VERB_CLIP acting verbs → animlib clips (engine/animlib.js; acting6 / r6keys verb names where a clip exists, Roblox clip names otherwise); a verb with no clip is REPORTED, never invented.
export const GOLDEN_IDS = ['DS-Ad', 'DS-A2d', 'DS-B', 'DS-C', 'DS-E2'];
export const SETUP_SUBJECTS = {ONE: 1, TWO: 2, GROUP: 3, SCALE: 1};

// golden-shots.json (+ the set frame of the same id: dressing flags, clip) → {id: template}
export function goldenTemplates(golden, setFrames = []) {
  const out = {};
  for (const s of golden.shots ?? []) {
    if (!GOLDEN_IDS.includes(s.id)) continue;
    const fr = setFrames.find(f => f.id === s.id) ?? {};
    out[s.id] = {id: s.id, setup: s.spec.setup, yaw: s.spec.yaw, light: s.spec.light, params: {...s.spec.params}, turn: s.turn ?? s.spec.turn ?? 0, n: SETUP_SUBJECTS[s.spec.setup], subjects: [...s.spec.subjects],
      camera: s.camera, ...(fr.dress ? {dress: fr.dress} : {}), ...(fr.flatH ? {flatH: fr.flatH} : {}), ...(fr.clip ? {clip: fr.clip} : {}), ...(fr.marks ? {marks: fr.marks} : {})};
  }
  return out;
}

export const SPECTACLE = {
  H4: {world: 'fleet', view: 'H4', what: 'hero ship, 3/4 high, neighbour tied (HERO34)'},
  F3: {world: 'fleet', view: 'F3', what: 'the whole spiral fleet at dusk, fog line on top (fixture F1_dusk)'},
  D5: {world: 'fleet', view: 'D5', what: 'the crewed hero deck, families + lanterns (DECK)'},
  R8: {world: 'fleet', view: 'R8', what: 'the rope between two ships (ROPE)'},
  D1: {world: 'kraken', view: 'D1', what: 'kraken arm among the fleet (pinned D)'},
  M1: {world: 'kraken', clip: 'motion', n0: 0, what: 'kraken arm motion clip, camera pinned M (animated: the arm rises and wraps)'},
  E1: {world: 'kraken', view: 'E1', what: 'kraken arm / eye wide (pinned E)'},
  B2: {world: 'under', view: 'B2', what: 'XW looking up: hulls overhead, tentacles under them (dive last frame)'},
  F11: {world: 'whirl', view: 'F11', what: 'the whirlpool from above (whirl t = 4)'},
  F11b: {world: 'whirl', view: 'F11b', what: 'the whirlpool, second frame (whirl t = 2)'},
};
export const VIEW_ALIAS_REEL = {F3: 'F1_dusk', R8: 'ROPE', E1: 'E'};   // frame names → fixture ids (parts/seawire.js VIEW_ALIAS gets the same four)

export const DECK = {
  id: 'deckset', set: 'DECKSET', stage: 'stories/sea-rope/sets.json', actors: ['HERO', 'SISTER', 'KNOTMASTER', 'CREW01'],
  roles: {hero: 'HERO', sister: 'SISTER', captain: 'KNOTMASTER', knotmaster: 'KNOTMASTER', crew: 'CREW01'},
  extra: {CREW01: {a: -10.5, b: 0}},   // the set file has three actors; a fourth stands off the patch edge (parts/seacast.js slot CREW01)
  // named marks (set coordinates): the golden frames' own marks + off-stage parking for whoever is not in the shot
  marks: {C: {a: 0, b: 0, turn: 0}, L: {a: -1.65, b: 0, turn: 30}, R: {a: 1.65, b: 0.3, turn: -30}, FR: {a: 5.5, b: 1, turn: 0}, FL: {a: -5.5, b: 1.5, turn: 0}, BACK: {a: 0, b: 1.6, turn: 0}, FAR: {a: 9.5, b: 1, turn: 0}, WIDE_L: {a: -3.5, b: -1.5, turn: 15}, WIDE_R: {a: 3.5, b: -1.5, turn: -15}},
};
// where the actors who are NOT the subject stand (the same order the anim review used): first the far-right, then far-left, then the far edge
const OTHERS = [[5.5, 1.5], [-5.5, 1.5], [9.5, 1], [-9.5, 1]];
export function marksFor(subjects, golden, override = {}) {
  const marks = {}, ids = DECK.actors, pair = golden.setup === 'TWO';
  subjects.forEach((id, i) => { const g = golden.marks?.[i === 0 ? 'HERO' : 'SISTER'] ?? DECK.marks.C; marks[id] = {a: g.a, b: g.b, turn: g.turn ?? 0}; if (!pair) marks[id] = {a: 0, b: 0, turn: golden.turn ?? 0}; });
  let k = 0; for (const id of ids) if (!marks[id]) { const [a, b] = OTHERS[k++ % OTHERS.length]; marks[id] = {a, b, turn: 0}; }
  for (const [id, m] of Object.entries(override)) marks[id] = {...marks[id], ...m};
  return marks;
}

// acting verbs → animlib clip names (engine/animlib.js registry). acting6 verbs on the left where a clip fits; Roblox clip names are accepted as they are.
export const VERB_CLIP = {
  idle_alive: 'rbx_idle', idle: 'rbx_idle', look_around: 'look_around', point: 'rbx_point', cheer: 'rbx_cheer', shrug: 'shrug', arms_cross: 'arms_crossed', reach_for: 'reach_out',
  tug_pull: 'pull_rope', jump: 'rbx_jump', trip_fall: 'rbx_fall',
  wave: 'rbx_wave', laugh: 'rbx_laugh', dance: 'rbx_dance', walk: 'rbx_walk', run: 'rbx_run', sit: 'rbx_sit', climb: 'rbx_climb',
  pull_rope: 'pull_rope', hands_on_hips: 'hands_on_hips', arms_crossed: 'arms_crossed', reach_out: 'reach_out',
  rbx_idle: 'rbx_idle', rbx_point: 'rbx_point', rbx_cheer: 'rbx_cheer', rbx_wave: 'rbx_wave', rbx_laugh: 'rbx_laugh', rbx_jump: 'rbx_jump', rbx_fall: 'rbx_fall', rbx_dance: 'rbx_dance',
};
// acting6 verbs that have NO animlib clip yet: named in the report (fix list), never mapped to a look-alike
export const NO_CLIP = ['flinch', 'gasp_step_back', 'facepalm', 'hug', 'grab', 'push', 'throw', 'catch', 'carry', 'land', 'slip', 'bonk_dizzy', 'knees_collapse', 'comfort_kneel'];
export const clipOf = verb => VERB_CLIP[verb] ?? null;

// ONE track per actor from the shot's verbs: [[0, 'rbx_idle'], [tWord - lead, clip, {blend}], [tWord - lead + hold, 'rbx_idle', {blend}]] (times relative to the shot start, pure in t)
export const ACT = {lead: 0.1, blend: 0.2, hold: 1.7, back: 0.25};
export function trackFor(acts = []) {
  const tr = [[0, 'rbx_idle']];
  for (const a of [...acts].sort((x, y) => x.t - y.t)) { const t0 = Math.max(0.05, a.t - ACT.lead); tr.push([+t0.toFixed(3), a.clip, {blend: ACT.blend}]); tr.push([+(t0 + (a.hold ?? ACT.hold)).toFixed(3), 'rbx_idle', {blend: ACT.back}]); }
  return tr;
}

// the camera template for a brief preset name: {kind: 'golden' | 'spectacle', ...}; null when the name is not registered
export function presetOf(name, golden = {}) {
  if (golden[name]) return {kind: 'golden', ...golden[name]};
  if (SPECTACLE[name]) return {kind: 'spectacle', name, ...SPECTACLE[name]};
  return null;
}
export const presetNames = (golden = {}) => [...Object.keys(golden), ...Object.keys(SPECTACLE)];
