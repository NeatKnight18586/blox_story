// engine/sealayout.js — LAYOUT camera mode for the sea-rope reel (opt-in: BRIEF SPEC FLAGS `camera: layout`; docs/STORYBOARD.md). Pure data + maths, no three, no DOM.
// RULE (owner 2026-12-16): the reel is rendered FROM stories/<slug>/board/layout.json. COPY, DON'T SOLVE: every cast member stands on its board mark (pos / yaw / pose / face), the camera sits EXACTLY at
// camera.pos looking at camera.look with camera.vfov + roll, then the listed move (dolly along the view ray), the listed punch-ins (15 % tighter on the CAPS word's cue time) and the listed inserts / reverses.
// ONE anchor transform per scene (board README): board x = the hero keel toward the BOW, y up (deck top 0), z = across the gap to the sister's ship; origin = the hero ship's rail point abeam the HERO mark.
// hull frame (parts/seastage.js: x across the beam toward the other ship = side, z along the keel, y up from the world): X = side * (B/2 + z_b), Y = deckY + y_b, Z = zA + bowSign * x_b.
// It is a rotation when bowSign = -side; otherwise the world is the board's MIRROR IMAGE and the renderer flips the finished frame (F.flip, roll negated): the picture is still the board's.
const D = Math.PI / 180, norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, '');
export const frameOf = ({side, B, zA, bowSign}) => ({side, B, zA, bowSign, flip: bowSign !== -side});
export const toHull = (F, p) => [F.side * (F.B / 2 + p[2]), p[1], F.zA + F.bowSign * p[0]];          // y stays the board's (the renderer adds the deck height)
export const dirHull = (F, d) => [F.side * d[2], d[1], F.bowSign * d[0]];
export const yawHull = (F, yawDeg) => { const y = yawDeg * D; return +(Math.atan2(F.side * Math.cos(y), F.bowSign * Math.sin(y)) / D).toFixed(3); };   // board yaw 0 = north = toward the sister
export const rollOf = (F, roll) => (F.flip ? -roll : roll);

// ---- who -> which cast actor (primary actors keep their own build; the others take the unused actor whose height is closest to the board scale)
export const PRIMARY = {hero: 'HERO', minnow: 'SISTER', knot: 'KNOTMASTER', crew: 'CREW01'};
export const SUBS = ['KID03', 'KID02', 'KID01', 'TODDLER', 'CREW01', 'KNOTMASTER', 'SISTER'];   // for mom / crew2 / kid / kid2 (and a second primary role); never HERO
// scales = {ACTOR: height relative to HERO}; returns [{who, id, board scale}] in cast order
export function assignRoles(cast, scales = {}) {
  const used = new Set(), out = [];
  for (const c of cast) { const id = PRIMARY[c.who]; if (id && !used.has(id)) { used.add(id); out.push({who: c.who, id, scale: c.scale, k: c}); } else out.push(null); }
  cast.forEach((c, i) => { if (out[i]) return;
    const free = SUBS.filter(id => !used.has(id)).sort((a, b) => Math.abs((scales[a] ?? .8) - c.scale) - Math.abs((scales[b] ?? .8) - c.scale)); const id = free[0] ?? null;
    if (id) used.add(id); out[i] = {who: c.who, id, scale: c.scale, k: c}; });
  return out;
}
export const VERB = {hold: 'grab', pull: 'tug_pull', tie: 'grab', reach: 'reach_for', lean: 'reach_for', cross: 'arms_cross', point: 'point', handUp: 'point', cheer: 'cheer'};   // stand / sit / kneel: idle life only (logged)
export const FACE = {open: 'neutral', smile: 'smile', scared: 'terrified', yell: 'yell', sad: 'sad_soft', blind: 'neutral', determined: 'determined'};
export const NO_POSE = ['sit', 'kneel'];
// CLAY CHECK 2 (opt-in, docs/STORYBOARD.md): the board's held poses from the EXISTING acting library, nothing idle: sit = animlib rbx_sit; kneel = acting6 knees_collapse (the classic R6 kneel); lean = acting6 push (hands out on the rail, body leaning);
// handUp = animlib rbx_wave. Everything else = VERB. `HELD` poses are sampled after their settle (the first frame of a cut shows the pose, not its anticipation).
export const VERB2 = {...VERB, sit: 'sit', kneel: 'knees_collapse', lean: 'push', handUp: 'wave'};
export const HELD = ['sit', 'kneel', 'lean', 'handUp', 'cross', 'point', 'hold', 'tie', 'pull', 'reach'];

// ---- the layout's camera cuts: base + the listed punch-ins + the listed inserts / reverses (the board's `cuts` text), on the cue times of the CAPS words
// L = a layout.json shot, shot = {t0, t1} seconds, word(token) -> cue time | null.  Returns [{id, t0, t1, kind: 'base' | 'punch' | 'ins', pct, dolly, ins?}]
export const DOLLY = move => (/push out/.test(move) ? -.08 : /slow push/.test(move) ? .04 : /push in/.test(move) ? .08 : 0);
const HAND = {dist: 2.6, side: 0, up: .2, ldy: -.25, fov: 34, at: 'hands'};
// inserts: key = shot number -> [{key: token | 'start' | 'mid', dur, cam}] ; cam = {rel: {who, dist, side, up, ldy, fov, at: 'head' | 'hands'}} | {reverse: n, fovK} | {sky} | {wide} | {cleat: 'S' | 'H', dist, fov}
export const INS = {
  5: [{key: 'TIGHT', dur: 1.4, cam: {rel: {who: 'kid', dist: 3.2, side: 0, up: 0, ldy: 0, fov: 30}}}],
  8: [{key: 'perfect', dur: 1.2, cam: {rel: {who: 'kid', ...HAND, dist: 2.2}}}],
  9: [{key: 'SLIPS', dur: 1.2, cam: {rel: {who: 'hero', ...HAND, dist: 2.2}}}],
  12: [{key: 'TIED', dur: 1.2, cam: {reverse: 3, fovK: .55}}],
  15: [{key: 'SAFE', dur: 1.3, cam: {rel: {who: 'knot', dist: 3.4, side: 0, up: .1, ldy: 0, fov: 30}}}],
  19: [{key: 'BLINKS', dur: 1.2, cam: {sky: true}}],
  21: [{key: 'start', dur: .9, cam: {rel: {who: 'knot', ...HAND, dist: 2.2}}}],
  25: [{key: 'UNTYING', dur: 1.2, cam: {cleat: 'S', dist: 3.4, fov: 40}}],
  34: [{key: 'ROPE', dur: 1.3, cam: {cleat: 'S', dist: 4.2, fov: 40}}],
  35: [{key: 'start', dur: .9, cam: {cleat: 'H', dist: 2.6, fov: 38}}, {key: 'MINE', dur: 1.4, cam: {rel: {who: 'hero', dist: 3.4, side: 0, up: .1, ldy: -.4, fov: 34}}}],
  37: [{key: 'SLIPS', dur: 1.0, cam: {cleat: 'H', dist: 2.6, fov: 38}}],
  40: [{key: 'start+.5', dur: .5, cam: {rel: {who: 'hero', ...HAND, dist: 2.4}}}],
  41: [{key: 'GO', dur: 1.6, cam: {wide: true}}],
  42: [{key: 'BAD', dur: 1.2, cam: {rel: {who: 'knot', dist: 3.2, side: 0, up: .1, ldy: 0, fov: 28}}}],
};
export function cutsOf(L, shot, word) {
  const txt = L.cuts ?? '', W = tok => word(norm(String(tok).split(/\s+/)[0])), marks = [{t: shot.t0, pct: 0, kind: 'base'}], inserts = [];
  for (const m of txt.matchAll(/punch (\d+)% on "([^"]+)"/g)) { const t = W(m[2]); if (t != null && t > shot.t0 + .05 && t < shot.t1 - .15) marks.push({t, pct: +m[1] / 100, kind: 'punch', word: m[2]}); }
  for (const i of INS[L.shot] ?? []) { const t = i.key === 'start' ? shot.t0 : /^start\+/.test(i.key) ? shot.t0 + +i.key.slice(6) : W(i.key); if (t != null && t >= shot.t0 - .01 && t < shot.t1 - .2) inserts.push({t: Math.max(shot.t0, t), dur: i.dur, cam: i.cam, word: i.key}); }
  marks.sort((a, b) => a.t - b.t); inserts.sort((a, b) => a.t - b.t);
  const stops = [...marks.map(m => m.t), ...inserts.flatMap(i => [i.t, Math.min(shot.t1, i.t + i.dur)]), shot.t1].filter(x => x >= shot.t0 && x <= shot.t1).sort((a, b) => a - b).filter((x, i, a) => i === 0 || x - a[i - 1] > .03);
  const move = DOLLY(L.move ?? ''), cuts = [];
  for (let i = 0; i + 1 < stops.length; i++) { const a = stops[i], b = stops[i + 1], mid = (a + b) / 2, ins = inserts.find(x => mid >= x.t && mid < x.t + x.dur), sg = marks.findLast(m => mid >= m.t) ?? marks[0];
    cuts.push(ins ? {t0: a, t1: b, kind: 'ins', ins: ins.cam, word: ins.word, pct: 0, dolly: .06} : {t0: a, t1: b, kind: sg.kind, pct: sg.pct, word: sg.word, dolly: move}); }
  cuts.forEach((c, k) => { c.k = k; c.id = `S${String(L.shot).padStart(2, '0')}c${k + 1}`; c.t0 = +c.t0.toFixed(3); c.t1 = +c.t1.toFixed(3); });
  if (cuts.length) { cuts[0].t0 = shot.t0; cuts[cuts.length - 1].t1 = shot.t1; for (let k = 1; k < cuts.length; k++) cuts[k].t0 = cuts[k - 1].t1; }
  return cuts;
}
// camera pose of a cut at u in [0, 1]: the board camera (or the insert camera), fov x (1 - pct), dolly along the view ray (eased)
export const smooth = u => u * u * (3 - 2 * u);
export function poseAt(cam, c, u) {
  const k = (c.dolly ?? 0) * smooth(Math.min(1, Math.max(0, u))), d = [0, 1, 2].map(i => cam.t[i] - cam.p[i]);
  return {p: [0, 1, 2].map(i => cam.p[i] + d[i] * k), t: cam.t.slice(), fov: cam.fov * (1 - (c.pct ?? 0)), roll: cam.roll ?? 0};
}

// ---- the extras (parts/sealine.js buildExtras) in BOARD coordinates [a = board x, b = board z, y = board y]; the old reel's rope states / knots / tentacle are kept, positions come from the board
export const CLEAT_H = [.6, -.2, 1.0], CLEAT_S = [.6, 6.2, 1.0];
export const SCALES = {HERO: 1, SISTER: .85, KNOTMASTER: 1.08, CREW01: .99, TODDLER: .55, KID01: .8, KID02: .8, KID03: .8};
export function extrasOf(L, old = {}, roles = []) {
  const ex = {}, o = L.opts ?? {}, props = L.props ?? [], who = r => L.cast.find(c => c.who === r), idOf = r => roles[L.cast.findIndex(c => c.who === r)]?.id ?? null, ids = roles.map(r => r?.id).filter(Boolean), oldR = old.ropes?.[0];
  const gone = !!o.sisterGone, wantRope = !gone || !!oldR || props.includes('tentRope'), hold = c => c && ['hold', 'pull', 'tie'].includes(c.pose), ropes = [];
  if (wantRope) { const r = {id: 'r1', from: CLEAT_H, to: CLEAT_S, r: .26, states: oldR?.states ?? [[0, 'taut', {}]]}, h = who('hero'), m = who('minnow');
    if (hold(h) && h.pos[2] > -3) r.holdA = {actor: 'HERO', side: 'right'}; if (hold(m)) r.holdB = {actor: 'SISTER', side: 'left'}; ropes.push(r); }
  if (props.includes('wedding')) { const a = idOf('crew'), b = idOf('mom'); ropes.push({id: 'r2', from: [-14, -19.6, 1], to: [-14, -26.4, 1], r: .3, states: [[0, 'taut', {}]], ...(a ? {holdA: {actor: a, side: 'right'}} : {}), ...(b ? {holdB: {actor: b, side: 'left'}} : {})}); }
  if (props.includes('loose')) { const m = idOf('mom'); ropes.push({id: 'r3', from: [-34, -26.4, 1], to: [-36, -18, -7], r: .3, states: [[0, 'slack', {}]], ...(m ? {holdA: {actor: m, side: 'right'}} : {})}); }
  if (ropes.length) ex.ropes = ropes;
  if (old.tentacle && props.some(p => /^tent|hookArm/.test(p))) ex.tentacle = {...old.tentacle, on: 'r1'};
  const kn = (old.knots ?? []).filter(k => ids.includes(k.actor)); if (kn.length) ex.knots = kn;
  if (props.includes('net')) ex.nets = [{A: {a: -12, b: -5.5}, B: {a: -6, b: -5.5}, h: 3.2}];
  if (props.includes('washline')) ex.soup = {A: {a: 6, b: -9.5}, B: {a: 6, b: 15.5}, h: 8, run: old.soup?.run ?? {t0: 0, t1: 3, from: .12, to: .88}};
  const bl = L.cast.map((c, i) => c.face === 'blind' ? roles[i]?.id : null).filter(Boolean); if (bl.length) ex.blind = bl;
  return ex;
}
// the ONE shot spec the renderer reads: board numbers + the cut list + extras (everything in board coordinates; the page converts with the live hull frame)
export function layoutSpec(L, shot, word, old = {}) {
  const roles = assignRoles(L.cast, SCALES);
  return {n: L.shot, scene: L.scene, size: L.size, move: L.move, opts: L.opts ?? {}, props: L.props ?? [], cuts: L.cuts, note: L.note, camera: L.camera,
    cast: L.cast.map((c, i) => ({who: c.who, id: roles[i].id, pos: c.pos, yaw: c.yaw, scale: c.scale, pose: c.pose, face: c.face})), seq: cutsOf(L, shot, word), extras: extrasOf(L, old, roles)};
}
