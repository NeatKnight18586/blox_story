// scripts/v2/ywa-reel-spec.js — brief2spec's REEL mode for stories whose Brief uses the Greek locations (`loc: TH|AG|HO`): BRIEF.md rows are SHOTS (45), each is staged by
// engine/ywapresets.js (size -> shotkit camera type, `loc:` -> theatre / agora / house kit, CAST roles -> the greek5 stage's actors) and cut on the VO word onsets in cues.json.
// Pure: ywaReelSpec(brief, cues, ctx) -> {spec, errors, soft, missing}. Errors = hard (the CLI exits 1). `soft` = the ASSUMPTION / MISSING list the reel report prints (the closest existing
// picture is rendered; nothing is built for it, LESSONS 0). Generalises scripts/v2/reel2spec.js (the sea-rope reel mode): the spec carries `ywaReel` (a reel timeline of staged views) + a
// plain `shots` table for v2:plan; the reel renderer (scripts/v2/ywa-reel.js) draws the views through engine/fixtures/greek5.
import {SHOTS, TYPE_OF_SIZE, LOCS, SUBJECT, ROLE} from '../../engine/ywapresets.js';
import {MOOD_NAMES as MOODS_OK} from '../../engine/mood6.js';
import {MOVES as CAM_MOVES} from '../../engine/shotkit.js';

const SIZES = ['wide', 'medium', 'close', 'detail', 'topdown'], norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, ''), num = x => Number(String(x).replace(',', '.'));
export const FPS_REEL = 15;
const MOVE_OF = {push: 'push', drift: 'drift', rise: 'rise', orbit: 'orbit', static: 'static', pull: 'drift', pan: 'drift', hold: 'static'};

// `sync: lose to MEDUSA… forgets you` -> the first ALL-CAPS word (>= 2 letters) is the SYNC word
export const syncWord = notes => { const s = /sync\s*:\s*([^·]*)/i.exec(notes ?? '')?.[1] ?? ''; return (s.match(/[A-Z][A-Z']{1,}/g) ?? [])[0]?.toLowerCase() ?? null; };
export const locOf = notes => /(?:^|·)\s*loc\s*:\s*(\w+)/i.exec(notes ?? '')?.[1]?.toUpperCase() ?? null;

function resolveMarks(stage, sync, dur) {   // '@' / '@+.9' (the SYNC word's time inside the shot) -> seconds
  const T = v => (typeof v === 'string' && v.startsWith('@') ? +Math.max(0, sync + (v.length > 1 ? num(v.slice(1)) : 0)).toFixed(3) : v);
  return {...stage, actors: (stage.actors ?? []).map(a => ({...a, ...(a.blinkAt ? {blinkAt: T(a.blinkAt)} : {})}))};
}

export function ywaReelSpec(brief, cues, {slug, words, end = null}) {
  const errors = [], soft = [], E = (w, m) => errors.push(`${w}: ${m}`), rows = brief.rows, shots = []; let lastAt = -1;
  const end0 = end ?? +(cues.duration + .85).toFixed(3);
  rows.forEach((r, i) => {
    const n = +r['#'], R = `shot ${n}`, m = /^(\d+(?:[.,]\d+)?)\s*[–—-]\s*(\d+(?:[.,]\d+)?)$/.exec(r.cue);
    if (!m) { E(`${R} (cue)`, `"${r.cue}" is not "start–end" seconds`); return; }
    const [c0, c1] = [num(m[1]), num(m[2])];
    if (!SIZES.includes(r.size)) E(`${R} (size)`, `unknown size "${r.size}" (${SIZES.join(' | ')})`);
    if (!MOODS_OK.includes(r.mood)) E(`${R} (mood)`, `unknown mood "${r.mood}"`);
    const near = i === 0 ? {start: 0} : words.reduce((b, w) => Math.abs(w.start - c0) < Math.abs(b.start - c0) ? w : b, {start: Infinity});
    if (Math.abs(near.start - c0) > .5) { E(`${R} (cue)`, `start ${c0} s is ${Math.abs(near.start - c0).toFixed(2)} s from the nearest word onset in cues.json`); return; }
    const at = +near.start.toFixed(3); if (at <= lastAt) E(`${R} (cue)`, `starts at ${at} s, not after the previous shot (${lastAt} s)`); lastAt = at;
    const win = words.filter(w => w.start >= c0 - .5 && w.start < c1 + .5), sw = syncWord(r.notes), hit = sw ? win.find(x => x.n === norm(sw) || x.n === norm(sw.replace(/'s$/, ''))) : null;
    if (!hit) { E(`${R} (notes)`, `sync word ${sw ? `"${sw}"` : '(none: write sync: … WORD …)'} is not spoken in cues.json within ${c0}–${c1} s`); return; }
    const loc = locOf(r.notes); if (!LOCS.includes(loc)) E(`${R} (notes)`, `loc: ${loc ?? '(none)'} (${LOCS.join(' | ')})`);
    const P = SHOTS[n]; if (!P) { E(`${R}`, `no staging preset in engine/ywapresets.js (SHOTS[${n}])`); return; }
    if (P.views.some(v => v.stage?.set !== loc)) soft.push(`${R}: staging set ${P.views.map(v => v.stage?.set).join('/')} differs from the Brief's loc ${loc} (the staging wins; Brief note)`);
    const mv = MOVE_OF[r.move]; if (!mv || !CAM_MOVES[mv]) E(`${R} (move)`, `unknown move "${r.move}" (no shotkit move)`);
    const subs = (r.subject ?? '').split(',').map(x => x.trim()).filter(Boolean);
    for (const s of subs) { const k = s.toUpperCase().replace(/[^A-Z -]/g, '').trim(); if (!(k in SUBJECT) && !(k in ROLE) && !/STATUES?|CROWD|TOWNSFOLK|TABLE|BANNER|KIDS?|BUS|JAR|SNAKE|HAIR|FEET|HAND|CLASS|STUDENTS|PLATES?|MIRROR|PLINTH|SUNDIAL/.test(k)) soft.push(`${R}: subject "${s}" has no stage mapping (the staging preset decides what is shown)`); }
    const dur = +(Math.min(c1 + .4, end0) - at).toFixed(3), syncT = +(hit.start - at).toFixed(3);
    shots.push({id: 'S' + String(n).padStart(2, '0'), n, t0: at, c0, c1, vo: r.vo, mood: r.mood, size: r.size, move: mv, loc, night: !!P.night, sync: {word: sw, t: +hit.start.toFixed(3), local: syncT}, notes: (r.notes ?? '').slice(0, 400),
      views: P.views.map((v, k, all) => ({from: v.from ?? 0, type: v.type ?? TYPE_OF_SIZE[r.size], subjects: v.subjects, angle: v.angle ?? null, framing: v.framing ?? null, move: v.move ?? mv, cam: v.cam ?? null, stage: v.stage, ...(k === 0 ? {} : {})})),
      assume: P.assume ?? [], miss: P.miss ?? []});
  });
  if (!rows.length) E('BEATS', 'no table rows');
  shots.forEach((s, k) => { s.t1 = shots[k + 1]?.t0 ?? end0; s.dur = +(s.t1 - s.t0).toFixed(3); s.views = s.views.map(v => ({...v, stage: resolveMarks(v.stage, s.sync.local, s.dur)})); });
  for (const s of shots) { if (s.dur > 6) soft.push(`${s.id}: ${s.dur} s hold is long (a new picture should land every ~3 s)`); }
  for (const s of shots) { for (const x of s.miss) soft.push(`${s.id} MISSING: ${x}`); for (const x of s.assume) soft.push(`${s.id} ASSUMPTION: ${x}`); }
  const PLAN_FROM = {position: [0, 70, 20], target: [0, 0, -300], fov: 60};
  const spec = {slug, fps: FPS_REEL, format: 8, lengthVariant: 'sea', labels: false, cues: `stories/${slug}/cues.json`, end: end0,
    note: `Written by scripts/v2/brief2spec.js (REEL mode, Greek locations) from stories/${slug}/BRIEF.md (${shots.length} shots). Edit the Brief, not this file.`,
    brief: {title: brief.meta.title, ruleLine: brief.premise['rule line'], palette: brief.world.palette, colourScript: brief.world['colour script']},
    cast: {}, emphasis6: shots.map(s => ({word: s.sync.word, t: s.sync.t, shot: s.id})), effects: [],
    shots: shots.map(s => ({id: s.id, at: s.t0, move: 'static-drift', duration: s.dur, size: s.size === 'detail' ? 'close' : s.size === 'topdown' ? 'wide' : s.size, ywa: true, mood: s.mood, see: [s.vo], vo: s.vo, cue: [s.c0, s.c1], loc: s.loc, why: `${s.id} ${s.loc} ${s.size} ${s.move}: ${s.vo}`.slice(0, 200), from: PLAN_FROM})),
    ywaReel: {fps: FPS_REEL, w: 270, h: 480, end: end0, shots}};
  return {spec, errors, soft};
}
