// scripts/v2/acts-captions.js — MOTION KIT captions plan (docs/MOTION.md, opt-in spec `captions: true` on a layout v3 spec; engine/acts.js captionChunks /
// captionAt / captionLayout). Per frame: the 1-3 words on screen (word by word from the shot's spoken words), CAPS on the board = stressed (pops bigger), the box
// in the 58-70 % band nudged off every cast face (the faces projected from the board camera + the acts plan, pure: no page). A shot with `captions: false` stays clean.
// The words are burned into the REEL / final only (scripts/v2/lf-motion-collect.py), never into clay.
//   node scripts/v2/acts-captions.js --spec <episode.json> [--out <captions.json>] [--every 1]
import {readFileSync, writeFileSync} from 'node:fs';
import {layoutShots, totalFrames} from '../../engine/timeline.js';
import {camAt, projectPoint, camBasis} from '../../engine/lflayout.js';
import * as K from '../../engine/acts.js';

export function captionsPlan(spec, {every = 1} = {}) { const fps = spec.fps ?? 30, shots = layoutShots(spec), total = totalFrames(shots), frames = {}, plans = new Map(), soft = [];
  if (!spec.captions) return {fps, frames, soft: ['spec has no captions: true'], total};
  const shotOf = f => shots.findLast(s => f >= s.start) ?? shots[0];
  for (let f = 0; f < total; f += every) { const s = shotOf(f), z = s.lay; if (!z?.v3 || z.captions === false) continue; const t = f / fps, key = `${z.n}|${z.scene}`;
    if (!plans.has(key)) { const tok = String(z.vo ?? '').split(/\s+/).filter(x => K.normW(x)), ws = z.words ?? [], same = tok.length === ws.length && tok.every((x, i) => K.normW(x) === ws[i].n);
      const words = ws.map((w, i) => ({w: same ? tok[i] : w.w, t: w.t})), stress = (z.caps ?? []).map(c => c.word);   // the board's VO text = the display (punctuation breaks a chunk, CAPS = stressed)
      const cast = (z.insCast ?? z.cast).filter(c => c.who !== 'giant' && (c.who !== 'town' || c.act?.length)).map(c => ({...c, who: c.who === 'town' ? 'new13' : c.who}));
      plans.set(key, {chunks: K.captionChunks(words, {stress, end: z.shotT0 + z.shotDur}), R: K.planCast(cast, {words: (z.words ?? []).map(w => ({n: w.n, t: w.t - z.shotT0})), dur: z.shotDur, seed: z.n})}); }
    const {chunks, R} = plans.get(key), cap = K.captionAt(chunks, t); if (!cap) continue;
    const u = Math.min(1, Math.max(0, (t - z.shotT0) / Math.max(.05, z.shotDur))), cam = camAt(z.cam, z.move, u, {fovK: z.fovK}), C = {...cam, basis: camBasis(cam)}, proj = p => projectPoint(C, p);
    const faces = Object.values(R.plans).map(P => K.headBox(proj, K.posAt(P, t - z.shotT0), P.k)).filter(Boolean), L = K.captionLayout(cap, faces, {t});
    if (L.faceOverlap > 0) soft.push(`frame ${f} (${s.id}): the caption still touches a face (${L.faceOverlap})`); frames[f] = {...L, shot: s.id, faces: faces.map(b => b.map(v => +v.toFixed(3)))}; }
  return {fps, total, every, style: K.CAPTION, frames, soft: [...new Set(soft)].slice(0, 40)}; }

if (import.meta.url === `file://${process.argv[1]}`) { const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
  const specPath = arg('spec'), spec = JSON.parse(readFileSync(specPath, 'utf8')), out = arg('out', specPath.replace(/\.json$/, '') + '-captions.json'), r = captionsPlan(spec, {every: +arg('every', 1)});
  writeFileSync(out, JSON.stringify(r)); console.log(`captions: ${Object.keys(r.frames).length} frame(s) with words → ${out}${r.soft.length ? '; soft: ' + r.soft.length : ''}`); }
