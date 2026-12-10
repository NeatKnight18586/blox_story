// scripts/v2/giant-polish-data.js — Sunset Giant POLISH (acting-ready): writes the NAMED POSE presets + the expression close-up jobs as data
// (stories/sunset-game/blockout/<ID>.json) and the preset index stories/sunset-game/blockout/presets.json the Brief calls by name.
// LOCKED (owner): P3 body + F2 face + horns + beard + pines + blue hour; the hook = S6 (frame0-final). This only adds ACTING:
//   expressions  F2.expr neutral / tired / kind / kindSoft (+ _headPitch, _glow) → face blobs, head pitch, eye glow
//   poses        HOOK_POWER (= S6) · LEAN_DOWN · TIRED_HUNCH · CHEST_TAP · KNEEL_SMILE; every hold carries `hold` (idle sway, holdAt);
//                birds only in HOOK_POWER (they failed the size guard elsewhere)
//   jobs         XN / XT / XK = F2 close-ups at P3 in NEUTRAL / TIRED / KIND · DET = HOOK_POWER + frost detail (step 4)
//   node scripts/v2/giant-polish-data.js
import {readFileSync, writeFileSync} from 'node:fs';
import {bendUpper} from './giant-pose-lib.js';
const B = 'stories/sunset-game/blockout/', J = k => JSON.parse(readFileSync(B + k + '.json', 'utf8')), W = v => writeFileSync(B + v.id + '.json', JSON.stringify(v, null, 1));
const C = o => JSON.parse(JSON.stringify(o));
const F2 = J('F2'), S6 = J('S6'), A2 = J('A2'), A3 = J('A3');
const HOLD = {sway: .6, swayT: 7.3, nod: .8, nodT: 5.1, pivot: [.46, -.1]};
const noBirds = s => ({...C(s), steps: s.steps.filter(x => x !== 'birds')});
// expression → face expr + head pitch delta + eye glow (the glow is part of the expression: data on F2.expr._glow)
function face(v, expr, {pitch = true} = {}) {
  const e = F2.expr[expr] ?? {}, o = C(v); o.expr = expr;
  if (pitch && e._headPitch) o.headRot = {...(o.headRot ?? {}), pitch: (o.headRot?.pitch ?? 0) + e._headPitch};
  if (e._glow) o.eyes = {...o.eyes, tint: e._glow.tint, gain: e._glow.gain};
  return o;
}
const out = [];
// ---- expression close-ups (P3 body = S6 incl. its final surface; same close-up camera)
for (const [id, ex] of [['XN', 'neutral'], ['XT', 'tired'], ['XK', 'kind']]) {
  const v = face(S6, ex); v.id = id; v.name = `F2 close-up ${ex.toUpperCase()} (P3, final surface)`; v.surface = noBirds(S6.surface); out.push(v); }

// ---- HOOK_POWER = S6 unchanged (+ the hold)
const hook = C(S6); Object.assign(hook, {id: 'HOOK_POWER', name: 'HOOK_POWER (= P3, the hook frame)', hold: HOLD, preset: true}); out.push(hook);

// ---- LEAN_DOWN: P3 upper body bent forward over the ridge, head pitched to look at the hero, right hand (screen left) on the ridge.
// Physically bounded: the face's lowest point (beard) must stay above the ground in front of the ridge; see the report for the eye height.
{ const base = C(S6), deg = 32;   // candidates 25 / 32 / 42 (renders/sunset-giant/ldc): 42 hides the face (cranium + horns only), 32 reads best let v = bendUpper(base, deg);
  let v = bendUpper(base, deg);
  v = face(v, 'neutral'); v.headRot = {pitch: 24, roll: 0};   // absolute: the face looks down toward the plaza (≈ the hero's direction)
  v.arms[1] = {...v.arms[1], to: {ridgeAt: [-.34, .12], sink: .03}, pole: [-1, .5, -.2]};
  v.arms[0] = {...v.arms[0], to: {peak: 'gripL'}, pole: [1, .5, -.4]};
  v.topRef = 'P3'; v.place = {...S6.place};
  Object.assign(v, {id: 'LEAN_DOWN', name: 'LEAN_DOWN (row 44 two-shot)', hold: HOLD, preset: true, want: {}, surface: noBirds(S6.surface),
    shot: {kind: 'shoulder', back: 5.5, side: .9, up: .9, fov: 50, eyesY: .25, headAt: .8},
    read: `upper body bent ${deg}° forward over the ridge about the hips, head pitched 24° down at the plaza, screen-left hand on the ridge`}); out.push(v); }

// ---- TIRED_HUNCH: A2 (V15b hunch) + the screen-left hand resting on its own knee + TIRED face, head turned 15° toward the camera
{ const v = face(C(A2), 'tired'); v.headRot = {...v.headRot, yaw: 15};
  // the V15b knee sits inside the ridge mountain (the ridge hides the lower body): the resting leg's knee is raised above the ridge (seated
  // hunch, knee up) so the hand on it touches neither the ridge nor sinks into the thigh
  v.legs[1] = {...v.legs[1], knee: [-.3, .6, .32], ankle: [-.3, .12, .36]};
  const kn = v.legs[1].knee; v.arms[1] = {...v.arms[1], hang: false, to: {p: [kn[0], kn[1] + v.legs[1].r[1] + .14, kn[2] + .14]}, pole: [-1, .1, .5]};
  Object.assign(v, {id: 'TIRED_HUNCH', name: 'TIRED_HUNCH (twist)', hold: HOLD, preset: true, want: {},
    surface: {...noBirds(S6.surface), pines: {...S6.surface.pines, zones: [{x: [.12, .3], z: [-.05, .22]}, {x: [-.3, -.12], z: [-.05, .22]}, {x: [-.1, .1], z: [-.1, .2]}], per: [4, 4, 3]}},
    shot: {kind: 'plaza', lat: 118, up: 1.5, fit: [.5, 1.3], margin: 1.2},
    read: 'V15b hunch, screen-left hand on its own knee, TIRED face, head yawed 15° toward the camera'}); out.push(v); }

// ---- CHEST_TAP: upright P3, screen-left (the Giant's right) hand's knuckles on the centre of its chest, KIND-to-NEUTRAL face
{ const v = face(C(S6), 'kindSoft'); const ch = v.parts.find(p => p.n === 'chest');
  // the F2 beard hangs over the chest centre (beard front z .31 S at y .73): the knuckles touch the beard's front over the chest centre
  v.arms[1] = {...v.arms[1], to: {p: [-.02, ch.c[1] - .03, .36]}, pole: [-.6, -.2, 1]};
  Object.assign(v, {id: 'CHEST_TAP', name: 'CHEST_TAP (row 47)', hold: HOLD, preset: true, want: {upright: true}, surface: noBirds(S6.surface),
    shot: {kind: 'plaza', lat: 0, up: 1.5, fit: [.45, 1.2], margin: 1.2},
    read: "upright, the Giant's right hand's knuckles on its chest centre, kind-to-neutral face"}); out.push(v); }

// ---- KNEEL_SMILE: A3 (one knee down behind the ridge, chest upright, head tilted 8°), KIND face, gold eyes; frame C
{ const v = face(C(A3), 'kind', {pitch: false}); v.surface = noBirds(S6.surface); v.horns = S6.horns; v.ridge = S6.ridge; v.eyesAt = S6.eyesAt;
  v.eyes = {...S6.eyes, tint: F2.expr.kind._glow.tint, gain: F2.expr.kind._glow.gain};
  Object.assign(v, {id: 'KNEEL_SMILE', name: 'KNEEL_SMILE (payoff)', hold: HOLD, preset: true, want: {upright: true},
    read: 'one knee down behind the ridge, chest upright, head tilted 8°, KIND face, gold eyes'}); out.push(v); }

// ---- step 4: frost detail on HOOK_POWER (roughness + normal only)
{ const v = C(hook); v.id = 'DET'; v.name = 'HOOK_POWER + frost detail (step 4)'; v.preset = false; v.surface = {...v.surface, detail: {normal: .9, rough: .25, freq: 12}}; out.push(v); }
{ const v = C(out.find(x => x.id === 'XN')); v.id = 'DETX'; v.name = 'XN + frost detail (step 4)'; v.surface = {...v.surface, detail: {normal: .9, rough: .25, freq: 12}}; out.push(v); }

for (const v of out) W(v);
writeFileSync(B + 'presets.json', JSON.stringify({note: 'Sunset Giant named poses (POLISH): the Brief calls a preset by name; each is a pose job file in this folder (giant-pose.js), hold = idle sway (giant-pose-lib holdAt, pure in t)',
  poses: Object.fromEntries(out.filter(v => v.preset).map(v => [v.id, {file: v.id + '.json', expr: v.expr, read: v.read, camera: v.shot ? v.shot.kind : 'frameC', birds: v.surface?.steps?.includes('birds') ?? false}])),
  expressions: {neutral: 'F2 as locked, glow 1.0 pale blue', tired: F2.expr.tired._spec, kind: F2.expr.kind._spec, kindSoft: F2.expr.kindSoft._spec}}, null, 1));
console.log('wrote', out.map(v => v.id).join(' '));
