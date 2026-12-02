// stories/99nights/make-sets.js — E2-A2 set / props test scenes (one frame per panel, fixed cameras). Writes stories/99nights/fixtures/*.json + panels.json.
//   node stories/99nights/make-sets.js && node scripts/v2/render.js --spec stories/99nights/fixtures/sets-night.json --out <dir> --width 540 --height 960 --aa 0
//   python3 stories/99nights/sheets.py <sets dir> <props dir> → review/99nights/sets-sheet.png + props-sheet.png
import {mkdirSync, writeFileSync} from 'node:fs';
import {SETS, TENTS, FX3, KID_SPOTS, CLIFF_Y, PROPS_AT} from './world.js';
const OUT = 'stories/99nights/fixtures/', D2R = Math.PI / 180, r2 = v => +v.toFixed(2);
mkdirSync(OUT, {recursive: true});
const [CX, CZ] = SETS.camp, [VX, VZ] = SETS.cave, [KX, KZ] = SETS.cliff, [TX, TZ] = SETS.tree, [PX, PZ] = [PROPS_AT[0], PROPS_AT[2]];
const cam = (p, t, fov) => ({position: p.map(r2), target: t.map(r2), fov});
const shot = (id, c, see = []) => ({id, frames: 1, move: 'push', size: 'wide', from: c, to: c, see});
const base = {fps: 60, format: 8, world: 'stories/99nights/world.js', rig: 'r6', faceStyle: 'v6', acting: 6, labels: false, lookV3: true, hero: undefined};
const kid = (slot, [x, , z], toward, face = 'neutral', clip = 'idle') => ({troupe: slot, style: 'v5', faceStyle: 'v6', origin: [r2(x), 0, r2(z)], yaw: r2(Math.atan2(toward[0] - x, toward[1] - z) / D2R), keys: [[0, clip]], faces: [[0, face]]});
const SLOTS = ['LEAD', 'SECOND', 'LITTLE', 'RIVAL'];
// the Deer's firelight-edge spot: radius 12 from the fire, the angle furthest from every tent
let best = {d: 0}; for (let a = 0; a < 360; a += 3) { const x = Math.sin(a * D2R) * 12.5, z = Math.cos(a * D2R) * 12.5, d = Math.min(...TENTS.map(t => Math.hypot(t.x - x, t.z - z))); if (d > best.d) best = {d, x, z, a}; }
export const DEER_SPOT = best;
// ---- NIGHT sets: one frame per panel ------------------------------------------------------------------------------------------------------------------------
const cast = {}, shots = [], panels = [], ws = {wave: []};
const panel = (label, s, wave = null) => { const f = shots.length; shots.push(s); panels.push([label, f]); const t = f / 60; ws.wave.push([t - 1.5 / 60, wave === null ? false : wave === 'lit' ? {t0: 1e6} : {t0: r2(t - wave)}]); };
const campKids = [[-3.6, 1.6], [3.8, 1.2], [-1.2, 4.4], [1.8, -3.9]];
campKids.forEach(([x, z], i) => { cast['k' + i] = kid(SLOTS[i], [x, 0, z], [0, 0], ['smile', 'terrified', 'shock', 'neutral'][i]); });
const dx = r2(best.x), dz = r2(best.z);
cast.DEER = {creature6: 'cast/deer.json', origin: [dx, 0, dz], yaw: r2(Math.atan2(-dx, -dz) / D2R), clips: [[0, 'hunchIdle']], eyes: [[0, 'red']]};
panel('CAMP · night establish', shot('camp_est', cam([9.5, 3.4, 5], [-9, 9, -1], 70), ['DEER']));
panel('CAMP · kid height, glow behind the treeline', shot('camp_low', cam([4, 2.9, 12], [-26, 7, -150], 62)));
panel('MISSING tree · trail', shot('tree', cam([TX - 5, 2.8, 12], [TX + 2.6, 6.0, TZ], 46)));
panel('CLIFF · the glow', shot('cliff', cam([KX, CLIFF_Y + 3.2, KZ - 2], [KX + 24, CLIFF_Y - 6, KZ + 200], 64)));
panel('WAVE · all fires lit', shot('wave0', cam([KX, CLIFF_Y + 18, KZ - 6], [KX - 6, 0, KZ + 150], 74)), 'lit');
panel('WAVE · 1.2 s', shot('wave1', cam([KX, CLIFF_Y + 18, KZ - 6], [KX - 6, 0, KZ + 150], 74)), 1.2);
panel('WAVE · 3.4 s (dark)', shot('wave2', cam([KX, CLIFF_Y + 18, KZ - 6], [KX - 6, 0, KZ + 150], 74)), 3.4);
panel('CAVE · reveal (mouth)', shot('cave_mouth', cam([VX + 3, 3.2, VZ + 52], [VX, 6.5, VZ + 8], 56)));
KID_SPOTS(10).forEach((p, i) => { cast['c' + i] = kid(SLOTS[i % 4], p, [VX, VZ], ['smile', 'smile', 'neutral', 'smile', 'deadpan', 'smile', 'smirk', 'smile', 'neutral', 'smile'][i], i % 3 === 0 ? 'cheer' : 'idle'); });
panel('CAVE · chamber', shot('cave_in', cam([VX + 4, 4.2, VZ + 17], [VX, 6.5, VZ - 6], 70)));
panel('CAMP · tent fires + 9 tents (high)', shot('camp_hi', cam([-4, 16, 30], [0, 1, -4], 62)));
const nightSpec = {slug: '_99n-sets', note: '99 Nights sets sheet, night (stories/99nights/make-sets.js)', ...base, look4: 'v3ForestNight', cast, fx3: [...FX3.camp, ...FX3.tree, ...FX3.cave], end: shots.length / 60, worldState: ws, shots};
delete nightSpec.hero;
writeFileSync(OUT + 'sets-night.json', JSON.stringify({...nightSpec, shots: nightSpec.shots.map(s => ({...s}))}, null, 1));
writeFileSync(OUT + 'panels-night.json', JSON.stringify(panels));
// per-set gate specs (stability etc.): each set alone, its own world state, one page (a multi-shot spec carries the previous panel's state into the first frame)
for (const [name, idx, wv] of [['camp', [0, 1, 9], false], ['tree', [2], false], ['cliff', [3], false], ['wave', [5], {t0: -1.2}], ['cave', [7, 8], false]]) {
  const sp = {...nightSpec, slug: '_99n-' + name, shots: idx.map(i => ({...shots[i], frames: 1})), end: idx.length / 60, worldState: {wave: [[0, wv]]}, fx3: {camp: FX3.camp, tree: FX3.tree, cave: FX3.cave, cliff: [], wave: []} [name]}; // look v3 lights only the first 4 fx3 entries: each set's spec lists its own fires
  writeFileSync(OUT + 'set-' + name + '.json', JSON.stringify(sp, null, 1)); }
// ---- PROPS (day, the lineup pad) ----------------------------------------------------------------------------------------------------------------------------
{ const sh = [], pl = [], lk = (l, p, t, fov = 40) => { pl.push([l, sh.length]); sh.push(shot('p' + sh.length, cam([PX + p[0], p[1], PZ + p[2]], [PX + t[0], t[1], PZ + t[2]], fov), [])); };   // landscape 960x540
  lk('stone-ring campfire (dirt + ash), log seat, log pile, axe', [-13, 4.2, 12], [-13, .8, 0], 52); lk('9-tent set: 3 colourways, wind-blown flap (rust, centre)', [2.6, 4.2, 15], [2.6, 1.5, -2], 50);
  lk('sleeping bags', [4, 2.8, 11.5], [4, .4, 5.5], 44); lk('marshmallow sticks: plain / toasted / smoking', [15.6, 2.2, 8], [15.6, 1.3, 3], 34);
  lk('tally board: NIGHT 99 (chalk tallies)', [20, 5.4, 11], [20, 5.2, -2], 40); lk('MISSING flyer tree + flyers', [29, 5.5, 15], [29, 4.4, 0], 52); lk('lantern + hoofprints', [21.5, 3.4, 17], [22.5, .2, 8], 50);
  const propsSpec = {slug: '_99n-props', note: '99 Nights props lineup, day', ...base, look4: 'v3Day', cast: {}, end: sh.length / 60, shots: sh}; delete propsSpec.hero;
  writeFileSync(OUT + 'props-day.json', JSON.stringify(propsSpec, null, 1)); writeFileSync(OUT + 'panels-props.json', JSON.stringify(pl)); }
console.log('deer spot', {dx, dz, clearTentDist: r2(best.d)}, 'night panels', panels.length);
