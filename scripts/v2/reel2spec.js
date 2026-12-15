// scripts/v2/reel2spec.js — brief2spec's REEL mode (SPEC FLAGS `sea: reel`, owner 2026-12-16): BRIEF.md rows are SHOTS (about 45 for an episode), each names a PRESET
// (engine/seapresets.js: the golden deck cameras DS-Ad / DS-A2d / DS-B / DS-C / DS-E2 or an approved spectacle camera H4 F3 D5 R8 D1 M1 E1 B2 F11 F11b), actors on the
// deck set's marks, acting verbs (acting6 / r6keys names → animlib clips) and a light. Pure: reelSpec(brief, cues, ctx) → {spec, errors, soft}. Errors = hard (the CLI exits 1);
// `soft` = reported flags (a verb with no clip, a row the picture only approximates), never blocking.
// Row grammar (the standard BEATS columns):  # | cue start–end | VO with one or more *words* (the first = the SYNC word) | mood | size | move (-) | subject | verb | expression (-) | effect (-) | notes
//   subject  hero · sister · captain · crew, `a+b` for a pair, `-` for a spectacle shot        verb  `[actor:]verb [@ word]` separated by `;` (default actor = the subject, default word = the SYNC word)
//   notes    `preset: DS-B` · `light: dusk|night` · `rows: 11-12` (the lock rows this shot covers) · `place: SISTER R` | `place: CREW01 -10.5 0 turn 15` · `flag: text` (soft) · free text
import {GOLDEN_IDS, SPECTACLE, DECK, clipOf, NO_CLIP, presetOf, marksFor, trackFor, goldenTemplates, SETUP_SUBJECTS} from '../../engine/seapresets.js';
import {MOOD_NAMES} from '../../engine/mood6.js';
import {readFileSync} from 'node:fs';

const SIZES = ['wide', 'medium', 'close', 'insert', 'ecu'], LIGHTS = ['dusk', 'night'], norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, ''), num = x => Number(String(x).replace(',', '.'));
const PLAN_FROM = {position: [0, 70, 20], target: [0, 0, -300], fov: 60};   // plan stub only (the reel renderer draws the presets, never this camera)

export function reelSpec(brief, cues, {slug, root = '.', words, golden, setFrames, staging}) {
  const errors = [], soft = [], E = (w, m) => errors.push(`${w}: ${m}`), tpl = goldenTemplates(golden, setFrames), rows = brief.rows, shots = [];
  let lastAt = -1, seen = new Set();
  rows.forEach((r, i) => {
    const R = `shot ${r['#']}`, m = /^(\d+(?:[.,]\d+)?)\s*[–—-]\s*(\d+(?:[.,]\d+)?)$/.exec(r.cue);
    if (!m) { E(`${R} (cue)`, `"${r.cue}" is not "start–end" seconds`); return; }
    const [c0, c1] = [num(m[1]), num(m[2])];
    if (!SIZES.includes(r.size)) E(`${R} (size)`, `unknown size "${r.size}"`); if (!MOOD_NAMES.includes(r.mood)) E(`${R} (mood)`, `unknown mood "${r.mood}"`);
    const near = i === 0 ? {start: 0} : words.reduce((b, w) => Math.abs(w.start - c0) < Math.abs(b.start - c0) ? w : b, {start: Infinity});
    if (Math.abs(near.start - c0) > .5) { E(`${R} (cue)`, `start ${c0} s is ${Math.abs(near.start - c0).toFixed(2)} s from the nearest word onset in cues.json`); return; }
    const at = +near.start.toFixed(3); if (at <= lastAt) E(`${R} (cue)`, `starts at ${at} s, not after the previous shot (${lastAt} s)`); lastAt = at;
    const em = [...r.vo.matchAll(/\*([^*]+)\*/g)].map(x => x[1].trim()), win = words.filter(w => w.start >= c0 - .5 && w.start < c1 + .5), hits = em.map(e => win.find(x => x.n === norm(e)));
    if (!em.length || hits.some(h => !h)) { E(`${R} (VO words)`, `the SYNC word ${em.find((e, k) => !hits[k]) ? `"${em.find((e, k) => !hits[k])}"` : '(none: mark it *word*)'} is not spoken in cues.json within ${c0}–${c1} s`); return; }
    const toks = (r.notes ?? '').split(/[;·]/).map(x => x.trim()).filter(Boolean), val = k => { const t = toks.find(x => new RegExp(`^${k}\\s*:`, 'i').test(x)); return t ? t.replace(/^[^:]+:\s*/, '').trim() : null; };
    const presetName = val('preset'), light = val('light') ?? 'dusk', flags = toks.filter(x => /^flag\s*:/i.test(x)).map(x => x.replace(/^flag\s*:\s*/i, ''));
    if (!LIGHTS.includes(light)) E(`${R} (notes)`, `light: ${light} (dusk | night)`);
    const P = presetName ? presetOf(presetName, tpl) : null;
    if (!P) { E(`${R} (notes)`, `preset: "${presetName ?? '(none)'}" is not registered (${[...GOLDEN_IDS, ...Object.keys(SPECTACLE)].join(' | ')}); a row with no fitting preset gets \`flag:\` and the nearest preset, never a new kit`); return; }
    const old = (val('rows') ?? '').split(/[,]/).flatMap(x => { const g = /^(\d+)\s*[-–]\s*(\d+)$/.exec(x.trim()); return g ? Array.from({length: +g[2] - +g[1] + 1}, (_, k) => +g[1] + k) : /^\d+$/.test(x.trim()) ? [+x.trim()] : []; });
    for (const o of old) { if (seen.has(o)) E(`${R} (rows)`, `lock row ${o} is already covered by an earlier shot`); seen.add(o); }
    const shot = {id: 'S' + String(r['#']).padStart(2, '0'), n: +r['#'], rows: old, t0: at, c0, c1, vo: r.vo.replace(/\*/g, ''), word: hits[0].word ?? em[0], wordT: +hits[0].start.toFixed(3), words: em.map((e, k) => ({word: e, t: +hits[k].start.toFixed(3)})),
      mood: r.mood, size: r.size, light, camera: presetName, flags};
    if (P.kind === 'spectacle') {
      shot.kind = 'view'; shot.world = P.world; shot.what = P.what; if (P.clip) { shot.clip = P.clip; shot.n0 = P.n0 ?? 0; } else shot.view = P.view;
      if (r.subject && r.subject !== '-') soft.push(`${R}: subject "${r.subject}" ignored (a spectacle camera shows its own world)`);
      if (r.verb && r.verb !== '-') soft.push(`${R}: verb "${r.verb}" ignored on a spectacle camera (no deck actors)`);
    } else {
      shot.kind = 'deck'; shot.tpl = {id: P.id, setup: P.setup, yaw: P.yaw, params: P.params, turn: P.turn, dress: P.dress ?? null, flatH: P.flatH ?? null, clip: P.clip ?? null, golden: P.camera};
      const subj = (r.subject ?? '').split('+').map(x => x.trim().toLowerCase()).filter(x => x && x !== '-');
      const ids = subj.map(s => DECK.roles[s]); subj.forEach((s, k) => { if (!ids[k]) E(`${R} (subject)`, `unknown role "${s}" (${Object.keys(DECK.roles).join(' | ')})`); });
      if (ids.length !== P.n) E(`${R} (subject)`, `${presetName} (${P.setup}) frames ${P.n} subject${P.n > 1 ? 's' : ''}, the row names ${ids.length}`);
      shot.subjects = ids;
      const override = {}; for (const t of toks.filter(x => /^place\s*:/i.test(x))) { const g = /^place\s*:\s*(\w+)\s+(?:([A-Z_]+)|(-?[\d.]+)\s+(-?[\d.]+))(?:\s+turn\s+(-?[\d.]+))?$/i.exec(t);
        if (!g || !(DECK.roles[g[1].toLowerCase()] || DECK.actors.includes(g[1].toUpperCase()))) { E(`${R} (notes)`, `${t}: place: <role> <MARK | a b> [turn deg]`); continue; }
        const id = DECK.roles[g[1].toLowerCase()] ?? g[1].toUpperCase(), mk = g[2] ? DECK.marks[g[2].toUpperCase()] : {a: +g[3], b: +g[4]}; if (!mk) { E(`${R} (notes)`, `${t}: unknown mark ${g[2]} (${Object.keys(DECK.marks).join(' | ')})`); continue; }
        override[id] = {a: mk.a, b: mk.b, ...(g[5] != null ? {turn: +g[5]} : mk.turn != null ? {turn: mk.turn} : {})}; }
      shot.marks = marksFor(ids, P, override);
      const acts = {};
      for (const v of (r.verb ?? '').split(';').map(x => x.trim()).filter(x => x && x !== '-')) {
        const g = /^(?:(\w+)\s*:\s*)?([a-z0-9_]+)(?:\s*@\s*(\S+))?$/i.exec(v); if (!g) { E(`${R} (verb)`, `"${v}" is not [actor:]verb [@ word]`); continue; }
        const who = g[1] ? (DECK.roles[g[1].toLowerCase()] ?? g[1].toUpperCase()) : ids[0], verb = g[2].toLowerCase(), wt = g[3] ? (shot.words.find(w => norm(w.word) === norm(g[3])) ?? words.find(w => w.start >= c0 - .5 && w.start < c1 + .5 && w.n === norm(g[3]))) : shot.words[0];
        if (!DECK.actors.includes(who)) { E(`${R} (verb)`, `unknown actor "${g[1]}"`); continue; } if (!wt) { E(`${R} (verb)`, `the word "${g[3]}" is not spoken in this shot`); continue; }
        const clip = clipOf(verb);
        if (!clip) { if (NO_CLIP.includes(verb)) { soft.push(`${R}: verb ${verb} has no animlib clip (stays idle) → fix list`); shot.flags.push(`no clip: ${verb}`); } else E(`${R} (verb)`, `unknown verb "${verb}"`); continue; }
        (acts[who] ??= []).push({t: +Math.max(0, (wt.t ?? wt.start) - at).toFixed(3), verb, clip}); }
      shot.acts = Object.fromEntries(Object.entries(acts).map(([k, a]) => [k, a])); shot.tracks = Object.fromEntries(Object.entries(acts).map(([k, a]) => [k, trackFor(a)]));
    }
    shots.push(shot);
  });
  if (!rows.length) E('BEATS', 'no table rows');
  const end0 = +(cues.duration + .85).toFixed(3);
  shots.forEach((s, k) => { s.t1 = shots[k + 1]?.t0 ?? end0; s.dur = +(s.t1 - s.t0).toFixed(3); });
  for (const s of shots) { if (s.t0 < 12 && s.dur > 6) soft.push(`${s.id}: ${s.dur} s hold is long (a new picture should land every ~3 s)`); }
  const spec = {slug, fps: 60, format: 8, lengthVariant: 'sea', captionStyle: 'pop-shorts-v7', labels: false, world: `stories/${slug}/world.js`, look: 'day', cues: `stories/${slug}/cues.json`, end: end0,
    note: `Written by scripts/v2/brief2spec.js (REEL mode) from stories/${slug}/BRIEF.md (${shots.length} shots). Edit the Brief, not this file.`,
    brief: {title: brief.meta.title, ruleLine: brief.premise['rule line'], palette: brief.world.palette, colourScript: brief.world['colour script'], setting: brief.world.setting},
    cast: {}, emphasis6: shots.flatMap(s => s.words.map(w => ({word: w.word, t: w.t, shot: s.id}))), effects: [],
    shots: shots.map(s => ({id: s.id, at: s.t0, move: 'static-drift', duration: s.dur, size: s.size === 'ecu' ? 'close' : s.size, sea: true, mood: s.mood, see: [s.vo], vo: s.vo, cue: [s.c0, s.c1], rows: s.rows, why: `${s.id} ${s.camera}: ${s.vo}`.slice(0, 200), from: PLAN_FROM})),
    ocean: staging.ocean, clue: staging.clue, krakenAt: staging.krakenAt, deck: staging.deck, knots: staging.knots, fleet: {}, kraken: {}, under: {}, whirl: {}, tod: 'dusk', sea: true,
    seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaStages: {file: `stories/${slug}/stages.json`, sets: `stories/${slug}/sets.json`},
    seaReel: {fps: 60, set: DECK.set, shots}};
  return {spec, errors, soft, covered: [...seen].sort((a, b) => a - b)};
}
export const loadReelInputs = (root, slug, words) => ({slug, root, words, golden: JSON.parse(readFileSync(`${root}/tests/v2/golden-shots.json`, 'utf8')), setFrames: JSON.parse(readFileSync(`${root}/stories/${slug}/sets.json`, 'utf8')).sets[0].frames,
  staging: JSON.parse(readFileSync(`${root}/stories/${slug}/staging.json`, 'utf8'))});
void SETUP_SUBJECTS;
