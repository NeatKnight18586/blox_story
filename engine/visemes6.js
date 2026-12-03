// engine/visemes6.js — R2b MOUTH FLAPS from cues.json word timings (opt-in: an actor with `talk: true`; OFF by default). Pure.
// A word's letters → a short viseme run (the face pack's 6 mouths, data/roblox.json faces.visemes: rest · mbp · o · a · e · u), spread over
// the word's [start, end]; every mouth holds ≥ MIN_HOLD frames (60 fps), gaps between words close to `rest`. The face name for a frame
// is engine/facepack.js faceName(expression, viseme) = 'expr|vis' (the expression's eyes + brows, the viseme mouth).
//   visemeTrack(cues, {lines, fps}) → [[t, vis], …]   visemeAt(track, t) → vis | null (null = not talking: the expression's own mouth)
export const VISEMES = ['rest', 'mbp', 'o', 'a', 'e', 'u'];
export const VIS6 = {fps: 60, minHold: 4, gapRest: .06};   // minHold 4 frames = 67 ms
// letters → visemes: closed lips m/b/p, rounded o / w-q-u, open a, spread e / i / y, the rest of the consonants a small 'rest'-like open
const MAP = {m: 'mbp', b: 'mbp', p: 'mbp', o: 'o', w: 'u', q: 'u', u: 'u', a: 'a', e: 'e', i: 'e', y: 'e', f: 'e', v: 'e', s: 'e', c: 'e', z: 'e', r: 'o', h: 'a', l: 'e'};
export function wordVisemes(w) {
  const out = []; for (const ch of String(w).toLowerCase().replace(/[^a-z]/g, '')) { const v = MAP[ch]; if (v && v !== out.at(-1)) out.push(v); }
  return out.length ? out : ['a'];
}
export function visemeTrack(cues, {lines = null, fps = VIS6.fps, minHold = VIS6.minHold} = {}) {
  const raw = [];
  for (const ln of cues?.lines ?? []) { if (lines && !lines.includes(ln.line)) continue;
    for (const w of ln.words ?? []) { const vs = wordVisemes(w.w), d = (w.end - w.start) / vs.length;
      if (raw.length && w.start - raw.at(-1)[0] > VIS6.gapRest) raw.push([w.start - VIS6.gapRest, 'rest']);
      vs.forEach((v, i) => raw.push([w.start + i * d, v])); raw.push([w.end, 'rest']); } }
  const tr = [];   // every mouth holds >= minHold frames: a change that comes too soon is dropped; equal neighbours merge
  for (const [t, v] of raw) { if (tr.length && (t - tr.at(-1)[0]) * fps < minHold - 1e-6) continue; if (tr.length && tr.at(-1)[1] === v) continue; tr.push([+t.toFixed(4), v]); }
  return tr;
}
export function visemeAt(track, t) { let v = null; for (const [s, x] of track ?? []) { if (s > t) break; v = x; } return v; }
// the shortest hold in a track (frames): the restraint check of the flap
export function minHoldFrames(track, fps = VIS6.fps) { let m = Infinity; for (let i = 1; i < track.length; i++) m = Math.min(m, (track[i][0] - track[i - 1][0]) * fps); return m; }
