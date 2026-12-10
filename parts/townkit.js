// parts/townkit.js — HOOK-WORLD ROOTS TOWN KIT (THE LAST FLOOR, W-TOWN). Pure maths, no three (Node-testable; the fixture engine/fixtures/lastfloor/hookworld.js
// uses it). Same rule as the fleet kit (parts/shipkit.js): a Creator Store town/village model is used UNTOUCHED (no recolour / kitbash / part removal): only a
// uniform scale (1 = native Roblox studs, so the R6 hero reads at true size), a placement and a heading. Everything else is ADDED on top (mud patch, people).
//   · measureTown(item)       → bounds (Roblox axes, studs), footprint centre + half-sizes, ground level (the area-weighted low up-facing band), baseplate flag
//   · placeTown(m, o)         → {at: [x, z], yaw, k}: the town stands at the stalk's base ON THE CAMERA SIDE, its near-stalk edge `gap` studs outside the
//                               stalk's flare radius, its long side turned to the camera (houses read in a row, small against the stalk)
//   · townClear(m, place, r)  → the smallest distance from the stalk axis to any footprint corner (≥ r means no house is inside the stalk)
import {itemTris, wq} from './shipkit.js';

export const TOWNKIT = {gap: 14, k: 1, minSize: 40, maxSize: 2400};

export function measureTown(item) {
  const {tri} = itemTris(item), n = tri.length / 9; if (!n) return {ok: false, why: 'no triangles'};
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], tri[i + k]); max[k] = Math.max(max[k], tri[i + k]); }
  // ground = the area-weighted 10 % quantile height of the up-facing triangles (a baseplate top, or the streets / floors)
  const ys = [], ws = []; let upA = 0, allA = 0;
  for (let t = 0; t < n; t++) { const o = t * 9, ux = tri[o + 3] - tri[o], uy = tri[o + 4] - tri[o + 1], uz = tri[o + 5] - tri[o + 2], vx = tri[o + 6] - tri[o], vy = tri[o + 7] - tri[o + 1], vz = tri[o + 8] - tri[o + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz), a = l / 2; allA += a;
    if (l > 0 && ny / l > .9) { ys.push((tri[o + 1] + tri[o + 4] + tri[o + 7]) / 3); ws.push(a); upA += a; } }
  const ground = ys.length ? wq(ys, ws, .1) : min[1];
  const size = [0, 1, 2].map(k => max[k] - min[k]), half = [size[0] / 2, size[2] / 2], centre = [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2];
  // a baseplate = one flat part covering ≥ 50 % of the footprint (the model's own ground; kept, untouched)
  const foot = size[0] * size[2]; let baseplate = false;
  for (const m of item.meshes ?? []) if (m.prim) { const s = m.prim.size.map((v, i) => Math.abs(v * (m.prim.scale?.[i] ?? 1))), thin = Math.min(...s); if (thin < 3 && s.filter(v => v > thin).reduce((a, b) => a * b, 1) >= .5 * foot) baseplate = true; }
  return {ok: true, min, max, size, half, centre, ground, baseplate, tris: n, parts: (item.meshes ?? []).length, upShare: +(upA / (allA || 1)).toFixed(3)};
}

// dir = unit [x, z] from the stalk axis toward the camera. The town's longer side faces the camera; its near edge sits stalkR + gap from the axis.
// HOOK-WORLD-2 (opt-in `side`, deg): the town stands BESIDE the stalk's base, not in front of it: dir is turned by `side` round +y first (±90 = beside, as seen from dir).
export function placeTown(m, {stalkR, dir, gap = TOWNKIT.gap, k = TOWNKIT.k, side = 0} = {}) {
  if (side) { const c = Math.cos(side * Math.PI / 180), s = Math.sin(side * Math.PI / 180); dir = [dir[0] * c + dir[1] * s, -dir[0] * s + dir[1] * c]; }
  const longX = m.half[0] >= m.half[1], yawFace = Math.atan2(dir[0], dir[1]);   // turn the model so its local +z points at the camera
  const yaw = longX ? yawFace : yawFace + Math.PI / 2, depthHalf = (longX ? m.half[1] : m.half[0]) * k, d = stalkR + gap + depthHalf;
  return {at: [dir[0] * d, dir[1] * d], yaw, k, d, depthHalf, widthHalf: (longX ? m.half[0] : m.half[1]) * k};
}

// the footprint (after yaw + k) as 4 world corners [x, z]; the model's footprint centre lands on `at`
export function footprint(m, place) {
  const c = Math.cos(place.yaw), s = Math.sin(place.yaw), hx = m.half[0] * place.k, hz = m.half[1] * place.k;
  return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [place.at[0] + x * c + z * s, place.at[1] - x * s + z * c]);
}

// the nearest point of the footprint rectangle to the stalk axis (0, 0): ≥ stalkR means nothing stands inside the stalk
export function townClear(m, place) {
  const c = Math.cos(place.yaw), s = Math.sin(place.yaw), px = -place.at[0], pz = -place.at[1], lx = px * c - pz * s, lz = px * s + pz * c;   // the axis in the town's local frame
  const hx = m.half[0] * place.k, hz = m.half[1] * place.k, dx = Math.max(0, Math.abs(lx) - hx), dz = Math.max(0, Math.abs(lz) - hz);
  return Math.hypot(dx, dz);
}
