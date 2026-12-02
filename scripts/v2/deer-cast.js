// scripts/v2/deer-cast.js — THE DEER, final design (E2-A1d): writes cast/deer.json + cast/clips/deer.json from this file (data only,
// creature6 path). A gaunt hunched forest giant in Roblox part language (`mesh: 'blk'`: bevelled / tapered / wedge blocks, merged per
// joint + material): near-black body, narrow wedge chest with 6 pale rib bars, 0.8 waist, very long thin arms with 4 bone-tipped claws,
// digitigrade legs + hooves, a 5.5 two-segment neck, an ORGANIC weathered deer skull (E2-A1f loft: closed, no jaw opening, deep sockets, real
// wet eyeballs, red iris ↔ amber), a dark bark antler rack (span 12, 9 + 10 points, asymmetric) with hanging moss. Default stance HUNCHED (~17 studs),
// upright ~21. Clips: hunchIdle, stalkWalk, headLower (solved here with the engine's FK: eyes at kid eye height 3.2), stopAtLight,
// carry, turnHead (+ idleBreath / stillWatch / rise). Prints heights + tips.   node scripts/v2/deer-cast.js
import {writeFileSync, readFileSync} from 'node:fs';
import * as T from 'three';
import * as C from '../../engine/creature6.js';
import {CLIPS} from '../../engine/r6clips.js';
import {loftGeometry} from '../../avatar-style/loft.js';

const D2R = Math.PI / 180, r3 = v => +(+v).toFixed(3), V = (...a) => new T.Vector3(...a);
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const M4 = (pos, rot = [0, 0, 0]) => new T.Matrix4().compose(V(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot.map(v => v * D2R))), V(1, 1, 1));
const parts = [];
// a block placed in a parent frame (Matrix4) at a local position / rotation → joint-frame offset + rot°
const B = (joint, material, size, pos, rot = [0, 0, 0], o = {}, frame = null) => {
  let off = pos, rr = rot;
  if (frame) { const m = frame.clone().multiply(M4(pos, rot)), p = V(), q = new T.Quaternion(), s = V(); m.decompose(p, q, s); const e = new T.Euler().setFromQuaternion(q, 'XYZ'); off = p.toArray(); rr = [e.x, e.y, e.z].map(v => v / D2R); }
  parts.push({joint, mesh: 'blk', material, size: size.map(r3), offset: off.map(r3), rot: rr.map(r3), ...o}); };
// a block spanning a → b (thickness w × d), +y along a→b; `over` = extra length at both ends
const SEG = (joint, material, a, b, w, d, o = {}, over = 0) => { const dir = b.clone().sub(a), L = dir.length(), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()), e = new T.Euler().setFromQuaternion(q, 'XYZ');
  parts.push({joint, mesh: 'blk', material, size: [w, L + 2 * over, d].map(r3), offset: a.clone().add(b).multiplyScalar(.5).toArray().map(r3), rot: [e.x, e.y, e.z].map(v => r3(v / D2R)), ...o}); };

// ---- body dimensions (studs) — E2-A1g WENDIGO-STYLE build: heavy hunched upper body, narrow waist, thick thighs -------------
const leg = {upper: 3.4, lower: 3.8, cannon: 2.6, hoof: 0.5, t: 1.05, tl: 0.8, tc: 0.6, x: 0.85, z: 0, hipY: 8.9};
const arm = {upper: 4.2, lower: 3.9, hand: 1.6, t: 0.8, tl: 0.72};
const CH = {c: [0, 12.2, 0.3], rot: [12, 0, 0], size: [3.1, 3.4, 2.0]};   // E2-A1g-fix: the broad chest, standing TALL (spine lean ≤ 12°)
const torso = [
  {name: 'pelvis', c: [0, 8.95, -0.1], size: [2.0, 1.3, 1.5], rot: [5, 0, 0]},
  {name: 'waist', c: [0, 10.3, 0.02], size: [1.5, 1.7, 1.1], rot: [8, 0, 0]},
  {name: 'chest', c: CH.c, size: CH.size, rot: CH.rot},
  {name: 'yoke', c: [0, 13.85, 0.55], size: [3.6, 1.1, 1.6], rot: [12, 0, 0]}];
const shoulder = {x: 2.2, y: 13.75, z: 0.5}, neck = {at: [0, 14.2, 0.65], len: 1.5, t: 1.1};
const HS = 1.22;   // skull scale (the skull must read at phone size)
const head = {c: [0, .55, 1.2], size: [2.2, 1.8, 4.2]};   // the blunt skull's box (studs)
const rest = {neck: [10, 0, 0], head: [16, 0, 0], leftHip: [-28, 0, -2], rightHip: [-28, 0, 2], leftKnee: [70, 0, 0], rightKnee: [70, 0, 0], leftHock: [-48, 0, 0], rightHock: [-48, 0, 0],
  leftShoulder: [4, 0, -8], rightShoulder: [4, 0, 8], leftElbow: [-12, 0, 0], rightElbow: [-12, 0, 0]};
const r4 = v => v.map(r3), SKIN = '#2A221D', TIP = '#D6CBB4';
const LOFT = (joint, material, spine, sections, o = {}) => parts.push({joint, mesh: 'loft', material, spine: spine.map(r4), sections: sections.map(s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, r3(v)]))), ...o});
const FUR = (joint, material, c, r, o = {}) => parts.push({joint, gen: 'fur', material, c: r4(c), r: r4(r), ...o});

// ---- torso: one leathery loft (hips → narrow waist → broad chest → humped upper back), sculpted bone ribs + sternum -------------
// section x = width, y = depth (front +); the upper back humps backwards under the fur mantle
const TSP = [[0, 8.25, -.15], [0, 9.35, -.08], [0, 10.4, .02], [0, 11.3, .12], [0, 12.6, .35], [0, 13.75, .55], [0, 14.45, .7]];
const TSEC = [{t: 0, w: 1.3, h: 1.1}, {t: .08, w: 2.05, h: 1.55}, {t: .19, w: 2.15, h: 1.55}, {t: .34, w: 1.6, h: 1.15, oy: .05}, {t: .48, w: 2.5, h: 1.7, oy: .05},
  {t: .62, w: 3.2, h: 2.05}, {t: .76, w: 3.7, h: 2.15, oy: -.15}, {t: .88, w: 3.95, h: 1.85, oy: -.2}, {t: .96, w: 2.5, h: 1.4, oy: -.1}, {t: 1, w: 1.3, h: .9}];
const torsoLoft = {spine: TSP, sections: TSEC, up: [0, 0, 1], segs: [64, 40], bumps: [{t: .8, th: -90, wt: .1, wth: 50, amp: .32}, {t: .6, th: 90, wt: .14, wth: 60, amp: .12}, {t: .34, th: 0, wt: .06, wth: 40, amp: -.06, mirror: true}],
  noise: {amp: .03, freq: 1.6, seed: 2}, grain: .1, mottle: {amp: .35, freq: .9, color: '#3A2E26'}};
LOFT('torso', 'skin', TSP, TSEC, {...torsoLoft, spine: TSP.map(r4)});
{ // ribs: sampled from the torso loft's own surface (rows t, front arc), lifted .06 off it — flush by construction
  const G = loftGeometry({...torsoLoft, caps: false}), [NA, NR] = torsoLoft.segs, P = G.attributes.position, row = j => { const c = V(); for (let i = 0; i < NR; i++) c.add(V().fromBufferAttribute(P, j * (NR + 1) + i)); return c.multiplyScalar(1 / NR); };
  const at = (t, th) => { const j = Math.round(t * NA), i = Math.round(((th % 360 + 360) % 360) / 360 * NR), q = V().fromBufferAttribute(P, j * (NR + 1) + i), c = row(j); return q.addScaledVector(q.clone().sub(c).normalize(), .05); };
  for (let k = 0; k < 6; k++) { const tb = .5 + k * .045;
    for (const sd of [1, -1]) { const pts = []; for (let th = -30; th <= 78; th += 12) { const a = sd > 0 ? th : 180 - th; pts.push(at(tb - (th + 30) / 108 * .05, a).toArray()); }
      LOFT('torso', 'rib', pts, [{t: 0, w: .2, h: .14}, {t: .5, w: .22, h: .15}, {t: 1, w: .17, h: .12}], {segs: [18, 8], up: [0, 1, 0], noise: {amp: .012, freq: 5, seed: k}}); } }
  LOFT('torso', 'rib', [at(.47, 90).toArray(), at(.6, 90).toArray(), at(.74, 90).toArray()], [{t: 0, w: .2, h: .12}, {t: .5, w: .3, h: .14}, {t: 1, w: .22, h: .12}], {segs: [14, 8]}); }   // sternum

// ---- arms: deltoid + bicep / tricep mass (upper), barked forearm mass (lower), big hands, fur tufts on the forearms --------------
const finger = (E, base, dir0, segs, w0, curl, o = {}) => { let p = base.clone(), d = dir0.clone().normalize(); const pts = [p.toArray()], ax = o.axis ?? V(1, 0, 0), L = segs.reduce((a, b) => a + b, 0);
  for (const [k, sl] of segs.entries()) { d.applyAxisAngle(ax, curl[k] * D2R); p = p.clone().addScaledVector(d, sl); pts.push(p.toArray()); }
  let acc = 0; const secs = [{t: 0, w: w0, h: w0 * .92}];
  segs.forEach((sl, k) => { const tm = (acc + sl * .5) / L; acc += sl; const tj = acc / L, wk = w0 * (1 - .3 * tj); secs.push({t: tm, w: wk * .82, h: wk * .76}); if (k < segs.length - 1) secs.push({t: tj, w: wk * 1.04, h: wk * .96}); });
  secs.push({t: .93, w: w0 * .3, h: w0 * .28}, {t: 1, w: .02, h: .02});
  LOFT(E, 'skin', pts, secs, {up: [0, 0, 1], segs: [30, 12], noise: {amp: .012, freq: 6, seed: o.seed ?? 1}, colors: [{t0: o.tip ?? .7, color: TIP, soft: .05}], grain: .12}); };
const HAND = (E, s) => { const y0 = -arm.lower;
  LOFT(E, 'skin', [[0, y0 + .25, 0], [0, y0 - .3, .03], [0, y0 - .85, .08]], [{t: 0, w: .62, h: .55}, {t: .35, w: .82, h: .5, sq: 2.4}, {t: .8, w: .98, h: .36, sq: 2.6}, {t: 1, w: .9, h: .3, sq: 2.4}],
    {up: [0, 0, 1], segs: [16, 16], noise: {amp: .02, freq: 4, seed: 9 + s}, grain: .12, bumps: [{t: .92, th: 270, wt: .08, wth: 30, amp: .04}]});
  for (let k = 0; k < 4; k++) { const x = (-.32 + k * .213) * s, spread = (k - 1.5) * 5 * s, segsL = [[.85, .7, .7], [.95, .78, .75], [.92, .76, .72], [.78, .64, .62]][s < 0 ? k : 3 - k];
    finger(E, V(x, y0 - .78, .08), V(Math.sin(spread * D2R), -1, .1), segsL, .22, [-8, -14, -20], {seed: 20 + k + (s > 0 ? 10 : 0)}); }
  finger(E, V(-s * .4, y0 - .4, .16), V(-s * .55, -.8, .45), [.62, .52, .5], .21, [-10, -14, -18], {seed: 40 + s, axis: V(0, 0, s), tip: .64}); };
for (const side of ['left', 'right']) { const s = side === 'left' ? -1 : 1, S = side + 'Shoulder', E = side + 'Elbow', au = arm.upper, al = arm.lower;
  LOFT(S, 'skin', [[0, .45, 0], [0, -au * .45, .04], [0, -au - .15, 0]], [{t: 0, w: 1.05, h: 1.0}, {t: .1, w: 1.35, h: 1.25}, {t: .28, w: 1.15, h: 1.12}, {t: .5, w: .98, h: 1.06}, {t: .8, w: .8, h: .86}, {t: 1, w: .78, h: .8}],
    {up: [0, 0, 1], segs: [28, 22], bumps: [{t: .5, th: 90, wt: .14, wth: 45, amp: .1}, {t: .36, th: -90, wt: .14, wth: 50, amp: .08}], noise: {amp: .025, freq: 2, seed: 3 + s}, grain: .1});
  LOFT(E, 'bark', [[0, .2, 0], [0, -al * .4, .05], [0, -al + .12, .02]], [{t: 0, w: .84, h: .84}, {t: .22, w: 1.02, h: .9}, {t: .55, w: .84, h: .74}, {t: .85, w: .66, h: .56}, {t: 1, w: .62, h: .5}],
    {up: [0, 0, 1], segs: [28, 22], noise: {amp: .035, freq: 2.5, seed: 5 + s}, grain: .14});
  HAND(E, s);
  FUR(E, 'furA', [0, -.5, -.12], [.5, .9, .5], {n: 26, cover: 120, len: [.5, 1.0], w: .3, droop: .4, lift: .3, seed: 60 + s, front: -1});   // forearm tufts (back of the forearm)
}

// ---- legs: thick thighs, sinewy shins, cannons, heel spurs, hooves; fur tufts at the hips and shins ------------------------------
for (const side of ['left', 'right']) { const s = side === 'left' ? -1 : 1, H = side + 'Hip', K = side + 'Knee', HK = side + 'Hock';
  LOFT(H, 'legskin', [[0, .5, 0], [0, -leg.upper * .45, .05], [0, -leg.upper - .15, 0]], [{t: 0, w: 1.3, h: 1.3}, {t: .18, w: 1.55, h: 1.65}, {t: .5, w: 1.35, h: 1.45}, {t: .85, w: .95, h: 1.0}, {t: 1, w: .88, h: .92}],
    {up: [0, 0, 1], segs: [26, 22], noise: {amp: .03, freq: 2, seed: 11 + s}, grain: .1, bumps: [{t: .4, th: 90, wt: .2, wth: 45, amp: .1}]});
  LOFT(K, 'legskin', [[0, .2, 0], [0, -leg.lower * .4, -.06], [0, -leg.lower - .08, 0]], [{t: 0, w: .9, h: .92}, {t: .3, w: .86, h: 1.0}, {t: .7, w: .62, h: .66}, {t: 1, w: .56, h: .58}],
    {up: [0, 0, 1], segs: [24, 18], noise: {amp: .025, freq: 2.4, seed: 13 + s}, grain: .1, bumps: [{t: .3, th: -90, wt: .15, wth: 50, amp: .1}]});
  LOFT(HK, 'legskin', [[0, .15, 0], [0, -leg.cannon + .02, 0]], [{t: 0, w: .66, h: .7}, {t: .5, w: .5, h: .54}, {t: 1, w: .5, h: .52}], {up: [0, 0, 1], segs: [14, 14], grain: .1});
  B(HK, 'body', [.42, .5, .36], [0, .02, -.3], [-20, 0, 0], {bevel: .05, top: [.7, .4]});
  B(HK, 'hoof', [.66, leg.hoof, .86], [0, -leg.cannon - leg.hoof / 2 + .02, .1], [0, 0, 0], {bevel: .06, top: [.85, .8]});
  FUR(H, 'furB', [s * .15, .1, 0], [.85, .55, .85], {n: 40, cover: 115, len: [.7, 1.4], w: .38, droop: .7, lift: .3, seed: 70 + s});   // hip tufts
  FUR(H, 'furA', [0, -1.6, 0], [.78, 1.7, .82], {n: 120, cover: 150, len: [.6, 1.2], w: .34, droop: .6, lift: .2, seed: 74 + s});   // shaggy thigh fur
  FUR(K, 'furA', [0, -1.2, -.05], [.5, 1.5, .52], {n: 80, cover: 150, len: [.5, 1.0], w: .3, droop: .7, lift: .2, seed: 80 + s});   // shin fur
  FUR(HK, 'furB', [0, -.6, 0], [.36, .9, .38], {n: 34, cover: 150, len: [.4, .8], w: .26, droop: .7, lift: .2, seed: 84 + s}); }   // fetlock fur

// ---- neck: a thick sinewy loft under the mantle -------------------------------------------------------------------------------
LOFT('neck', 'skin', [[0, -.4, 0], [0, 1.0, .05], [0, 2.3, 0]], [{t: 0, w: 1.7, h: 1.6}, {t: .5, w: 1.35, h: 1.3}, {t: 1, w: 1.15, h: 1.05}],
  {up: [0, 0, 1], segs: [30, 22], noise: {amp: .03, freq: 2, seed: 17}, grain: .1, bumps: [{t: .4, th: 90, wt: .25, wth: 30, amp: .08}]});

// ---- the FUR MANTLE: layered strand cards over the shoulders, upper back and neck (two tones) ----------------------------------
FUR('torso', 'furA', [0, 13.55, .4], [2.45, 1.35, 1.85], {rot: [12, 0, 0], n: 520, cover: 112, len: [1.2, 2.5], w: .5, droop: .55, lift: .32, seed: 1});
FUR('torso', 'furB', [0, 13.7, .45], [2.3, 1.25, 1.7], {rot: [12, 0, 0], n: 380, cover: 100, len: [.9, 2.0], w: .45, droop: .45, lift: .4, seed: 2});
for (const s of [-1, 1]) FUR('torso', 'furA', [s * 2.05, 13.55, .5], [.85, .7, .9], {n: 90, cover: 110, len: [.9, 1.8], w: .42, droop: .75, lift: .3, seed: 3 + s});   // over the deltoids
FUR('neck', 'furB', [0, 1.0, -.15], [1.1, 1.3, 1.05], {n: 220, cover: 125, len: [.9, 1.8], w: .42, droop: .5, lift: .35, seed: 9});
FUR('neck', 'furA', [0, .3, -.05], [1.2, 1.0, 1.15], {n: 140, cover: 140, len: [1.0, 2.0], w: .45, droop: .6, lift: .3, seed: 10});

// ---- the SKULL (`mesh: 'loft'`, head frame: +z snout, +y up; studs): a bleached deer skull — cranium + occipital crest,
// brow ridges over deep EMPTY black sockets (a red glow point deep in each), cheekbones, a long tapered snout with a nasal ridge, a
// closed jaw seam (no opening, no teeth), nostril notches; slight asymmetry, fine cracks, AO into the sockets and cracks
const SOCK = [-1, 1].map(sx => ({at: [r3(sx * .84), 1.02, 1.04], dir: r4([sx * .42, .14, .9].map((v, i, a) => v / Math.hypot(...a))), r: .42, depth: .8, ao: 1, rim: .12}));   // deep sockets turned ~25° to the FRONT, sharp rims
// E2-A1h HARD BONE skull: boxy flat planes (superellipse 3–4), sharp socket rims / brow / cheekbones / zygomatic arches (narrow ridges), dark
// grooves (bump `ao`), a squared muzzle ~60 % of the cranium width with TWO dark nostril holes at the front; cracks, brown staining; closed, no teeth
parts.push({joint: 'head', mesh: 'loft', material: 'skull', spine: [[0, .62, -.9], [0, .68, .4], [0, .44, 1.6], [0, .2, 3.3]], segs: [128, 96], asym: 1.02,
  sections: [{t: 0, w: .7, h: .55, sq: 3}, {t: .06, w: 1.75, h: 1.5, sq: 3}, {t: .16, w: 2.18, h: 1.75, sq: 3.2}, {t: .28, w: 2.3, h: 1.75, sq: 3.4}, {t: .43, w: 2.26, h: 1.62, sq: 3.6},
    {t: .47, w: 1.6, h: 1.22, oy: -.05, sq: 3.6}, {t: .53, w: 1.38, h: 1.04, oy: -.08, sq: 3.8}, {t: .7, w: 1.34, h: .94, oy: -.08, sq: 4}, {t: .86, w: 1.3, h: .86, oy: -.07, sq: 4.2},
    {t: .95, w: 1.26, h: .8, oy: -.07, sq: 4.4}, {t: .99, w: 1.16, h: .72, oy: -.07, sq: 4}, {t: 1, w: .9, h: .52, oy: -.07, sq: 3.4}],   // a SQUARED muzzle tip
  bumps: [{t: .425, th: 56, wt: .022, wth: 20, amp: .18, mirror: true, asym: .9}, {t: .44, th: 90, wt: .04, wth: 12, amp: -.07, ao: .7},   // brow ridge (sharp) + the groove between
    {t: .52, th: -8, wt: .025, wth: 10, amp: .17, mirror: true}, {t: .4, th: -4, wt: .09, wth: 7, amp: .1, mirror: true},   // cheekbone points + zygomatic arches
    {t: .33, th: 10, wt: .05, wth: 22, amp: -.12, mirror: true, ao: .75}, {t: .22, th: -90, wt: .1, wth: 40, amp: -.14, ao: .5}, {t: .07, th: 90, wt: .025, wth: 22, amp: .1},   // temporal hollows, under the cranium, occipital crest
    {t: .7, th: 90, wt: .2, wth: 6, amp: .05}, {t: .72, th: 70, wt: .2, wth: 5, amp: -.04, mirror: true, ao: .5}, {t: .75, th: -40, wt: .22, wth: 4, amp: -.05, mirror: true, ao: .8},   // nasal ridge + flanking grooves, the closed jaw seam
    {t: .62, th: 25, wt: .05, wth: 14, amp: -.06, mirror: true, ao: .6}],   // the maxillary pits
  dents: SOCK.concat([-1, 1].map(sx => ({at: [r3(sx * .24), .16, 3.32], dir: [r3(sx * .15), 0, 1], r: .15, depth: .3, ao: 1}))),   // TWO nostril holes at the front
  noise: {amp: .045, freq: 3.4, seed: 5}, cracks: {n: 30, seed: 13, depth: .045, width: .006, len: .032, steps: 11, ao: .95, t0: .03, t1: .97}, grain: .1,
  mottle: {amp: .75, freq: 2.0, color: '#8C7556'}, aoColor: '#000000', aoK: 1});
for (const sx of [-1, 1]) LOFT('head', 'skull', [[sx * .56, 1.25, .22], [sx * .64, 1.55, .22], [sx * .7, 1.78, .22]], [{t: 0, w: .52, h: .52}, {t: .7, w: .42, h: .42}, {t: 1, w: .46, h: .46}], {segs: [8, 14], noise: {amp: .02, freq: 6, seed: 7 + sx}});   // pedicles
const EYE_AT = SOCK.map(k => k.at.map((v, i) => r3(v - k.dir[i] * .46)));   // small red points DEEP in the black sockets   // the glow points, deep in the empty sockets

// ---- antlers (antler frame = head frame, at the pedicles): a large classic branching rack, organic loft tines, brown-bone fading to
// pale tips, span 12, hanging moss + lichen (our signature)
const tipsBySide = {}; const ANT = [];
for (const [s, seed, tines, forks] of [[-1, 41, {1: 1.5, 2: 2.0, 3: 2.2, 4: 1.9, 5: 1.4}, [2, 3]], [1, 47, {1: 1.6, 2: 2.1, 3: 2.3, 4: 2.0, 5: 1.6, 6: 1.1}, [2, 4]]]) {
  const r = rng(seed), segs = [];
  const tine = (a, d0, L, r0, fork, lv) => { let q = a.clone(), d = d0.clone().normalize(), rad = r0;
    for (let i = 0; i < 2; i++) { d.add(V((r() - .5) * .18, .08, (r() - .5) * .14 + .06)).normalize(); const q1 = q.clone().addScaledVector(d, L / 2 * (.9 + .2 * r()));
      segs.push({a: q.clone(), b: q1, w: rad, tip: i === 1, taper: .74, lv: lv + i + 1});
      if (fork && i === 0) { let q2 = q1.clone(), d2 = d.clone().lerp(V(s, .35, .3 * (r() - .5)), .6).normalize(); const q3 = q2.clone().addScaledVector(d2, L * .42); segs.push({a: q2, b: q3, w: rad * .7, tip: true, taper: .7, lv: lv + 2}); }
      q = q1; rad *= .74; } };
  let q = V(s * .52, .05, .2), d = V(s * .9, .32, -.28).normalize(), rad = .36; const n = 7;
  for (let i = 0; i < n; i++) { d.add(V(-s * .03, .07, .05).add(V((r() - .5) * .06, (r() - .5) * .04, (r() - .5) * .04))).normalize();
    const q1 = q.clone().addScaledVector(d, .95 * (.92 + .16 * r())); segs.push({a: q.clone(), b: q1, w: rad, tip: i === n - 1, taper: .9, lv: i * .5});
    if (i === 0) tine(q1, V(s * .2, .45, 1), 1.3, rad * .66, false, 1);
    else if (tines[i]) tine(q1, V(s * .12 + (r() - .5) * .2, 1, (r() - .5) * .3), tines[i], rad * .72, forks.includes(i), i * .5);
    q = q1; rad = Math.max(.14, rad * .89); }
  tipsBySide[s < 0 ? 'left' : 'right'] = segs.filter(g => g.tip).length; ANT.push({s, segs}); }
const maxX = Math.max(...ANT.flatMap(A => A.segs.flatMap(g => [Math.abs(g.a.x), Math.abs(g.b.x)]))), kx = 6.35 / maxX;
const maxY = Math.max(...ANT.flatMap(A => A.segs.flatMap(g => [g.a.y, g.b.y]))), ky = 3.55 / maxY;
const ABASE = new T.Color('#8A7358'), APALE = new T.Color('#C9B99A'), moss = [], lichen = [];
for (const A of ANT) { const r = rng(A.s > 0 ? 7 : 3);
  for (const g of A.segs) { const a = V(g.a.x * kx, g.a.y * ky, g.a.z), b = V(g.b.x * kx, g.b.y * ky, g.b.z), w1 = g.tip ? .03 : g.w * g.taper, e = b.clone().sub(a).normalize().multiplyScalar(g.w * .25);
    LOFT('antlers', 'antler', [a.clone().sub(e).toArray(), b.toArray()], [{t: 0, w: g.w * 2, h: g.w * 1.9}, {t: 1, w: w1 * 2, h: w1 * 1.9}],
      {segs: [6, 10], color: '#' + ABASE.clone().lerp(APALE, Math.min(1, g.lv / 4.5)).getHexString(), colors: g.tip ? [{t0: .35, color: '#E4D9C2', soft: .25}] : [], noise: {amp: .02, freq: 5, seed: (g.lv * 10 | 0) + 1}, grain: .08});
    if (!g.tip && g.w > .2 && r() < .38) moss.push(b); else if (r() < .3) lichen.push(a.clone().lerp(b, .5)); } }
moss.slice(0, 7).forEach((p, i) => { B('antlers', 'moss', [.34, .16, .34], [p.x, p.y + .06, p.z], [0, i * 23, 0], {bevel: .05});
  FUR('antlers', 'mossCard', [p.x, p.y - .05, p.z], [.16, .08, .16], {n: 7, cover: 180, len: [.8, 1.9], w: .34, droop: 1, lift: .05, seed: 90 + i}); });
lichen.slice(0, 14).forEach((p, i) => B('antlers', 'lichen', [.2, .05, .2], [p.x, p.y + .1, p.z], [i * 13, i * 37, i * 7], {bevel: .02}));

// ---- cast data -------------------------------------------------------------------------------------------------------------
const data = {
  name: 'DEER', bodyKind: 'creature6',
  note: 'THE DEER (99nights, E2-A1g WENDIGO-STYLE redesign, our own original build): a heavy hunched forest giant — broad shoulders and humped upper back under a shaggy dark fur mantle, a narrow waist, sinewy arms reaching the knees, big five-clawed hands, thick-thighed digitigrade legs on hooves, fur tufts at hips / forearms / shins, dark leathery skin with exposed bone ribs, barked forearms; a bleached deer skull with empty black sockets and red glow points (closed, no teeth), a large brown-bone rack fading to pale tips with hanging moss + lichen. (Earlier: Near-black blocks, a narrow wedge chest with six pale rib bars, a 0.8 waist, very long thin arms ending in four bone-tipped claws, digitigrade legs on hooves; a 5.5-stud two-segment neck carries a blocky bone-white deer skull (closed, no jaw opening, deep square sockets, red pinpoint eyes) below the high shoulders, and a dark bark rack (span 12) with hanging moss. Default stance hunched (~17 studs), upright ~21. The neck brings the skull down to kid eye height (headLower). Generated by scripts/v2/deer-cast.js.',
  height: null, clipsFile: 'cast/clips/deer.json', r6Clips: ['idle', 'lookAround'], scale: 1,
  body: {hinge: .62, leg, torso, shoulder, arm, neck, head, antlers: {at: [0, 1.72, .22]}, rest},
  rim: {moon: [.06, .08, .13], sky: [.03, .03, .03], fire: [.5, .22, .08]},
  materials: {
    body: {kind: 'std', color: '#1E1713', roughness: .8},
    skin: {kind: 'organic', pattern: 'bone', color: '#1E1915', roughness: .8, bone: 0, repeat: [2, 4], bump: .9},
    legskin: {kind: 'organic', pattern: 'bark', color: '#16120F', roughness: .9, bone: 0, repeat: [1, 3], bump: 1.0},
    bark: {kind: 'organic', pattern: 'bark', color: '#231B15', roughness: .9, bone: 0, repeat: [2, 2], bump: 1.4},
    rib: {kind: 'organic', pattern: 'bone', color: '#C9BDA6', roughness: .85, bone: .25, repeat: [1, 1], bump: .8},
    skull: {kind: 'organic', pattern: 'bone', color: '#DDD5C4', roughness: .95, bone: .32, boneWhite: [.26, .22, .17], cc0: ['plaster', 'city_plaster'], repeat: [3, 4], bump: 2.4},
    antler: {kind: 'organic', pattern: 'bark', color: '#8A7358', roughness: .82, bone: .2, repeat: [1, 1], bump: 1.0},
    furA: {kind: 'card', color: '#161210', strands: 'fur', alphaTest: .45},
    furB: {kind: 'card', color: '#221B15', strands: 'fur', alphaTest: .45},
    mossCard: {kind: 'card', color: '#8FA06A'},
    lichen: {kind: 'std', color: '#9AA58A', roughness: 1},
    hoof: {kind: 'std', color: '#0B0908', roughness: .6},
    moss: {kind: 'std', color: '#3E5A22', roughness: 1}},
  parts,
  eyes: {joint: 'head', at: EYE_AT, size: .065, halo: 3.2, haloK: .75, transition: 2.0,
    states: {red: {color: '#FF2A1F', hdr: 7.0, scale: 1.0}, gold: {color: '#FFC23A', hdr: 3.0, scale: 1.4}}},
  carries: {
    cradle: {joint: 'rightElbow', offset: [0, -2.3, .1], nudge: [0, 0, 0], yaw: -90, deerClip: 'carry', kidClip: 'cradled', note: 'Lulu sits on the long right forearm, held across the chest; dropped onto it by carrySolve (never floats, never cuts in)'}}};

// ---- clips --------------------------------------------------------------------------------------------------------------------
const P = o => o;   // a pose lists only what moves (deg); added to the rest pose
const base = P({lS: [0, 0, 0], rS: [0, 0, 0], lE: [0, 0, 0], rE: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], lean: 0});
const breathIn = P({lS: [-1.5, 0, -1], rS: [-1.5, 0, 1], lE: [-2, 0, 0], rE: [-2, 0, 0], neck: [-1.2, 0, 0], head: [.8, 0, 0], lean: .9});
const twitch = P({...base, neck: [0, 4, 0], head: [-3, 15, 4]});
const hunchIdle = {loop: true, T: 6.4, keys: [[0, base], [1.6, breathIn], [3.2, base], [3.9, base], [3.98, twitch], [5.3, twitch], [6.1, base], [6.4, base]]};
// stalkWalk: long slow strides, head leading low (neck down, skull forward); arms hang and trail
const W = (ph, a) => { const c = Math.cos(ph), sn = Math.sin(ph); return P({
  lH: [-24 * sn * a, 0, 0], rH: [24 * sn * a, 0, 0], lK: [Math.max(0, 30 * c) * a + 4, 0, 0], rK: [Math.max(0, -30 * c) * a + 4, 0, 0], lHk: [-Math.max(0, 26 * c) * a, 0, 0], rHk: [-Math.max(0, -26 * c) * a, 0, 0],
  lS: [10 * sn * a, 0, -3], rS: [-10 * sn * a, 0, 3], lE: [-8 - 4 * c, 0, 0], rE: [-8 + 4 * c, 0, 0], neck: [20 + 2 * Math.abs(c), 3 * sn, 0], head: [-10 - 2 * Math.abs(c), -3 * sn, 0], lean: 18, dy: .1 * Math.abs(c)}); };
const stalkWalk = {loop: true, T: 3.4, keys: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [i * 3.4 / 8, W(i * Math.PI / 4, 1)])};
const mid = W(Math.PI / 2, 1);   // mid-step (left leg forward)
const stopAtLight = {dur: 2.8, held: true, keys: [[0, W(Math.PI * .38, 1)], [.16, mid], [1.0, mid], [2.8, {...mid, neck: [mid.neck[0] - 4, 8, 0], head: [mid.head[0] + 4, 10, 18]}]]};
const turnHead = {dur: 1.4, held: true, keys: [[0, base], [1.4, {...base, neck: [-2, 26, 0], head: [2, 30, 8], yaw: 5}]]};
const stillWatch = {dur: .5, held: true, keys: [[0, base], [.5, base]]};
const carryK = P({rS: [-58, -62, 6], rE: [-78, 0, 0], lS: [-14, 0, -4], lE: [-24, 0, 0], neck: [10, -12, 0], head: [-4, -18, 14], lean: 2});
const carry = {dur: 1.2, held: true, keys: [[0, base], [1.2, carryK]]};   // key 1 re-solved below (evalC)
const riseK = P({lean: -4, lH: [3, 0, 0], rH: [3, 0, 0], neck: [-8, 0, 0], head: [-6, 0, 0], lS: [2, 0, -3], rS: [2, 0, 3]});
const rise = {dur: 1.8, held: true, keys: [[0, base], [1.8, riseK]]};
const clipsFile = (extra = {}) => ({rig: 'creature6', note: 'THE DEER clips (E2-A1d, scripts/v2/deer-cast.js): degrees added to the cast rest pose.',
  clips: {hunchIdle, idleBreath: hunchIdle, stalkWalk, stopAtLight, carry, turnHead, stillWatch, rise, ...extra}});

// ---- FK probes (the engine's own layout / clip sampling) -----------------------------------------------------------------------
const L = C.creatureLayout(data);
const regOf = file => C.creatureRegistry(data, CLIPS, C.jsonClips(file));
const pose = (reg, clip, t) => C.sampleCreature([[0, clip]], t, L, reg, {seed: 5, variant: 0}).sample;
const world = (s, joint, local) => { const f = C.creatureFk(s, L)[joint]; return [0, 1, 2].map(i => f.p[i] + f.R[i][0] * local[0] + f.R[i][1] * local[1] + f.R[i][2] * local[2]); };
const pts = (s, joint, list) => list.map(q => world(s, joint, q));
const antTips = parts.filter(p => p.joint === 'antlers' && p.material === 'antler').map(p => p.spine.at(-1));   // loft tine ends
const topY = s => Math.max(...pts(s, 'antlers', antTips).map(p => p[1]), ...pts(s, 'head', [[0, 1.5, .3]]).map(p => p[1]));
const eyeMid = s => pts(s, 'head', [[0, .92, .914]])[0];   // the E2-A1g eye line (fixed: clips + stance are locked)
const footZ = s => (world(s, 'leftHock', [0, -leg.cannon, 0])[2] + world(s, 'rightHock', [0, -leg.cannon, 0])[2]) / 2;

// solve headLower: neck + head + lean + legs (crouch) so the eye line sits at 3.2, the skull pitched ~12° down, feet not sliding
const reg0 = regOf(clipsFile()), s0 = pose(reg0, 'hunchIdle', 0), fz0 = footZ(s0);
const evalHL = x => { const k = P({lean: x[0], lH: [x[1], 0, 0], rH: [x[1], 0, 0], lK: [x[2], 0, 0], rK: [x[2], 0, 0], lHk: [x[3], 0, 0], rHk: [x[3], 0, 0], neck: [x[4], 0, 0], head: [x[5], 0, 0], lS: [-x[0] + 6, 0, -6], rS: [-x[0] + 6, 0, 6], lE: [-16, 0, 0], rE: [-16, 0, 0]});
  const reg = regOf(clipsFile({_p: {dur: .1, held: true, keys: [[0, k], [.1, k]]}})), s = pose(reg, '_p', .2), e = eyeMid(s), f = C.creatureFk(s, L).head.R, fwd = [f[0][2], f[1][2], f[2][2]];
  const pitch = Math.asin(-fwd[1]) / D2R;
  const pen = C.creaturePenetration(s, L).max;
  return {k, s, e, cost: (e[1] - 3.2) ** 2 * 80 + ((pitch - 14) / 10) ** 2 + ((footZ(s) - fz0) / .6) ** 2 + (x[0] > 62 ? (x[0] - 62) ** 2 : 0) + pen * 40 + ((e[2] - 9) / 3) ** 2 * .3}; };
let x = [55, -60, 70, -40, 50, -30], best = evalHL(x); const step = [6, 6, 6, 6, 6, 6];
for (let it = 0; it < 120; it++) { let moved = false;
  for (let i = 0; i < x.length; i++) for (const sg of [1, -1]) { const y = x.slice(); y[i] += sg * step[i]; const r = evalHL(y); if (r.cost < best.cost) { x = y; best = r; moved = true; } }
  if (!moved) for (let i = 0; i < step.length; i++) step[i] *= .5; if (Math.max(...step) < .1) break; }
// solve carry: the right forearm level ACROSS the chest (pointing to the creature's −x), its middle ~9.6 high in front of the waist
const evalC = x => { const k = P({rS: [x[0], x[1], x[2]], rE: [x[3], 0, 0], lS: [-10, 0, -5], lE: [-22, 0, 0], neck: [-6, -24, 0], head: [-2, -22, 14], lean: 4});
  const reg = regOf(clipsFile({_p: {dur: .1, held: true, keys: [[0, k], [.1, k]]}})), s = pose(reg, '_p', .2), f = C.creatureFk(s, L).rightElbow, d = [0, 1, 2].map(i => -f.R[i][1]), m = [0, 1, 2].map(i => f.p[i] + d[i] * 2.3);
  const tgt = [-.97, .08, .22], mt = [.3, 8.3, 3.7], moved = Math.abs(s.pivots.rightShoulder[0] - (x[0] + rest.rightShoulder[0]) * D2R) + Math.abs(s.pivots.rightElbow[0] - (x[3] + rest.rightElbow[0]) * D2R);
  return {k, s, m, d, cost: d.reduce((a, v, i) => a + (v - tgt[i]) ** 2, 0) * 6 + m.reduce((a, v, i) => a + (v - mt[i]) ** 2, 0) + moved * 4}; };
let xc = [-50, -60, 0, -70], bc = evalC(xc); const sc = [8, 8, 8, 8];
for (let it = 0; it < 60; it++) { let moved = false;
  for (let i = 0; i < xc.length; i++) for (const sg of [1, -1]) { const y = xc.slice(); y[i] += sg * sc[i]; const r = evalC(y); if (r.cost < bc.cost) { xc = y; bc = r; moved = true; } }
  if (!moved) for (let i = 0; i < sc.length; i++) sc[i] *= .5; if (Math.max(...sc) < .2) break; }
carry.keys[1][1] = bc.k; console.log('carry', xc.map(v => +v.toFixed(1)), 'mid', bc.m.map(v => +v.toFixed(2)), 'dir', bc.d.map(v => +v.toFixed(2)));
const hlK = best.k, hlTilt = {...hlK, head: [hlK.head[0], 4, 9]};
const headLower = {dur: 2.2, held: true, keys: [[0, base], [.5, {...base, neck: [6, 0, 0], lean: 2}], [1.5, hlK], [1.8, hlK], [2.2, hlTilt]]};
// E2-A1f reachDown: hunched over, the right arm reaching forward and down (the claw hand over a sleeping kid; the tent shot)
const reachK = P({lean: 28, lH: [-10, 0, 0], rH: [-10, 0, 0], lK: [14, 0, 0], rK: [14, 0, 0], rS: [-46, 0, 7], rE: [-30, 0, 0], lS: [-6, 0, -5], lE: [-14, 0, 0], neck: [14, -6, 0], head: [-14, -8, 0]});
const reachDown = {dur: 1.8, held: true, keys: [[0, base], [1.8, reachK]]};
const clips = clipsFile({headLower, reachDown});
const reg = regOf(clips);
const sHunch = pose(reg, 'hunchIdle', 0), sRise = pose(reg, 'rise', 3), sHL = pose(reg, 'headLower', 3);
data.height = +topY(sRise).toFixed(2);
data.body.heights = {hunched: +topY(sHunch).toFixed(2), upright: data.height, eyesHeadLower: +eyeMid(sHL)[1].toFixed(2)};
writeFileSync('cast/deer.json', JSON.stringify(data, null, 1) + '\n');
writeFileSync('cast/clips/deer.json', JSON.stringify(clips, null, 1) + '\n');
const xs = pts(sHunch, 'antlers', antTips).map(p => p[0]);
console.log({parts: parts.length, tips: tipsBySide, span: +(Math.max(...xs) - Math.min(...xs)).toFixed(2), hunched: data.body.heights.hunched, upright: data.height, headLowerEye: eyeMid(sHL).map(v => +v.toFixed(2)), headLowerKey: x.map(v => +v.toFixed(1)), footDrift: +(footZ(sHL) - fz0).toFixed(2), shoulderY: world(sHunch, 'rightShoulder', [0, 0, 0])[1].toFixed(2), skullY: eyeMid(sHunch)[1].toFixed(2), handY: world(sHunch, 'rightElbow', [0, -arm.lower - 2.2, 0])[1].toFixed(2), dy: sHunch.root.dy.toFixed(2)});
