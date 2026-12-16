// engine/ywalayout.js — LAYOUT camera mode for the You Win Again reel (YWA-REEL-4; opt-in: BRIEF META `camera: layout` -> scripts/v2/ywa-reel-spec.js calls layoutViews). Pure data + maths, no three, no DOM.
// RULE (owner 2026-12-16): the reel is rendered FROM stories/<slug>/board/layout.json (storyboard v2.1). COPY, DON'T SOLVE: every cast member goes to its pos / yaw / pose / face, and the camera sits EXACTLY at camera.pos looking at camera.look with camera.vfov + roll.
// Scene-local layout studs (x east, y up, z north, yaw 0 = +z; it is a three.js frame) -> the engine sets by ONE rigid transform per scene (anchors below). Where the board's toy set differs from the real kit, the transform is chosen by the
// anchor the shot is about (bed / table / mirror / beanie statue) and any actor snapped to real ground / a real seat moves the camera by the same offset (rigid), so the picture stays the board's.
// Cuts: the base setup (dolly 6-10 % along the view ray) + every listed punch-in (a cut on that CAPS word's start, same camera, fov x (1 - pct)) + every listed insert / reverse (INS below, same scene marks, resolved on the stage page from live head positions).
import {seats, crowdSeats, statueSlot} from '../parts/locations/theatre.js';
import {mark as houseMark} from '../parts/locations/house.js';
import {mark as agoraMark} from '../parts/locations/agora.js';
const D = Math.PI / 180, TH_O = [0, 3, -14.4], HO_O = {bed: [.95, .4, -4.05, 180], table: [2, 0, 1, 180], mirror: [-1.6, 0, 2.25, 0]}, HO_SHOT = {18: 'table', 19: 'table', 20: 'mirror'};
const sceneOf = s => s.startsWith('TH') ? 'TH' : s.startsWith('HO') ? 'HO' : 'AG';
// layout -> engine: [ox, oy, oz, thetaDeg, k]; engine = o + k * Ry(theta) * layout. TH k = 1 (the real stage); HO / AG: the board's room / street is bigger than the real kit, so the whole picture is placed by the REAL MARK of its first cast member
// (HO: uniform k = .7 about that mark, the cast scaled by k too -> the same picture; a similarity keeps every screen position, size and angle), AG k = 1.
const HO_K = .7;
const HO_MARK = (L, c) => c.who === 'hero' ? (c.pose === 'sit' ? ((L.props ?? []).includes('table') ? 'heroStool' : 'heroBed') : 'heroDoor') : c.who === 'mae' ? (c.pose === 'sit' ? 'maeFloor' : 'maeMirror') : c.who === 'mom' ? 'mom' : 'heroDoor';
const AG_MARK = (L, c) => c.who === 'zeus' ? 'zeus' : c.who === 'teacher' ? 'teacher' : c.who === 'mino' ? 'mino' : c.who === 'hero' ? (c.pos[0] < -10 ? 'heroStoa' : 'hero') : null;
export function xform(L) {
  const sc = sceneOf(L.scene);
  if (sc === 'TH') { if (L.shot === 35 || L.shot === 5) { const st = statueSlot(6).pos; return [st[0] - 9, 3, st[2] + 11.5, 180, 1]; } return [...TH_O, 180, 1]; }
  const c = L.cast[0], th = sc === 'HO' && L.shot === 20 ? 0 : 180, k = sc === 'HO' ? HO_K : 1, r0 = [0, 0, 0, th, k];
  const nm = c ? (sc === 'HO' ? HO_MARK(L, c) : AG_MARK(L, c)) : null; if (!nm) return sc === 'HO' ? [2.2, 0, 0, th, k] : [0, 0, 0, th, k];
  const m = sc === 'HO' ? houseMark(nm) : agoraMark(nm), a = toEngine(r0, c.pos);   // anchor (layout) -> engine with zero offset
  return [m.pos[0] - a[0], m.pos[1] - a[1], m.pos[2] - a[2], th, k];
}
export const toEngine = (xf, p) => { const c = Math.round(Math.cos(xf[3] * D)), s = Math.round(Math.sin(xf[3] * D)), k = xf[4] ?? 1; return [xf[0] + k * (p[0] * c + p[2] * s), xf[1] + k * p[1], xf[2] + k * (-p[0] * s + p[2] * c)].map(v => +v.toFixed(6) + 0); };   // theta is 0 or 180 (rounded: exact)
export const yawEngine = (xf, yaw) => +(yaw + xf[3]).toFixed(3);
// layout who -> engine actor id
export const ID = (who, scale, taken) => who === 'town' ? ['folk0', 'folk1', 'folk2', 'folk3'].find(x => !taken.has(x)) ?? 'folk0' : who === 'hero' && scale < .8 ? 'heroKid' : who === 'mae' && scale < .8 ? 'maeKid' : who;
export const POSE = {stand: 'idle', sit: 'sit', reach: 'point', armsOut: 'heroPose', cross: 'armsCrossed', handUp: 'pointUp', cover: 'gaspHands', hug: 'eggHold'};
export const FACE = {stare: 'neutral', open: 'neutral', scared: 'terrified', closed: 'neutral|c', sad: 'sad_soft', hurt: 'sad_soft', blank: 'neutral', calm: 'neutral', smug: 'smirk', deadpan: 'neutral', puzzled: 'thinking', moved: 'sad_soft', tears: 'cry', smile: 'smile', grin: 'grin', laugh: 'laugh', determined: 'determined', yell: 'yell'};
const norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, '');
// free cavea seat nearest to an engine point on the row the board's TIERS index names (the crowd keeps its own seats)
function seatNear(row, x, taken) {
  const occ = new Set(crowdSeats({variants: 6}).map(s => s.row + ':' + s.s)), cand = seats({rows: [row]}).filter(s => !occ.has(s.row + ':' + s.s) && !taken.has(s.row + ':' + s.s));
  const s = cand.sort((a, b) => Math.abs(a.pos[0] - x) - Math.abs(b.pos[0] - x))[0]; if (!s) throw Error('layout: no free seat on row ' + row); taken.add(s.row + ':' + s.s); return s;
}
// the preset's life (faces / acts / blinks per actor; crowd / dial / candle / plates / pet / statues events) carried over to the layout placement
const KEEP_ACT = new Set(['nod', 'tilt', 'shake', 'headYaw', 'headUp', 'turnL', 'turnR']);
// layoutShot(L, P, ctx) -> {views, log}. ctx = {dur, word(token) -> shot-local seconds | null}
export function layoutViews(L, P, ctx) {
  const xf = xform(L), sc = sceneOf(L.scene), log = [], taken = new Set(), seatTaken = new Set(), life = {}, st0 = P.views[0].stage;
  for (const v of P.views) for (const a of v.stage.actors ?? []) life[a.id] ??= a;
  const E = {}, actors = [], snaps = []; let dCam = null;
  for (const c of L.cast) {
    if (c.who === 'mino') { E.mino = {id: 'mino', prop: true, pos: toEngine(xf, c.pos), yaw: yawEngine(xf, c.yaw)}; continue; }
    const id = ID(c.who, c.scale, taken); taken.add(id); let pos = toEngine(xf, c.pos), yaw = yawEngine(xf, c.yaw), snap = null;
    if (sc === 'TH' && c.pos[2] < -12 && c.pos[1] >= 1) { const row = Math.max(0, Math.round((-c.pos[2] - 14.8) / 2.4)), s = seatNear(row, pos[0], seatTaken); snap = [s.pos[0] - pos[0], s.pos[1] - pos[1], s.pos[2] - pos[2]]; pos = s.pos.slice(); log.push(`${id} snapped to the real cavea seat row ${row} (${snap.map(v => v.toFixed(1))})`); }
    else if (sc === 'AG' && c.pos[1] > .3) { snap = [0, -pos[1], 0]; pos = [pos[0], 0, pos[2]]; }
    if (snap) snaps.push({snap, at: c.pos});
    const pr = life[id], face0 = FACE[c.face] ?? 'neutral', faces = pr?.faces?.length > 1 ? [[0, face0], ...pr.faces.slice(1)] : [[0, face0]], pose = POSE[c.pose] ?? 'idle', sit = pose === 'sit';
    const a = {id, at: pos, yawDeg: yaw, ...(sit ? {poses: [[0, 'sit', true]]} : {pose}), faces, ...(c.who === 'medusa' ? {mult: 1.6, sway: .5} : xf[4] !== 1 ? {mult: xf[4]} : {}), ...(pr?.blinkAt != null ? {blinkAt: pr.blinkAt} : {}), ...(pr?.acts ? {acts: pr.acts.filter(x => KEEP_ACT.has(x.pose))} : {})};
    if (!a.acts?.length) delete a.acts; actors.push(a); E[id] = {id, pos, yaw, scale: c.scale, sit, who: c.who};
  }
  // camera: the board's, rigid-shifted by the snap of the first snapped actor when the camera stands on that side (tiers / street)
  const cam = L.camera, lk = cam.look, hit = snaps.find(x => Math.hypot(lk[0] - x.at[0], lk[2] - x.at[2]) < 4.5); dCam = hit?.snap ?? null; const shiftCam = !!dCam;   // the camera moves with the snapped actor it looks at (rigid)
  const sh = p => shiftCam ? p.map((v, i) => v + dCam[i]) : p, cam0 = {pos: sh(toEngine(xf, cam.pos)), look: sh(toEngine(xf, cam.look)), fov: cam.vfov, roll: cam.roll ?? 0};
  if (shiftCam) log.push(`camera shifted ${dCam.map(v => v.toFixed(1))} with its snapped actor`);
  const stage = {...structuredClone(st0), set: sc === 'HO' && L.night ? 'HO' : sc, actors, ...(E.mino ? {props: [{id: 'mino', at: E.mino.pos, yawDeg: E.mino.yaw, sweep: [42, 2.4]}]} : {})};
  if (L.night) stage.night = true; else delete stage.night;
  if (sc === 'TH') { stage.crowd ??= {}; } else delete stage.crowd;
  if (L.shot === 13) stage.pet = {at: toEngine(xf, [-14.7, 0, 2.7]), yawDeg: yawEngine(xf, 90), eyes: [[0, 'open']]};   // rough panel 13 (pet peeking under the bench): the pet at the hero's feet, in intent
  if (L.shot === 36 && E.hero) { const h = E.hero, y = h.yaw * D; stage.pet = {at: [h.pos[0] + Math.sin(y) * 2.2, h.pos[1] + 3.6, h.pos[2] + Math.cos(y) * 2.2], yawDeg: h.yaw + 180, eyes: [[0, 'open']]}; }   // 'petHand': held up to his face
  // segments: base + punches + inserts, sorted by time
  const cuts = L.cuts ?? '', seg = [{t: 0, kind: 'base'}], W = tok => ctx.word(norm(tok.split(/\s+/)[0]));
  for (const m of cuts.matchAll(/punch (\d+)%(?: to the kid)? on "([^"]+)"/g)) { const t = W(m[2]); if (t != null) seg.push({t, kind: 'punch', pct: +m[1] / 100, word: m[2], toKid: /to the kid/.test(m[0])}); }
  const cx = {...ctx, xf, toE: p => toEngine(xf, p), yawE: y => yawEngine(xf, y)}, ins = (INS[L.shot]?.(E, cx, cam0) ?? []).map(i => i.rel && xf[4] !== 1 ? {...i, rel: {...i.rel, dist: i.rel.dist * xf[4], side: i.rel.side * xf[4], up: i.rel.up * xf[4], ldy: i.rel.ldy * xf[4]}} : i); for (const i of ins) seg.push({kind: 'ins', ...i});
  if (seg.some(x => x.kind === 'ins' && x.t <= .02)) seg.splice(0, 1);   // an insert at t = 0 REPLACES the board camera (rough panel refined in intent, logged)
  seg.sort((a, b) => a.t - b.t || (a.kind === 'base' ? -1 : 1));
  const dolly = /push out/.test(L.move) ? -.08 : /slow push/.test(L.move) ? .06 : /push in/.test(L.move) ? (L.shot === 1 ? .12 : .08) : 0, views = []; let cur = null;
  for (const s of seg) {
    if (s.kind === 'base') cur = {cam: cam0, dolly, name: 'base'}; else if (s.kind === 'ins') cur = {cam: s.cam, dolly: s.dolly ?? .08, name: s.name, rel: s.rel, patch: s.patch, ots: s.ots}; 
    if (s.kind === 'punch' && s.t <= (views.at(-1)?.t ?? -1) + .05) continue;
    const fovK = s.kind === 'punch' ? 1 - s.pct : 1, stg = cur.patch ? cur.patch(structuredClone(stage)) : stage;
    views.push({t: +s.t.toFixed(3), from: +(s.t / ctx.dur).toFixed(4), name: s.kind === 'punch' ? `${cur.name}+${Math.round(s.pct * 100)}%` : cur.name, type: 'GROUP', subjects: [], move: 'static', stage: stg, layout: {cam: cur.cam, rel: cur.rel ?? null, ots: cur.ots ?? null, dolly: cur.dolly, fovK, look: s.toKid ? 'kid' : null, ...(s.kind === 'ins' && s.faces ? {faces: s.faces} : {}), faces: s.faces ?? actors.map(a => a.id).filter(x => !/^folk|^kid/.test(x))}, ...(L.grade ? {fx: [{type: 'desat'}]} : {})});
  }
  return {views, log, E, xf};
}
// ---- INSERTS / REVERSES (the board's `cuts` text, same scene marks). cam = {pos, look, fov, roll} in ENGINE studs, or rel = {id, dist, side, up, ldy, fov} resolved on the stage page from the live head of actor id (front = its facing).
const R = (id, o) => ({id, dist: 3.4, side: 0, up: 0, ldy: 0, fov: 30, ...o});
const rel = (name, t, id, o = {}, extra = {}) => ({t, name, cam: {fov: o.fov ?? 30, roll: 0}, rel: R(id, o), ...extra});
const INS = {
  4: () => [rel('snake-eyes', 0, 'medusa', {dist: 15, fov: 32, up: 4.5, ldy: 3.5, side: -4})],   // rough panel 4 (snake ECU): framed on Medusa's live head, up in the hair, in intent
  5: (E, c) => { const t = c.word('nobody'); return t == null ? [] : [{t, name: 'jar', cam: {pos: [-14, 8.2, -9.5], look: [-14.8, 5.2, -16.5], fov: 40, roll: 0}, patch: s => ({...s, hideCrowd: true, props: [{id: 'jar', at: [-14.8, 3, -16.5], stand: true}]})}]; },
  16: (E, c) => { const ta = c.word('again'), tf = c.word('first') ?? 0, te = Math.max(tf + .35, (ta ?? 9) - 1.2); return ta == null ? [] : [rel('eyes', te, 'mae', {dist: 3.7, fov: 26, ldy: .1}, {patch: s => ({...s, actors: s.actors.map(a => a.id === 'mae' ? {...a, blinkAt: te + .45} : a)})}), rel('smile', ta, 'mae', {dist: 3.3, fov: 30})]; },
  18: (E, c) => { const t = c.word('fourth'); return t == null ? [] : [{t, name: 'plate', cam: {pos: [-3.95, 6.6, -1.0], look: [-4, 2.5, -1.02], fov: 30, roll: 0}}]; },
  20: (E, c) => { const t = c.word('mirror'); return t == null ? [] : [rel('mirror', t + .3, 'mae', {dist: 2.0, fov: 50, side: -.3})]; },
  23: (E, c) => { const t = c.word('mae'); return t == null ? [] : [{t, name: 'mae', cam: {pos: [-3, 5, 2], look: [-1.5, 7.5, 17], fov: 40, roll: 0}, patch: s => ({...s, actors: [...s.actors, {id: 'mae', at: (() => { const r = seatNear(4, -1.5, new Set()); return r.pos; })(), yawDeg: 180, pose: 'idle', faces: [[0, 'terrified']]}]})}]; },
  24: (E, c) => [{t: c.dur * .5, name: 'dial', cam: {pos: [-9, 14, -8.19], look: [-9, .4, -8.2], fov: 38, roll: 0}}],
  25: (E, c) => [rel('medusa-eyes', Math.min(c.dur - .5, (c.word('water') ?? c.dur * .5) + .9), 'medusa', {dist: 13, fov: 26, ldy: 0, side: -3.5})],
  26: (E, c, b) => { const t = c.word('turns'); return t == null ? [] : [{t, name: 'wide', cam: {pos: b.pos.map((v, i) => v + (v - b.look[i]) * .7 + (i === 1 ? 1.5 : 0)), look: b.look, fov: 52, roll: 0}}]; },
  27: (E, c) => { const t = c.word('through'); return t == null ? [] : [rel('mom-cu', t, 'mom', {dist: 4.0, fov: 30, side: .7})]; },
  28: (E, c) => [{...rel('ots', c.dur * .5, 'mae', {fov: 20}), ots: {from: 'mae', to: 'hero'}}],
  29: (E, c, b) => [],
  30: (E, c, b) => { const t = c.word('forgot'); return t == null ? [] : [{t, name: 'alone', cam: {pos: b.pos.map((v, i) => v + (v - b.look[i]) * .45), look: b.look, fov: b.fov * 1.15, roll: 0}, patch: s => ({...s, actors: s.actors.filter(a => a.id !== 'medusa')})}]; },
  31: (E, c) => { const t = c.word('won'); return t == null ? [] : [{t, name: 'hug', cam: {pos: [3.2, 4.4, -13.6], look: [.2, 3.9, -17], fov: 40, roll: 0}, patch: s => ({...s, actors: [{id: 'heroKid', at: [0, 3, -17.0], yawDeg: 180, pose: 'idle', faces: [[0, 'smile']]}, {id: 'maeKid', at: [-.8, 3, -16.4], yawDeg: 90, pose: 'eggHold', faces: [[0, 'smile']]}]})}]; },
  34: (E, c) => { const t = c.word('see'); return t == null ? [] : [rel('hero-cu', t, 'hero', {dist: 4.2, fov: 28, side: .8})]; },
  35: (E, c) => [],
  37: (E, c) => { const t = c.word('twice'); return t == null ? [] : [rel('ms', t, 'hero', {dist: 6.5, fov: 40, side: -2.2, up: .3, ldy: -.3})]; },
  38: (E, c) => { const t = c.word('scared'); return t == null ? [] : [rel('calm-cu', t, 'hero', {dist: 4.0, fov: 30, side: -.6})]; },
  40: (E, c) => { const t = c.word('counts'); return t == null ? [] : [{t, name: 'dial', cam: {pos: [-9, 14, -8.19], look: [-9, .4, -8.2], fov: 38, roll: 0}}]; },
  43: (E, c) => { const t = c.word('right'); return t == null ? [] : [rel('medusa-smile', t, 'medusa', {dist: 22, fov: 30, side: -4}, {patch: s => ({...s, actors: [...s.actors.filter(a => a.id !== 'medusa'), {id: 'medusa', at: c.toE([0, 0, 8]), yawDeg: c.yawE(180), pose: 'idle', mult: 1.6, sway: .5, faces: [[0, 'smile']]}], pet: {at: [0, 3, 0], on: 'medusa', off: [0, .7, -.5], eyes: [[0, 'open']]}})})]; },
  44: (E, c) => { const t = c.word('first'); const b = t == null ? 1.2 : t + .25; return [rel('eyes', b, 'hero', {dist: 3.7, fov: 26, ldy: .05}, {patch: s => ({...s, actors: s.actors.map(a => a.id === 'hero' ? {...a, blinkAt: b + .5} : a)})})]; },
};
export const COUNT = L => 1 + [...(L.cuts ?? '').matchAll(/punch/g)].length;
