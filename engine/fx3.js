// engine/fx3.js — LOOK V3 cheap effects as DATA presets (opt-in spec `fx3: [{kind, id, at, …}]`, any format; lit by look v3 practicals).
// Every preset is pure in t (seeded, seek-safe) and cheap (cards / points / a few instanced boxes, one draw each):
//   campfire  {at, scale 1, seed, logs: false, out: {at, dur .6}}  flame cards (additive HDR, flicker), ember points rising, soft smoke,
//             a warm PRACTICAL light (lights faces within ~8 studs); `out` = fireOut: the flame shrinks to smoke over .6 s, the light fades
//   smoke     {at, n 8, rise 7, period 4, seed, color}            (parts/ambient.js smoke, reused)
//   eyeGlow   {at (between the eyes), sep .5, yaw°, size .16, color '#ff2a1a', to: {color '#ffc23a', at, dur}, hdr 4}  emissive + bloom
//   orb       {at, r .5, color, hdr 3, bob .15, light: true}      glowing orb + halo + practical light
//   ring      {at, from 0, to 9, at: t0, dur .7, color, hdr 2.5}  shockwave ring (expands, thins, fades); `t0` = start time
// fx3Practicals(list) → the practical-light descriptors engine/lookv3.js practicalsAt() evaluates per frame.
import * as T from 'three';
import {smoke as ambientSmoke} from '../parts/ambient.js';

const D2R = Math.PI / 180, hash = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7 + 13.13) * 43758.5453; return x - Math.floor(x); };
const smooth = u => (u = Math.min(1, Math.max(0, u)), u * u * (3 - 2 * u));
const hdrCol = (c, k) => new T.Color(c).multiplyScalar(k);
export const FX3_KINDS = ['campfire', 'smoke', 'eyeGlow', 'orb', 'ring'];
export const CAMPFIRE = {flames: 6, embers: 36, light: {color: [1, .4, .12], i: 1.15, range: 8, up: 1}, flameH: 1.35, flameW: .75, hdr: 1.3, emberRise: 4.5, smoke: {n: 9, rise: 6, period: 3.6, size: [.9, 2.6], color: '#6f737a', opacity: .28}};

let flameTex = null, dotTex = null;
function canvasTex(draw, w = 64, h = 128, linear = false) { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace; return t; }
// soft sprite smoke (pure in t): n puffs rising on their own loop, growing and fading; `burst` adds the fire-out puff
export function smokePuffAt(t, i, seed, S) { const P = S.period * (.8 + .4 * hash(i, seed + 21)), u = ((t + hash(i, seed + 22) * P) % P) / P, a0 = hash(i, seed + 23) * 6.28;
  return {pos: [Math.cos(a0) * .3 + u * 1.2 * Math.sin(seed + i), u * S.rise, Math.sin(a0) * .3 + u * .6 * Math.cos(seed + i)], size: S.size[0] + (S.size[1] - S.size[0]) * u, a: Math.sin(Math.PI * u) * (1 - u * .4)}; }
function spriteSmoke(g, S, seed, y0) { const ms = Array.from({length: S.n}, () => { const m = new T.Sprite(new T.SpriteMaterial({map: dotTexture(), color: S.color, transparent: true, opacity: 0, depthWrite: false})); m.renderOrder = 4; g.add(m); return m; });
  return (t, k = 1) => ms.forEach((m, i) => { const p = smokePuffAt(t, i, seed, S); m.position.set(p.pos[0], y0 + p.pos[1], p.pos[2]); m.scale.setScalar(p.size); m.material.opacity = S.opacity * p.a * k; m.visible = m.material.opacity > .005; }); }
const vnoise = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => hash(a * 7 + b * 13, s);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
const flameTexture = () => flameTex ??= canvasTex((g, w, h) => {   // E2-A2 fix: teardrop, deep orange edge → orange → yellow-orange body; noise-ragged tongues, NO white / pink core
  const img = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x + .5) / w * 2 - 1, v = 1 - (y + .5) / h;   // v 0 bottom → 1 tip
    const n = .6 * vnoise(x / 6, y / 9, 3) + .4 * vnoise(x / 3, y / 4, 8), half = .95 * Math.pow(Math.sin(Math.PI * Math.min(1, v * .92 + .04)), .8) * (1 - v * .55) * (.8 + .4 * n), r = Math.abs(u) / Math.max(.02, half),
      a = r >= 1 ? 0 : Math.pow(1 - r, .9) * smooth(v * 6) * (1 - smooth((v - .7) / .3) * .6) * (.7 + .5 * n);
    const body = Math.max(0, 1 - r * 1.3) * (1 - v * .6), i = (y * w + x) * 4;   // LINEAR texel (colorSpace none): colour never leaves orange → yellow-orange (B stays low)
    img.data[i] = 255; img.data[i + 1] = Math.round(255 * Math.min(.7, .3 + .4 * body)); img.data[i + 2] = Math.round(255 * Math.min(.12, .03 + .09 * body)); img.data[i + 3] = Math.round(255 * Math.min(1, a)); }
  g.putImageData(img, 0, 0); }, 64, 128, true);
const dotTexture = () => dotTex ??= canvasTex((g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 32, 32);

// Pure: a flame card's shape at t (height / width scale, sway) — seeded per card
export function flameCardAt(t, i, seed, k = 1) {
  const ph = hash(i, seed) * 6.28, f = 7 + hash(i + 9, seed) * 5;
  return {h: k * (.78 + .22 * Math.sin(t * f + ph) + .12 * Math.sin(t * f * 2.3 + ph * 1.7)), w: Math.sqrt(Math.max(k, 0)) * (.9 + .1 * Math.sin(t * f * 1.4 + ph)), sway: .08 * Math.sin(t * 3.1 + ph)};
}
// Pure: ember i at t → {pos offset [x, y, z], a (0…1)}; each ember loops on its own period, born at the fire's base
export function emberAt(t, i, seed, rise = CAMPFIRE.emberRise) {
  const P = 1.2 + 1.6 * hash(i, seed + 1), u = ((t + hash(i, seed + 2) * P) % P) / P, a0 = hash(i, seed + 3) * 6.28, r = .25 + .35 * hash(i, seed + 4);
  return {pos: [Math.cos(a0) * r * (1 - u * .4) + .5 * Math.sin(t * 1.7 + a0) * u, u * rise * (.6 + .5 * hash(i, seed + 5)), Math.sin(a0) * r * (1 - u * .4) + .5 * Math.cos(t * 1.3 + a0) * u], a: Math.sin(Math.PI * Math.min(1, u * 1.2)) * (u < .92 ? 1 : (1 - u) / .08)};
}
export function fx3Practicals(list) {
  return (list ?? []).map(e => {
    if (e.kind === 'campfire') { const s = e.scale ?? 1, L = {...CAMPFIRE.light, ...(e.light ?? {})}; return {kind: 'campfire', at: e.at, seed: e.seed ?? 1, out: e.out, fade: e.fade, light: {pos: [e.at[0], e.at[1] + L.up * s, e.at[2]], color: L.color, i: L.i * s, range: L.range * Math.sqrt(s), flicker: true}}; }
    if (e.kind === 'orb' && e.light !== false) return {kind: 'orb', at: e.at, fade: e.fade, light: {pos: e.at, color: new T.Color(e.color ?? '#9fe6ff').toArray(), i: e.lightI ?? 3, range: e.range ?? 7}};
    return null; }).filter(Boolean);
}

export function createFx3(scene, list = [], {groundY = () => 0} = {}) {
  const items = [];
  for (const e of list) {
    const g = new T.Group(); g.name = 'fx3:' + (e.id ?? e.kind); g.userData.live = true; const at = e.at ?? [0, 0, 0]; g.position.set(...at); scene.add(g);
    if (e.kind === 'campfire') {
      const s = e.scale ?? 1, seed = e.seed ?? 1, C = CAMPFIRE, cards = [];
      const fm = new T.MeshBasicMaterial({map: flameTexture(), color: hdrCol('#ffffff', C.hdr), transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, toneMapped: false, opacity: .92}); fm.userData.v3 = 'fx';   // v3 'fx' = the world tint / practical patch skips the flame (the night blue tint turned it pink)
      // normal blending: overlapping cards stay orange (additive stacking went pale pink)
      for (let i = 0; i < C.flames; i++) { const m = new T.Mesh(new T.PlaneGeometry(1, 1).translate(0, .5, 0), fm); const a = i / C.flames * Math.PI * 2, r = i === 0 ? 0 : .18 * s;
        m.position.set(Math.cos(a) * r, .15 * s, Math.sin(a) * r); m.userData.base = [C.flameW * s * (i === 0 ? 1.15 : .8), C.flameH * s * (i === 0 ? 1.25 : .85)]; m.renderOrder = 6; g.add(m); cards.push(m); }
      const glow = new T.Sprite(new T.SpriteMaterial({map: dotTexture(), color: hdrCol('#ff5e1a', .62 / (1 + .07 * Math.max(0, s - 1))), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false}));
      glow.position.y = .5 * s; glow.scale.setScalar(2.2 * s / (1 + .08 * Math.max(0, s - 1))); glow.renderOrder = 5; g.add(glow);
      const eg = new T.BufferGeometry(), ep = new Float32Array(C.embers * 3), ec = new Float32Array(C.embers * 3); eg.setAttribute('position', new T.BufferAttribute(ep, 3)); eg.setAttribute('color', new T.BufferAttribute(ec, 3));
      const pts = new T.Points(eg, new T.PointsMaterial({map: dotTexture(), size: .07 * s, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false})); pts.frustumCulled = false; g.add(pts);
      const smk = spriteSmoke(g, {...C.smoke, rise: C.smoke.rise * s, size: C.smoke.size.map(v => v * s)}, seed + 3, 1.3 * s), puff = spriteSmoke(g, {n: 10, rise: 3 * s, period: 1.5, size: [.35 * s, 1.5 * s], color: '#a9acb2', opacity: .5}, seed + 7, .4 * s);
      if (e.logs) { const lm = new T.MeshStandardMaterial({color: '#5b3a22', roughness: .9}); for (let i = 0; i < 4; i++) { const l = new T.Mesh(new T.CylinderGeometry(.12 * s, .12 * s, 1.4 * s, 6).rotateZ(Math.PI / 2).rotateY(i * Math.PI / 4), lm); l.position.y = .15 * s + (i % 2) * .1 * s; g.add(l); } }
      items.push({e, update(t, ctx) {
        const out = ctx.fireOut(t, e.out), rain = ctx.rain ?? 0, k = out.k * (1 - .25 * rain);
        cards.forEach((m, i) => { const f = flameCardAt(t, i, seed, k), [bw, bh] = m.userData.base; m.scale.set(Math.max(1e-3, bw * f.w), Math.max(1e-3, bh * f.h), 1); m.rotation.z = f.sway; m.visible = k > .02;
          m.rotation.y = Math.atan2(ctx.cam[0] - at[0], ctx.cam[2] - at[2]) + (i - 2) * .35; });
        glow.material.opacity = Math.min(1, k * (.85 + .15 * Math.sin(t * 11 + seed))); glow.visible = k > .02;
        for (let i = 0; i < C.embers; i++) { const em = emberAt(t, i, seed); ep.set([em.pos[0] * s, .3 * s + em.pos[1] * s, em.pos[2] * s], i * 3); const a = em.a * k; ec.set([1.5 * a, .55 * a, .1 * a], i * 3); }
        eg.attributes.position.needsUpdate = eg.attributes.color.needsUpdate = true; pts.visible = k > .02;
        smk(t, (.45 + .55 * k) * (1 + .6 * rain)); puff(t, out.smoke);
      }});
    } else if (e.kind === 'smoke') {
      const sm = ambientSmoke({at: [0, 0, 0], n: e.n ?? 8, rise: e.rise ?? 7, period: e.period ?? 4, seed: e.seed ?? 1, color: e.color ?? '#9aa0a8'}); sm.object.material.opacity = e.opacity ?? .4; g.add(sm.object); items.push({e, update: t => sm.update(t)});
    } else if (e.kind === 'eyeGlow') {
      const yaw = (e.yaw ?? 0) * D2R, sep = e.sep ?? .5, mats = [0, 1].map(() => new T.MeshBasicMaterial({color: hdrCol(e.color ?? '#ff2a1a', e.hdr ?? 4), fog: false, toneMapped: false}));
      const eyes = [-1, 1].map((sx, i) => { const m = new T.Mesh(new T.SphereGeometry(e.size ?? .16, 12, 8).scale(1, .7, .5), mats[i]); m.position.set(Math.cos(yaw) * sx * sep / 2, 0, -Math.sin(yaw) * sx * sep / 2); m.rotation.y = yaw; g.add(m); return m; });
      const halos = eyes.map(m => { const h = new T.Sprite(new T.SpriteMaterial({map: dotTexture(), color: hdrCol(e.color ?? '#ff2a1a', 1.2), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false})); h.position.copy(m.position); h.scale.setScalar((e.size ?? .16) * 6); g.add(h); return h; });
      const c0 = new T.Color(e.color ?? '#ff2a1a'), c1 = new T.Color(e.to?.color ?? '#ffc23a');
      items.push({e, update(t) { const u = e.to ? smooth((t - e.to.at) / (e.to.dur ?? 1)) : 0, c = c0.clone().lerp(c1, u), vis = e.fade ? ctxFade(t, e.fade) : 1;
        mats.forEach(m => m.color.copy(c).multiplyScalar((e.hdr ?? 4) * vis)); halos.forEach(h => { h.material.color.copy(c).multiplyScalar(1.2 * vis); }); g.visible = vis > .01; }});
    } else if (e.kind === 'orb') {
      const col = e.color ?? '#9fe6ff', m = new T.Mesh(new T.SphereGeometry(e.r ?? .5, 24, 16), new T.MeshBasicMaterial({color: hdrCol(col, e.hdr ?? 3), fog: false, toneMapped: false})); g.add(m);
      const h = new T.Sprite(new T.SpriteMaterial({map: dotTexture(), color: hdrCol(col, 1.1), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false})); h.scale.setScalar((e.r ?? .5) * 7); g.add(h);
      items.push({e, update(t) { const b = (e.bob ?? .15) * Math.sin(t * 2.1 + (e.seed ?? 0)), p = .9 + .1 * Math.sin(t * 5.3); m.position.y = h.position.y = b; m.scale.setScalar(p); h.material.opacity = p; g.visible = (e.fade ? ctxFade(t, e.fade) : 1) > .01; }});
    } else if (e.kind === 'ring') {
      const mat = new T.MeshBasicMaterial({color: hdrCol(e.color ?? '#fff1c8', e.hdr ?? 2.5), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false});
      const m = new T.Mesh(new T.RingGeometry(.9, 1, 64).rotateX(-Math.PI / 2), mat); g.add(m);
      items.push({e, update(t) { const u = (t - (e.t0 ?? 0)) / (e.dur ?? .7); m.visible = u >= 0 && u <= 1; if (!m.visible) return; const r = (e.from ?? 0) + ((e.to ?? 9) - (e.from ?? 0)) * (1 - (1 - u) ** 3);
        m.scale.set(Math.max(.01, r), 1, Math.max(.01, r)); mat.opacity = (1 - u) ** 1.5; }});
    } else throw Error('fx3: unknown kind ' + e.kind);
  }
  return {items, practicals: fx3Practicals(list), update(t, ctx) { for (const it of items) it.update(t, ctx); }};
}
const ctxFade = (t, f) => t < f.at ? (f.from ?? 0) : t >= f.at + (f.dur ?? .5) ? (f.to ?? 1) : (f.from ?? 0) + ((f.to ?? 1) - (f.from ?? 0)) * smooth((t - f.at) / (f.dur ?? .5));
