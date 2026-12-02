// scripts/v2/deer-cast.js — THE DEER, final design (E2-A1d): writes cast/deer.json + cast/clips/deer.json from this file (data only,
// creature6 path). A gaunt hunched forest giant in Roblox part language (`mesh: 'blk'`: bevelled / tapered / wedge blocks, merged per
// joint + material): near-black body, narrow wedge chest with 6 pale rib bars, 0.8 waist, very long thin arms with 4 bone-tipped claws,
// digitigrade legs + hooves, a 5.5 two-segment neck, a blocky bone-white deer skull (closed, no jaw opening, deep square sockets, red
// pinpoint eyes), a dark bark antler rack (span 12, 9 + 10 points, asymmetric) with hanging moss. Default stance HUNCHED (~17 studs),
// upright ~21. Clips: hunchIdle, stalkWalk, headLower (solved here with the engine's FK: eyes at kid eye height 3.2), stopAtLight,
// carry, turnHead (+ idleBreath / stillWatch / rise). Prints heights + tips.   node scripts/v2/deer-cast.js
import {writeFileSync, readFileSync} from 'node:fs';
import * as T from 'three';
import * as C from '../../engine/creature6.js';
import {CLIPS} from '../../engine/r6clips.js';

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

// ---- body dimensions (studs) ------------------------------------------------------------------------------------------------
const leg = {upper: 3.4, lower: 3.8, cannon: 2.6, hoof: 0.5, t: 0.7, tl: 0.6, tc: 0.55, x: 0.7, z: 0, hipY: 8.9};
const arm = {upper: 4.2, lower: 3.9, hand: 1.4, t: 0.6, tl: 0.55};
const CH = {c: [0, 12.05, 1.75], rot: [50, 0, 0], size: [2.3, 3.4, 1.3], bot: [0.55, 0.7]};   // the narrow wedge chest, leaning forward
const torso = [
  {name: 'pelvis', c: [0, 8.95, -0.1], size: [1.7, 1.2, 1.3], rot: [10, 0, 0]},
  {name: 'waist', c: [0, 10.15, 0.35], size: [0.8, 1.7, 0.7], rot: [28, 0, 0]},
  {name: 'chest', c: CH.c, size: CH.size, rot: CH.rot},
  {name: 'yoke', c: [0, 13.25, 2.85], size: [3.2, 0.8, 1.1], rot: [50, 0, 0]}];
const shoulder = {x: 1.78, y: 13.2, z: 2.85}, neck = {at: [0, 13.5, 3.3], len: 5.5, t: 0.9};
const HS = 1.22;   // skull scale (the skull must read at phone size)
const head = {c: [0, .3 * HS, 1.45 * HS], size: [1.85, 1.6, 4.1].map(v => r3(v * HS))};
const rest = {neck: [111, 0, 0], head: [-96, 0, 0], leftHip: [-28, 0, -2], rightHip: [-28, 0, 2], leftKnee: [70, 0, 0], rightKnee: [70, 0, 0], leftHock: [-48, 0, 0], rightHock: [-48, 0, 0],
  leftShoulder: [8, 0, -5], rightShoulder: [8, 0, 5], leftElbow: [-12, 0, 0], rightElbow: [-12, 0, 0]};

// ---- torso: pelvis, waist, chest wedge + rib bars + sternum, shoulder yoke, scapula blades, spine knobs ------------------------
const bev = {bevel: .1};
B('torso', 'body', torso[0].size, torso[0].c, torso[0].rot, {bevel: .14, bot: [.8, .85]});
B('torso', 'body', torso[1].size, torso[1].c, torso[1].rot, {bevel: .1, bot: [.9, .9]});
B('torso', 'body', CH.size, CH.c, CH.rot, {bevel: .14, bot: CH.bot});
B('torso', 'body', torso[3].size, torso[3].c, torso[3].rot, {bevel: .16, top: [.86, .9]});
const chestF = M4(CH.c, CH.rot), hy = CH.size[1] / 2;
for (let i = 0; i < 6; i++) { const y = 1.22 - i * .47, f = (y + hy) / CH.size[1], hw = CH.size[0] / 2 * (CH.bot[0] + (1 - CH.bot[0]) * f), hd = CH.size[2] / 2 * (CH.bot[1] + (1 - CH.bot[1]) * f);
  B('torso', 'rib', [2 * hw + .1, .13, .1], [0, y, hd + .04], [0, 0, 0], {bevel: .03}, chestF);
  for (const s of [-1, 1]) B('torso', 'rib', [.1, .13, 2 * hd * .8], [s * (hw + .04), y - .08, hd * .15], [-9, 0, 0], {bevel: .03}, chestF); }
B('torso', 'rib', [.2, 2.7, .08], [0, -.1, CH.size[2] / 2 * .86 + .1], [0, 0, 0], {bevel: .03, bot: [.6, 1]}, chestF);   // sternum
const yokeF = M4(torso[3].c, torso[3].rot);
for (const s of [-1, 1]) B('torso', 'body', [.85, 1.25, .22], [s * .85, .7, -.38], [0, 0, s * -14], {bevel: .05, top: [.25, .6]}, yokeF);   // scapula blades
for (let i = 0; i < 6; i++) B('torso', 'body', [.32, .3, .34], [0, 1.45 - i * .55, -CH.size[2] / 2 * (.75 + .25 * (1 - i / 6)) - .1], [0, 0, 0], {bevel: .06, top: [.6, .6]}, chestF);   // spine knobs
B('torso', 'body', [.28, .28, .3], [0, .3, -.42], [0, 0, 0], {bevel: .06}, M4(torso[1].c, torso[1].rot));

// ---- arms: long thin blocks, palm, 4 claw fingers (dark segment + bone tip) ----------------------------------------------------
for (const side of ['left', 'right']) { const s = side === 'left' ? -1 : 1, S = side + 'Shoulder', E = side + 'Elbow';
  B(S, 'body', [arm.t, arm.upper + .35, arm.t + .04], [0, -arm.upper / 2 + .1, 0], [0, 0, 0], {bevel: .1, bot: [.8, .82]});
  B(E, 'body', [arm.tl, arm.lower + .25, arm.tl], [0, -arm.lower / 2 + .05, 0], [0, 0, 0], {bevel: .09, bot: [.78, .8]});
  B(E, 'body', [.66, .7, .42], [0, -arm.lower - .3, .02], [0, 0, 0], {bevel: .08, bot: [1.1, .9]});
  for (let k = 0; k < 4; k++) { const x = (-.24 + k * .16) * s, spread = (k - 1.5) * 4 * s, len1 = 1.0 + (k === 0 || k === 3 ? -.12 : .04);
    let p = V(x, -arm.lower - .6, .03), d = V(Math.sin(spread * D2R), -1, .12).normalize(); const p1 = p.clone().addScaledVector(d, len1);
    SEG(E, 'body', p, p1, .14, .15, {bevel: .03, top: [.8, .8]}, .05);
    const d2 = d.clone().add(V(0, 0, .38)).normalize(), p2 = p1.clone().addScaledVector(d2, .62);
    SEG(E, 'claw', p1, p2, .12, .13, {bevel: .02, top: [.12, .2]}, .03); } }

// ---- legs: thigh, shin, cannon, heel spur, hoof ------------------------------------------------------------------------------
for (const side of ['left', 'right']) { const H = side + 'Hip', K = side + 'Knee', HK = side + 'Hock';
  B(H, 'body', [leg.t, leg.upper + .4, leg.t + .1], [0, -leg.upper / 2 + .05, 0], [0, 0, 0], {bevel: .12, bot: [.78, .75]});
  B(K, 'body', [leg.tl, leg.lower + .25, leg.tl], [0, -leg.lower / 2 + .05, 0], [0, 0, 0], {bevel: .1, bot: [.8, .8]});
  B(HK, 'body', [leg.tc, leg.cannon + .2, leg.tc], [0, -leg.cannon / 2 + .05, 0], [0, 0, 0], {bevel: .08, bot: [.85, .85]});
  B(HK, 'body', [.42, .5, .36], [0, .02, -.24], [-20, 0, 0], {bevel: .05, top: [.7, .4]});
  B(HK, 'hoof', [.62, leg.hoof, .82], [0, -leg.cannon - leg.hoof / 2 + .02, .1], [0, 0, 0], {bevel: .06, top: [.85, .8]}); }

// ---- neck: two segments with a knobbed top line ------------------------------------------------------------------------------
B('neck', 'body', [.92, 3.05, .88], [0, 1.4, -.1], [-4, 0, 0], {bevel: .12, top: [.92, .92]});
B('neck', 'body', [.82, 3.0, .8], [0, 4.1, -.1], [5, 0, 0], {bevel: .12, top: [.82, .85]});
B('neck', 'body', [.5, .5, .5], [0, 2.75, -.38], [0, 0, 0], {bevel: .1});
for (const y of [.9, 2.0, 3.3, 4.5]) B('neck', 'body', [.3, .28, .3], [0, y, -.55], [0, 0, 0], {bevel: .06, top: [.6, .6]});

// ---- skull (head frame: +z snout, +y up; the neck enters the back-bottom) ----------------------------------------------------
B('head', 'bone', [1.6, 1.4, 1.7], [0, .35, .55], [0, 0, 0], {bevel: .14, top: [.86, .9]});   // cranium
B('head', 'bone', [1.2, 1.0, .6], [0, .45, -.45], [0, 0, 0], {bevel: .12});                  // occiput
B('head', 'bone', [1.86, .32, .58], [0, .93, 1.27], [0, 0, 0], {bevel: .06});                 // brow ridge (overhangs the sockets)
for (const s of [-1, 1]) {
  B('head', 'socket', [.44, .42, .24], [s * .58, .62, 1.36], [0, 0, 0]);                        // deep square socket (outboard of the snout)
  B('head', 'bone', [.3, .26, .95], [s * .66, .3, 1.32], [0, s * -10, 0], {bevel: .06});         // cheekbone (under the socket)
  B('head', 'bone', [.34, .46, .34], [s * .52, 1.2, .25], [0, 0, s * -12], {bevel: .06, top: [.8, .8]}); }   // pedicle
B('head', 'bone', [.8, 2.7, .72], [0, .15, 2.7], [90, 0, 0], {bevel: .1, top: [.6, .62], skew: [0, .22]});   // snout (local +y → +z)
B('head', 'bone', [.36, 2.4, .2], [0, .56, 2.5], [90, 0, 0], {bevel: .05, top: [.55, 1], skew: [0, .2]});         // nasal ridge
B('head', 'bone', [.7, 2.45, .3], [0, -.3, 2.45], [90, 0, 0], {bevel: .06, top: [.6, 1], skew: [0, .08]});     // closed jaw line (no opening)
B('head', 'bone', [.34, .55, .14], [0, .62, 1.44], [0, 0, 0], {bevel: .03});                                       // nasal bridge between the sockets

for (const p of parts) if (p.joint === 'head') { p.size = p.size.map(v => r3(v * HS)); p.offset = p.offset.map(v => r3(v * HS)); if (p.bevel) p.bevel = r3(p.bevel * HS); }

// ---- antlers (antler frame = head frame, at the pedicles): main beam + brow tine + tines (some forked), span 12 ----------------
const tipsBySide = {}; const ANT = [];
// per side: [side, seed, tines on beam nodes (node → tine length), forked tines (node)]  — left 9 points, right 10 (asymmetric)
for (const [s, seed, tines, forks] of [[-1, 41, {1: 1.5, 2: 2.0, 3: 2.2, 4: 1.9, 5: 1.4}, [2, 3]], [1, 47, {1: 1.6, 2: 2.1, 3: 2.3, 4: 2.0, 5: 1.6, 6: 1.1}, [2, 4]]]) {
  const r = rng(seed), segs = [];
  const tine = (a, d0, L, r0, fork) => { let q = a.clone(), d = d0.clone().normalize(), rad = r0;
    for (let i = 0; i < 2; i++) { d.add(V((r() - .5) * .18, .08, (r() - .5) * .14 + .06)).normalize(); const q1 = q.clone().addScaledVector(d, L / 2 * (.9 + .2 * r()));
      segs.push({a: q.clone(), b: q1, w: rad, tip: i === 1, taper: .74});
      if (fork && i === 0) { let q2 = q1.clone(), d2 = d.clone().lerp(V(s, .35, .3 * (r() - .5)), .6).normalize(); const q3 = q2.clone().addScaledVector(d2, L * .42); segs.push({a: q2, b: q3, w: rad * .7, tip: true, taper: .7}); }
      q = q1; rad *= .74; } };
  // the beam: out and slightly back, rising gently, curling up at the end (most of the span 12)
  let q = V(s * .52, .05, .2), d = V(s * .9, .32, -.28).normalize(), rad = .36; const n = 7;
  for (let i = 0; i < n; i++) { d.add(V(-s * .03, .07, .05).add(V((r() - .5) * .06, (r() - .5) * .04, (r() - .5) * .04))).normalize();
    const q1 = q.clone().addScaledVector(d, .95 * (.92 + .16 * r())); segs.push({a: q.clone(), b: q1, w: rad, tip: i === n - 1, taper: .9});
    if (i === 0) tine(q1, V(s * .2, .45, 1), 1.3, rad * .66, false);   // brow tine, forward
    else if (tines[i]) tine(q1, V(s * .12 + (r() - .5) * .2, 1, (r() - .5) * .3), tines[i], rad * .72, forks.includes(i));
    q = q1; rad = Math.max(.14, rad * .89); }
  tipsBySide[s < 0 ? 'left' : 'right'] = segs.filter(g => g.tip).length; ANT.push({s, segs}); }
// span 12: scale x of the whole rack so the outermost point sits at ±6 (each side keeps its own asymmetry)
const maxX = Math.max(...ANT.flatMap(A => A.segs.flatMap(g => [Math.abs(g.a.x), Math.abs(g.b.x)]))), kx = 6.35 / maxX;
const maxY = Math.max(...ANT.flatMap(A => A.segs.flatMap(g => [g.a.y, g.b.y]))), ky = 3.55 / maxY;   // rack height above the pedicles
const moss = [];
for (const A of ANT) { const r = rng(A.s > 0 ? 7 : 3);
  for (const g of A.segs) { const a = V(g.a.x * kx, g.a.y * ky, g.a.z), b = V(g.b.x * kx, g.b.y * ky, g.b.z);
    SEG('antlers', 'antler', a, b, g.w, g.w * 1.05, {bevel: Math.min(.06, g.w * .2), top: g.tip ? [.18, .18] : [g.taper, g.taper]}, g.w * .3);
    if (!g.tip && g.w > .2 && r() < .38) moss.push(b); } }
// a few hanging moss strands (+ pads where they hang from)
moss.slice(0, 6).forEach((p, i) => { const L = .9 + (i * .37) % 1.0;
  B('antlers', 'moss', [.36, .16, .36], [p.x, p.y + .08, p.z], [0, i * 23, 0], {bevel: .05});
  B('antlers', 'moss', [.1, L, .05], [p.x + .06, p.y - L / 2, p.z], [8 - i * 3, i * 31, 4], {bot: [.4, .6]}); });

// ---- cast data -------------------------------------------------------------------------------------------------------------
const data = {
  name: 'DEER', bodyKind: 'creature6',
  note: 'THE DEER (99nights, E2-A1d final design, our own): a gaunt hunched forest giant in Roblox part language. Near-black blocks, a narrow wedge chest with six pale rib bars, a 0.8 waist, very long thin arms ending in four bone-tipped claws, digitigrade legs on hooves; a 5.5-stud two-segment neck carries a blocky bone-white deer skull (closed, no jaw opening, deep square sockets, red pinpoint eyes) below the high shoulders, and a dark bark rack (span 12) with hanging moss. Default stance hunched (~17 studs), upright ~21. The neck brings the skull down to kid eye height (headLower). Generated by scripts/v2/deer-cast.js.',
  height: null, clipsFile: 'cast/clips/deer.json', r6Clips: ['idle', 'lookAround'], scale: 1,
  body: {hinge: .62, leg, torso, shoulder, arm, neck, head, antlers: {at: [0, 1.32 * HS, .25 * HS].map(r3)}, rest},
  rim: {moon: [.06, .08, .13], sky: [.03, .03, .03], fire: [.3, .13, .05]},
  materials: {
    body: {kind: 'std', color: '#17120E', roughness: .76},
    rib: {kind: 'std', color: '#8F8576', roughness: .62},
    bone: {kind: 'std', color: '#D8CFBE', roughness: .86, bone: .32},
    socket: {kind: 'std', color: '#040303', roughness: 1},
    claw: {kind: 'std', color: '#CDC2AC', roughness: .7, bone: .15},
    hoof: {kind: 'std', color: '#0B0908', roughness: .6},
    antler: {kind: 'hero3', color: '#2A2119', crack: '#120D09', moss: '#3E5A22', wet: .3},
    moss: {kind: 'std', color: '#3E5A22', roughness: 1}},
  parts,
  eyes: {joint: 'head', at: [[-.58, .62, 1.42].map(v => r3(v * HS)), [.58, .62, 1.42].map(v => r3(v * HS))], size: .12, halo: 3.4, haloK: .9, transition: 2.0,
    states: {red: {color: '#FF2A1F', hdr: 7.0, scale: 1.0}, gold: {color: '#FFC23A', hdr: 3.0, scale: 1.7}}},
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
  lS: [10 * sn * a, 0, -3], rS: [-10 * sn * a, 0, 3], lE: [-8 - 4 * c, 0, 0], rE: [-8 + 4 * c, 0, 0], neck: [12 + 2 * Math.abs(c), 3 * sn, 0], head: [-6 - 2 * Math.abs(c), -3 * sn, 0], lean: 5, dy: .1 * Math.abs(c)}); };
const stalkWalk = {loop: true, T: 3.4, keys: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [i * 3.4 / 8, W(i * Math.PI / 4, 1)])};
const mid = W(Math.PI / 2, 1);   // mid-step (left leg forward)
const stopAtLight = {dur: 2.8, held: true, keys: [[0, W(Math.PI * .38, 1)], [.16, mid], [1.0, mid], [2.8, {...mid, neck: [mid.neck[0] - 4, 8, 0], head: [mid.head[0] + 4, 10, 18]}]]};
const turnHead = {dur: 1.4, held: true, keys: [[0, base], [1.4, {...base, neck: [-2, 26, 0], head: [2, 30, 8], yaw: 5}]]};
const stillWatch = {dur: .5, held: true, keys: [[0, base], [.5, base]]};
const carryK = P({rS: [-58, -62, 6], rE: [-78, 0, 0], lS: [-14, 0, -4], lE: [-24, 0, 0], neck: [10, -12, 0], head: [-4, -18, 14], lean: 2});
const carry = {dur: 1.2, held: true, keys: [[0, base], [1.2, carryK]]};   // key 1 re-solved below (evalC)
const riseK = P({lean: -8, lH: [8, 0, 0], rH: [8, 0, 0], neck: [-44, 0, 0], head: [36, 0, 0], lS: [4, 0, -3], rS: [4, 0, 3]});
const rise = {dur: 1.8, held: true, keys: [[0, base], [1.8, riseK]]};
const clipsFile = (extra = {}) => ({rig: 'creature6', note: 'THE DEER clips (E2-A1d, scripts/v2/deer-cast.js): degrees added to the cast rest pose.',
  clips: {hunchIdle, idleBreath: hunchIdle, stalkWalk, stopAtLight, carry, turnHead, stillWatch, rise, ...extra}});

// ---- FK probes (the engine's own layout / clip sampling) -----------------------------------------------------------------------
const L = C.creatureLayout(data);
const regOf = file => C.creatureRegistry(data, CLIPS, C.jsonClips(file));
const pose = (reg, clip, t) => C.sampleCreature([[0, clip]], t, L, reg, {seed: 5, variant: 0}).sample;
const world = (s, joint, local) => { const f = C.creatureFk(s, L)[joint]; return [0, 1, 2].map(i => f.p[i] + f.R[i][0] * local[0] + f.R[i][1] * local[1] + f.R[i][2] * local[2]); };
const pts = (s, joint, list) => list.map(q => world(s, joint, q));
const antTips = parts.filter(p => p.joint === 'antlers' && p.material === 'antler').map(p => { const R = new T.Matrix4().makeRotationFromEuler(new T.Euler(...p.rot.map(v => v * D2R))), e = V(0, p.size[1] / 2, 0).applyMatrix4(R); return [p.offset[0] + e.x, p.offset[1] + e.y, p.offset[2] + e.z]; });
const topY = s => Math.max(...pts(s, 'antlers', antTips).map(p => p[1]), ...pts(s, 'head', [[0, 1.1 * HS, .5 * HS]]).map(p => p[1]));
const eyeMid = s => pts(s, 'head', [[0, .62 * HS, 1.42 * HS]])[0];
const footZ = s => (world(s, 'leftHock', [0, -leg.cannon, 0])[2] + world(s, 'rightHock', [0, -leg.cannon, 0])[2]) / 2;

// solve headLower: neck + head + lean + legs (crouch) so the eye line sits at 3.2, the skull pitched ~12° down, feet not sliding
const reg0 = regOf(clipsFile()), s0 = pose(reg0, 'hunchIdle', 0), fz0 = footZ(s0);
const evalHL = x => { const k = P({lean: x[0], lH: [x[1], 0, 0], rH: [x[1], 0, 0], lK: [x[2], 0, 0], rK: [x[2], 0, 0], lHk: [x[3], 0, 0], rHk: [x[3], 0, 0], neck: [x[4], 0, 0], head: [x[5], 0, 0], lS: [-x[0] + 6, 0, -6], rS: [-x[0] + 6, 0, 6], lE: [-16, 0, 0], rE: [-16, 0, 0]});
  const reg = regOf(clipsFile({_p: {dur: .1, held: true, keys: [[0, k], [.1, k]]}})), s = pose(reg, '_p', .2), e = eyeMid(s), f = C.creatureFk(s, L).head.R, fwd = [f[0][2], f[1][2], f[2][2]];
  const pitch = Math.asin(-fwd[1]) / D2R;
  const pen = C.creaturePenetration(s, L).max;
  return {k, s, e, cost: (e[1] - 3.2) ** 2 * 80 + ((pitch - 14) / 10) ** 2 + ((footZ(s) - fz0) / .6) ** 2 + (x[0] > 40 ? (x[0] - 40) ** 2 : 0) + pen * 40 + ((e[2] - 9) / 3) ** 2 * .3}; };
let x = [24, -26, 30, -10, 46, -40], best = evalHL(x); const step = [4, 4, 4, 4, 4, 4];
for (let it = 0; it < 40; it++) { let moved = false;
  for (let i = 0; i < x.length; i++) for (const sg of [1, -1]) { const y = x.slice(); y[i] += sg * step[i]; const r = evalHL(y); if (r.cost < best.cost) { x = y; best = r; moved = true; } }
  if (!moved) for (let i = 0; i < step.length; i++) step[i] *= .5; if (Math.max(...step) < .1) break; }
// solve carry: the right forearm level ACROSS the chest (pointing to the creature's −x), its middle ~9.6 high in front of the waist
const evalC = x => { const k = P({rS: [x[0], x[1], x[2]], rE: [x[3], 0, 0], lS: [-10, 0, -5], lE: [-22, 0, 0], neck: [-20, -12, 0], head: [22, -16, 16], lean: 2});
  const reg = regOf(clipsFile({_p: {dur: .1, held: true, keys: [[0, k], [.1, k]]}})), s = pose(reg, '_p', .2), f = C.creatureFk(s, L).rightElbow, d = [0, 1, 2].map(i => -f.R[i][1]), m = [0, 1, 2].map(i => f.p[i] + d[i] * 2.3);
  const tgt = [-.97, .08, .22], mt = [.3, 8.7, 4.3], moved = Math.abs(s.pivots.rightShoulder[0] - (x[0] + rest.rightShoulder[0]) * D2R) + Math.abs(s.pivots.rightElbow[0] - (x[3] + rest.rightElbow[0]) * D2R);
  return {k, s, m, d, cost: d.reduce((a, v, i) => a + (v - tgt[i]) ** 2, 0) * 6 + m.reduce((a, v, i) => a + (v - mt[i]) ** 2, 0) + moved * 4}; };
let xc = [-50, -60, 0, -70], bc = evalC(xc); const sc = [8, 8, 8, 8];
for (let it = 0; it < 60; it++) { let moved = false;
  for (let i = 0; i < xc.length; i++) for (const sg of [1, -1]) { const y = xc.slice(); y[i] += sg * sc[i]; const r = evalC(y); if (r.cost < bc.cost) { xc = y; bc = r; moved = true; } }
  if (!moved) for (let i = 0; i < sc.length; i++) sc[i] *= .5; if (Math.max(...sc) < .2) break; }
carry.keys[1][1] = bc.k; console.log('carry', xc.map(v => +v.toFixed(1)), 'mid', bc.m.map(v => +v.toFixed(2)), 'dir', bc.d.map(v => +v.toFixed(2)));
const hlK = best.k, hlTilt = {...hlK, head: [hlK.head[0], 4, 9]};
const headLower = {dur: 2.2, held: true, keys: [[0, base], [.5, {...base, neck: [6, 0, 0], lean: 2}], [1.5, hlK], [1.8, hlK], [2.2, hlTilt]]};
const clips = clipsFile({headLower});
const reg = regOf(clips);
const sHunch = pose(reg, 'hunchIdle', 0), sRise = pose(reg, 'rise', 3), sHL = pose(reg, 'headLower', 3);
data.height = +topY(sRise).toFixed(2);
data.body.heights = {hunched: +topY(sHunch).toFixed(2), upright: data.height, eyesHeadLower: +eyeMid(sHL)[1].toFixed(2)};
writeFileSync('cast/deer.json', JSON.stringify(data, null, 1) + '\n');
writeFileSync('cast/clips/deer.json', JSON.stringify(clips, null, 1) + '\n');
const xs = pts(sHunch, 'antlers', antTips).map(p => p[0]);
console.log({parts: parts.length, tips: tipsBySide, span: +(Math.max(...xs) - Math.min(...xs)).toFixed(2), hunched: data.body.heights.hunched, upright: data.height, headLowerEye: eyeMid(sHL).map(v => +v.toFixed(2)), headLowerKey: x.map(v => +v.toFixed(1)), footDrift: +(footZ(sHL) - fz0).toFixed(2), shoulderY: world(sHunch, 'rightShoulder', [0, 0, 0])[1].toFixed(2), skullY: eyeMid(sHunch)[1].toFixed(2), handY: world(sHunch, 'rightElbow', [0, -arm.lower - 2.2, 0])[1].toFixed(2), dy: sHunch.root.dy.toFixed(2)});
