// parts/wardrobe.js — THE LAST FLOOR WARDROBE KIT (CAST 3, owner decision 2026-12-15; opt-in, nothing else changes). Our own classic R6 clothing:
// simple shirts and pants drawn on the STANDARD Roblox classic shirt / pants template (585 x 559, engine/cast5.js TEMPLATE), so they wrap the R6 body exactly
// like Roblox clothing (engine/cast5.js clothe() composites them per body part, the same path as a catalog template). Garments are DATA (GARMENTS): a garment
// + palette colours → drawing ops (rects, polygons, circles only: there is no text / glyph op, so no text, logos, symbols or prints can exist) → a pure JS
// rasterizer (soft fabric noise + soft panel-edge shading) → RGBA pixels. The browser turns the pixels into a canvas; node writes PNG swatches
// (scripts/v2/wardrobe-swatch.js) and the tests read the same pixels (tests/v2/wardrobe.test.js). One code path.
//   GARMENTS                       name → {layer: 'shirt' | 'pants', need: [colour keys], about}
//   wardrobeSpec(spec)             {top: {g, c: {...}}, bottom: {g, c: {...}}} → normalised (unknown garment / missing or bad colour = a hard error)
//   garmentOps(layer, g, c, opt)   → [{t: 'rect' | 'poly' | 'circle', ..., c: colourKey, k: shade}]  (template px; pure)
//   rasterize(ops, colours)        → {w, h, data: Uint8ClampedArray RGBA}  (pure; transparent where nothing is drawn: short sleeves show the skin)
//   layerImage(layerSpec, layer)   ops + rasterize (cached by spec)
//   regionMean(img, rect)          mean hex of the opaque pixels of a rect (the measured top = the torso front of the shirt)
//   colourRules(hex, kind)         STYLE_LOCK crowd palette rules ('top' | 'bottom' | 'any') → {ok, why: []}
//   wardrobeCanvases(spec)         (browser) → {shirt: canvas, pants: canvas, measured: {top, pants}}
import {TEMPLATE} from '../engine/cast5.js';
import {deltaE2000} from '../avatar-style/deltae.js';

export const HERO_TOP = '#EFE6D6', HERO_PANTS = '#2E3F35';   // cast/hero-beanie.json paintSpec sweater / pants (the hero stands out: D14)
// the palette the cast draws from (STYLE_LOCK crowd: light / mid tops, mid pants; no navy / near-black tops, no strong red; + the role colour families of CAST 3)
export const WARDROBE_PALETTE = Object.freeze({
  ivory: '#E6DECB', oat: '#D3C3A3', stone: '#B9AE9B', dove: '#A9AAAD', charcoal: '#5E5F66', taupe: '#8C8172', shoe: '#5A4636', sole: '#3E3128',
  sage: '#93AE8C', slate: '#7F93B0', moss: '#7F8A5C', khaki: '#A8986E', tan: '#B49572', brown: '#7B6250', umber: '#6A5444', canvas: '#C2B28E',
  seaglass: '#86ABA6', teal: '#6E9692', rose: '#D49AB4', mauve: '#B48BA6', lavender: '#B3A0CF', apricot: '#E3A878', peach: '#E8BC94', sand: '#D8B98F',
  denimgrey: '#6E7A86', plum: '#7D6676',
  mosstop: '#879360'});   // CAST 4 (owner 2026-12-15): moss green lifted just enough for the top lightness rule (moss #7F8A5C measures .43 < .45 as a top)
export const GARMENTS = Object.freeze({
  tee: {layer: 'shirt', need: ['main'], opt: ['trim'], about: 'plain tee: ribbed crew neck, short sleeves, hem stitching'},
  collared: {layer: 'shirt', need: ['main'], opt: ['button'], about: 'collared shirt: collar, button placket, chest pocket, long sleeves with cuffs'},
  cardigan: {layer: 'shirt', need: ['main', 'under'], opt: ['button'], about: 'cardigan over a top: V opening, buttons, patch pockets, ribbed hem + cuffs'},
  dress: {layer: 'shirt', need: ['main'], opt: ['trim'], about: 'work dress / top: round neck, little buttons, waist band, soft pleats, short sleeves'},
  apron: {layer: 'shirt', need: ['main', 'apron'], opt: ['strap'], about: 'apron over a shirt: bib + pocket, straps over the shoulders, waist tie, rolled sleeves'},
  overalls: {layer: 'shirt', need: ['main', 'bib'], opt: ['button'], about: 'overalls over a tee: bib + pocket, straps, strap buttons (pair with trousers in the bib colour)'},
  tunic: {layer: 'shirt', need: ['main'], opt: ['trim'], about: 'tunic: notched neck, sash, 3/4 sleeves, trimmed hem'},
  waistcoat: {layer: 'shirt', need: ['main', 'shirt'], opt: ['button'], about: 'smart waistcoat + collar: shirt with collar points, V waistcoat, buttons, welt pockets, long sleeves'},
  trousers: {layer: 'pants', need: ['main'], opt: ['shoe', 'apron'], about: 'plain trousers: waistband, front crease, side seam, shoes'},
  work: {layer: 'pants', need: ['main'], opt: ['shoe', 'patch', 'apron'], about: 'work trousers: knee patches, cargo pockets, rolled cuffs, shoes'},
  skirt: {layer: 'pants', need: ['main', 'legs'], opt: ['shoe', 'apron'], about: 'skirt-look pants: skirt to the knee with pleats + hem, leggings, shoes'}});
export const TOPS = Object.keys(GARMENTS).filter(k => GARMENTS[k].layer === 'shirt'), BOTTOMS = Object.keys(GARMENTS).filter(k => GARMENTS[k].layer === 'pants');
export const OP_TYPES = Object.freeze(['rect', 'poly', 'circle']);   // nothing else exists: no text, no images, no glyphs

// ---- colour (pure) ---------------------------------------------------------------------------------------------------------------------------------------------------------
const HEX = /^#[0-9a-f]{6}$/i;
export const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const rgbHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
export const shadeHex = (h, k) => rgbHex(hexRgb(h).map(v => v * k));
export function hsl(h) { const [r, g, b] = hexRgb(h).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let hh = 0; if (d) hh = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4); return [(hh + 360) % 360, s, l]; }
export const isRed = h => { const [hh, s, l] = hsl(h); return (hh <= 20 || hh >= 340) && s > .45 && l > .2 && l < .85; };   // the hero's beanie owns strong red
export const isBlue = h => { const [hh, s] = hsl(h); return hh >= 190 && hh <= 255 && s > .18; };
export function colourRules(h, kind = 'any') {
  const why = []; if (!HEX.test(h ?? '')) return {ok: false, why: ['not a #rrggbb colour: ' + h]};
  const [, , l] = hsl(h);
  if (isRed(h)) why.push('strong red (the hero owns red)');
  if (kind === 'top') { if (l < .45) why.push(`top too dark (lightness ${l.toFixed(2)} < .45: no navy / near-black tops)`); const d = deltaE2000(h, HERO_TOP); if (d < 15) why.push(`top too close to the hero's cream top (dE ${d.toFixed(1)} < 15)`); }
  if (kind === 'bottom') { if (l < .16) why.push(`pants near-black (lightness ${l.toFixed(2)} < .16)`); const d = deltaE2000(h, HERO_PANTS); if (d < 10) why.push(`pants too close to the hero's green pants (dE ${d.toFixed(1)} < 10)`); }
  return {ok: !why.length, why};
}

// ---- spec ------------------------------------------------------------------------------------------------------------------------------------------------------------------
export function garmentColours(g, c = {}) {
  const G = GARMENTS[g]; if (!G) throw Error(`wardrobe: unknown garment "${g}" (${Object.keys(GARMENTS).join(' | ')})`);
  const out = {};
  for (const k of G.need) { if (!HEX.test(c[k] ?? '')) throw Error(`wardrobe: ${g} needs colour "${k}" as #rrggbb (got ${c[k]})`); out[k] = c[k].toUpperCase(); }
  for (const [k, v] of Object.entries(c)) { if (G.need.includes(k)) continue; if (!G.opt.includes(k)) throw Error(`wardrobe: ${g} has no colour "${k}"`); if (!HEX.test(v ?? '')) throw Error(`wardrobe: ${g}.${k} is not #rrggbb (${v})`); out[k] = v.toUpperCase(); }
  // derived (always shades of the garment's own colours or the palette's shoe colours: nothing new enters)
  if (g === 'tee' || g === 'dress' || g === 'tunic') out.trim ??= shadeHex(out.main, .82);
  if (g === 'collared' || g === 'cardigan') out.button ??= shadeHex(out.main, .62);
  if (g === 'waistcoat') out.button ??= shadeHex(out.main, .58);
  if (g === 'apron') out.strap ??= shadeHex(out.apron, .86);
  if (g === 'overalls') out.button ??= shadeHex(out.bib, 1.35);
  if (G.layer === 'pants') { out.shoe ??= WARDROBE_PALETTE.shoe; if (g === 'work') out.patch ??= shadeHex(out.main, .86); }
  return out;
}
export function wardrobeSpec(spec) {
  if (!spec || typeof spec !== 'object') throw Error('wardrobe: spec must be {top: {g, c}, bottom: {g, c}}');
  const out = {};
  for (const [slot, layer] of [['top', 'shirt'], ['bottom', 'pants']]) { const s = spec[slot]; if (!s) throw Error(`wardrobe: no ${slot}`);
    const G = GARMENTS[s.g]; if (!G) throw Error(`wardrobe: unknown garment "${s.g}" (${Object.keys(GARMENTS).join(' | ')})`);
    if (G.layer !== layer) throw Error(`wardrobe: ${s.g} is a ${G.layer} garment, not a ${slot}`);
    out[slot] = {g: s.g, c: garmentColours(s.g, s.c)}; }
  return out;
}

// ---- drawing ops (template px; fractions of each face rect) ---------------------------------------------------------------------------------------------------------------
const LIMB_FACES = ['front', 'outer', 'back', 'inner'], TORSO_SIDES = ['front', 'back', 'right', 'left'];
export function garmentOps(layer, g, c) {
  const ops = [], T0 = TEMPLATE.torso, L = s => TEMPLATE[s];
  const at = (r, fx, fy) => [r[0] + fx * r[2], r[1] + fy * r[3]];
  const rect = (r, x0, y0, x1, y1, ck, k = 1) => ops.push({t: 'rect', x: r[0] + x0 * r[2], y: r[1] + y0 * r[3], w: (x1 - x0) * r[2], h: (y1 - y0) * r[3], c: ck, k});
  const clampF = (r, [x, y]) => [Math.min(r[0] + r[2], Math.max(r[0], x)), Math.min(r[1] + r[3], Math.max(r[1], y))];   // a polygon never leaves its face
  const poly = (r, pts, ck, k = 1) => ops.push({t: 'poly', p: pts.map(([x, y]) => clampF(r, at(r, x, y))), c: ck, k});
  const circle = (r, fx, fy, rad, ck, k = 1) => { const [x, y] = at(r, fx, fy); ops.push({t: 'circle', x, y, r: rad, c: ck, k}); };
  const hline = (r, x0, x1, fy, px, ck, k) => rect(r, x0, fy - px / r[3] / 2, x1, fy + px / r[3] / 2, ck, k);   // a thin horizontal seam, px thick
  const vline = (r, fx, y0, y1, px, ck, k) => rect(r, fx - px / r[2] / 2, y0, fx + px / r[2] / 2, y1, ck, k);
  const seg = (r, [x0, y0], [x1, y1], px, ck, k) => { const [ax, ay] = at(r, x0, y0), [bx, by] = at(r, x1, y1), dx = bx - ax, dy = by - ay, n = Math.hypot(dx, dy) || 1, ox = -dy / n * px / 2, oy = dx / n * px / 2;
    ops.push({t: 'poly', p: [[ax + ox, ay + oy], [bx + ox, by + oy], [bx - ox, by - oy], [ax - ox, ay - oy]].map(q => clampF(r, q)), c: ck, k}); };
  const band = (r, cx, cy, rx, ry, w, ck, k, n = 14) => {   // the lower half of an ellipse ring (a neck band), fractions of the face
    const o = [], i = []; for (let j = 0; j <= n; j++) { const a = Math.PI * j / n; o.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); i.push([cx + Math.cos(a) * (rx - w), cy + Math.sin(a) * Math.max(.012, ry - w * 1.6)]); }
    poly(r, [...o, ...i.reverse()], ck, k); };
  const sleeves = (y1, ck = 'main', k = 1, cuff = null) => { for (const s of ['right', 'left']) { const S = L(s); rect(S.top, 0, 0, 1, 1, ck, k);
    for (const f of LIMB_FACES) { rect(S[f], 0, 0, 1, y1, ck, k); if (cuff) rect(S[f], 0, y1 - cuff.h, 1, y1, cuff.c ?? ck, cuff.k ?? .9);
      if (cuff?.rib) for (let x = .08; x < 1; x += .14) vline(S[f], x, y1 - cuff.h, y1, 1.4, cuff.c ?? ck, (cuff.k ?? .9) * .9);
      if (cuff?.button && f === 'outer') circle(S[f], .5, y1 - cuff.h / 2, 2, cuff.button, 1);
      hline(S[f], 0, 1, Math.min(.34, y1 * .3) || .1, 1.2, ck, .93); } } };   // a soft shoulder seam line
  const torsoAll = (ck, k = 1) => { for (const f of [...TORSO_SIDES, 'top', 'bottom']) rect(T0[f], 0, 0, 1, 1, ck, k); };
  const hem = (y = .94, ck = 'main', k = .88, faces = TORSO_SIDES) => { for (const f of faces) { rect(T0[f], 0, y, 1, 1, ck, k); hline(T0[f], 0, 1, y - .02, 1.3, ck, .8); } };
  const ribHem = (y, ck, k) => { for (const f of TORSO_SIDES) { rect(T0[f], 0, y, 1, 1, ck, k); for (let x = .03; x < 1; x += f === 'front' || f === 'back' ? .05 : .1) vline(T0[f], x, y, 1, 1.4, ck, k * .88); } };
  const collar = (ck, s = 1) => { const F = T0.front;   // two collar points meeting at the centre, a darker shadow under each
    for (const m of [1, -1]) { const X = x => .5 + m * (x - .5); poly(F, [[X(.5), .02], [X(.5 - .2 * s), 0], [X(.5 - .17 * s), .19 * s], [X(.5 - .02), .1 * s]].map(([x, y]) => [x, y + .012]), ck, .74);
      poly(F, [[X(.5), .02], [X(.5 - .2 * s), 0], [X(.5 - .17 * s), .17 * s], [X(.5 - .02), .09 * s]], ck, 1.05); }
    rect(T0.back, 0, 0, 1, .07, ck, 1.05); hline(T0.back, 0, 1, .07, 1.2, ck, .78); };
  const pocket = (r, x0, y0, x1, y1, ck, k = .97) => { rect(r, x0 - .012, y0 - .012, x1 + .012, y1 + .012, ck, .8); rect(r, x0, y0, x1, y1, ck, k); hline(r, x0, x1, y0 + .035, 1.2, ck, .8); };
  if (layer === 'shirt') {
    if (g === 'tee') { torsoAll('main'); band(T0.front, .5, 0, .2, .13, .045, 'trim', 1); band(T0.back, .5, 0, .2, .05, .035, 'trim', 1); hem(); sleeves(.38, 'main', 1, {h: .05, c: 'trim', k: 1}); }
    else if (g === 'collared') { torsoAll('main'); sleeves(.86, 'main', 1, {h: .08, k: .92, button: 'button'}); rect(T0.front, .465, .06, .535, 1, 'main', .93);
      vline(T0.front, .465, .06, 1, 1.2, 'main', .8); vline(T0.front, .535, .06, 1, 1.2, 'main', .8); for (const y of [.2, .38, .56, .74, .9]) circle(T0.front, .5, y, 2.6, 'button');
      pocket(T0.front, .62, .27, .82, .45, 'main'); hline(T0.back, 0, 1, .2, 1.2, 'main', .84); hem(.95, 'main', .95); collar('main'); }
    else if (g === 'cardigan') { torsoAll('main'); const F = T0.front; poly(F, [[.36, 0], [.64, 0], [.5, .44]], 'under'); band(F, .5, 0, .14, .09, .04, 'under', .86);
      seg(F, [.362, .03], [.5, .45], 6, 'main', .9); seg(F, [.638, .03], [.5, .45], 6, 'main', .9); rect(F, .465, .44, .535, 1, 'main', .9); vline(F, .5, .44, 1, 1.2, 'main', .78);
      for (const y of [.52, .65, .78]) circle(F, .5, y, 2.8, 'button');
      pocket(F, .13, .6, .36, .8, 'main'); pocket(F, .64, .6, .87, .8, 'main'); ribHem(.9, 'main', .9); sleeves(.86, 'main', 1, {h: .1, k: .9, rib: true}); band(T0.back, .5, 0, .2, .05, .035, 'main', .9); }
    else if (g === 'dress') { torsoAll('main'); band(T0.front, .5, 0, .2, .14, .045, 'trim', 1); band(T0.back, .5, 0, .2, .05, .035, 'trim', 1);
      for (const y of [.16, .28, .4]) circle(T0.front, .5, y, 2.3, 'trim', .95); for (const f of TORSO_SIDES) { rect(T0[f], 0, .7, 1, .78, 'trim', 1); hline(T0[f], 0, 1, .7, 1.2, 'trim', .8); }
      for (const f of ['front', 'back']) for (const x of [.18, .34, .5, .66, .82]) vline(T0[f], x, .79, 1, 1.5, 'main', .9); hem(.96, 'main', .9); sleeves(.32, 'main', 1, {h: .06, c: 'trim', k: 1}); }
    else if (g === 'apron') { torsoAll('main'); collar('main', .8); sleeves(.62, 'main', 1, {h: .08, k: .9}); const F = T0.front;
      seg(F, [.26, .22], [.21, 0], 8, 'strap', 1); seg(F, [.74, .22], [.79, 0], 8, 'strap', 1); rect(F, .22, .22, .78, 1, 'apron'); hline(F, .22, .78, .245, 1.4, 'apron', .8);
      vline(F, .225, .22, 1, 1.2, 'apron', .8); vline(F, .775, .22, 1, 1.2, 'apron', .8); pocket(F, .36, .44, .64, .6, 'apron'); vline(F, .5, .44, .6, 1.2, 'apron', .8);
      for (const f of ['right', 'left']) rect(T0[f], 0, .62, 1, .68, 'strap'); const B = T0.back; rect(B, 0, .62, 1, .68, 'strap');
      seg(B, [.21, 0], [.6, .63], 7, 'strap', 1); seg(B, [.79, 0], [.4, .63], 7, 'strap', 1); poly(B, [[.5, .65], [.4, .58], [.42, .72]], 'strap', .92); poly(B, [[.5, .65], [.6, .58], [.58, .72]], 'strap', .92); circle(B, .5, .65, 3, 'strap', .85);
      rect(T0.top, .15, 0, .27, 1, 'strap'); rect(T0.top, .73, 0, .85, 1, 'strap'); hem(.95, 'main', .95, ['back', 'right', 'left']); }
    else if (g === 'overalls') { torsoAll('main'); band(T0.front, .5, 0, .2, .12, .04, 'main', .86); sleeves(.36, 'main', 1, {h: .05, k: .88}); const F = T0.front;
      seg(F, [.27, .3], [.23, 0], 9, 'bib', .95); seg(F, [.73, .3], [.77, 0], 9, 'bib', .95); rect(F, .24, .3, .76, 1, 'bib'); rect(F, 0, .78, 1, 1, 'bib'); hline(F, .24, .76, .325, 1.3, 'bib', .78);
      circle(F, .29, .34, 3.4, 'button'); circle(F, .71, .34, 3.4, 'button'); pocket(F, .38, .44, .62, .6, 'bib', .97); hline(F, 0, 1, .79, 1.2, 'bib', .8);
      for (const f of ['right', 'left']) rect(T0[f], 0, .74, 1, 1, 'bib'); const B = T0.back; rect(B, 0, .74, 1, 1, 'bib'); rect(B, .2, 0, .32, .74, 'bib', .95); rect(B, .68, 0, .8, .74, 'bib', .95);
      rect(T0.top, .17, 0, .29, 1, 'bib', .95); rect(T0.top, .71, 0, .83, 1, 'bib', .95); }
    else if (g === 'tunic') { torsoAll('main'); const F = T0.front; band(F, .5, 0, .18, .1, .04, 'trim', 1); poly(F, [[.47, .06], [.53, .06], [.5, .22]], 'trim', .9);
      for (const f of TORSO_SIDES) { rect(T0[f], 0, .66, 1, .71, 'trim', .95); rect(T0[f], 0, .9, 1, 1, 'trim', 1); hline(T0[f], 0, 1, .9, 1.2, 'trim', .8); }
      circle(F, .64, .685, 4.2, 'trim', .88); poly(F, [[.62, .7], [.66, .7], [.68, .82], [.63, .8]], 'trim', .9); band(T0.back, .5, 0, .18, .05, .035, 'trim', 1); sleeves(.6, 'main', 1, {h: .07, c: 'trim', k: 1}); }
    else if (g === 'waistcoat') { torsoAll('shirt'); sleeves(.86, 'shirt', 1, {h: .08, k: .94, button: 'shirt'}); const F = T0.front;
      rect(F, 0, 0, 1, 1, 'main'); poly(F, [[.35, 0], [.65, 0], [.5, .42]], 'shirt'); rect(F, .485, .06, .515, .42, 'shirt', .93);
      seg(F, [.35, 0], [.5, .42], 2.2, 'main', .78); seg(F, [.65, 0], [.5, .42], 2.2, 'main', .78); vline(F, .5, .42, .92, 1.6, 'main', .76);
      for (const y of [.5, .61, .72, .83]) circle(F, .5, y, 2.6, 'button'); rect(F, .15, .62, .36, .645, 'main', .74); rect(F, .64, .62, .85, .645, 'main', .74);
      poly(F, [[.4, 1], [.6, 1], [.5, .9]], 'shirt'); collar('shirt', .85);
      for (const f of ['right', 'left']) rect(T0[f], 0, 0, 1, 1, 'main'); const B = T0.back; rect(B, 0, .07, 1, 1, 'main', .86); rect(B, .34, .62, .66, .67, 'main', .72); rect(B, .48, .615, .52, .675, 'button', 1);
      rect(T0.top, .12, 0, .4, 1, 'main'); rect(T0.top, .6, 0, .88, 1, 'main'); }
    else throw Error('wardrobe: no shirt garment ' + g);
  } else if (layer === 'pants') {
    for (const f of TORSO_SIDES) { rect(T0[f], 0, .86, 1, 1, 'main', .9); hline(T0[f], 0, 1, .86, 1.2, 'main', .78); if (f === 'front' || f === 'back') for (const x of [.12, .38, .62, .88]) rect(T0[f], x - .015, .86, x + .015, 1, 'main', .8); }
    rect(T0.bottom, 0, 0, 1, 1, 'main');
    const shoes = (y0 = .88) => { for (const s of ['right', 'left']) { const S = L(s); for (const f of LIMB_FACES) { rect(S[f], 0, y0, 1, 1, 'shoe'); hline(S[f], 0, 1, .975, 2, 'shoe', .72); } rect(S.bottom, 0, 0, 1, 1, 'shoe', .72); } };
    const legs = (y1, ck, k = 1) => { for (const s of ['right', 'left']) { const S = L(s); rect(S.top, 0, 0, 1, 1, 'main'); for (const f of LIMB_FACES) rect(S[f], 0, 0, 1, y1, ck, k); } };
    if (g === 'trousers' || g === 'work') { legs(.88, 'main');
      for (const s of ['right', 'left']) { const S = L(s); vline(S.front, .5, .06, .84, 1.2, 'main', .9); vline(S.outer, .5, 0, .86, 1.2, 'main', .86); hline(S.front, 0, 1, .855, 1.3, 'main', .82); hline(S.back, 0, 1, .855, 1.3, 'main', .82);
        seg(S.front, [s === 'right' ? .05 : .95, .02], [s === 'right' ? .32 : .68, .16], 1.4, 'main', .8);
        if (g === 'work') { rect(S.front, .14, .44, .86, .6, 'patch'); for (const [a, b] of [[[.14, .44], [.86, .44]], [[.14, .6], [.86, .6]], [[.14, .44], [.14, .6]], [[.86, .44], [.86, .6]]]) seg(S.front, a, b, 1.2, 'patch', .78);
          pocket(S.outer, .14, .3, .86, .48, 'main', .95); rect(S[ 'outer'], .1, .28, .9, .32, 'main', .88); for (const f of LIMB_FACES) { rect(S[f], 0, .79, 1, .86, 'main', 1.07); hline(S[f], 0, 1, .79, 1.2, 'main', .82); } } } shoes(); }
    else if (g === 'skirt') { for (const s of ['right', 'left']) { const S = L(s); rect(S.top, 0, 0, 1, 1, 'main'); for (const f of LIMB_FACES) { rect(S[f], 0, .56, 1, .88, 'legs'); rect(S[f], 0, 0, 1, .56, 'main');
        rect(S[f], 0, .51, 1, .56, 'main', .86); for (const x of [.25, .5, .75]) vline(S[f], x, .06, .51, 1.4, 'main', .88); } } shoes(); }
    else throw Error('wardrobe: no pants garment ' + g);
    if (c.apron) for (const s of ['right', 'left']) { const S = L(s); rect(S.front, 0, 0, 1, .55, 'apron'); hline(S.front, 0, 1, .53, 1.4, 'apron', .82); }
  }
  for (const o of ops) if (!(o.c in c)) throw Error(`wardrobe: ${g} draws colour "${o.c}" it was not given`);
  return ops;
}

// ---- rasterizer (pure; deterministic) ---------------------------------------------------------------------------------------------------------------------------------------
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, s, f) => { const X = Math.floor(x / f), Y = Math.floor(y / f), u = x / f - X, v = y / f - Y, a = hash(X, Y, s), b = hash(X + 1, Y, s), c = hash(X, Y + 1, s), d = hash(X + 1, Y + 1, s), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
export const FABRIC = Object.freeze({noise: .03, weave: .012, edge: .07, edgePx: 5});
export function faceRects() {   // every face rect of the template (torso + both limbs)
  const out = []; for (const [f, r] of Object.entries(TEMPLATE.torso)) out.push(['torso.' + f, r]);
  for (const s of ['right', 'left']) for (const [f, r] of Object.entries(TEMPLATE[s])) out.push([s + '.' + f, r]); return out;
}
export function rasterize(ops, colours, {w = TEMPLATE.w, h = TEMPLATE.h, seed = 7, fabric = FABRIC} = {}) {
  const data = new Uint8ClampedArray(w * h * 4), put = (x, y, rgb) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255; };
  for (const o of ops) {
    const rgb = hexRgb(colours[o.c]).map(v => Math.max(0, Math.min(255, v * (o.k ?? 1))));
    if (o.t === 'rect') { const x0 = Math.round(o.x), y0 = Math.round(o.y), x1 = Math.round(o.x + o.w), y1 = Math.round(o.y + o.h), X1 = Math.max(x1, x0 + 1), Y1 = Math.max(y1, y0 + 1); for (let y = y0; y < Y1; y++) for (let x = x0; x < X1; x++) put(x, y, rgb); }
    else if (o.t === 'circle') { const r2 = o.r * o.r; for (let y = Math.floor(o.y - o.r); y <= Math.ceil(o.y + o.r); y++) for (let x = Math.floor(o.x - o.r); x <= Math.ceil(o.x + o.r); x++) if ((x + .5 - o.x) ** 2 + (y + .5 - o.y) ** 2 <= r2) put(x, y, rgb); }
    else if (o.t === 'poly') { const P = o.p, ys = P.map(p => p[1]); for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) { const cy = y + .5, xs = [];
        for (let i = 0; i < P.length; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length]; if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax)); }
        xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i] - .5); x <= Math.floor(xs[i + 1] - .5); x++) put(x, y, rgb); } }
    else throw Error('wardrobe: unknown op ' + o.t);
  }
  // soft fabric: low-frequency noise + a fine weave + soft darkening toward each panel edge (only where cloth is drawn)
  const rects = faceRects().map(x => x[1]);
  for (const [x0, y0, rw, rh] of rects) for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) { const i = (y * w + x) * 4; if (!data[i + 3]) continue;
    const d = Math.min(x - x0, y - y0, x0 + rw - 1 - x, y0 + rh - 1 - y), e = d < fabric.edgePx ? 1 - fabric.edge * (1 - d / fabric.edgePx) : 1;
    const n = 1 + fabric.noise * (vnoise(x, y, seed, 6) * 2 - 1) + fabric.weave * (((x + y) & 1) ? 1 : -1) * (vnoise(x, y, seed + 1, 2) > .5 ? 1 : .5);
    for (let k = 0; k < 3; k++) data[i + k] = Math.max(0, Math.min(255, data[i + k] * e * n)); }
  return {w, h, data};
}
export function regionMean(img, [x0, y0, rw, rh]) {
  let r = 0, g = 0, b = 0, n = 0; for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) { const i = (y * img.w + x) * 4; if (img.data[i + 3] < 200) continue; r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++; }
  return n ? rgbHex([r / n, g / n, b / n]) : null;
}
export function coverage(img, [x0, y0, rw, rh]) { let n = 0; for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) if (img.data[(y * img.w + x) * 4 + 3] >= 200) n++; return n / (rw * rh); }
const cache = new Map();
export function layerImage(L) { const k = JSON.stringify(L); if (!cache.has(k)) { const G = GARMENTS[L.g], c = garmentColours(L.g, L.c); cache.set(k, rasterize(garmentOps(G.layer, L.g, c), c, {seed: 7 + L.g.length})); } return cache.get(k); }
// the measured colours (the numbers the palette rules and the distinct gate use): top = the shirt's torso front, pants = the right leg front above the shoe
export function measureOutfit(spec) {
  const S = wardrobeSpec(spec), top = layerImage(S.top), pants = layerImage(S.bottom), lf = TEMPLATE.right.front;
  return {top: regionMean(top, TEMPLATE.torso.front), pants: regionMean(pants, [lf[0], lf[1], lf[2], Math.round(lf[3] * .5)]), colours: [...new Set([...Object.values(S.top.c), ...Object.values(S.bottom.c)])]};
}
// every rule an outfit must pass (pure): measured top + pants vs the palette rules, every input colour not strong red
export function outfitRules(spec) {
  const m = measureOutfit(spec), why = [];
  for (const x of colourRules(m.top, 'top').why) why.push('top ' + m.top + ': ' + x);
  for (const x of colourRules(m.pants, 'bottom').why) why.push('pants ' + m.pants + ': ' + x);
  for (const c of m.colours) if (isRed(c)) why.push('colour ' + c + ' is strong red');
  return {ok: !why.length, why, measured: m, blue: isBlue(m.top)};
}

// ---- browser ---------------------------------------------------------------------------------------------------------------------------------------------------------------
export function imageCanvas(img) { const c = document.createElement('canvas'); c.width = img.w; c.height = img.h; c.getContext('2d').putImageData(new ImageData(img.data, img.w, img.h), 0, 0); return c; }
export function wardrobeCanvases(spec) { const S = wardrobeSpec(spec); return {shirt: imageCanvas(layerImage(S.top)), pants: imageCanvas(layerImage(S.bottom)), spec: S, measured: measureOutfit(spec)}; }
