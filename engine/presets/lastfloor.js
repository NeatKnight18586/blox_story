// engine/presets/lastfloor.js — THE LAST FLOOR as OPT-IN brief2spec presets (REEL 1, LESSONS 0 "ONE PIPELINE"). Pure (node + browser), no imports.
// A Brief opts in with SPEC FLAGS `preset: lastfloor`; brief2spec then hands the BEATS to briefToSpecLF (below) instead of the town / troupe path.
//  - LOCATIONS: the 4 story places (ROOTS · STALK · TIERS · LAST FLOOR) resolve to the existing world PAGES (one page per segment, scripts/v2/segments.js:
//    parts/locations/<page>.json names its `page`): lfBase = the hook page rows 1–2 (R1a ladder wide, first leaf R2a–c, the FREF meadow CU), lfHigh = the
//    hook page row 3 (R3a–c, haze lastfloor3k2 + green4 + the far land), lfTiers = the W-SETS 2 page (islands + the owner's tier picks), lfGiant = the
//    locked giant page (rig3c ?giant=v3d).
//  - SETUPS: the fixed camera + staging setups those pages already own (the approved hook cameras R1a / R2b / R3b, the W-SETS 2 tier tiles, the giant tiles),
//    LESSONS 8 "compose with small sets + fixed setups". A Brief row names one (`setup:`), optionally a second cut in at a time (`then:`).
//  - MOVES (camera templates on a setup's camera, pure in u): static · push · pull · drift · rise · tile (= the setup's own approved move in u).
//  - CREATURE: the giant = kind 'giant2' (parts/giant2.js GIANT_V3D, LOCKED; never filmed from behind).
//  - STALK TIME: the stalk's lean / bend as episode-time data (straight → bend at row 31 → straight at row 47); applied where a setup can show it (TILT_*).
import {splitBeat, planCuts, GNEEF} from './gneefcam.js';   // opt-in (SPEC FLAGS `camera: gneef`): the Gneef camera standard (docs/CAMERA.md)
export const PRESET = 'lastfloor';
export const TOWN = 89668928964280;
export const PICKS = {mist: [84549432, 17811728329], rain: [100180827708289], white: [138194213064990], gold: [11882184982]};   // W-SETS 2 best per tier (run 49602971355)
const HW = 'engine/fixtures/lastfloor/hookworld.html';
// WORLD DRESSING (owner-approved pass after REEL 2): every reel page carries `&dress=1` (engine/fixtures/lastfloor/dress.js on hookworld: the Roots square, the town
// ring, crowds, leaves, every tier island dressed; rig3c: the hug fix). lfTiers also gets the row-3 ground (green4 + the far land) so the world below every tier is real.
export const DRESSED = true;
const DR = DRESSED ? '&dress=1' : '', DRB = DRESSED ? '&land=1&ground=green4' : '';   // WORLD DRESSING: Roots gets the far land + the green4 meadow (grass beyond the mud)
export const PAGES = {
  lfBase: {place: 'ROOTS', page: `${HW}?set=hp&rows=1,2&towns=${TOWN}${DRB}${DR}`},
  lfHigh: {place: 'STALK', page: `${HW}?set=hp&rows=3&towns=${TOWN}&haze=lastfloor3k2&land=1&cshadow=1&ground=green4${DR}`},
  lfTiers: {place: 'TIERS', page: `${HW}?set=sets&w2=1&towns=${TOWN}&sets=` + Object.entries(PICKS).map(([k, v]) => `${k}:${v.join(',')}`).join(';') + (DRESSED ? '&land=1&ground=green4' + DR : '')},
  lfGiant: {place: 'LAST FLOOR', page: 'engine/fixtures/lastfloor/rig3c.html?giant=v3d'},
  lfSky: {place: 'LAST FLOOR', page: `engine/fixtures/lastfloor/rig3c.html?giant=v3d&world=1${DR}`},   // REEL 2 (opt-in &world=1): the SAME locked giant, hugging the stalk above the top cloud (rig3 T11 staging)
};
// the ESTABLISH frame Reel 3 opens each place with (a fixed setup per place: the whole dressed place, a character visible): scripts/v2/lf-dress.js renders these
export const ESTABLISH = [
  {id: 'EST_ROOTS', place: 'ROOTS', page: 'lfBase', tile: 'EST_ROOTS'},
  {id: 'EST_STALK', place: 'STALK', page: 'lfHigh', tile: 'EST_STALK'},
  {id: 'EST_TIERS', place: 'TIERS', page: 'lfTiers', tile: 'EST_TIERS'},
  {id: 'EST_GOLD', place: 'TIERS', page: 'lfTiers', tile: 'EST_GOLD'},
  {id: 'EST_GIANT', place: 'LAST FLOOR', page: 'lfSky', tile: 'EST_GIANT'},
];
const S = (page, actor = null, o = {}) => ({page, actor, ...o});
export const SETUPS = {
  R1a: S('lfBase', 'hero', {approved: 'HOOK row 1'}), FREF: S('lfBase', 'hero'), R2a: S('lfBase', 'hero', {u: true}), R2b: S('lfBase', 'hero', {u: true, approved: 'HOOK row 2'}), R2c: S('lfBase', 'hero', {u: true}),
  R3a: S('lfHigh', null, {u: true}), R3b: S('lfHigh', null, {u: true, approved: 'HOOK row 3'}), R3c: S('lfHigh', null, {u: true}),
  ...Object.fromEntries(['MIST', 'RAIN', 'WHITE', 'GOLD'].flatMap(T => [[`${T}_W1`, S('lfTiers', 'kid', {tier: T.toLowerCase()})], [`${T}_G`, S('lfTiers', 'kid', {tier: T.toLowerCase()})], [`LADDER_${T}`, S('lfTiers', 'kid', {tier: T.toLowerCase()})]])),
  TILT_0: S('lfTiers', 'kid', {tier: 'gold', lean: 0}), TILT_8: S('lfTiers', 'kid', {tier: 'gold', lean: 8}), TILT_B: S('lfTiers', 'kid', {tier: 'gold', lean: 'bend'}),
  ...Object.fromEntries(['G1', 'G2', 'G4', 'G7', 'G20', 'G37', 'G39'].map(k => [k, S('lfSky', k === 'G37' ? 'hero' : null)])), G6: S('lfSky', null, {strip: ['G6a', 'G6b', 'G6c', 'G6d', 'G6e', 'G6f']}),   // REEL 2 giant-in-his-world tiles
  ...(DRESSED ? {EST_ROOTS: S('lfBase', 'hero'), EST_STALK: S('lfHigh'), EST_TIERS: S('lfTiers'), EST_GOLD: S('lfTiers'), EST_GIANT: S('lfSky', 'hero')} : {}),   // WORLD DRESSING establish setups
  H1: S('lfGiant'), H2: S('lfGiant'), H3: S('lfGiant'), H4: S('lfGiant'), H5: S('lfGiant'), H7: S('lfGiant'), H6: S('lfGiant', null, {strip: ['H6a', 'H6b', 'H6c', 'H6d', 'H6e', 'H6f']}),
};
export const MOVES = ['static', 'push', 'pull', 'drift', 'rise', 'tile', 'tilt', 'pan'];
export const PLACES = ['ROOTS', 'STALK', 'TIERS', 'LAST FLOOR'];
export const ROLES = {hero: 'HERO', crest: 'CREST', mom: 'MOM', dad: 'DAD', goldkid: 'GOLDKID', new13: 'NEW13'};
export const SUBJECTS = [...Object.keys(ROLES), 'giant', 'stalk', 'town'];
export const CREATURE = {giant: {kind: 'giant2', variant: 'GIANT_V3D', file: 'assets/creatures/giant/giant-v2.glb', rule: 'never from behind (side profile at most)'}};
export const SHOT_CODES = {DW: 'DRONE WIDE', GR: 'GROUP', CU: 'CLOSE-UP', DE: 'DETAIL', TD: 'TOP-DOWN'};
// the stalk over episode time (rows → seconds in briefToSpecLF): [{from: row, preset}] → spec.stalkTime [{t, preset, lean}]
export const STALK_ROWS = [{row: 1, preset: 'still', lean: 0}, {row: 31, preset: 'bend'}, {row: 47, preset: 'still', lean: 0}];

// ---- the camera templates on a setup's own camera (pure in u ∈ [0, 1], smoothstep): {position, target, fov} → the frame's pose
const ss = u => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };
export const MOVE_K = {push: .14, pull: .1, drift: .05, rise: .06};
export function camMove(P, move, u) {
  const p = [...P.position], t = [...P.target], d = t.map((v, i) => v - p[i]), L = Math.hypot(...d) || 1, e = ss(u);
  if (move === 'push') return {...P, position: p.map((v, i) => v + d[i] * MOVE_K.push * e)};
  if (move === 'pull') return {...P, position: p.map((v, i) => v - d[i] * MOVE_K.pull * e)};
  if (move === 'drift') { const side = [d[2] / L, 0, -d[0] / L], s = L * MOVE_K.drift * (e - .5); return {...P, position: p.map((v, i) => v + side[i] * s), target: t.map((v, i) => v + side[i] * s)}; }
  if (move === 'rise') { const h = L * MOVE_K.rise * (e - .5); return {...P, position: [p[0], p[1] + h, p[2]], target: [t[0], t[1] + h, t[2]]}; }
  return P;   // static / tile (the setup's own move already ran in u)
}
// which page tile renders a shot at shot-local u (the `then` setup from thenU on; H6 = the strip, stepped through by u)
export function tileAt(shot, u) { const id = shot.then && u >= shot.thenU ? shot.then : shot.setup, st = SETUPS[id]?.strip; return st ? st[Math.min(st.length - 1, Math.floor(u * st.length))] : id; }

// ---- BRIEF → spec (called by scripts/v2/brief2spec.js when SPEC FLAGS say `preset: lastfloor`). lib = {moods, poses, sizes, words(cues)}: brief2spec's own vocabularies.
const num = x => Number(String(x).replace(',', '.'));
export function notesOf(s) { const o = {}, list = []; for (const x of String(s ?? '').split(/\s+·\s+/).map(q => q.trim()).filter(Boolean)) { const m = /^([A-Za-z]+(?: SEE \d+)?)\s*:\s*(.*)$/.exec(x); if (m) { const k = m[1]; if (k === 'sync') list.push(m[2]); else o[k] = m[2]; } } o.syncs = list; return o; }
export function briefToSpecLF(brief, cues, lib, {slug} = {}) {
  const errors = [], E = (w, m) => errors.push(`${w}: ${m}`), {meta, rows} = brief, words = lib.words;
  if (meta.slug && slug && meta.slug !== slug) E('META', `slug "${meta.slug}" ≠ story folder "${slug}"`);
  if (!rows.length) E('BEATS', 'no table rows');
  const GNEEF_ON = brief.flags?.camera === 'gneef';   // opt-in (docs/CAMERA.md): every beat → cuts (engine/presets/gneefcam.js)
  const onset = t => words.reduce((b, w) => Math.abs(w.start - t) < Math.abs(b - t) ? w.start : b, Infinity);
  const shots = [], emphasis = [], used = new Set(), roles = new Set();
  rows.forEach((r, i) => { const W = `row ${r['#']}`, [a, b] = r.cue.split(/[–—-]/).map(num);
    if (!(a >= 0 && b > a)) { E(W, `bad cue "${r.cue}"`); return; }
    const at = i === 0 ? 0 : onset(a); if (i > 0 && Math.abs(at - a) > .5) E(W, `cue start ${a} is not within 0.5 s of a word onset in cues.json`);
    const n = notesOf(r.notes), setup = n.setup, then = n.then ?? null, st = SETUPS[setup];
    if (!st) E(W, `unknown setup "${setup}" (${Object.keys(SETUPS).join(' | ')})`);
    if (then && !SETUPS[then]) E(W, `unknown then-setup "${then}"`); else if (then && st && SETUPS[then].page !== st.page) E(W, `then "${then}" is on another page than "${setup}" (a cut inside one shot stays on one page)`);
    if (!PLACES.includes(n.place)) E(W, `unknown place "${n.place}" (${PLACES.join(' | ')})`);
    if (!MOVES.includes(r.move)) E(W, `unknown move "${r.move}" (${MOVES.join(' | ')})`);
    if (r.move === 'tile' && st && !st.u && !st.strip) E(W, `move tile: setup ${setup} has no move of its own`);
    if (!lib.moods.includes(r.mood)) E(W, `unknown mood "${r.mood}"`);
    if (!lib.sizes.includes(r.size)) E(W, `unknown size "${r.size}"`);
    if (!SUBJECTS.includes(r.subject)) E(W, `unknown subject "${r.subject}" (${SUBJECTS.join(' | ')})`);
    const pose = r.verb && r.verb !== '-' ? r.verb : null; if (pose && !lib.poses.includes(pose)) E(W, `unknown pose "${pose}" (engine/poses.js)`);
    if (pose && st && !st.actor) E(W, `pose "${pose}" on setup ${setup}: it has no actor`);
    const swap = n.swap ?? null; if (swap && !ROLES[swap]) E(W, `unknown swap role "${swap}"`); if (swap && st && !st.actor) E(W, `swap on setup ${setup}: it has no actor slot`);
    if (n.shot && !SHOT_CODES[n.shot]) E(W, `unknown shot code "${n.shot}"`);
    const vo = r.vo.replace(/\*/g, ''), marked = [...r.vo.matchAll(/\*([^*]+)\*/g)].map(m => m[1]);
    const inRow = words.filter(w => w.start >= at - 1e-6 && w.start < b - 1e-6);
    for (const mw of marked) { const w = inRow.find(x => x.w.toLowerCase().replace(/[^a-z0-9']/g, '') === mw.toLowerCase().replace(/[^a-z0-9']/g, '') && !emphasis.some(e => e.t === x.start)); if (!w) E(W, `*${mw}* is not spoken in ${at}–${b} s`); else emphasis.push({shot: `S${String(r['#']).padStart(2, '0')}`, word: w.w, t: w.start}); }
    const syncs = n.syncs.map(x => { const m = /^(.*?)\s*@\s*([\d.]+)$/.exec(x); return m ? {word: m[1], t: +m[2]} : null; }).filter(Boolean);
    const thenAt = then ? (syncs[1]?.t ?? (at + b) / 2) : null;
    if (st) used.add(st.page); if (swap) roles.add(swap);
    shots.push({id: `S${String(r['#']).padStart(2, '0')}`, at: +at.toFixed(3), loc: st?.page ?? null, place: n.place, setup, ...(then ? {then, thenAt: +thenAt.toFixed(3)} : {}), move: r.move, mood: r.mood, size: r.size,
      code: n.shot ?? null, subject: r.subject, ...(swap ? {swap} : {}), ...(pose ? {pose} : {}), rows: (n.rows ?? '').split('+').map(Number).filter(Boolean), syncs, vo,
      ...(n.standin ? {standin: n.standin} : {}), see: Object.entries(n).filter(([k]) => /^MUST SEE/.test(k)).map(([k, v]) => `${k.replace('MUST SEE ', 'row ')}: ${v}`), ...(GNEEF_ON ? {_n: n, _b: b} : {})}); });
  const end = +(cues.duration + .5).toFixed(3);
  if (GNEEF_ON) { const cut = gneefExpand(shots, words, errors, end); shots.splice(0, shots.length, ...cut); for (const s of shots) { if (s.swap) roles.add(s.swap); for (const w of s.with ?? []) roles.add(w.role); used.add(s.loc); } }
  for (const [i, s] of shots.entries()) { const nx = shots[i + 1]?.at ?? end; if (nx <= s.at) E(s.id, `starts at ${s.at} s, not before the next shot (${nx} s)`); if (s.then) s.thenU = +((s.thenAt - s.at) / (nx - s.at)).toFixed(4); }
  const rowAt = row => shots.find(s => s.rows.includes(row))?.at ?? 0;
  const spec = {slug, preset: PRESET, fps: 30, end, format: 6, labels: false, hero: 'hero', synthetic: !!cues.synthetic, ...(GNEEF_ON ? {camera: 'gneef', post: brief.flags?.post ?? 'cine'} : {}),
    note: `Written by scripts/v2/brief2spec.js (preset lastfloor, engine/presets/lastfloor.js) from stories/${slug}/BRIEF.md (${shots.length} shots). Edit the Brief, not this file.`,
    brief: {title: meta.title, ruleLine: brief.premise?.['rule line'], setting: brief.world?.setting},
    locations: Object.keys(PAGES).filter(p => used.has(p)), cast: {hero: {file: 'cast/hero-beanie.json'}, ...Object.fromEntries([...roles].filter(r => r !== 'hero').map(r => [r, {file: 'cast/lastfloor.json', role: ROLES[r], look: 'a'}]))},
    creatures: Object.entries(CREATURE).map(([name, c]) => ({name, ...c, loc: 'lfGiant'})), stalkTime: STALK_ROWS.map(q => ({t: rowAt(q.row), preset: q.preset, ...(q.lean != null ? {lean: q.lean} : {})})), emphasis, shots};
  return {spec, errors, missing: {locations: [], props: []}, tplLog: []};
}

// ---- REEL 2 (opt-in SPEC FLAGS `camera: gneef`): beats → cuts (docs/CAMERA.md through engine/presets/gneefcam.js) -------------------------------
// Row notes read here (all optional): `setups: R1a FREF/knee/ms/az40 …` (a setup id + recipe: knee | chest | eye = LOW reframe height, cu | mcu | ms | ws = size,
// azN = degrees round the subject from the tile's camera, town = the camera on the far side so the Roots town is behind the subject) · `verbs: point,cheer`
// (engine/poses.js clips, cycled over the cuts) · `with: hero right, goldkid left` (more cast in frame, beside the subject) · `fg: leaves|rope|rail|post|crowd|none`
// · `pace: calm|story|action` (default by mood) · `dutch: y` · `out: y` (push-out: sad / lonely / reveal) · `tilt: tilt|pan` · `prop: puddles|frames|crate` (existing props placed by the subject).
export const FG_DEFAULT = {lfBase: 'leaves', lfHigh: 'leaves', lfTiers: 'rope', lfSky: null, lfGiant: null};
export function parseSetup(tok) { const [id, ...o] = tok.split('/'), r = {id, height: null, size: null, az: 0, town: false};
  for (const x of o) { if (['knee', 'chest', 'eye'].includes(x)) r.height = x; else if (['cu', 'mcu', 'ms', 'ws'].includes(x)) r.size = x; else if (/^az-?\d+$/.test(x)) r.az = +x.slice(2); else if (x === 'town') r.town = true; else r.bad = x; } return r; }
// LIGHT BY RANK (REEL 2, opt-in by camera: 'gneef'; fix list 6): the shared lookv3 post's exposure trim + ColorCorrection per place. Warm golden low sun at the
// Roots, the light dimming and cooling into the Mist (foggy, low saturation), opening through Rain and White, warm gold sun on the Gold tier and above the clouds.
// Luma floor .38 (CAMERA.md) is checked per frame by planShot; the trims stay ≥ .9 so the floor holds.
export const TIERLIGHT = {
  roots: {trim: 1.0, cc: {saturation: .06, contrast: .03, tint: [1.05, 1.0, .9]}},
  mist:  {trim: .92, cc: {saturation: -.28, contrast: -.08, tint: [.95, .99, 1.05]}},
  rain:  {trim: .96, cc: {saturation: -.14, contrast: -.04, tint: [.97, .99, 1.03]}},
  white: {trim: 1.02, cc: {saturation: 0, contrast: 0, tint: [1.02, 1.0, .96]}},
  gold:  {trim: 1.08, cc: {saturation: .14, contrast: .05, tint: [1.1, 1.0, .82]}},
  sky:   {trim: 1.05, cc: {saturation: .1, contrast: .04, tint: [1.08, 1.0, .86]}},
};
export function lightOf(setupId, page) { const m = /^(?:LADDER_)?(MIST|RAIN|WHITE|GOLD)/.exec(setupId); if (m) return m[1].toLowerCase(); if (/^TILT_/.test(setupId)) return 'gold';
  return page === 'lfSky' || page === 'lfGiant' ? 'sky' : 'roots'; }
export function gneefExpand(beats, words, errors, end) {
  const out = [], state = {cut: 0, sinceTilt: 99, roll: 0, last: null}, L = 'abcdefghijklmnop', onsets = words.map(w => w.start);
  beats.forEach((bt, i) => { const n = bt._n ?? {}, a = bt.at, b = beats[i + 1]?.at ?? end, toks = (n.setups ?? [bt.setup, bt.then].filter(Boolean).join(' ')).split(/\s+/).filter(Boolean), sets = toks.map(parseSetup);
    for (const st of sets) { if (!SETUPS[st.id]) errors.push(`${bt.id}: unknown setup "${st.id}" in setups`); if (st.bad) errors.push(`${bt.id}: unknown setup option "${st.bad}" in ${st.id}`); }
    const stressed = bt.syncs.map(x => x.t), wordsIn = onsets.filter(t => t > a + .05 && t < b - .05);
    const starts = splitBeat({a, b, mood: bt.mood, pace: n.pace ?? null, stressed, words: wordsIn});
    const plan = planCuts({row: bt.rows[0], setups: toks, mood: bt.mood, pace: n.pace ?? null, pull: n.out === 'y', dutch: n.dutch === 'y', tilt: n.tilt ?? null, fg: n.fg ?? null}, starts.length, state);
    const verbs = (n.verbs ?? bt.pose ?? '').split(',').map(x => x.trim()).filter(Boolean), withs = (n.with ?? '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const [role, side = 'right'] = x.split(/\s+/); return {role, side}; });
    for (const w of withs) if (!ROLES[w.role]) errors.push(`${bt.id}: unknown role "${w.role}" in with`);
    starts.forEach((t, k) => { const c = plan[k], st = parseSetup(c.setup), page = SETUPS[st.id]?.page ?? null, inS = bt.syncs.filter(x => x.t >= t - .2 && x.t < (starts[k + 1] ?? b));
      const td = bt.code === 'TD', fg = td || bt.size === 'insert' ? null : c.fg === 'none' ? null : c.fg ?? FG_DEFAULT[page] ?? null;
      const sh = {id: bt.id + (starts.length > 1 ? L[k] : ''), beat: bt.id, at: +t.toFixed(3), loc: page, place: SETUPS[st.id]?.page ? bt.place : bt.place, setup: st.id, setupKey: c.setup, move: c.move === 'pull' ? 'pull' : 'push', mood: bt.mood, size: bt.size, code: bt.code, subject: bt.subject,
        ...(bt.swap ? {swap: bt.swap} : {}), ...(withs.length ? {with: withs} : {}), ...(verbs.length ? {pose: verbs[k % verbs.length]} : {}), ...(n.prop || (/^GOLD_/.test(st.id) && st.height) ? {props: [...(n.prop ? n.prop.split(/\s+/) : []), ...(/^GOLD_/.test(st.id) && st.height ? ['banners'] : [])]} : {}), light: lightOf(st.id, page),
        rows: bt.rows, syncs: inS, vo: bt.vo, ...(bt.standin ? {standin: bt.standin} : {}), see: bt.see,
        frame: st.height ? {height: st.height, size: st.size ?? (bt.size === 'close' || bt.size === 'insert' ? 'mcu' : 'ms'), az: st.az, town: st.town} : null,
        cam: {move: c.move, amt: c.amt, punch: c.punch, roll: c.roll, fg, height: st.height ?? 'tile', size: st.height ? (st.size ?? (bt.size === 'close' || bt.size === 'insert' ? 'mcu' : 'ms')) : bt.size}};
      out.push(sh); }); });
  return out;
}
export {GNEEF};
