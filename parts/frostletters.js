// parts/frostletters.js — B3 FROST LETTERS: a spoken name flies from the Giant's mouth as glowing 3D frost letters (data parts/frostletters.json).
// One kit, one code path (look-dev and episode call the same functions):
//   PURE (no scene, stateless in t):
//     frostCall({word, from: 'giantMouth', to: actorId, at, mode: 'hit' | 'crumble', fps}, D)  → the event + every planned time / frame
//     frostPath(ev, geo, i, t, D)   letter i at t: {on, pos, scale, tumble, u, crack, broken}   (geo = {from, to, right, up, offsets, cap})
//     letterLayout(widths, cap, spacing) · bez / bezD (quadratic bezier) · faceAngle (letter normal vs the camera, deg) · blockScale · frostAt
//   THREE (page): preloadFrost(base) → {D, font} · makeFrostWord(text, style, opts) → {group, letters, widths, cap}
//     createFrost({scene, D, font, style, events, resolve: {point(id), block(id), blink(id, on)}, fps}) → {update(t, camera, viewH), state, dispose}
// The trail reuses engine/effects.js trailSamples, the bursts particleState, the ring shockwave; the pop uses motion5b overshootEase;
// frame counts go through fpsframes framesFor. No outlines, no drop shadows, no 2D overlay text: the letters are 3D objects in the world.
import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {overshootEase} from '../engine/motion5b.js';
import {framesFor} from '../engine/fpsframes.js';
import {trailSamples, particleState, shockwave} from '../engine/effects.js';
import {LIFE6} from '../avatar-style/faces6.js';

// ---------------------------------------------------------------------------------------------- pure
const hash = (i, k, s) => { const x = Math.sin(i * 127.1 + k * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };
const add = (a, b) => a.map((v, k) => v + b[k]), sub = (a, b) => a.map((v, k) => v - b[k]), mul = (a, s) => a.map(v => v * s);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), nrm = a => mul(a, 1 / (len(a) || 1));
const lerp = (a, b, w) => a + (b - a) * w, clamp01 = x => Math.max(0, Math.min(1, x));
export const bez = (p0, p1, p2, u) => p0.map((_, k) => (1 - u) * (1 - u) * p0[k] + 2 * (1 - u) * u * p1[k] + u * u * p2[k]);
export const bezD = (p0, p1, p2, u) => p0.map((_, k) => 2 * (1 - u) * (p1[k] - p0[k]) + 2 * u * (p2[k] - p1[k]));
// progress along the path: a gentle ease-in (the letters leave the mouth, then rush in); s(0) = 0, s(1) = 1
export const pathEase = (tau, e) => { const x = clamp01(tau); return x * (1 - e) + e * x * x; };
const pathEaseInv = (s, e) => e ? ((-(1 - e) + Math.sqrt((1 - e) ** 2 + 4 * e * s)) / (2 * e)) : s;
// letters laid out on one line: centre x of each letter (cap units x cap), the word centred on 0; spacing in cap units
export function letterLayout(widths, cap, spacing) { const xs = []; let x = 0; for (const w of widths) { xs.push(x + w / 2); x += w + spacing * cap; } const W = x - spacing * cap; return xs.map(v => v - W / 2); }

// The event: every time is planned here, so a Brief can anchor `at` to a VO word and the gates can check the frames.
export function frostCall({word, from = 'giantMouth', to, at, mode = 'hit', fps = 60}, D) {
  if (!word || !to || !Number.isFinite(at)) throw Error('frostCall: word, to, at required');
  if (!['hit', 'crumble'].includes(mode)) throw Error('frostCall: mode hit | crumble');
  const M = D.motion, n = word.length, fr = 1 / fps, letters = [];
  // SPILL: letter i leaves the mouth slot at at + i·stagger and pops 0.3 → 1 (overshoot) in 0.25 s; FLIGHT: the whole word flies as one
  // unit from the moment the last letter is out (order + spacing kept), 0.9 s; HIT: in the last 20 % of the path each letter lags a
  // little (lag_i) so the letters strike one after another over hitSpread (0.1 s), converging onto the kid's back
  const fly = at + (n - 1) * M.stagger;
  for (let i = 0; i < n; i++) { const start = at + i * M.stagger, lag = n > 1 ? M.hitSpread * i / (n - 1) / M.flight : 0;
    letters.push({i, ch: word[i], start, pop: [start, start + M.pop], lag, arrive: fly + M.flight * (1 + lag)}); }
  const ev = {word, from, to, at, mode, fps, n, letters, fly: [fly, fly + M.flight]};
  if (mode === 'hit') {
    const last = letters[n - 1].arrive, impactFrame = Math.ceil(last * fps - 1e-6), bf = M.block.frames;   // the first frame on / after the last strike
    ev.strike = [letters[0].arrive, last];
    ev.impactFrame = impactFrame; ev.impact = impactFrame * fr;
    ev.flash = [impactFrame, impactFrame + M.flashFrames - 1];   // frames, inclusive
    ev.blockFrames = Array.from({length: bf}, (_, k) => impactFrame + 1 + k); ev.blockClosed = (impactFrame + bf) * fr;
    const bl = framesFor(LIFE6.blinkFrames, fps); ev.blink = [ev.blockClosed + M.blinkAfter, ev.blockClosed + M.blinkAfter + bl * fr];
    ev.total = ev.blockClosed - at;   // spill + flight + hit (to the closed block)
    ev.end = ev.blink[1] + M.block.frost.settle;
  } else {
    const C = M.crumble, tau = pathEaseInv(C.at, M.easeIn); for (const L of letters) { L.crack = fly + tau * M.flight; L.break = L.crack + C.crack; }
    ev.crack = [letters[0].crack, letters[n - 1].crack]; ev.end = letters[n - 1].break + C.fall + C.linger;
  }
  return ev;
}
const sstep = (a, b, x) => { const y = clamp01((x - a) / (b - a)); return y * y * (3 - 2 * y); };
export const letterTau = (ev, L, t, D) => { const tau = (t - ev.fly[0]) / D.motion.flight; return tau - L.lag * sstep(.8, 1, tau); };

// letter i at t (geo from the runtime: world from / to points, the word's right axis, up, per-letter offsets along right, cap)
export function frostPath(ev, geo, i, t, D) {
  const M = D.motion, L = ev.letters[i]; if (t < L.start) return {on: false};
  const chord0 = sub(geo.to, geo.from), Ln = len(chord0), d = nrm(chord0);
  let up = sub(geo.up ?? [0, 1, 0], mul(d, dot(geo.up ?? [0, 1, 0], d))); up = nrm(up);
  const tau = letterTau(ev, L, t, D), u = pathEase(Math.max(0, tau), M.easeIn), conv = 1 - (ev.mode === 'hit' ? .78 * sstep(.75, 1, tau) : 0);
  const out = M.spillOut * geo.cap, mouth = add(geo.from, mul(geo.right, geo.offsets[i]));
  const p0 = add(mouth, mul(d, out)), p2 = add(geo.to, mul(geo.right, geo.offsets[i] * conv));
  const apexH = geo.apexH ?? M.apex * Ln;   // apex above the chord: world (.15 L) or, apexSpace 'screen', .15 x the on-screen flight distance (geo.apexH from the runtime)
  const p1 = add(mul(add(add(geo.from, mul(geo.right, geo.offsets[i])), add(geo.to, mul(geo.right, geo.offsets[i]))), .5), mul(up, 2 * apexH));
  const age = t - L.start, spill = overshootEase(Math.min(1, age / M.pop), M.popOvershoot);
  const pop = age < M.pop ? lerp(M.popFrom, 1, spill) : 1, slide = mul(d, out * (Math.min(1, spill) - 1));   // leaving the slot: mouth → p0 while it pops
  const ph = hash(i, 3, ev.word.length), w = 2 * Math.PI * M.tumbleHz * Math.max(0, t - ev.fly[0]), A = M.tumble * Math.PI / 180 * sstep(0, .15, tau);
  const tumble = [A * .6 * Math.sin(w + ph * 6.28), A * .6 * Math.sin(1.3 * w + ph * 9), A * Math.sin(.8 * w + ph * 3)];
  const at = q => add(bez(p0, p1, p2, q), age < M.pop ? slide : [0, 0, 0]);
  const base = {i, p0, p1, p2, u, tau, scale: pop, tumble, len: Ln};
  if (ev.mode === 'hit') { if (tau >= 1) return {on: false, hit: true, ...base, u: 1, pos: p2}; return {on: true, ...base, pos: at(u), crack: 0}; }
  if (t < L.crack) return {on: true, ...base, pos: at(u), crack: 0};
  if (t < L.break) return {on: true, ...base, pos: at(u), crack: (t - L.crack) / M.crumble.crack};
  return {on: false, broken: true, ...base, pos: at(u)};
}
// angle (deg) between the letter's front normal and the direction to the camera (the letter faces the camera, then tumbles)
export const faceAngle = tumble => Math.acos(Math.cos(tumble[0]) * Math.cos(tumble[1])) * 180 / Math.PI;
// ice block scale.y at frame f (grows from the feet up over `frames` with a small overshoot), null = hidden
export function blockScale(ev, f, D) { if (f <= ev.impactFrame) return null; const k = f - ev.impactFrame - 1, K = D.motion.block.keys; return k >= K.length ? 1 : K[k]; }
// frost settling on the block: overlay opacity at t
export function frostAt(ev, t, D) { const F = D.motion.block.frost, a = t - ev.blockClosed; if (a < 0) return 0; if (a < F.rise) return F.peak * a / F.rise; if (a < F.rise + F.hold) return F.peak; return Math.max(F.peak * .45, F.peak * (1 - .55 * clamp01((a - F.rise - F.hold) / F.settle))); }
// crumble debris k of letter i at t: {pos, size, alpha, rot} | null (pure; chunks land on a ring around the hero, never on him)
export function debrisAt(ev, geo, i, k, t, D, {flake = false} = {}) {
  const C = D.motion.crumble, L = ev.letters[i]; if (t < L.break) return null;
  const s = frostPath(ev, geo, i, L.break - 1e-4, D), seed = 11 + i * 31 + (flake ? 7 : 0), a = t - L.break;
  const life = C.fall + (flake ? C.linger : C.linger * .6); if (a > life) return null;
  const hp = geo.hero, toward = nrm([s.pos[0] - hp[0], 0, s.pos[2] - hp[2]]), side = [-toward[2], 0, toward[0]];
  const ang = (hash(k, 1, seed) - .5) * 2.6, r = lerp(C.ring[0], C.ring[1], hash(k, 2, seed)) * (flake ? 1.25 : 1);
  const dir = add(mul(toward, Math.cos(ang)), mul(side, Math.sin(ang)));
  const end = [hp[0] + dir[0] * r, (flake ? lerp(1.5, 6.5, hash(k, 3, seed)) : lerp(.15, 1.6, hash(k, 3, seed))), hp[2] + dir[2] * r];
  const start = add(s.pos, mul(geo.right, (hash(k, 4, seed) - .5) * .8 * geo.cap)).map((v, q) => v + (q === 1 ? (hash(k, 5, seed) - .5) * geo.cap : 0));
  const vel = bezD(s.p0, s.p1, s.p2, s.u), ctrl = add(start, mul(vel, .12 / D.motion.flight));   // momentum toward the hero, then it settles
  const x = clamp01(a / C.fall), e = 1 - (1 - x) ** 2.2; let pos = bez(start, ctrl, end, e);
  if (a > C.fall) { const b = a - C.fall; pos = [pos[0] + Math.sin(b * 2 + k) * .15, pos[1] - (flake ? .9 : 0) * b, pos[2] + Math.cos(b * 1.7 + k) * .15]; }
  const fade = clamp01((life - a) / .25), size = flake ? lerp(...D.motion.trail.size, hash(k, 6, seed)) * geo.cap * .55 : lerp(...C.chunkSize, hash(k, 6, seed)) * geo.cap;
  return {pos, size, alpha: fade, rot: (hash(k, 7, seed) - .5) * 8 * a + k};
}

// POLISH 2 (owner D4) "IT" MARK: the word forms ON the Giant's chest / beard front (no flight). itMark({at}) = the timeline a Brief anchors
// to the VO word *It*: grow [at, at + grow] (scale from0 → 1 with the kit's overshootEase, glow ramps in as the frost packs), then hold.
// itMarkAt(ev, t) → {on, u, scale, glow, phase}; pure in t.
export function itMark({at, word = 'IT', style = 'L3', grow = .4, from = .6, fps = 60} = {}) {
  if (!Number.isFinite(at)) throw Error('itMark: at required');
  return {kind: 'itMark', word, style, at, grow: [at, at + grow], hold: at + grow, from, fps, frames: {start: Math.round(at * fps), formed: Math.round((at + grow) * fps)}};
}
export function itMarkAt(ev, t) {
  if (t < ev.at) return {on: false, u: 0, scale: 0, glow: 0, phase: 'before'};
  const u = clamp01((t - ev.at) / (ev.grow[1] - ev.grow[0]));
  return {on: true, u: +u.toFixed(4), scale: +(ev.from + (1 - ev.from) * overshootEase(u)).toFixed(4), glow: +(u * u * (3 - 2 * u)).toFixed(4), phase: u < 1 ? 'grow' : 'hold'};
}

// ---------------------------------------------------------------------------------------------- three (page)
export async function preloadFrost(base) {
  const D = await (await fetch(new URL('parts/frostletters.json', base))).json();
  const font = new FontLoader().parse(await (await fetch(new URL(D.font, base))).json()); return {D, font};
}
const crackGLSL = `
float frostCrackLine(vec2 p) {   // cell edges (F2 - F1): thin fracture lines
  vec2 g = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); vec2 h = fract(sin(vec2(dot(g + o, vec2(127.1, 311.7)), dot(g + o, vec2(269.5, 183.3)))) * 43758.5453);
    vec2 r = o + h - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return 1. - smoothstep(.0, .06, sqrt(d2) - sqrt(d1)); }`;
// a shell / snow material with: fresnel whitening (ice) or a rim glow (snow edge), the crack lines (uCrack 0..1), per letter (own uniforms)
function letterMat(kind, P, pal, cap) {
  const u = {uCrack: {value: 0}, uCrackC: {value: new T.Color().setRGB(...pal.crack, T.LinearSRGBColorSpace)}, uCap: {value: cap}};
  let m;
  if (kind === 'snow') m = new T.MeshStandardMaterial({color: P.snow.color, roughness: P.snow.roughness, metalness: 0, emissive: P.snow.emissive, emissiveIntensity: P.snow.emissiveIntensity});
  else if (kind === 'edge') m = new T.MeshStandardMaterial({color: P.edge.color, roughness: P.edge.roughness, metalness: 0, emissive: P.edge.emissive, emissiveIntensity: P.edge.emissiveIntensity, transparent: true, opacity: .92, depthWrite: false});
  else m = new T.MeshPhysicalMaterial({color: P.shell.color, roughness: P.shell.roughness, metalness: 0, clearcoat: 1, clearcoatRoughness: .1, transparent: true, opacity: P.shell.opacity, depthWrite: false, emissive: P.shell.emissive, emissiveIntensity: P.shell.emissiveIntensity, envMapIntensity: 1.3});
  const fr = kind === 'shell' ? P.shell.fresnel : null, rim = kind === 'snow' ? P.rim : null;
  if (fr) Object.assign(u, {uFrC: {value: new T.Color(fr.color)}});
  if (rim) Object.assign(u, {uRimC: {value: new T.Color().setRGB(...rim.color, T.LinearSRGBColorSpace)}});
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vFL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFL = position;');
    sh.fragmentShader = 'varying vec3 vFL; uniform float uCrack; uniform vec3 uCrackC; uniform float uCap;' + (fr ? ' uniform vec3 uFrC;' : '') + (rim ? ' uniform vec3 uRimC;' : '') + crackGLSL + '\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float cr = uCrack > 0. ? frostCrackLine(vFL.xy / uCap * 3.2) * smoothstep(0., .35, uCrack) : 0.; totalEmissiveRadiance += uCrackC * cr * 1.4; }
  ${kind === 'snow' && P.snow.grain ? `{ vec3 q = floor(vFL / uCap * 38.); float g = fract(sin(dot(q, vec3(12.99, 78.23, 37.71))) * 43758.55); diffuseColor.rgb *= ${(1 - P.snow.grain).toFixed(3)} + ${P.snow.grain.toFixed(3)} * g; totalEmissiveRadiance *= .85 + .3 * g; }` : ''}
  ${rim ? `{ float rr = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), ${rim.pow.toFixed(2)}); totalEmissiveRadiance += uRimC * rr; }` : ''}`)
      .replace('#include <opaque_fragment>', fr ? `{ float ff = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), ${fr.pow.toFixed(2)}); outgoingLight = mix(outgoingLight, uFrC, ff * ${fr.k.toFixed(2)}); diffuseColor.a = mix(diffuseColor.a, 1., ff * .6); }
#include <opaque_fragment>` : '#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'frostL|' + kind + '|' + (fr ? fr.pow + fr.k : '') + (rim ? rim.pow : '') + (P.snow?.grain ?? '');
  m.userData.frost = u; return m;
}
const hdr = c => new T.Color().setRGB(...c, T.LinearSRGBColorSpace);
// crystal spikes on the up-facing outer edges of a glyph shape (local glyph space, centred later)
function spikeGeometry(shapes, S, cap, depth) {
  const parts = [], R = (i, k) => hash(i, k, S.seed); let n = 0;
  for (const sh of shapes) { const pts = sh.getPoints(8), inside = (x, y) => { const pip = poly => { let c = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const A = poly[a], B = poly[b]; if ((A.y > y) !== (B.y > y) && x < (B.x - A.x) * (y - A.y) / (B.y - A.y) + A.x) c = !c; } return c; };
      return pip(pts) && !sh.holes.some(h => pip(h.getPoints(8))); };
    for (let a = 0; a < pts.length - 1; a++) { const A = pts[a], B = pts[a + 1], L = Math.hypot(B.x - A.x, B.y - A.y); if (L < 1e-6) continue;
      let nx = (B.y - A.y) / L, ny = -(B.x - A.x) / L; const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2; if (inside(mx + nx * .02 * cap, my + ny * .02 * cap)) { nx = -nx; ny = -ny; }
      if (ny < S.minUp) continue; const k = Math.max(1, Math.round(L / (S.every * cap)));
      for (let j = 0; j < k; j++) { const w = (j + .5) / k, x = lerp(A.x, B.x, w), y = lerp(A.y, B.y, w), h = lerp(...S.h, R(n, 1)) * cap, r = S.r * cap * (.7 + .6 * R(n, 2));
        const g = new T.ConeGeometry(r, h, 5); g.translate(0, h / 2, 0); g.rotateZ((R(n, 3) - .5) * 2 * S.tilt * Math.PI / 180 - Math.atan2(nx, ny) * .5); g.rotateX((R(n, 4) - .5) * .5);
        g.translate(x, y - .01 * cap, (R(n, 5) - .5) * depth * .8); parts.push(g); n++; } } }
  return parts.length ? mergeGeometries(parts.map(g => g.toNonIndexed())) : null;
}
let HALO = null;
const haloTex = () => { if (HALO || typeof document === 'undefined') return HALO; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); HALO = new T.CanvasTexture(c); HALO.colorSpace = T.SRGBColorSpace; return HALO; };

// One word: a Group of letter Groups (each centred on its own middle, +z = front), laid out on x with spacing 0.08 cap.
export function makeFrostWord(text, style, {D, font, cap = D.layout.cap} = {}) {
  const P = D.styles[style]; if (!P) throw Error('makeFrostWord: unknown style ' + style);
  const size = cap / D.capRatio, depth = D.layout.depth * cap, group = new T.Group(); group.name = 'frostWord:' + text;
  const letters = [], widths = [];
  for (const [i, ch] of [...text].entries()) {
    const shapes = font.generateShapes(ch, size), bev = P.bevel;
    const opt = {depth: Math.max(.01, depth - 2 * bev.thickness * cap), curveSegments: D.layout.curveSegments, bevelEnabled: true, bevelThickness: bev.thickness * cap, bevelSize: bev.size * cap, bevelSegments: bev.segments};
    const g = new T.ExtrudeGeometry(shapes, opt); g.computeBoundingBox(); const bb = g.boundingBox.clone(), c = bb.getCenter(new T.Vector3()), dy = -cap / 2 - bb.min.y;
    g.translate(-c.x, dy, -c.z);   // the shell's bottom at -cap / 2 (bb is a copy: translate rewrites the geometry's own box)
    if (P.snow?.lumps) { const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), l = P.snow.lumps * cap * (Math.sin(x * 5.1 / cap + y * 3.7 / cap) + Math.sin(y * 7.3 / cap - z * 4.1 / cap)); p.setXYZ(k, x + l, y + l * .6, z + l); } g.computeVertexNormals(); }
    const L = new T.Group(); L.name = 'frostLetter:' + ch; const mats = [];
    if (P.snow) { const m = letterMat('snow', P, D.palette, cap); mats.push(m); L.add(new T.Mesh(g, m)); }
    else { const shell = letterMat('shell', P, D.palette, cap), edge = letterMat('edge', P, D.palette, cap); mats.push(shell, edge); const ms = new T.Mesh(g, [shell, edge]); ms.renderOrder = 6; ms.name = 'frostShell'; L.add(ms); }
    if (P.core) { const cg = new T.ExtrudeGeometry(shapes, {depth: depth * P.core.depth, curveSegments: D.layout.curveSegments, bevelEnabled: false}); cg.translate(-c.x, dy, -depth * P.core.depth / 2);
      cg.scale(P.core.inset, P.core.inset, 1); const cm = new T.MeshBasicMaterial({color: hdr(P.core.color), toneMapped: false}); const core = new T.Mesh(cg, cm); core.name = 'frostCore'; core.renderOrder = 5; core.userData.baseColor = P.core.color; L.add(core); L.userData.core = core; }
    if (P.spikes) { const sg = spikeGeometry(shapes, P.spikes, cap, opt.depth + 2 * bev.thickness * cap); if (sg) { sg.translate(-c.x, dy, 0); const e2 = letterMat('edge', P, D.palette, cap); mats.push(e2); const sp = new T.Mesh(sg, e2); sp.name = 'frostSpikes'; sp.renderOrder = 6; L.add(sp); } }
    if (P.halo) { const s = new T.Sprite(new T.SpriteMaterial({map: haloTex(), color: hdr(P.halo.color), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false})); s.scale.setScalar(P.halo.size * cap); s.name = 'frostHalo'; s.renderOrder = 7; L.add(s); }
    L.userData.mats = mats; L.traverse(o => { o.userData.frostLetter = true; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; });
    const adv = font.data.glyphs[ch]?.ha ?? 600; widths.push(Math.max(bb.max.x - bb.min.x, adv * size / font.data.resolution * .78));
    group.add(L); letters.push(L);
  }
  const xs = letterLayout(widths, cap, D.layout.spacing); letters.forEach((L, i) => L.position.set(xs[i], 0, 0));
  return {group, letters, widths, offsets: xs, cap, style};
}

// point sprites (trail sparkles, flakes): per-point size (world) + alpha + colour, additive or normal
function makePoints(n, {additive = true, tex = 'soft'} = {}) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('size', new T.Float32BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('alpha', new T.Float32BufferAttribute(new Float32Array(n), 1)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3), 3));
  const m = new T.ShaderMaterial({uniforms: {uScale: {value: 800}, uStar: {value: tex === 'star' ? 1 : 0}}, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, toneMapped: false,
    vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; varying float vA; varying vec3 vC; uniform float uScale; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vA = alpha; vC = color; gl_PointSize = max(1.5, size * uScale / -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vA; varying vec3 vC; uniform float uStar; void main(){ vec2 p = gl_PointCoord - .5; float r = length(p); float a = smoothstep(.5, .0, r); if (uStar > .5) { float s = max(smoothstep(.07, .0, abs(p.x)) * smoothstep(.5, .1, abs(p.y)), smoothstep(.07, .0, abs(p.y)) * smoothstep(.5, .1, abs(p.x))); a = max(a * a, s); } if (vA * a < .01) discard; gl_FragColor = vec4(vC * vA * a, vA * a); }'});
  const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 8; pts.userData.n = n; return pts;
}
const sRGB = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };

// world apex height h (above the chord, world up made perpendicular to it) whose projection at the chord's middle = k x the projected chord
export function screenApex(from, to, camera, k) {
  const P = p => new T.Vector3(...p).project(camera), a = P(from), b = P(to), asp = camera.aspect, Ls = Math.hypot((b.x - a.x) * asp, b.y - a.y);
  const d = nrm(sub(to, from)), up = nrm(sub([0, 1, 0], mul(d, d[1]))), m = mul(add(from, to), .5), pm = P(m);
  let lo = 0, hi = len(sub(to, from)); for (let it = 0; it < 40; it++) { const h = (lo + hi) / 2, q = P(add(m, mul(up, h))); (Math.hypot((q.x - pm.x) * asp, q.y - pm.y) < k * Ls ? (lo = h) : (hi = h)); } return (lo + hi) / 2; }
// The runtime: events (from frostCall) → meshes; update(t, camera, viewH) poses everything as a pure function of t.
// resolve.point(id) → world [x, y, z] (the letters' target: the kid's back / the hero's chest; 'giantMouth' → the mouth slot)
// resolve.block(id) → the actor's ice-block Object3D (the world's own iceBlock: grown here from the feet up), resolve.blink(id, on)
// resolve.hero(id) → the hero's ground point (crumble ring centre). update(t, camera, viewH, {faceFrom}): the letters face faceFrom (default the camera)
export function createFrost({scene, D, font, style = D.chosen, events, resolve, fps = 60}) {
  const root = new T.Group(); root.name = 'frostLetters'; scene.add(root);
  const S = D.motion, pal = D.palette, items = [];
  for (const ev of events) {
    const w = makeFrostWord(ev.word, style, {D, font}); root.add(w.group);
    const cap = w.cap, nT = S.trail.n * ev.n, trail = makePoints(nT * 2, {tex: 'star'}); root.add(trail);
    const burst = ev.mode === 'hit' ? makePoints(S.burst.n * ev.n) : null; if (burst) root.add(burst);
    const flakes = ev.mode === 'crumble' ? makePoints(S.crumble.flakes * ev.n, {additive: false}) : null; if (flakes) root.add(flakes);
    const chunkN = ev.mode === 'crumble' ? S.crumble.chunks * ev.n : 0, chunks = chunkN ? new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({color: '#eef4fb', roughness: 1, emissive: '#b8cce4', emissiveIntensity: .5, transparent: true}), chunkN) : null;
    if (chunks) { chunks.frustumCulled = false; root.add(chunks); }
    const ring = ev.mode === 'hit' ? new T.Mesh(new T.RingGeometry(.82, 1, 64), new T.MeshBasicMaterial({color: hdr(pal.ring), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide})) : null;
    if (ring) { ring.renderOrder = 9; root.add(ring); }
    const settle = ev.mode === 'hit' ? makePoints(S.block.frost.flakes, {additive: false}) : null; if (settle) root.add(settle);
    items.push({ev, w, trail, burst, flakes, chunks, ring, settle, geo: null, block: null, overlay: null});
  }
  const flash = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false}));
  flash.renderOrder = 999; flash.frustumCulled = false; flash.name = 'frostFlash'; root.add(flash);
  const state = {flash: false, letters: []}, V = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), M4 = new T.Matrix4();
  const geoOf = (it, camera) => {   // fixed per event (from the camera at `at`): the word's right axis = the camera's right, flattened
    if (it.geo) return it.geo; const from = resolve.point(it.ev.from), to = resolve.point(it.ev.to), r = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0); r.y = 0; r.normalize();
    it.geo = {from, to, right: r.toArray(), up: [0, 1, 0], offsets: it.w.offsets, cap: it.w.cap, hero: resolve.hero?.(it.ev.to) ?? to};
    if (S.apexSpace === 'screen') it.geo.apexH = screenApex(from, to, camera, S.apex); return it.geo; };
  function setPoints(pts, list) { const g = pts.geometry, P = g.attributes.position.array, Z = g.attributes.size.array, A = g.attributes.alpha.array, C = g.attributes.color.array;
    for (let k = 0; k < pts.userData.n; k++) { const s = list[k]; if (!s) { A[k] = 0; Z[k] = 0; continue; } P.set(s.pos, k * 3); Z[k] = s.size; A[k] = s.alpha; C.set(s.color, k * 3); }
    for (const a of ['position', 'size', 'alpha', 'color']) g.attributes[a].needsUpdate = true; }
  function update(t, camera, viewH, {faceFrom = null} = {}) {
    camera.updateMatrixWorld(true); const f = Math.round(t * fps), uScale = viewH / (2 * Math.tan(camera.fov * Math.PI / 360)); state.flash = false; state.letters = [];
    root.traverse(o => { if (o.isPoints) o.material.uniforms.uScale.value = uScale; });
    for (const it of items) {
      const {ev, w} = it, geo = geoOf(it, camera), active = t >= ev.at - 1e-6 && t <= ev.end + 1;
      w.group.visible = active;
      for (let i = 0; i < ev.n; i++) {
        const L = w.letters[i], s = frostPath(ev, geo, i, t, D); L.visible = !!s.on; state.letters.push({word: ev.word, i, on: !!s.on, u: s.u ?? 0, pos: s.pos ?? null});
        if (!s.on) continue;
        L.position.set(...s.pos); L.scale.setScalar(s.scale);
        // face the camera (world up kept), then the tumble (±8°) in the letter's own frame
        M4.lookAt(faceFrom ?? camera.position, V.set(...s.pos), camera.up); Q.setFromRotationMatrix(M4); L.quaternion.copy(Q);   // +z toward the camera
        L.quaternion.multiply(new T.Quaternion().setFromEuler(E.set(...s.tumble, 'XYZ')));
        for (const m of L.userData.mats) m.userData.frost.uCrack.value = s.crack ?? 0;
        if (L.userData.core) { const k = 1 + 1.5 * (s.crack ?? 0); L.userData.core.material.color.setRGB(...L.userData.core.userData.baseColor.map(x => x * k), T.LinearSRGBColorSpace); }
      }
      // sparkling snow trail behind each letter (engine/effects trailSamples: alpha 1 at the head → 0 at the tail), a few flakes dropping off
      const tl = []; for (let i = 0; i < ev.n; i++) { const Lt = ev.letters[i], end = ev.mode === 'crumble' ? Lt.crack : Lt.arrive;
        const sm = trailSamples({at: ev.fly[0], dur: end - ev.fly[0], fade: S.trail.fade}, t, S.trail.n);
        sm.forEach((q, k) => { if (t - q.t < S.trail.gap) return; const p = frostPath(ev, geo, i, Math.min(q.t, end - 1e-4), D); if (!p.pos) return; const j = hash(i * 50 + k, 1, 3), dt = t - q.t;
          for (const side of [0, 1]) { const jx = (hash(i * 50 + k, 2 + side, 3) - .5) * S.trail.jitter * 2 * geo.cap, jy = (hash(i * 50 + k, 4 + side, 3) - .5) * S.trail.jitter * 2 * geo.cap;
            tl.push({pos: [p.pos[0] + geo.right[0] * jx, p.pos[1] + jy - S.trail.drop * dt * dt * geo.cap, p.pos[2] + geo.right[2] * jx], size: lerp(...S.trail.size, j) * geo.cap * (1 - .4 * k / S.trail.n), alpha: q.a * (side ? .55 : 1) * (k === 0 ? .4 : 1), color: sRGB(pal.sparkle[(k + side) % 3]).map(x => x * 1.6)}); } }); }
      setPoints(it.trail, tl);
      if (ev.mode === 'hit') {
        const bl = []; for (let i = 0; i < ev.n; i++) { const Lt = ev.letters[i], hp = add(geo.to, mul(geo.right, geo.offsets[i] * .35));   // the burst at each letter's strike, pulled toward the kid
          for (let k = 0; k < S.burst.n; k++) { const ps = particleState({preset: 'splash', at: Lt.arrive, dur: S.burst.dur, seed: 5 + i, stagger: 0, speed: S.burst.speed.map(v => v * geo.cap), up: 1.2 * geo.cap, gravity: -4 * geo.cap, life: [.3, S.burst.dur], spread: 1}, k, t);
            bl[i * S.burst.n + k] = ps ? {pos: add(hp, ps.pos), size: lerp(...S.burst.size, hash(k, 9, i)) * geo.cap, alpha: ps.alpha, color: sRGB(pal.sparkle[k % 3]).map(x => x * 2)} : null; } }
        setPoints(it.burst, bl);
        const sw = shockwave({at: ev.strike[0], dur: S.burst.ring.dur, radius: S.burst.ring.radius * geo.cap}, t);
        it.ring.visible = !!sw; if (sw) { it.ring.position.set(...geo.to); it.ring.quaternion.copy(camera.quaternion); it.ring.scale.setScalar(Math.max(.01, sw.r)); it.ring.material.opacity = sw.alpha; }
        const on = f >= ev.flash[0] && f <= ev.flash[1]; if (on) state.flash = true;
        // the ice block: the world's own block for the kid, grown from the feet up in 3 frames (+ a small overshoot), frost settling on it
        if (!it.block && resolve.block) { it.block = resolve.block(ev.to); if (it.block) { it.block.userData.frostRest ??= it.block.scale.y;
          const ice = it.block.getObjectByName('iceBlockIce'); if (ice) { it.overlay = new T.Mesh(ice.geometry, new T.MeshBasicMaterial({color: '#ffffff', map: ice.material.map ?? null, transparent: true, opacity: 0, depthWrite: false})); it.overlay.position.copy(ice.position); it.overlay.scale.setScalar(1.012); it.overlay.renderOrder = 6; it.overlay.name = 'frostSettle'; it.block.add(it.overlay); } } }
        if (it.block) { const sy = blockScale(ev, f, D); it.block.visible = sy !== null; if (sy !== null) it.block.scale.y = it.block.userData.frostRest * sy; if (it.overlay) it.overlay.material.opacity = frostAt(ev, t, D); }
        const blink = t >= ev.blink[0] - 1e-6 && t < ev.blink[1] - 1e-6; resolve.blink?.(ev.to, blink); state.blink = blink;
        if (it.block) { const bb = new T.Box3().setFromObject(it.block.getObjectByName('iceBlockIce') ?? it.block), top = bb.max.y, F = S.block.frost, sl = [];   // flakes settle onto the block top
          for (let k = 0; k < F.flakes; k++) { const t0 = ev.blockClosed + hash(k, 1, 9) * .35, a = t - t0; if (a < 0 || a > F.settle + .4) { sl.push(null); continue; }
            const x = lerp(bb.min.x, bb.max.x, hash(k, 2, 9)), z = lerp(bb.min.z, bb.max.z, hash(k, 3, 9)), y = Math.max(top - .05, top + 2.2 - a * 3.2);
            sl.push({pos: [x + Math.sin(a * 3 + k) * .12, y, z], size: .07 + .06 * hash(k, 4, 9), alpha: Math.min(1, a * 5) * clamp01((F.settle + .4 - a) / .3) * .9, color: sRGB(pal.snow[k % 3])}); }
          setPoints(it.settle, sl); }
      } else {
        const fl = [], M2 = new T.Matrix4(), cs = S.crumble.chunks, fs = S.crumble.flakes; let ci = 0;
        for (let i = 0; i < ev.n; i++) { for (let k = 0; k < fs; k++) { const d = debrisAt(ev, geo, i, k, t, D, {flake: true}); fl[i * fs + k] = d ? {pos: d.pos, size: d.size, alpha: d.alpha * .95, color: sRGB(pal.snow[k % 3]).map(x => x * 1.25)} : null; }
          for (let k = 0; k < cs; k++, ci++) { const d = debrisAt(ev, geo, i, k, t, D); if (!d) { M2.makeScale(0, 0, 0); it.chunks.setMatrixAt(ci, M2); continue; }
            M2.compose(new T.Vector3(...d.pos), new T.Quaternion().setFromEuler(new T.Euler(d.rot, d.rot * .7, d.rot * .3)), new T.Vector3(d.size, d.size * .8, d.size * .9).multiplyScalar(Math.max(.05, d.alpha))); it.chunks.setMatrixAt(ci, M2); } }
        it.chunks.instanceMatrix.needsUpdate = true; setPoints(it.flakes, fl);
      }
    }
    // the impact frame: one frame of white over the picture (a plane just in front of the lens; not a light)
    flash.visible = state.flash; if (state.flash) { const d = camera.near * 1.5, h = 2 * d * Math.tan(camera.fov * Math.PI / 360); flash.position.copy(camera.position).add(camera.getWorldDirection(V).multiplyScalar(d)); flash.quaternion.copy(camera.quaternion); flash.scale.set(h * camera.aspect, h, 1); flash.material.opacity = S.flash; }
    return state;
  }
  return {root, update, state, items, dispose() { root.removeFromParent(); root.traverse(o => { o.geometry?.dispose?.(); }); }};
}
