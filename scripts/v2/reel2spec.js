// scripts/v2/reel2spec.js — brief2spec's REEL mode (SPEC FLAGS `sea: reel`, owner 2026-12-16): BRIEF.md rows are SHOTS (about 45 for an episode), each names a PRESET
// (engine/seapresets.js: the golden deck cameras DS-Ad / DS-A2d / DS-B / DS-C / DS-E2 or an approved spectacle camera H4 F3 D5 R8 D1 M1 E1 B2 F11 F11b), actors on the
// deck set's marks, acting verbs (acting6 / r6keys names → animlib clips) and a light. Pure: reelSpec(brief, cues, ctx) → {spec, errors, soft}. Errors = hard (the CLI exits 1);
// `soft` = reported flags (a verb with no clip, a row the picture only approximates), never blocking.
// Row grammar (the standard BEATS columns):  # | cue start–end | VO with one or more *words* (the first = the SYNC word) | mood | size | move (-) | subject | verb | expression (-) | effect (-) | notes
//   subject  hero · sister · captain · crew, `a+b` for a pair, `-` for a spectacle shot        verb  `[actor:]verb [@ word]` separated by `;` (default actor = the subject, default word = the SYNC word)
//   notes    `preset: DS-B` · `light: dusk|night` · `rows: 11-12` (the lock rows this shot covers) · `place: SISTER R` | `place: CREW01 -10.5 0 turn 15` · `flag: text` (soft) · free text
import {VERB, NO_POSE} from '../../engine/sealayout.js';
import {GOLDEN_IDS, SPECTACLE, SETCAMS, KIDS, DECK, clipOf, actingOf, ACTOR_SEED, NO_CLIP, presetOf, marksFor, trackFor, goldenTemplates, SETUP_SUBJECTS} from '../../engine/seapresets.js';
import {MOOD_NAMES} from '../../engine/mood6.js';
import {readFileSync, existsSync} from 'node:fs';
import {layoutSpec, SCALES} from '../../engine/sealayout.js';   // opt-in `camera: layout` (docs/STORYBOARD.md): the reel is COPIED from stories/<slug>/board/layout.json
import {splitCuts, recipeFor, capRotMoves, stressedWords, beatOf} from '../../engine/camrecipe.js';

const SIZES = ['wide', 'medium', 'close', 'insert', 'ecu'], LIGHTS = ['dusk', 'night'], norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, ''), num = x => Number(String(x).replace(',', '.'));
const PLAN_FROM = {position: [0, 70, 20], target: [0, 0, -300], fov: 60};   // plan stub only (the reel renderer draws the presets, never this camera)

export function reelSpec(brief, cues, {slug, root = '.', words, golden, setFrames, staging, layout = null}) {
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
    if (!P) { E(`${R} (notes)`, `preset: "${presetName ?? '(none)'}" is not registered (${[...GOLDEN_IDS, ...Object.keys(SPECTACLE), ...Object.keys(SETCAMS)].join(' | ')}); a row with no fitting preset gets \`flag:\` and the nearest preset, never a new kit`); return; }
    const old = (val('rows') ?? '').split(/[,]/).flatMap(x => { const g = /^(\d+)\s*[-–]\s*(\d+)$/.exec(x.trim()); return g ? Array.from({length: +g[2] - +g[1] + 1}, (_, k) => +g[1] + k) : /^\d+$/.test(x.trim()) ? [+x.trim()] : []; });
    for (const o of old) { if (seen.has(o)) E(`${R} (rows)`, `lock row ${o} is already covered by an earlier shot`); seen.add(o); }
    const shot = {id: 'S' + String(r['#']).padStart(2, '0'), n: +r['#'], rows: old, t0: at, c0, c1, vo: r.vo.replace(/\*/g, ''), word: hits[0].word ?? em[0], wordT: +hits[0].start.toFixed(3), words: em.map((e, k) => ({word: e, t: +hits[k].start.toFixed(3)})),
      mood: r.mood, size: r.size, light, camera: presetName, flags};
    if (P.kind === 'spectacle') {
      shot.kind = 'view'; shot.world = P.world; shot.what = P.what; if (P.clip) { shot.clip = P.clip; shot.n0 = P.n0 ?? 0; } else shot.view = P.view;
      if (r.subject && r.subject !== '-') soft.push(`${R}: subject "${r.subject}" ignored (a spectacle camera shows its own world)`);
      if (r.verb && r.verb !== '-') soft.push(`${R}: verb "${r.verb}" ignored on a spectacle camera (no deck actors)`);
    } else {
      shot.kind = 'deck';
      const setcam = P.kind === 'setcam', base = tpl['DS-Ad'];   // a SET CAMERA (engine/seapresets.js SETCAMS) builds on the DS-Ad frame's set machinery (marks / dressing flags) and overrides its camera
      shot.tpl = setcam ? {id: base.id, setup: base.setup, yaw: base.yaw, params: base.params, turn: 0, dress: null, flatH: P.flatH ?? null, nbDeck: P.nbDeck ?? null, noLine: true, clip: null, golden: null, custom: P.name}
        : {id: P.id, setup: P.setup, yaw: P.yaw, params: P.params, turn: P.turn, dress: P.dress ?? null, flatH: P.flatH ?? null, clip: P.clip ?? null, golden: P.camera};
      if (setcam) shot.cam = {name: P.name, ...(P.p ? {p: P.p, t: P.t, fov: P.fov} : {}), ...(P.hands ? {hands: {...P.hands}} : {})};
      const subj = (r.subject ?? '').split('+').map(x => x.trim().toLowerCase()).filter(x => x && x !== '-');
      const ids = subj.map(s => DECK.roles[s]); subj.forEach((s, k) => { if (!ids[k]) E(`${R} (subject)`, `unknown role "${s}" (${Object.keys(DECK.roles).join(' | ')})`); });
      if (!setcam && ids.length !== P.n) E(`${R} (subject)`, `${presetName} (${P.setup}) frames ${P.n} subject${P.n > 1 ? 's' : ''}, the row names ${ids.length}`);
      shot.subjects = ids;
      const roleOf = x => DECK.roles[String(x).toLowerCase()] ?? String(x).toUpperCase(), ALL = [...DECK.actors, ...KIDS];
      const override = {}, placed = new Set(); for (const t of toks.filter(x => /^place\s*:/i.test(x))) { const g = /^place\s*:\s*(\w+)\s+(?:([A-Z_]+)|(-?[\d.]+)\s+(-?[\d.]+))(?:\s+turn\s+(-?[\d.]+))?$/i.exec(t);
        if (!g || !ALL.includes(roleOf(g[1]))) { E(`${R} (notes)`, `${t}: place: <role> <MARK | a b> [turn deg]`); continue; }
        const id = roleOf(g[1]), mk = g[2] ? DECK.marks[g[2].toUpperCase()] : {a: +g[3], b: +g[4]}; if (!mk) { E(`${R} (notes)`, `${t}: unknown mark ${g[2]} (${Object.keys(DECK.marks).join(' | ')})`); continue; }
        override[id] = {a: mk.a, b: mk.b, ...(g[5] != null ? {turn: +g[5]} : mk.turn != null ? {turn: mk.turn} : {})}; placed.add(id); }
      shot.marks = marksFor(ids, setcam ? {setup: 'ONE', turn: 0, marks: {}} : P, override);
      for (const id of ALL) if (!shot.marks[id]) shot.marks[id] = {a: -30, b: 0, turn: 0};   // kids: off the patch, hidden below
      const here = new Set(setcam ? [...ids, ...placed] : [...DECK.actors, ...ids, ...placed]); shot.here = [...here];   // a golden shot: the four deck actors are on the patch (and act); a set camera: only who the row places
      shot.hide = setcam ? ALL.filter(id => !here.has(id)) : KIDS.filter(id => !here.has(id));
      // ---- the extras: rope line / hand knots / soup line / nets / tentacle / blindfolds (parts/sealine.js) ----
      const T0 = at, rel = w => /^-?[\d.]+$/.test(w) ? +w : (() => { const f = shot.words.find(x => norm(x.word) === norm(w)) ?? words.find(x => x.start >= c0 - .5 && x.start < c1 + .5 && x.n === norm(w)); if (!f) { E(`${R} (extras)`, `the word "${w}" is not spoken in this shot`); return 0; } return +((f.t ?? f.start) - T0).toFixed(3); })();
      const ex = {}, kv = str => Object.fromEntries(str.split(/\s+/).filter(x => x.includes('=')).map(x => x.split('=')));
      const fT = shot.tpl.flatH ?? 4, ropeTok = val('rope');
      if (ropeTok) { const st = ropeTok.split(',').map(x => x.trim()).filter(Boolean).map(x => { const g = /^(taut|slack|tug|free|lift)(?:@([\w.']+))?(?:=([\d.]+))?(?:\*(\d+))?$/.exec(x); if (!g) { E(`${R} (rope)`, `"${x}" is not state[@time|word][=value][*n] (taut slack tug free lift)`); return null; }
          const o = {}; if (g[1] === 'lift') o.to = +(g[3] ?? 3); if (g[1] === 'tug') { o.n = +(g[4] ?? 2); if (g[3]) o.amp = +g[3]; } return [g[2] != null ? rel(g[2]) : 0, g[1], o]; }).filter(Boolean);
        const from = (val('ropefrom') ?? '').split(/\s+/).filter(Boolean).map(Number), to = (val('ropeto') ?? '').split(/\s+/).filter(Boolean).map(Number), ra = +(val('ropeat') ?? 0), hold = val('hold'), holdb = val('holdb'), hs = h => { const [r0, sd] = h.split(/\s+/); return {actor: roleOf(r0), side: sd ?? 'right'}; };
        ex.ropes = [{id: 'r1', from: from.length === 3 ? from : [ra, 13.85, 3.1], to: to.length === 3 ? to : [ra, 19.95, fT + .2], r: +(val('roper') ?? .3), states: st, ...(hold ? {holdA: hs(hold)} : {}), ...(holdb ? {holdB: hs(holdb)} : {})}]; }
      const dr = val('drift'); if (dr) { const q = dr.split(/\s+/); ex.drift = {d: +q[0], t0: q[1] != null ? rel(q[1]) : 0, t1: q[2] != null ? rel(q[2]) : +(c1 - at + .4).toFixed(3)}; }
      const kn = toks.filter(x => /^knot\s*:/i.test(x)).map(x => x.replace(/^knot\s*:\s*/i, '')); if (kn.length) ex.knots = kn.map((x, k) => { const m2 = /^(\w+)\s+(?:(overhand|figure8|bowline|reef)\s+)?(\w+)(?:\s+(both|left|right))?(?:\s+scale=([\d.]+))?(?:\s+@([\w.']*)-([\w.']*))?$/.exec(x);
        if (!m2) { E(`${R} (knot)`, `"${x}" is not: <perfect|lumpy|cut|open|slip> [kind] <role> [both|left|right] [scale=n] [@from-to]`); return null; }
        return {id: 'k' + k, state: m2[1], kind: m2[2] ?? 'reef', actor: roleOf(m2[3]), side: m2[4] ?? 'both', scale: +(m2[5] ?? .2), show: [m2[6] ? rel(m2[6]) : -1, m2[7] ? rel(m2[7]) : 1e9], seed: 2 + k, t0: m2[6] ? rel(m2[6]) : 0}; }).filter(Boolean);
      if (val('soup') != null || toks.some(x => /^soup$/i.test(x))) ex.soup = {A: {a: -7, b: 10.5}, B: {a: 7, b: 10.5}, h: 5.6, run: {t0: 0, t1: +(c1 - at).toFixed(2), from: .12, to: .88}};
      const nets = val('nets'); if (nets) ex.nets = nets.split(',').map(x => x.trim().split(/\s+/).map(Number)).filter(q => q.length === 2).map(([a0, a1]) => ({A: {a: a0, b: 12.2}, B: {a: a1, b: 12.2}, h: 3.4}));
      const tc = val('tentacle'); if (tc != null) { const q = kv(tc); ex.tentacle = {on: 'r1', f: +(q.f ?? .6), t0: q.t0 != null ? rel(q.t0) : 0, wraps: +(q.wraps ?? 2.5), dur: +(q.dur ?? 1.6)}; if (!ex.ropes) E(`${R} (tentacle)`, 'a tentacle needs a rope: line'); }
      const bl = val('blind'); if (bl) ex.blind = bl.split(/\s+/).map(roleOf);
      const rl = val('roll'); if (rl) { const q = rl.split(/\s+/).map(Number); ex.roll = {from: q[0], to: q[1] ?? q[0], t0: 0, t1: +(c1 - at + .4).toFixed(2)}; }
      if (ex.drift) ex.drift.riders = [...here].filter(id => (shot.marks[id]?.b ?? 0) >= 11);   // whoever stands on the sister's ship drifts with it
      const nd = val('nbdeck'); if (nd != null || toks.some(x => /^nbdeck$/i.test(x))) shot.tpl.nbDeck = {depth: 8}; const fl = val('flat'); if (fl) shot.tpl.flatH = +fl;
      shot.extras = ex;
      // ---- acting: every visible character gets a verb at its SYNC word (acting6 R6 keys with idle life between; animlib for wave / laugh / dance); none named → a small head nod ----
      const acts = {};
      for (const v of (r.verb ?? '').split(';').map(x => x.trim()).filter(x => x && x !== '-')) {
        const g = /^(?:(\w+)\s*:\s*)?([a-z0-9_]+)(?:\s*@\s*(\S+))?$/i.exec(v); if (!g) { E(`${R} (verb)`, `"${v}" is not [actor:]verb [@ word]`); continue; }
        const who = g[1] ? roleOf(g[1]) : ids[0], verb = g[2].toLowerCase(), wt = g[3] ? (shot.words.find(w => norm(w.word) === norm(g[3])) ?? words.find(w => w.start >= c0 - .5 && w.start < c1 + .5 && w.n === norm(g[3]))) : shot.words[0];
        if (!ALL.includes(who)) { E(`${R} (verb)`, `unknown actor "${g[1]}"`); continue; } if (!wt) { E(`${R} (verb)`, `the word "${g[3]}" is not spoken in this shot`); continue; }
        const src = actingOf(verb);
        if (!src) { if (NO_CLIP.includes(verb)) { soft.push(`${R}: verb ${verb} has no acting6 / animlib source (stays idle) → fix list`); shot.flags.push(`no clip: ${verb}`); } else E(`${R} (verb)`, `unknown verb "${verb}"`); continue; }
        (acts[who] ??= []).push({t: +Math.max(0, (wt.t ?? wt.start) - at).toFixed(3), verb, ...src}); }
      for (const id of here) if (!acts[id]) acts[id] = [{t: +((shot.words[0].t) - at + .12 * (ACTOR_SEED[id] ?? 1) % .5).toFixed(3), verb: 'head_nod', src: 'acting6', auto: true}];
      // an actor with an animlib verb (wave / laugh / dance) plays the animlib track for the whole shot (every verb of his that has a clip + idle life on the idle); every other actor plays acting6 R6 keys
      shot.engine = {}; shot.tracks = {};
      for (const [k, list] of Object.entries(acts)) { if (list.some(x => x.src === 'animlib')) { shot.engine[k] = 'animlib'; shot.tracks[k] = trackFor(list.map(x => ({...x, clip: x.clip ?? clipOf(x.verb)})).filter(x => x.clip)); } else shot.engine[k] = 'acting6'; }
      shot.acts = acts;
    }
    shots.push(shot);
  });
  if (!rows.length) E('BEATS', 'no table rows');
  const end0 = +(cues.duration + .85).toFixed(3);
  shots.forEach((s, k) => { s.t1 = shots[k + 1]?.t0 ?? end0; s.dur = +(s.t1 - s.t0).toFixed(3); });
  // ---- STORYBOARD (opt-in SPEC FLAGS `camera: layout`, engine/sealayout.js): every setup = its board panel EXACTLY (cast marks, poses, props, camera pos / look / vfov / roll), the listed move, the punch-ins on the CAPS words'
  // cue times and the listed inserts / reverses. Rough panels (23 24 26 27 43: the eye, the dive, the whirlpool seen from above / the fleet from above) keep the closest real asset view (a spectacle preset) and are listed.
  if (brief.flags?.camera === 'layout') {
    const LY = layout?.shots ?? []; if (!LY.length) E('camera: layout', 'stories/' + slug + '/board/layout.json is missing');
    const KEEP_VIEW = new Set([23, 24, 26, 27, 43]), SIZE = {WS: 'wide', MS: 'medium', MCU: 'medium', CU: 'close', ECU: 'ecu', INSERT: 'insert'}, ALL = [...DECK.actors, ...KIDS];
    shots.forEach(s => { const L = LY.find(x => x.shot === s.n); if (!L) { E(`shot ${s.n} (layout)`, 'no panel in layout.json'); return; }
      const word = tok => { const f = words.find(w => w.start >= s.t0 - .05 && w.start < s.t1 && w.n === tok); return f ? +f.start.toFixed(3) : null; };
      s.size = SIZE[L.size.split(' ')[0]] ?? 'wide'; s.camera2 = 'layout';
      if (KEEP_VIEW.has(s.n)) {   // rough panel: the preset's real view, the board's listed punch-ins as lens cuts
        const ps = [...(L.cuts ?? '').matchAll(/punch (\d+)% on "([^"]+)"/g)].map(m => ({t: word(norm(m[2].split(/\s+/)[0])), pct: +m[1] / 100})).filter(x => x.t != null && x.t > s.t0 + .1 && x.t < s.t1 - .15), edges = [s.t0, ...ps.map(x => x.t), s.t1];
        s.cuts = edges.slice(0, -1).map((t0, k) => ({k, t0: +t0.toFixed(3), t1: +edges[k + 1].toFixed(3), dur: +(edges[k + 1] - t0).toFixed(3), punch: k ? ps[k - 1].pct : 0, stressed: k > 0, id: `${s.id}c${k + 1}`, beat: 'calm', move: /push out/.test(L.move) ? 'push-out' : 'push-in', amount: /push out/.test(L.move) ? .07 : .05, roll: 0, rollTo: 0, ease: 'in-out', lens: true}));
        s.rough = `panel ${s.n}: ${s.camera} (closest real asset view; the board's camera is not copied)`; s.flags.push(s.rough); return; }
      const sp = layoutSpec(L, {t0: s.t0, t1: s.t1}, word, s.extras ?? {}); for (const c of sp.seq) if (c.ins?.reverse) (sp.refCams ??= {})[c.ins.reverse] = LY.find(x => x.shot === c.ins.reverse)?.camera ?? null; const ids = sp.cast.map(c => c.id).filter(Boolean), old = s;
      s.kind = 'deck'; delete s.view; delete s.clip; delete s.world; delete s.what; s.layout = sp; s.subjects = ids.slice(0, 1); s.here = ids; s.hide = ALL.filter(id => !ids.includes(id)); s.extras = sp.extras; s.fg = null; s.cam = null;
      s.tpl = s.tpl ?? {id: 'DS-Ad', setup: 'ONE', yaw: -10, params: {head: .12, eyeTop: .48, x: .5, el: -6}, turn: 0, dress: null, flatH: 2.2, nbDeck: null, noLine: true, clip: null, golden: null, custom: 'LAYOUT'};
      const acts = {}, eng = {}, trk = {};
      sp.cast.forEach(c => { if (!c.id) return; const v = VERB[c.pose]; if (v) (acts[c.id] ??= []).push({t: .1, verb: v, ...actingOf(v)}); else if (NO_POSE.includes(c.pose)) soft.push(`shot ${s.n}: pose ${c.pose} (${c.who}) = idle life (no ${c.pose} clip)`); });
      for (const [id, list] of Object.entries(old.acts ?? {})) if (ids.includes(id)) for (const x of list) if (!x.auto) (acts[id] ??= []).push(x);
      for (const id of ids) { if (!acts[id]) acts[id] = [{t: +((s.words[0].t) - s.t0 + .12 * (ACTOR_SEED[id] ?? 1) % .5).toFixed(3), verb: 'head_nod', src: 'acting6', auto: true}]; if (old.engine?.[id] === 'animlib') { eng[id] = 'animlib'; trk[id] = old.tracks[id]; } else eng[id] = 'acting6'; }
      s.acts = acts; s.engine = eng; s.tracks = trk; s.marks = Object.fromEntries(ALL.map(id => [id, {a: -30, b: 0, turn: 0}]));
      s.cuts = sp.seq.map(c => ({k: c.k, t0: c.t0, t1: c.t1, dur: +(c.t1 - c.t0).toFixed(3), punch: c.pct, stressed: c.kind === 'punch', id: c.id, beat: 'story', move: c.dolly > 0 ? 'push-in' : c.dolly < 0 ? 'push-out' : 'static', amount: Math.abs(c.dolly), roll: L.camera.roll ?? 0, rollTo: L.camera.roll ?? 0, ease: 'in-out', lens: c.kind === 'punch', kind: c.kind, word: c.word ?? null, ins: c.ins ?? null}));
      s.camera = 'LAYOUT ' + L.size; });
    soft.push(`camera: layout — ${shots.filter(s => s.layout).length} setups copied from the board, ${shots.filter(s => s.rough).length} rough panels on the closest real view`);
  }
  // ---- CAMERA.md recipe (opt-in SPEC FLAGS `camera: gneef`, engine/camrecipe.js): every SETUP (row) → CUTS on the stressed words (cues.json *marks* + the row's *words*), punch-ins inside the setup,
  // a start + end pose recipe per cut (push-in default, push-out / tilt / pan from the move column or `moves:`, dutch on the hook + tension), a foreground layer (`fg:`), the light pass (`light pass` in the renderer)
  if (brief.flags?.camera === 'gneef') {
    const cueStress = stressedWords(cues), allRec = [];
    shots.forEach((s, k) => { const r = rows.find(q => +q['#'] === s.n) ?? {}, toks = (r.notes ?? '').split(/[;·]/).map(x => x.trim()).filter(Boolean), val = key => { const t = toks.find(x => new RegExp(`^${key}\\s*:`, 'i').test(x)); return t ? t.replace(/^[^:]+:\s*/, '').trim() : null; };
      const stressed = [...cueStress.filter(w => w.t >= s.t0 && w.t < s.t1), ...s.words.map(w => ({n: norm(w.word), t: w.t}))], ons = words.filter(w => w.start >= s.t0 && w.start < s.t1).map(w => ({t: +w.start.toFixed(3)}));
      const cv = val('cuts'), o = {}; if (cv) { if (/^\d+$/.test(cv)) o.n = +cv; else o.at = cv.split(/\s+/).map(wd => { if (/^-?[\d.]+$/.test(wd)) return s.t0 + +wd; const f = s.words.find(x => norm(x.word) === norm(wd)) ?? words.find(x => x.start >= s.t0 - .05 && x.start < s.t1 && x.n === norm(wd)); if (!f) { E(`shot ${s.n} (cuts)`, `the word "${wd}" is not spoken in this setup`); return null; } return f.t ?? f.start; }).filter(x => x != null); }
      const bt = val('beat'); if (bt) o.beat = bt; const rk = val('rigk'); if (rk) s.rigK0 = +rk;
      const cuts = splitCuts({t0: s.t0, t1: s.t1, mood: s.mood}, stressed, ons, o), mv = (val('moves') ?? '').split(/\s+/).filter(Boolean), m0 = r.move && r.move !== '-' ? r.move : null, hook = toks.some(x => /^hook$/i.test(x)), du = val('dutch');
      const fgv = (val('fg') ?? '').split(/\s+/).filter(Boolean), fg = fgv[0] && fgv[0] !== 'none' ? {kind: fgv[0], side: fgv[1] === 'left' ? -1 : 1} : null;
      s.cuts = cuts.map((c, i) => { const rc = recipeFor(c, {mood: s.mood, beat: o.beat, move: mv[i] ?? mv[mv.length - 1] ?? m0 ?? 'push', hook, side: (k % 2 ? -1 : 1), lens: s.kind === 'view'}); if (du != null) { rc.roll = +du * (k % 2 ? -1 : 1); rc.rollTo = rc.roll + Math.sign(rc.roll) * 1.5; } allRec.push(rc); return {...c, id: `${s.id}c${i + 1}`, beat: o.beat ?? beatOf(s.mood), ...rc}; });
      s.fg = fg; s.camera2 = 'gneef'; });
    const down = capRotMoves(allRec); if (down.length) soft.push(`camera: ${down.length} tilt / pan moves inside 4 cuts of the previous one became push-ins (CAMERA.md cap)`);
    let q = 0; for (const s of shots) for (const c of s.cuts) Object.assign(c, {move: allRec[q].move, amount: allRec[q++].amount});
    for (const s of shots) for (const c of s.cuts) { const B = {calm: [.7, 3.0], story: [.5, 1.8], action: [.3, .9]}[c.beat]; if (c.dur > B[1] + .6) soft.push(`${c.id}: ${c.dur} s is long for a ${c.beat} cut (CAMERA.md ${B[0]}–${B[1]} s)`); }
  }
  for (const s of shots) { if (s.t0 < 12 && s.dur > 6) soft.push(`${s.id}: ${s.dur} s hold is long (a new picture should land every ~3 s)`); }
  const spec = {slug, fps: 60, format: 8, lengthVariant: 'sea', captionStyle: 'pop-shorts-v7', labels: false, world: `stories/${slug}/world.js`, look: 'day', cues: `stories/${slug}/cues.json`, end: end0,
    note: `Written by scripts/v2/brief2spec.js (REEL mode) from stories/${slug}/BRIEF.md (${shots.length} shots). Edit the Brief, not this file.`,
    brief: {title: brief.meta.title, ruleLine: brief.premise['rule line'], palette: brief.world.palette, colourScript: brief.world['colour script'], setting: brief.world.setting},
    cast: {}, emphasis6: shots.flatMap(s => s.words.map(w => ({word: w.word, t: w.t, shot: s.id}))), effects: [],
    shots: shots.map(s => ({id: s.id, at: s.t0, move: 'static-drift', duration: s.dur, size: s.size === 'ecu' ? 'close' : s.size, sea: true, mood: s.mood, see: [s.vo], vo: s.vo, cue: [s.c0, s.c1], rows: s.rows, why: `${s.id} ${s.camera}: ${s.vo}`.slice(0, 200), from: PLAN_FROM})),
    ocean: staging.ocean, clue: staging.clue, krakenAt: staging.krakenAt, deck: staging.deck, knots: staging.knots, fleet: staging.fleet ?? {}, kraken: {}, under: {}, whirl: {}, tod: 'dusk', sea: true,
    seaCast: {kit: 'store6', strict: true, open: true, yaw: 180, hideStandIns: true, extras: ['TODDLER', 'KID01', 'KID02', 'KID03']}, seaStages: {file: `stories/${slug}/stages.json`, sets: `stories/${slug}/sets.json`},
    seaReel: {fps: 60, set: DECK.set, shots}};
  return {spec, errors, soft, covered: [...seen].sort((a, b) => a - b)};
}
export const loadReelInputs = (root, slug, words) => ({slug, root, words, golden: JSON.parse(readFileSync(`${root}/tests/v2/golden-shots.json`, 'utf8')), setFrames: JSON.parse(readFileSync(`${root}/stories/${slug}/sets.json`, 'utf8')).sets[0].frames,
  staging: JSON.parse(readFileSync(`${root}/stories/${slug}/staging.json`, 'utf8')), layout: existsSync(`${root}/stories/${slug}/board/layout.json`) ? JSON.parse(readFileSync(`${root}/stories/${slug}/board/layout.json`, 'utf8')) : null});
void SETUP_SUBJECTS;
