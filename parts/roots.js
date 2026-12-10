// parts/roots.js — HOOK-WORLD ROOTS GROUND (THE LAST FLOOR, W-TOWN mud/market feel; opt-in, used by engine/fixtures/lastfloor/hookworld.js): a muddy patch round the
// stalk's base drawn with a CC0 Poly Haven mud material (realism.json slot lastfloor_mud) on a ground decal (a disc a hair above the meadow, polygon offset, no
// depth write), its rim a soft noisy fade into the meadow (no hard circle). mudAlpha(x, z) is the same pure function the alpha map is painted from, so the grass
// knows where the mud is (meadow `exclude`). Static, seeded.
//   createMud(T, {maps, r0, r1, seed, tile}) → {mesh, alpha(x, z), report}
import {macroNoise} from './meadow.js';
export const ROOTS = {tile: 16, tint: '#b9aa95', roughness: .95, rimNoise: 120, lobes: .28};
// HOOK-WORLD-2 WET MUD (opt-in `createMud(T, {..., o: ROOTS_WET})`): the same CC0 mud, darker and wet: a dark-brown multiply + a low roughness (a wet sheen of the sky)
export const ROOTS_WET = {...ROOTS, tint: '#6f5a45', roughness: .42, normalScale: 1.3, envMapIntensity: 1.15};
// 1 inside r0 (the core), fading to 0 at r1; the rim wanders with a low-frequency noise (lobes) and a fine one (ragged edge)
export function mudAlpha(x, z, {r0, r1, seed = 3, o = ROOTS} = {}) { const r = Math.hypot(x, z), n = macroNoise(x + 731 * seed, z - 377 * seed, o.rimNoise), f = macroNoise(x * 7.3 + 91, z * 7.3 - 13, o.rimNoise);
  const k = 1 + o.lobes * (n - .5) * 2 + .06 * (f - .5), a = r0 * k, b = r1 * k; if (r <= a) return 1; if (r >= b) return 0; const t = (r - a) / (b - a); return 1 - t * t * (3 - 2 * t); }

export function createMud(T, {maps, r0, r1, seed = 3, o = ROOTS} = {}) {
  if (!maps?.albedo) throw new Error('roots: CC0 mud material missing (assets/realism.json slot lastfloor_mud)');
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S), R = r1 * (1 + o.lobes) * 1.02;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const wx = (i / (S - 1) * 2 - 1) * R, wz = (j / (S - 1) * 2 - 1) * R, a = Math.round(255 * mudAlpha(wx, wz, {r0, r1, seed, o})), p = (j * S + i) * 4; im.data.set([a, a, a, 255], p); }
  x.putImageData(im, 0, 0); const alpha = new T.CanvasTexture(c); alpha.flipY = false;
  for (const t of [maps.albedo, maps.normal, maps.rough].filter(Boolean)) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; }
  const g = new T.PlaneGeometry(2 * R, 2 * R, 1, 1).rotateX(-Math.PI / 2), uv = g.attributes.uv, P = g.attributes.position, uv2 = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) { uv2[i * 2] = (P.getX(i) + R) / (2 * R); uv2[i * 2 + 1] = (P.getZ(i) + R) / (2 * R); uv.setXY(i, P.getX(i) / o.tile, P.getZ(i) / o.tile); }
  g.setAttribute('uv1', new T.BufferAttribute(uv2, 2));
  const mat = new T.MeshStandardMaterial({map: maps.albedo, normalMap: maps.normal ?? null, roughnessMap: maps.rough ?? null, color: o.tint, roughness: o.roughness, metalness: 0, ...(o.normalScale ? {normalScale: new T.Vector2(o.normalScale, o.normalScale)} : {}), ...(o.envMapIntensity ? {envMapIntensity: o.envMapIntensity} : {}), alphaMap: alpha, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  alpha.channel = 1;   // the alpha map reads the second uv set (the whole decal), the mud maps tile on the first
  const mesh = new T.Mesh(g, mat); mesh.name = 'mud'; mesh.position.y = .04; mesh.receiveShadow = true; mesh.renderOrder = 1;
  return {mesh, alpha: (px, pz) => mudAlpha(px, pz, {r0, r1, seed, o}), report: {r0, r1, seed, tile: o.tile}};
}
