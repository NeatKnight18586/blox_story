// scripts/v2/ywa-reel-spec.js — brief2spec's REEL mode for stories whose Brief uses the Greek locations (`loc: TH|AG|HO`): BRIEF.md rows are SHOTS (45), each is staged by
// engine/ywapresets.js (size -> shotkit camera type, `loc:` -> theatre / agora / house kit, CAST roles -> the greek5 stage's actors) and cut on the VO word onsets in cues.json.
// Pure: ywaReelSpec(brief, cues, ctx) -> {spec, errors, soft, missing}. Errors = hard (the CLI exits 1). `soft` = the ASSUMPTION / MISSING list the reel report prints (the closest existing
// picture is rendered; nothing is built for it, LESSONS 0). Generalises scripts/v2/reel2spec.js (the sea-rope reel mode): the spec carries `ywaReel` (a reel timeline of staged views) + a
// plain `shots` table for v2:plan; the reel renderer (scripts/v2/ywa-reel.js) draws the views through engine/fixtures/greek5.
import {SHOTS, TYPE_OF_SIZE, LOCS, SUBJECT, ROLE} from '../../engine/ywapresets.js';
import {panelViews} from '../../engine/ywapanel.js';
import {layoutViews} from '../../engine/ywalayout.js';   // YWA-REEL-4: opt-in `camera: layout` (BRIEF META) = every shot is its layout.json camera + cast, exactly   // YWA-REEL-3: opt-in `camera: panel` (BRIEF META) = every shot is its board panel
import {MOOD_NAMES as MOODS_OK} from '../../engine/mood6.js';
import {MOVES as CAM_MOVES} from '../../engine/shotkit.js';

const SIZES = ['wide', 'medium', 'close', 'detail', 'topdown'], norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, ''), num = x => Number(String(x).replace(',', '.'));
export const FPS_REEL = 15;
const MOVE_OF = {push: 'push', drift: 'drift', rise: 'rise', orbit: 'orbit', static: 'static', pull: 'drift', pan: 'drift', hold: 'static'};

// `sync: lose to MEDUSA… forgets you` -> the first ALL-CAPS word (>= 2 letters) is the SYNC word
export const syncWord = notes => { const s = /sync\s*:\s*([^·]*)/i.exec(notes ?? '')?.[1] ?? ''; return (s.match(/[A-Z][A-Z']{1,}/g) ?? [])[0]?.toLowerCase() ?? null; };
export const locOf = notes => /(?:^|·)\s*loc\s*:\s*(\w+)/i.exec(notes ?? '')?.[1]?.toUpperCase() ?? null;

// marks in a stage (reel v2): '@' = the SYNC word, '@+.3' / '@-.2' = offset seconds, '@s1' / '@s1+.2' = the 2nd *stressed* word of the shot (script.txt *word*); a list entry [mark, ...] becomes the view fraction u (faces / poses / pet eyes),
// acts / blinkAt / crowd + statue events become shot-local SECONDS (the reel stage evaluates them at lt). Pure.
const MARK = /^@(?:s(\d+))?([+-]\d*\.?\d+)?$/;
function resolveMarks(stage, sync, dur, stress, from, to) {
  const sec = v => { if (typeof v !== 'string') return v; const m = MARK.exec(v); if (!m) return v; const base = m[1] != null ? (stress[+m[1]] ?? sync) : sync; return +Math.max(0, base + (m[2] ? num(m[2]) : 0)).toFixed(3); };
  const uOf = v => typeof v === 'string' ? +Math.min(1, Math.max(0, (sec(v) / dur - from) / Math.max(1e-6, to - from))).toFixed(4) : v, lst = l => l?.map(e => [uOf(e[0]), ...e.slice(1)]);
  const ev = o => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'to' || k === 'order' ? v : sec(v)]));
  return {...stage, ...(stage.crowd ? {crowd: Object.fromEntries(Object.entries(stage.crowd).map(([k, v]) => [k, ev(v)]))} : {}), ...(stage.statuesGone ? {statuesGone: ev(stage.statuesGone)} : {}), ...(stage.platesAt ? {platesAt: lst(stage.platesAt)} : {}),
    ...(stage.pet ? {pet: {...stage.pet, ...(stage.pet.eyes ? {eyes: lst(stage.pet.eyes)} : {}), ...(stage.pet.lift0 != null ? {lift0: sec(stage.pet.lift0)} : {})}} : {}),
    actors: (stage.actors ?? []).map(a => ({...a, ...(a.blinkAt != null ? {blinkAt: sec(a.blinkAt)} : {}), ...(a.faces ? {faces: lst(a.faces)} : {}), ...(a.poses ? {poses: lst(a.poses)} : {}), ...(a.acts ? {acts: a.acts.map(c => ({...c, t: sec(c.t)}))} : {})}))};
}

// the *stressed* words of script.txt (global shot-local times are taken per shot): [{t, w}] aligned line by line with cues.json lines
export function stressTimes(script, cues) {
  const out = [], lines = script.split('\n').filter(l => l.trim()), cl = cues.lines ?? [];
  lines.forEach((line, i) => { let on = false; const ws = cl[i]?.words ?? []; line.trim().split(/\s+/).forEach((tk, j) => { const n = (tk.match(/\*/g) ?? []).length, was = on; if (n % 2 === 1) on = !on; if ((was || n > 0) && ws[j]) out.push({t: ws[j].start, w: norm(tk)}); }); });
  return out;
}

export function ywaReelSpec(brief, cues, {slug, words, end = null, script = '', board = null, layout = null}) {
  const LAYOUT = /layout/i.test(brief.meta?.camera ?? '') && layout?.shots, PANEL = !LAYOUT && /panel/i.test(brief.meta?.camera ?? '') && Array.isArray(board), layoutLog = [];
  const stressAll = script ? stressTimes(script, cues) : [];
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
    const dur = +(Math.min(c1 + .4, end0) - at).toFixed(3), syncT = +(hit.start - at).toFixed(3), stress = stressAll.filter(x => x.t >= c0 - .3 && x.t < c1 + .3).map(x => +(x.t - at).toFixed(3));
    shots.push({id: 'S' + String(n).padStart(2, '0'), n, t0: at, c0, c1, vo: r.vo, mood: r.mood, size: r.size, move: mv, loc, night: !!P.night, out: !!P.out, sync: {word: sw, t: +hit.start.toFixed(3), local: syncT}, stress, punch: [...new Set([syncT, ...stress])].sort((a, b) => a - b), notes: (r.notes ?? '').slice(0, 400),
      views: (LAYOUT && layout.shots.find(b => b.shot === n) ? (() => { const Ls = layout.shots.find(b => b.shot === n), wd = tok => { const w = words.find(x => x.start >= c0 - .6 && x.start < c1 + .6 && x.n.startsWith(tok)); return w ? +(w.start - at).toFixed(3) : null; }; const r = layoutViews(Ls, P, {dur, word: wd}); layoutLog.push({n, log: r.log, views: r.views.map(v => `${v.name}@${v.t}`)}); return r.views; })() : PANEL && board.find(b => b.n === n) ? panelViews(board.find(b => b.n === n), {views: P.views, dur}, a => { if (typeof a !== 'string') return a; if (a.startsWith('w:')) { const w = words.find(x => x.start >= c0 - .6 && x.start < c1 + .6 && x.n.startsWith(a.slice(2))); return w ? w.start - at : syncT; } const m = MARK.exec(a); return m ? +Math.max(0, (m[1] != null ? (stress[+m[1]] ?? syncT) : syncT) + (m[2] ? num(m[2]) : 0)).toFixed(3) : syncT; }) : P.views).map((v, k, all) => ({...(v.panel ? {panel: v.panel, ...(v.fx ? {fx: v.fx} : {}), ...(v.maskActor ? {maskActor: v.maskActor} : {}), ...(v.keep ? {keep: true} : {})} : {}), from: v.from ?? 0, type: v.type ?? TYPE_OF_SIZE[r.size], subjects: v.subjects, angle: v.angle ?? null, framing: v.framing ?? null, move: v.move ?? mv, cam: v.cam ?? null, ...(v.face ? {face: v.face} : {}), ...(v.gain != null ? {gain: v.gain} : {}), ...(v.roll ? {roll: v.roll} : {}), ...(v.fg ? {fg: true} : {}), ...(v.ots ? {ots: v.ots} : {}), ...(v.layout ? {layout: v.layout, name: v.name} : {}), ...(v.fx ? {fx: v.fx} : {}), stage: v.stage, ...(k === 0 ? {} : {})})),
      assume: P.assume ?? [], miss: P.miss ?? []});
  });
  if (!rows.length) E('BEATS', 'no table rows');
  shots.forEach((s, k) => { s.t1 = shots[k + 1]?.t0 ?? end0; s.dur = +(s.t1 - s.t0).toFixed(3); s.views = s.views.map((v, k, all) => ({...v, stage: resolveMarks(v.stage, s.sync.local, s.dur, s.stress, v.from ?? 0, all[k + 1]?.from ?? 1)})); });
  for (const s of shots) { if (s.dur > 6) soft.push(`${s.id}: ${s.dur} s hold is long (a new picture should land every ~3 s)`); }
  for (const s of shots) { for (const x of s.miss) soft.push(`${s.id} MISSING: ${x}`); for (const x of s.assume) soft.push(`${s.id} ASSUMPTION: ${x}`); }
  // D6 sound (spec.sfxCues / sfxSilence, scripts/v2/sfx.py): the snake hiss under shot 1, a soft tick on every blink, the crowd murmur in the theatre, 0.7 s of silence before shot 29, the cheer on shot 43
  // CAMERA STANDARD (owner C1): a cut on every stressed / sync word (same setup, tighter punch-in, stage reelFrame), plus fill cuts so story beats run ~1.0-1.3 s and emotion / payoff ~1.7 s
  if (!LAYOUT) for (const sh of shots) { const gap = ['emotion', 'payoff', 'awe'].includes(sh.mood) ? 1.7 : 1.15, vstarts = sh.views.map(v => (v.from ?? 0) * sh.dur), cuts = [];
    const near = t => [0, ...vstarts, ...cuts, sh.dur].some(x => Math.abs(x - t) < .5);
    for (const p of [...new Set([sh.sync.local, ...sh.stress])].sort((a, b) => a - b)) { const t = +(p - .04).toFixed(3); if (t > .3 && t < sh.dur - .45 && !near(t)) cuts.push(t); }
    const pts = () => [0, ...vstarts, ...cuts, sh.dur].sort((a, b) => a - b); for (let k = 0; k < 8; k++) { const P = pts(); let best = null; for (let i = 0; i + 1 < P.length; i++) if (P[i + 1] - P[i] > gap * 1.6 && (!best || P[i + 1] - P[i] > best[1] - best[0])) best = [P[i], P[i + 1]]; if (!best) break; cuts.push(+((best[0] + best[1]) / 2).toFixed(3)); }
    sh.cuts = [...new Set(cuts)].sort((a, b) => a - b); }
  if (LAYOUT) for (const sh of shots) sh.cuts = [];
  const cutTotal = shots.reduce((a, x) => a + 1 + x.cuts.length + (x.views.length - 1), 0); if (!LAYOUT && (cutTotal < 80 || cutTotal > 110)) soft.push(`cuts: ${cutTotal} (owner band 80-110)`);
  const cues3 = [], sil = [], byN = n => shots.find(x => x.n === n);
  if (byN(1)) cues3.push([0, 'hiss', +Math.min(byN(1).dur + .2, 4).toFixed(2)]);
  for (const sh of shots) for (const v of sh.views) for (const a of v.stage.actors ?? []) if (typeof a.blinkAt === 'number') { const tt = +(sh.t0 + a.blinkAt).toFixed(3); if (!cues3.some(c => c[1] === 'tick' && c[0] === tt)) cues3.push([tt, 'tick']); }
  for (const sh of shots) if (sh.loc === 'TH') { const last = cues3.findLast(c => c[1] === 'murmur'); if (last && last[0] + last[2] >= sh.t0 - .05 && last[0] + last[2] + sh.dur <= last[0] + 8) last[2] = +(last[2] + sh.dur).toFixed(2); else cues3.push([sh.t0, 'murmur', +sh.dur.toFixed(2)]); }
  if (byN(29)) sil.push([+(byN(29).t0 - .7).toFixed(3), +byN(29).t0.toFixed(3)]);
  if (byN(43)) cues3.push([byN(43).t0, 'cheer', 3]);
  cues3.sort((a, b) => a[0] - b[0]);
  const PLAN_FROM = {position: [0, 70, 20], target: [0, 0, -300], fov: 60};
  const spec = {slug, fps: FPS_REEL, format: 8, lengthVariant: 'sea', labels: false, cues: `stories/${slug}/cues.json`, end: end0,
    note: `Written by scripts/v2/brief2spec.js (REEL mode, Greek locations) from stories/${slug}/BRIEF.md (${shots.length} shots). Edit the Brief, not this file.`,
    brief: {title: brief.meta.title, ruleLine: brief.premise['rule line'], palette: brief.world.palette, colourScript: brief.world['colour script']},
    sfxCues: cues3, sfxSilence: sil, cast: {}, emphasis6: shots.map(s => ({word: s.sync.word, t: s.sync.t, shot: s.id})), effects: [],
    shots: shots.map(s => ({id: s.id, at: s.t0, move: 'static-drift', duration: s.dur, size: s.size === 'detail' ? 'close' : s.size === 'topdown' ? 'wide' : s.size, ywa: true, mood: s.mood, see: [s.vo], vo: s.vo, cue: [s.c0, s.c1], loc: s.loc, why: `${s.id} ${s.loc} ${s.size} ${s.move}: ${s.vo}`.slice(0, 200), from: PLAN_FROM})),
    ywaReel: {layoutLog, cutTotal, fps: FPS_REEL, w: 270, h: 480, end: end0, shots}};
  return {spec, errors, soft};
}
