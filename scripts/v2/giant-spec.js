// scripts/v2/giant-spec.js — F3 THE GIANT: the six silhouette candidates as data + their episode fixtures (festivalPlaza, dusk).
// Each candidate = a scaled classic R6 actor (Actor v5, scale 8 ≈ 40 studs) + accessories from avatar-style/giant.js + one custom v6 face
// (the single glowing eye is the giEye accessory; the face decal carries the mouth + brows). `fit` = optional rigid whole-body
// transforms applied by the sheet driver (lean = pitch about the feet, sx/sz = width squeeze, head = head-pivot scale): no pivot is moved.
export const SCALE = 8;
const G = {frost: '#eef5fb', skin: '#c3d1dd', coat: '#5d7188', coatEdge: '#4a5c70', legs: '#3f4f64', shoes: '#2c3746'};
const body = (o = {}) => ({torso: {main: o.coat ?? G.coat, edge: G.coatEdge, edgeW: .05, collarH: .1}, arms: {upper: o.coat ?? G.coat, lower: G.skin, sleeve: 'wrist'}, legs: {main: G.legs, shoes: G.shoes}});
export const CANDIDATES = [
  {n: 1, name: 'frost beard + hooded cloak', acc: [{name: 'giHood', depth: 2.2, tall: .5}, {name: 'giBeard', tip: -1.55, w: .95}, {name: 'giCloak', len: 4.1, flare: 3}, 'giPatch', {name: 'giEye'}], face: {brows: 'worried', mouth: 'frown'}, fit: {lean: 6}},
  {n: 2, name: 'icicle crown + fur mantle', acc: [{name: 'giHair', style: 'wisp'}, {name: 'giCrown', n: 9, h: 1.5}, {name: 'giBeard', tip: -.95, w: .8, cut: 1}, {name: 'giMantle'}, {name: 'giScarf', turns: 0, tail: 1}, {name: 'giEye'}], face: {brows: 'worried', mouth: 'frown'}, fit: {lean: 8}},
  {n: 3, name: 'hunched, trailing snow cape', acc: [{name: 'giHair', style: 'sides'}, {name: 'giBeard', tip: -1.2, w: .7}, {name: 'giCloak', len: 4.2, trail: 3, snow: 1, capelet: false}, {name: 'giHump', k: 1}, 'giPatch', {name: 'giEye'}], face: {brows: 'worried', mouth: 'frown'}, fit: {lean: 15, head: .8}, yaw: 38},
  {n: 4, name: 'tall thin, scarf, twin braids', acc: [{name: 'giHair', style: 'wisp'}, {name: 'giBeard', tip: -2.1, braids: 2}, {name: 'giScarf', turns: 3, tail: 1, flag: 1}, {name: 'giCloak', len: 4, color: '#566b82'}, {name: 'giEye', y: .78, r: .26}], face: {brows: 'worried', mouth: 'frown'}, fit: {sx: .74, sz: .8, sy: 1.14, lean: 3}, yaw: 12},
  {n: 5, name: 'broad square, ice pauldrons', torsoShape: 'broad', acc: [{name: 'giHair', style: 'wild'}, {name: 'giBeard', tip: -.7, w: 1.15, cut: 1}, {name: 'giPauldrons', n: 4}, {name: 'giScarf', turns: 0, tail: 1}, {name: 'giEye'}], face: {brows: 'worried', mouth: 'frown'}, fit: {sx: 1.12, lean: 4}},
  {n: 6, name: 'layered snow sheets, tall hood', coat: '#9fb4c8', acc: [{name: 'giHood', tall: 1, depth: 2, color: '#9fb4c8'}, {name: 'giSheets', n: 5}, {name: 'giScarf', turns: 0, tail: 1}, {name: 'giEye'}], face: {brows: 'none', mouth: 'frown'}, fit: {lean: 4}},
];
const KID = {style: 'v5', troupe: 'LITTLE', at: 'street', yaw: 0, keys: [[0, 'idle']]};
export const GIANT_AT = [12, 0, -22], KID_AT = [5, 0, -12];
export function castOf(cand) {
  return {
    giant: {style: 'v5', tier: 'hero', keepScale: true, scale: SCALE, skin: G.skin, regions: body({coat: cand.coat}), accessories: cand.acc.map(a => typeof a === 'string' ? a : {...a, lean: cand.fit?.lean ?? 0}), faceStyle: 'v6', face: {brows: 'none', eyes: 'none', mouth: 'frown', extras: [], ...cand.face},
      ...(cand.torsoShape ? {torsoShape: cand.torsoShape} : {}), age: 40, noTag: true, at: 'street', offset: [GIANT_AT[0], 0, GIANT_AT[2] - 6], yaw: cand.yaw ?? 0, keys: [[0, 'idle']]},
    kid: {...KID, offset: [KID_AT[0], 0, KID_AT[2] - 6]},
  };
}
export const CAM = {position: [8, 10, 72], target: [12, 16, -22], fov: 52};
export function fixtureOf(cand, cam = CAM) {
  return {note: `F3 Giant candidate ${cand.n}: ${cand.name}`, slug: 'village', fps: 24, format: 6, acting: 6, rig: 'r6', twos: false, faceLife: false, labels: false,
    world: 'parts/village/world.js', cues: 'engine/fixtures/acting6/cues.json', post: 'cine', camera: 'cine', grade: 'clear', location: 'festivalPlaza', look4: 'dusk', look: 'dawn', skyDist: 680,
    cast: castOf(cand), shots: [{id: 'giant-' + cand.n, frames: 24, duration: 1, size: 'ews', mood: 'awe', move: 'static-drift', angle: 'low', from: cam, to: cam}]};
}
