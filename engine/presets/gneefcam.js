// engine/presets/gneefcam.js — the Gneef camera standard (docs/CAMERA.md) as PURE cut planning + camera math (no three, no DOM; node + browser).
// Opt-in: a lastfloor Brief with SPEC FLAGS `camera: gneef` (engine/presets/lastfloor.js briefToSpecLF) turns every BEAT (one Brief row) into CUTS:
//  - PACE: a beat is split on its stressed words (the cut lands LEAD s before the word's onset, so the new picture is readable when the word hits),
//    then on other word onsets, toward a target cut length by beat class (calm / payoff 1.7 s, story 1.0 s, action 0.3–0.9 s: only beats marked `pace: action`); each cut ≥ MIN, ≤ 3 s.
//  - SETUPS vs CUTS: a beat names one or more setups (`setups:` note, else its `setup:`); later cuts take the next setup, else a PUNCH-IN on the
//    previous one (15 / 20 % tighter, same angle: a different size, so never the same setup + size twice in a row).
//  - EVERY CUT MOVES: push-in (subject +g, dolly k = g / (1 + g)) by default; push-out on the sad / lonely / reveal rows; tilt / pan ≤ 1 per 4 cuts.
//  - DUTCH 8–15° (sign alternating inside a burst) on the hook + tension rows only. FOREGROUND layer on most cuts (not on top-downs / inserts).
//  - LOW CAMERA: an actor beat is reframed medium / medium-close from knee (outdoors) or chest (decks) height looking up (`frameLow`), unless the
//    beat keeps its tile (`frame: tile`: the approved hook rows 1–3, top-downs, the giant / stalk spectacle tiles).
export const GNEEF = {
  lead: .1,                                                       // s: the picture changes 3 frames (30 fps) before the stressed word
  pace: {calm: 1.7, story: 1.15, action: .7},                     // target cut length by beat class (s)
  min: {calm: .9, story: .55, action: .35}, max: 3.0,
  classOf: {awe: 'calm', emotion: 'calm', payoff: 'calm', fun: 'story', comedy: 'story', tension: 'story', scary: 'story', sad: 'calm'},
  push: {calm: .04, story: .06, action: .08}, pull: .05,          // subject growth over a cut (+2–10 %)
  punch: [.15, .2],                                               // punch-in: 10–20 % tighter (we use 15 / 20: a 10 % jump reads as a glitch)
  roll: [11, -9, 13, -10, 12, -8, 14, -12],                       // dutch degrees, cycled (8–15°, alternating sign)
  tiltEvery: 4,                                                   // at most one tilt / pan per 4 cuts
  // the camera kit for a reframed (low) cut: vertical fov by size, the face's share of the frame width, the camera height as a share of body height
  lens: {cu: 32, mcu: 38, ms: 44, ws: 55},
  faceW: {cu: .36, mcu: .27},                                     // face 25–40 % of the frame width on close-ups
  msH: 1.15,                                                      // medium: the frame height at the subject = 1.15 × body height
  height: {knee: .24, chest: .6, eye: .9},                        // × body height above the feet
  aim: {cu: .9, mcu: .86, ms: .7, ws: .55},                       // aim point × body height (head / chest)
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---- pace ----------------------------------------------------------------------------------------------------------------------------
// beat = {a, b, mood, stressed: [t], words: [t]} (absolute s) → cut start times [a, …] (pure)
export function splitBeat({a, b, mood, pace = null, stressed = [], words = []}, G = GNEEF) {
  const cls = pace ?? G.classOf[mood] ?? 'story', target = G.pace[cls], min = G.min[cls], len = b - a;
  const n = Math.max(1, Math.min(Math.round(len / target), Math.floor(len / min)));
  const cuts = [a], ok = t => cuts.every(c => Math.abs(c - t) >= min) && b - t >= min && t - a >= min;
  // 1. the stressed words (cut LEAD before the onset), in order of time
  for (const s of [...stressed].sort((x, y) => x - y)) { if (cuts.length >= n) break; const t = +(s - G.lead).toFixed(3); if (ok(t)) cuts.push(t); }
  // 2. fill toward even spacing with other word onsets (the nearest onset to the biggest gap's middle)
  while (cuts.length < n) { const s = [...cuts].sort((x, y) => x - y), gaps = s.map((c, i) => [c, (s[i + 1] ?? b)]); gaps.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
    let placed = false; for (const [g0, g1] of gaps) { const mid = (g0 + g1) / 2, cand = words.map(w => +(w - G.lead).toFixed(3)).filter(ok).sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid))[0];
      if (cand != null) { cuts.push(cand); placed = true; break; } }
    if (!placed) break; }
  // 3. nothing longer than max: split the longest at its middle word (or its middle)
  let s = [...cuts].sort((x, y) => x - y);
  for (let guard = 0; guard < 8; guard++) { const i = s.findIndex((c, k) => (s[k + 1] ?? b) - c > G.max); if (i < 0) break; const c0 = s[i], c1 = s[i + 1] ?? b, mid = (c0 + c1) / 2;
    const w = words.map(x => +(x - G.lead).toFixed(3)).filter(t => t - c0 >= min && c1 - t >= min).sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid))[0] ?? +mid.toFixed(3); s.push(w); s.sort((x, y) => x - y); }
  return s;
}

// ---- setups, punch, move, roll, fg per cut ---------------------------------------------------------------------------------------------
// beat = {row, setups: [id], mood, size, move?, pull?, dutch?, fg?, frame?, tilt?}; n cuts; state carries the episode-wide counters → [{setup, punch, move, roll, fg}]
export function planCuts(beat, n, state = {cut: 0, sinceTilt: 99, roll: 0}, G = GNEEF) {
  const cls = beat.pace ?? G.classOf[beat.mood] ?? 'story', out = []; let prev = null;
  for (let i = 0; i < n; i++) {
    let setup = beat.setups[Math.min(i, beat.setups.length - 1)], punch = 0;
    const last = prev ?? state.last;   // the previous cut, also across beats
    if (i >= beat.setups.length) { setup = prev.setup; punch = prev.punch === 0 ? G.punch[0] : prev.punch === G.punch[0] ? G.punch[1] : 0; }   // 0 → 15 → 20 → 0 % …
    if (last && setup === last.setup && punch === last.punch) punch = punch === G.punch[0] ? G.punch[1] : G.punch[0];   // never the same setup + size twice in a row
    let move = beat.pull ? 'pull' : 'push', amt = beat.pull ? G.pull : G.push[cls];
    if (beat.tilt && state.sinceTilt >= G.tiltEvery && i === 0) { move = beat.tilt; amt = 6; state.sinceTilt = 0; } else state.sinceTilt++;
    const roll = beat.dutch ? G.roll[state.roll++ % G.roll.length] : 0;
    const fg = beat.fg === 'none' ? null : beat.fg ?? null;
    out.push(prev = {setup, punch, move, amt, roll, fg});
    state.cut++; state.last = prev;
  }
  return out;
}

// ---- camera math (pure; poses are {position: [x,y,z], target: [x,y,z], fov (vertical deg)}) ---------------------------------------------
const sub = (a, b) => a.map((v, i) => v - b[i]), addv = (a, b) => a.map((v, i) => v + b[i]), scl = (a, k) => a.map(v => v * k), len3 = a => Math.hypot(...a);
const norm = a => { const l = len3(a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dollyK = g => g / (1 + g);                                        // move this share of the subject distance for a subject growth g
export const punchFov = (fov, p) => 2 * Math.atan(Math.tan(fov * Math.PI / 360) / (1 + p)) * 180 / Math.PI;   // p tighter (subject × (1 + p))
const ss = u => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
// the cut's pose at u ∈ [0, 1]: P0 = the start pose; subjectDist = the distance to the subject along the lens
export function cutPose(P0, cut, u, subjectDist) {
  const e = ss(u), f = norm(sub(P0.target, P0.position)), d = subjectDist ?? len3(sub(P0.target, P0.position)), fov = cut.punch ? punchFov(P0.fov, cut.punch) : P0.fov;
  let pos = [...P0.position], tg = [...P0.target];
  if (cut.move === 'push') pos = addv(pos, scl(f, d * dollyK(cut.amt) * e));
  else if (cut.move === 'pull') { const back = d * (1 / (1 - dollyK(cut.amt)) - 1); pos = addv(pos, scl(f, -back * e)); }   // subject shrinks by 1 / (1 + g)
  else if (cut.move === 'tilt' || cut.move === 'pan') { const ang = (cut.amt ?? 6) * Math.PI / 180 * (e - .5), r = norm(cross(f, [0, 1, 0])), ax = cut.move === 'tilt' ? r : [0, 1, 0];
    const v = sub(tg, pos), c = Math.cos(ang), s = Math.sin(ang), k = norm(ax), dot = v[0] * k[0] + v[1] * k[1] + v[2] * k[2], kx = cross(k, v);
    tg = addv(pos, v.map((q, i) => q * c + kx[i] * s + k[i] * dot * (1 - c))); }
  return {position: pos, target: tg, fov, roll: cut.roll ?? 0};
}
// the subject's growth over the cut at fixed fov (reported in reel.txt): push +g, pull −g/(1+g)
export const growth = cut => cut.move === 'push' ? cut.amt : cut.move === 'pull' ? -(1 - 1 / (1 + cut.amt)) : 0;

// LOW reframe: the camera for a size band on an actor, from `height` (knee / chest / eye) looking up at the aim point.
// sub = {foot: [x,y,z], H (body height), headW, dir: [x,z] (unit, from the subject toward the camera)}, aspect = w / h → {position, target, fov, d}
export function frameLow(sub0, size, height, aspect = 9 / 16, G = GNEEF) {
  const sz = size === 'close' || size === 'insert' ? 'cu' : size === 'mcu' ? 'mcu' : size === 'wide' ? 'ws' : size === 'cu' ? 'cu' : 'ms';
  const fov = G.lens[sz], vt = Math.tan(fov * Math.PI / 360), ht = vt * aspect, H = sub0.H;
  const Wf = G.faceW[sz] ? sub0.headW / G.faceW[sz] : sz === 'ws' ? 2.2 * H * aspect : G.msH * H * aspect;   // frame width at the subject
  const d = Wf / (2 * ht), camY = sub0.foot[1] + (G.height[height] ?? G.height.knee) * H, aimY = sub0.foot[1] + G.aim[sz] * H;
  const dh = Math.sqrt(Math.max(.25, d * d - (aimY - camY) ** 2));
  const position = [sub0.foot[0] + sub0.dir[0] * dh, camY, sub0.foot[2] + sub0.dir[1] * dh], target = [sub0.foot[0], aimY, sub0.foot[2]];
  return {position, target, fov, d, size: sz, upDeg: +(Math.atan2(aimY - camY, dh) * 180 / Math.PI).toFixed(1)};
}
// the subject's share of the frame height at a pose (for reel.txt): body H at distance d with vertical fov
export const subjectShare = (H, d, fov) => +clamp(H / (2 * d * Math.tan(fov * Math.PI / 360)), 0, 9).toFixed(2);

// ---- reel.txt (report only): one line per cut ----------------------------------------------------------------------------------------
export function reelLines(shots, end) {
  const L = ['# reel.txt: one line per CUT (docs/CAMERA.md; report only). len s · move + subject growth · camera height · roll · subject size (planned) · fg'];
  shots.forEach((s, i) => { const len = (shots[i + 1]?.at ?? end) - s.at, g = growth({move: s.cam?.move, amt: s.cam?.amt});
    L.push([s.id.padEnd(6), `${s.at.toFixed(2).padStart(6)}s`, `len ${len.toFixed(2)}`, `${(s.cam?.move ?? 'static').padEnd(5)} ${s.cam?.move === 'tilt' || s.cam?.move === 'pan' ? `${s.cam.amt}°` : `${g >= 0 ? '+' : ''}${(g * 100).toFixed(0)}%`}`,
      `punch ${Math.round((s.cam?.punch ?? 0) * 100)}%`, `cam ${s.cam?.height ?? 'tile'}`, `roll ${s.cam?.roll ?? 0}°`, `size ${s.cam?.size ?? s.size}`, `fg ${s.cam?.fg ? 'y (' + s.cam.fg + ')' : 'n'}`, `setup ${s.setup}`, s.beat ? `beat ${s.beat}` : ''].join(' · ')); });
  const lens = shots.map((s, i) => (shots[i + 1]?.at ?? end) - s.at), avg = lens.reduce((a, b) => a + b, 0) / lens.length;
  L.push(`# cuts ${shots.length} · setups ${new Set(shots.map(s => s.setupKey ?? s.setup)).size} · average ${avg.toFixed(2)} s · min ${Math.min(...lens).toFixed(2)} · max ${Math.max(...lens).toFixed(2)} · fg ${shots.filter(s => s.cam?.fg).length} · dutch ${shots.filter(s => s.cam?.roll).length} · tilt/pan ${shots.filter(s => ['tilt', 'pan'].includes(s.cam?.move)).length} · push-out ${shots.filter(s => s.cam?.move === 'pull').length}`);
  return L;
}
