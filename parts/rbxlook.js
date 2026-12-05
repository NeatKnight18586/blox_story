// parts/rbxlook.js — SHIP-2 `rbxlook`: Roblox Studio's post stack (data/rbxlook.json) mapped onto our knobs. Pure maths, no three. Opt-in (spec `rbxlook`).
//   atmosphereFog(fog, atm)   → ocean light fog with Atmosphere density / offset / haze / color applied (aerial perspective: far things melt into the fog colour)
//   postOptions(look, sunUV)  → the createPost render options (bloom, cc = ColorCorrection, rays = SunRays)
//   lanternPool(kind, light)  → {r, a} radius (studs) and opacity of the warm pool a lantern throws on the deck / rail
//   sway(t, i)                → {sail, rope, flag, roll}: stateless life, pure in t
//   catenary(a, b, sag, f)    → the point at fraction f on a hanging rope
//   rbxMaterialClass(id)      → 'wood' | 'canvas' | 'iron' | null from the Roblox Material enum (hero ship CC0 textures)
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const toHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
export function atmosphereFog(fog, atm) {
  const k = 1 / (1 + 2.2 * atm.density), tint = Math.min(.5, .16 * atm.haze), a = hex(fog.color), b = hex(atm.color);
  return {...fog, color: toHex(a.map((v, i) => v + (b[i] - v) * tint)), near: fog.near * (1 - .6 * atm.offset) * k, far: fog.far * k};
}
export function postOptions(look, sunUV = null) {
  return {bloomScale: look.bloom.intensity / .5, threshold: look.bloom.threshold, cc: look.colorCorrection,
    rays: sunUV && look.sunRays.intensity > 0 ? {intensity: look.sunRays.intensity * (1 + .5 * look.atmosphere.glare), spread: look.sunRays.spread, sun: sunUV, threshold: 1.5} : null};
}
export const lanternPool = (kind, light) => ({r: kind === 'high' ? 6 : 3, a: (light === 'night' ? .55 : light === 'dusk' ? .3 : .12) * (kind === 'high' ? 1 : .8)});
const fr = x => x - Math.floor(x);
export function sway(t, i) { const ph = fr(Math.sin((i + 1) * 12.9898) * 43758.5453) * 6.283;
  return {sail: .5 + .5 * Math.sin(t * .9 + ph), rope: Math.sin(t * .7 + ph * 1.3), flag: t * 2.6 + ph, roll: .011 * Math.sin(t * .45 + ph) + .005 * Math.sin(t * 1.1 + ph * 2)}; }
export function catenary(a, b, sag, f) { const p = a.map((v, i) => v + (b[i] - v) * f); p[1] -= sag * 4 * f * (1 - f); return p; }
const MAT = {512: 'wood', 528: 'wood', 1312: 'canvas', 1088: 'iron', 1040: 'iron', 1056: 'iron', 1136: 'iron'};   // Roblox Enum.Material: Wood, WoodPlanks, Fabric, Metal, CorrodedMetal, DiamondPlate, Foil
export const rbxMaterialClass = id => MAT[id] ?? null;
export const HERO_SET = {wood: 'ship_wood', canvas: 'ship_canvas', iron: 'ship_iron'};
