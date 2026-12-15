// scripts/v2/sunset-location.js — writes parts/locations/sunsetPlaza.json (Sunset Game GIANT LOOK-DEV) from parts/locations/festivalPlaza.json:
// the whole plaza layout rotated about the plaza centre by PHI so its establish axis (−z: maypole → stage → hillside terraces → mountain)
// points into the low dusk sun (look4 dusk sunAz −60 → sun from (−0.87, 0, 0.5)), and TITAN's mountain set to the titanCave size
// (r 120, h 200) on that axis. World data only (episodes change the world): houses, rows, streets, props, lantern strings, terraces/hill
// direction, anchors, views. Pure `rot` / `rotDir`.   node scripts/v2/sunset-location.js
import {readFileSync, writeFileSync} from 'node:fs';
export const PHI = -120 * Math.PI / 180;   // (0, −1) → (−0.866, 0.5)
export const rot = ([x, z], a = PHI) => [+(x * Math.cos(a) - z * Math.sin(a)).toFixed(3), +(x * Math.sin(a) + z * Math.cos(a)).toFixed(3)];
export const rotDir = (d, a = PHI) => +(d - a).toFixed(4);   // terraces / hill `dir` (uphill = (−sin d, −cos d))
const r3 = p => { const [x, z] = rot([p[0], p[2]]); return [x, p[1], z]; };
if (process.argv[1]?.endsWith('sunset-location.js')) {
  const F = JSON.parse(readFileSync('parts/locations/festivalPlaza.json', 'utf8')), L = structuredClone(F);
  L.note = 'Sunset Game (GIANT LOOK-DEV, scripts/v2/sunset-location.js): festivalPlaza rotated -120° about the plaza centre so its establish axis looks into the low dusk sun; TITAN\'s mountain at the titanCave size (r 120, h 200) on that axis, the Ice Giant rises behind it, backlit. Generated: do not edit by hand.';
  L.ground = {...F.ground, at: rot(F.ground.at)};
  L.streets = F.streets.map(s => ({...s, path: s.path.map(p => rot(p))}));
  L.houses = F.houses.map(h => ({...h, at: r3(h.at), rotY: +((h.rotY ?? 0) - PHI).toFixed(4)}));
  L.rows = F.rows.map(r => ({...r, line: r.line.map(p => rot(p))}));
  L.terraces = {...F.terraces, centre: rot(F.terraces.centre), dir: rotDir(F.terraces.dir ?? 0), rows: 6, rise: 3.6};   // look-dev 2: a lower hillside town so the ridge + the Giant's hands clear the rooftops
  L.hill = {...F.hill, centre: rot(F.hill.centre), dir: rotDir(F.hill.dir ?? 0), rise: 3.6};
  L.mountain = {at: r3([0, 0, -270]), r: 120, h: 200, seed: 11};
  L.props = F.props.map(p => ({...p, at: r3(p.at), rotY: +((p.rotY ?? 0) - PHI).toFixed(4)}));
  L.lanternStrings = F.lanternStrings.map(s => ({...s, from: r3(s.from), to: r3(s.to)}));
  L.anchors = Object.fromEntries(Object.entries(F.anchors).map(([k, a]) => [k, {...a, position: r3(a.position)}]));
  L.views = Object.fromEntries(Object.entries(F.views).map(([k, v]) => [k, {...v, position: r3(v.position), target: r3(v.target)}]));
  L.skyDist = 760; delete L.fixtureCast;
  writeFileSync('parts/locations/sunsetPlaza.json', JSON.stringify(L, null, 1)); console.log('sunsetPlaza: mountain', L.mountain.at, 'terraces dir', L.terraces.dir);
}
