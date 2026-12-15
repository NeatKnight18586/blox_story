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
export const PRESET = 'lastfloor';
export const TOWN = 89668928964280;
export const PICKS = {mist: [84549432, 17811728329], rain: [100180827708289], white: [138194213064990], gold: [11882184982]};   // W-SETS 2 best per tier (run 49602971355)
const HW = 'engine/fixtures/lastfloor/hookworld.html';
export const PAGES = {
  lfBase: {place: 'ROOTS', page: `${HW}?set=hp&rows=1,2&towns=${TOWN}`},
  lfHigh: {place: 'STALK', page: `${HW}?set=hp&rows=3&towns=${TOWN}&haze=lastfloor3k2&land=1&cshadow=1&ground=green4`},
  lfTiers: {place: 'TIERS', page: `${HW}?set=sets&w2=1&towns=${TOWN}&sets=` + Object.entries(PICKS).map(([k, v]) => `${k}:${v.join(',')}`).join(';')},
  lfGiant: {place: 'LAST FLOOR', page: 'engine/fixtures/lastfloor/rig3c.html?giant=v3d'},
};
const S = (page, actor = null, o = {}) => ({page, actor, ...o});
export const SETUPS = {
  R1a: S('lfBase', 'hero', {approved: 'HOOK row 1'}), FREF: S('lfBase', 'hero'), R2a: S('lfBase', 'hero', {u: true}), R2b: S('lfBase', 'hero', {u: true, approved: 'HOOK row 2'}), R2c: S('lfBase', 'hero', {u: true}),
  R3a: S('lfHigh', null, {u: true}), R3b: S('lfHigh', null, {u: true, approved: 'HOOK row 3'}), R3c: S('lfHigh', null, {u: true}),
  ...Object.fromEntries(['MIST', 'RAIN', 'WHITE', 'GOLD'].flatMap(T => [[`${T}_W1`, S('lfTiers', 'kid', {tier: T.toLowerCase()})], [`${T}_G`, S('lfTiers', 'kid', {tier: T.toLowerCase()})], [`LADDER_${T}`, S('lfTiers', 'kid', {tier: T.toLowerCase()})]])),
  TILT_0: S('lfTiers', 'kid', {tier: 'gold', lean: 0}), TILT_8: S('lfTiers', 'kid', {tier: 'gold', lean: 8}), TILT_B: S('lfTiers', 'kid', {tier: 'gold', lean: 'bend'}),
  H1: S('lfGiant'), H2: S('lfGiant'), H3: S('lfGiant'), H4: S('lfGiant'), H5: S('lfGiant'), H7: S('lfGiant'), H6: S('lfGiant', null, {strip: ['H6a', 'H6b', 'H6c', 'H6d', 'H6e', 'H6f']}),
};
export const MOVES = ['static', 'push', 'pull', 'drift', 'rise', 'tile'];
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
      ...(n.standin ? {standin: n.standin} : {}), see: Object.entries(n).filter(([k]) => /^MUST SEE/.test(k)).map(([k, v]) => `${k.replace('MUST SEE ', 'row ')}: ${v}`)}); });
  const end = +(cues.duration + .5).toFixed(3);
  for (const [i, s] of shots.entries()) { const nx = shots[i + 1]?.at ?? end; if (nx <= s.at) E(s.id, `starts at ${s.at} s, not before the next shot (${nx} s)`); if (s.then) s.thenU = +((s.thenAt - s.at) / (nx - s.at)).toFixed(4); }
  const rowAt = row => shots.find(s => s.rows.includes(row))?.at ?? 0;
  const spec = {slug, preset: PRESET, fps: 30, end, format: 6, labels: false, hero: 'hero', synthetic: !!cues.synthetic,
    note: `Written by scripts/v2/brief2spec.js (preset lastfloor, engine/presets/lastfloor.js) from stories/${slug}/BRIEF.md (${shots.length} shots). Edit the Brief, not this file.`,
    brief: {title: meta.title, ruleLine: brief.premise?.['rule line'], setting: brief.world?.setting},
    locations: Object.keys(PAGES).filter(p => used.has(p)), cast: {hero: {file: 'cast/hero-beanie.json'}, ...Object.fromEntries([...roles].filter(r => r !== 'hero').map(r => [r, {file: 'cast/lastfloor.json', role: ROLES[r], look: 'a'}]))},
    creatures: Object.entries(CREATURE).map(([name, c]) => ({name, ...c, loc: 'lfGiant'})), stalkTime: STALK_ROWS.map(q => ({t: rowAt(q.row), preset: q.preset, ...(q.lean != null ? {lean: q.lean} : {})})), emphasis, shots};
  return {spec, errors, missing: {locations: [], props: []}, tplLog: []};
}
