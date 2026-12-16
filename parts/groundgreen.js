// parts/groundgreen.js — HOOK PREVIS 4 GREEN GROUND (THE LAST FLOOR row 3, owner 2026-12-11: "the plain reads olive-khaki (F 18–20 even with no haze)").
// Opt-in world data for the row-3 page only (engine/fixtures/lastfloor/hookworld.js `&ground=<look>`; rows 1–2 keep the meadow as it is: R1a untouched).
// MEASURED cause of the khaki: every ground (meadow disc, far-land fields, far horizon) multiplies the CC0 albedo map (itself a brown-green photo, mean ~.15–.25
// linear) by an olive VERTEX colour (#9aa860 / #a7a46a / #b4ad68 ...): albedo × albedo, so the ground's effective albedo is ~.03–.06 (darker than asphalt) and the
// two warm hues compound toward khaki. The correction keeps the SAME CC0 map and the one sun:
//   · `norm`: the map is divided by its own mean colour (material.color = 1 / mean, linear, per channel): the photo keeps its texture DETAIL (the variation round
//     its mean) and the land-use colour below becomes the albedo, once (no albedo²);
//   · green land-use palettes (field greens, a dark forest green, a green meadow macro), realistic grass albedos (linear G ~.15–.30), no straw / khaki stops;
//   · `scale` = a value multiplier on the palette (linear; the darker candidate).
// GROUND_LOOKS = the colour lab's candidates; the row-3 page names one in hook-shots.json pages['3'] (`&ground=green`).
//   albedoMean(T, tex) → [r, g, b] linear mean of a loaded albedo texture (pure over its pixels) · applyGroundLook(T, look, {maps, materials}) → report
//   meadowMacro(look) / horizonGreen(look, H) → the palettes for createMeadow({real: {macro}}) / createHorizon({o}) / createFarLand({H})
export const GREEN = {
  fields: ['#4f7a34', '#5f8b3b', '#6f9a45', '#7a9446'], forest: '#2e4a22',
  macro: [['#56803a', 0], ['#5f8b3d', .45], ['#6a9443', .75], ['#729546', 1]],
};
// G4 (after the colour lab, run 48681710979: G1 kept .79 of its colour under lastfloor3k2 but its own F was only 24 with the haze off: too pale and one flat
// patch): more saturated greens (higher G − R, still grass albedos) and a finer meadow macro (220 studs instead of 650) so the drop reads as varied fields
export const GREEN4 = {
  fields: ['#3f7a26', '#56902c', '#6ea436', '#47702a'], forest: '#284a1c',
  macro: [['#43802a', 0], ['#5a9630', .35], ['#6ea83a', .65], ['#4d7a2c', 1]], macroScale: 220,
};
// G4W (BOARD REEL quick fix, PREFLIGHT "WORLD DRESSING VERDICT": the Roots grass too dark): GREEN4 warmed (more yellow-green, a touch lighter); opt-in &ground=green4w
export const GREEN4W = {
  fields: ['#4f8226', '#67982c', '#80aa36', '#58762a'], forest: '#30501c',
  macro: [['#538a2a', 0], ['#6c9e30', .35], ['#82ae3a', .65], ['#5e812c', 1]], macroScale: 220,
};
export const GROUND_LOOKS = {
  green4w: {palette: GREEN4W, norm: true, scale: 1.08},
  green4: {palette: GREEN4, norm: true, scale: 1},   // G4: the row-3 pick (saturated, finer macro, the map as detail)
  green: {palette: GREEN, norm: true, scale: 1},     // G1: the green palette is the albedo (the map = detail only)
  green2: {palette: GREEN, norm: false, scale: 1},   // G2: the green palette × the CC0 map as before (palette change only)
  green3: {palette: GREEN, norm: true, scale: .6},   // G3: G1 at 60 % albedo (darker grass)
};
const lin = c => c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4), enc = c => c <= .0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - .055;
const hexScale = (hex, k) => { if (k === 1) return hex; const n = parseInt(hex.slice(1), 16), ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(255 * enc(Math.min(1, lin(v / 255) * k))));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join(''); };
export const meadowMacro = look => look.palette.macro.map(([c, k]) => [hexScale(c, look.scale ?? 1), k]);
export const meadowReal = look => ({macro: meadowMacro(look), ...(look.palette.macroScale ? {macroScale: look.palette.macroScale} : {})});
export const horizonGreen = (look, H) => ({...H, fields: look.palette.fields.map(c => hexScale(c, look.scale ?? 1)), forest: hexScale(look.palette.forest, look.scale ?? 1)});
// the linear mean colour of an albedo texture's pixels (sRGB-decoded), sampled on a 128² grid of the image
export function albedoMean(tex, doc = globalThis.document) { const im = tex?.image; if (!im || !doc) return null; const S = 128, c = doc.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0, S, S); const d = x.getImageData(0, 0, S, S).data, s = [0, 0, 0];
  for (let i = 0; i < S * S; i++) for (let k = 0; k < 3; k++) s[k] += lin(d[i * 4 + k] / 255); return s.map(v => v / (S * S)); }
// the map-normalising factor on each ground material (norm looks only); materials share the one CC0 map (cloned per kit: the same pixels)
export function applyGroundLook(T, look, {maps, materials}) { if (!look.norm) return {norm: false};
  const m = albedoMean(maps?.albedo); if (!m) return {norm: false, why: 'no albedo pixels'}; const f = m.map(v => Math.min(10, 1 / Math.max(.02, v)));
  for (const mat of materials) if (mat) { mat.color.setRGB(f[0], f[1], f[2], T.LinearSRGBColorSpace); mat.needsUpdate = true; }
  return {norm: true, mapMean: m.map(v => +v.toFixed(3)), factor: f.map(v => +v.toFixed(2))}; }
