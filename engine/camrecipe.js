// engine/camrecipe.js — the CAMERA RECIPE of docs/CAMERA.md (the Gneef camera standard, owner 2026-12-16). Pure (no three.js), opt-in: brief2spec REEL mode uses it only when the Brief's
// SPEC FLAGS carry `camera: gneef` (scripts/v2/reel2spec.js); without the flag nothing here runs and every reel spec is unchanged.
//   beatOf(mood)                  calm (awe / emotion / payoff, avg 1.7 s) · story (fun / comedy / tension, 1.0 s) · action (a setup's `beat: action`, 0.3–0.9 s)
//   splitCuts(setup, stressed, o) one SETUP (camera position) → CUTS on the stressed words (cues.json *word* marks first, then any word onset); cut k of a setup is a PUNCH-IN
//                                 (same angle, 10–20 % tighter per step: PUNCH levels 0 → .15 → .32 → back to 0)
//   recipeFor(cut, ctx)           start + end pose recipe: move push-in (+2..10 % subject size, default) | push-out (sad / lonely / reveal) | tilt | pan (≤ 1 per 4 cuts, capRotMoves),
//                                 roll = dutch 8–15° on the hook + tension beats only, ease in-out
//   poseAt(base, rc, u)           the camera at cut fraction u ∈ [0, 1]: base {p, t, fov} (target = the subject) → {p, t, fov, roll}; DOLLY along the view axis (subject size × (1 + punch) × (1 + move));
//                                 tilt / pan turn the aim about the camera; `lens: true` (fixture views whose subject distance is unknown) = the same size change through the fov
//   fgPlace(pose, kind, side, A)  the FOREGROUND layer (rope / rail / lantern) at the cut's FIRST pose: a point d studs in front of the lens on the non-subject lower third (+ its axis), world-fixed (parallax)
//   sizeOfHead(...) etc.          report helpers (camera height, pitch, subject size %)
export const BEATS = {calm: {avg: 1.7, min: .7, max: 3.0}, story: {avg: 1.0, min: .5, max: 1.8}, action: {avg: .6, min: .3, max: .9}};
const MOOD_BEAT = {awe: 'calm', emotion: 'calm', payoff: 'calm', fun: 'story', comedy: 'story', tension: 'story', neutral: 'story'};   // an ACTION burst is named per setup (Brief `beat: action`)
export const beatOf = mood => MOOD_BEAT[mood] ?? 'story';
export const PUNCH = [0, .15, .32];
export const MOVE = {push: {calm: .06, story: .05, action: .09}, out: .07, tilt: 7, pan: 9, dutch: {hook: 12, tension: 10}};
const D = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
export const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };   // ease in-out (smoothstep): every cut starts and lands soft
const norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, '');

// the stressed words of a cues.json (lines[].text *word* marks) → [{n, t}] (onset of the marked word, in line order; a word repeated in a line = its k-th occurrence)
export function stressedWords(cues) {
  const out = [];
  for (const L of cues.lines ?? []) { const marks = [...String(L.text ?? '').matchAll(/\*([^*]+)\*/g)].map(m => norm(m[1].split(/\s+/)[0])), used = new Set();
    for (const m of marks) { const w = (L.words ?? []).find((x, k) => norm(x.w) === m && !used.has(k)); if (!w) continue; used.add(L.words.indexOf(w)); out.push({n: m, t: +w.start.toFixed(3)}); } }
  return out.sort((a, b) => a.t - b.t);
}

// one setup [t0, t1) → cuts. stressed = onsets that may start a cut (stressed words first), words = every word onset (fallback); o.at = explicit cut times (Brief `cuts:`), o.n = an explicit count
export function splitCuts({t0, t1, mood}, stressed = [], words = [], o = {}) {
  const B = BEATS[o.beat ?? beatOf(mood)], dur = t1 - t0, minL = o.minLen ?? B.min;
  let at;
  if (o.at) at = o.at.filter(t => t > t0 + .25 && t < t1 - .25);
  else {
    const n = clamp(Math.round(o.n ?? dur / B.avg), 1, 12), pool = [...new Set(stressed.map(s => s.t ?? s))].filter(t => t > t0 + minL && t < t1 - minL), any = [...new Set(words.map(w => w.t ?? w.start ?? w))].filter(t => t > t0 + minL && t < t1 - minL);
    at = [];
    for (let k = 1; k < n; k++) { const ideal = t0 + dur * k / n, ok = t => at.every(q => Math.abs(q - t) >= minL);
      const s = pool.filter(ok).sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal))[0], w = any.filter(ok).sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal))[0];
      const pick = s != null && Math.abs(s - ideal) <= B.avg * .6 ? s : w != null && Math.abs(w - ideal) <= B.avg * .6 ? w : null; if (pick != null) at.push(pick); }
  }
  at = [...new Set(at.map(t => +t.toFixed(3)))].sort((a, b) => a - b);
  const edges = [t0, ...at, t1];
  return edges.slice(0, -1).map((a, k) => ({k, t0: +a.toFixed(3), t1: +edges[k + 1].toFixed(3), dur: +(edges[k + 1] - a).toFixed(3), punch: PUNCH[k % PUNCH.length], stressed: k > 0 && stressed.some(s => Math.abs((s.t ?? s) - a) < 1e-3)}));
}

// the recipe of one cut. ctx: {mood, beat, move ('push' | 'out' | 'tilt' | 'pan' | 'static'), hook, roll (an extra authored roll {from, to}), side (dutch sign), amount}
export function recipeFor(cut, ctx = {}) {
  const beat = ctx.beat ?? beatOf(ctx.mood), kind = ctx.move && ctx.move !== '-' ? ctx.move : 'push';
  const amount = ctx.amount ?? (kind === 'out' ? MOVE.out : kind === 'tilt' ? MOVE.tilt : kind === 'pan' ? MOVE.pan : MOVE.push[beat]);
  const dutch = ctx.hook ? MOVE.dutch.hook : beat === 'action' || ctx.mood === 'tension' ? MOVE.dutch.tension : 0, sgn = ctx.side ?? 1;
  return {move: kind === 'push' ? 'push-in' : kind === 'out' ? 'push-out' : kind, amount, punch: cut.punch ?? 0, roll: dutch * sgn, rollTo: dutch * sgn + (ctx.rollDrift ?? (dutch ? 1.5 * sgn : 0)), ease: 'in-out', lens: !!ctx.lens};
}
// tilt / pan ≤ 1 per 4 cuts (CAMERA.md): every rotating move closer than 4 cuts to the previous one becomes a push-in; returns the list of downgraded cut indices
export function capRotMoves(recipes, every = 4) {
  let last = -1e9; const down = [];
  recipes.forEach((r, i) => { if (r.move !== 'tilt' && r.move !== 'pan') return; if (i - last < every) { down.push(i); Object.assign(r, {move: 'push-in', amount: MOVE.push.story}); return; } last = i; });
  return down;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rotY = (v, ang) => [v[0] * Math.cos(ang) + v[2] * Math.sin(ang), v[1], -v[0] * Math.sin(ang) + v[2] * Math.cos(ang)];
// subject size factor of a cut at fraction u: punch × move (push-in grows, push-out shrinks)
export function sizeFactor(rc, u) { const e = ease(u), m = rc.move === 'push-in' ? 1 + rc.amount * e : rc.move === 'push-out' ? 1 + rc.amount * (1 - e) : 1; return (1 + rc.punch) * m; }
export function poseAt(base, rc, u) {
  const e = ease(u), k = sizeFactor(rc, u), dir = sub(base.p, base.t), dist = len(dir);
  let p = base.p, t = base.t, fov = base.fov;
  if (rc.lens) fov = 2 * Math.atan(Math.tan(base.fov * D / 2) / k) / D;   // same angle, the size change through the lens
  else p = add(base.t, mul(dir, 1 / k));   // DOLLY on the view axis: the subject grows by k
  if (rc.move === 'tilt' || rc.move === 'pan') { const f = sub(t, p), a = (e - .5) * rc.amount * D;   // the aim turns about the camera (start → end), centred on the base aim
    if (rc.move === 'pan') t = add(p, rotY(f, a)); else { const r = unit(cross(f, [0, 1, 0])), up = cross(r, unit(f)), L = len(f); t = add(p, add(mul(unit(f), L * Math.cos(a)), mul(up, L * Math.sin(a)))); } }
  return {p: p.map(v => +v.toFixed(4)), t: t.map(v => +v.toFixed(4)), fov: +fov.toFixed(3), roll: +lerp(rc.roll ?? 0, rc.rollTo ?? rc.roll ?? 0, e).toFixed(3), dist: +(len(sub(p, t)) || dist).toFixed(3)};
}
// FOREGROUND layer: where the near-lens element sits for a pose (world-fixed at the cut's first pose). kind rope | rail | lantern; side +1 = frame right, -1 = frame left (the non-subject side); A = aspect w / h
export const FG = {rope: {d: 1.6, x: .62, y: -.55, len: 3.2}, rail: {d: 1.5, x: 0, y: -.86, len: 5}, lantern: {d: 2.2, x: .7, y: .25, len: 0}};
export function fgPlace(pose, kind = 'rope', side = 1, A = 540 / 960) {
  const F = FG[kind] ?? FG.rope, f = unit(sub(pose.t, pose.p)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), ty = Math.tan(pose.fov * D / 2), tx = ty * A;
  const at = add(pose.p, add(mul(f, F.d), add(mul(r, side * F.x * F.d * tx), mul(u, F.y * F.d * ty))));
  const axis = kind === 'rail' ? r : unit(add(mul(r, -side * .55), add(mul(u, .35), mul(f, .75))));   // the rope runs from the corner into the picture, the rail across the bottom
  return {kind, at: at.map(v => +v.toFixed(4)), axis: axis.map(v => +v.toFixed(4)), len: F.len, d: F.d};
}
// report helpers: camera height above the deck, pitch (deg, + = looking up), a projected subject size as % of frame height
export const pitchOf = pose => +(Math.atan2(pose.t[1] - pose.p[1], Math.hypot(pose.t[0] - pose.p[0], pose.t[2] - pose.p[2])) / D).toFixed(1);
export function sizePct(pose, top, bottom, A = 540 / 960) {
  const f = unit(sub(pose.t, pose.p)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), ty = Math.tan(pose.fov * D / 2), y = q => { const e = sub(q, pose.p), z = e.reduce((s, v, i) => s + v * f[i], 0); return z > .05 ? e.reduce((s, v, i) => s + v * u[i], 0) / z / ty : null; };
  const a = y(top), b = y(bottom); void A; return a == null || b == null ? null : +(Math.abs(a - b) / 2 * 100).toFixed(1);
}
