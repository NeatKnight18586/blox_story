// scripts/v2/fleet-prep.js — SHIP-1b (farm job `fleet`): measure + scale the 3 Roblox ships (parts/shipkit.js), pick the white-sail half of 453235568,
// lay out the fleet and run the pure gates (neighbour-distinct, ≥ 3 ropes per ship, no spokes). Reads the digested items from the Roblox cache (D6),
// writes the per-ship frame into the cache (assets/roblox/items/<id>.ship.json, never tracked) and the NUMBERS ONLY to the review (no geometry).
//   node scripts/v2/fleet-prep.js [--cache assets/roblox] [--json review/sea/ships.json]      exit 1 on a FAIL
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {SHIPKIT, measureShip, scaleFor, r6Fit, pickWhiteSail, cleanParts, shipFleet, ropesPerShip, floatCheck} from '../../parts/shipkit.js';
import {FLEET} from '../../parts/fleet.js';
import {oceanState, floatPose, hullPoint, heightAt} from '../../parts/ocean.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const CACHE = arg('--cache', 'assets/roblox'), OUT = arg('--json', 'review/sea/ships.json');
const rep = {models: [], gates: {}}, fail = [];
const FS = +(process.argv.includes('--scale') ? process.argv[process.argv.indexOf('--scale') + 1] : 1.3);   // SHIP-2: all ships uniformly 1.3x (the fixture undoes it with ?old)
const s2 = x => +(+x).toFixed(2);
for (const S of SHIPKIT.models) {
  const f = join(CACHE, 'items', `${S.id}.json`);
  if (!existsSync(f)) { rep.models.push({id: S.id, key: S.key, ok: false, why: 'not in the cache (fetch: roblox-fetch.js --ships)'}); fail.push(`${S.id} missing`); continue; }
  const item = JSON.parse(readFileSync(f, 'utf8')); if (!item.ok) { rep.models.push({id: S.id, key: S.key, ok: false, why: item.why}); fail.push(`${S.id} not ok`); continue; }
  const pick = S.pick === 'whiteSail' ? pickWhiteSail(item) : null, C = cleanParts(item, pick ? pick.keep : null, {wholeBase: true}), keep = C.keep;   // round 2: no water plate, no floaters
  // SHIP-1c: a flat slab INSIDE the hull is a deck: rendered (keep), left out of the measurement only (same scale + frame as round 2)
  const mkeep = keep.filter(i => !C.inner.includes(i)), whole = measureShip(item), m = measureShip(item, mkeep), k = scaleFor(m, undefined, FS);
  const row = {id: S.id, key: S.key, name: S.name, role: S.role ?? null, itemName: item.name, parts: item.meshes.length, keptParts: keep ? keep.length : item.meshes.length, unionBoxes: item.unionBoxes ?? 0,
    tris: m.tris, prims: item.meshes.filter(x => x.prim).length, textured: item.meshes.filter(x => x.tex).length,
    before: {overallL: m.overall.L, overallB: m.overall.B, H: m.overall.H, deck: m.deck, deckB: m.deckB, r6OnDeck: r6Fit(m.deck)},
    scale: k, after: {overallL: s2(m.overall.L * k), overallB: s2(m.overall.B * k), H: s2(m.overall.H * k), deck: s2(m.deck * k), deckB: s2(m.deckB * k), freeboard: s2(m.freeboard * k), draft: s2(m.draft * k), r6OnDeck: r6Fit(m.deck * k)},
    bowBy: m.bowBy, heading: m.heading, removed: {base: C.base, floaters: C.floaters, floaterNames: C.floaterNames}, keptDeckSlabs: C.innerNames, ...(pick ? {split: {why: pick.why, axis: pick.split.axis, gap: pick.split.gap, clusters: pick.split.clusters.map(c => ({parts: c.meshes.length, area: c.area, sailLum: c.sailLum, parents: c.parents}))}, wholeModel: {overallL: whole.overall.L, overallB: whole.overall.B}} : {}), ok: true};
  if (row.after.deck < SHIPKIT.deckMin - .01) fail.push(`${S.id} deck ${row.after.deck} < ${SHIPKIT.deckMin}`);
  if (pick && pick.split.clusters.length < 2) fail.push(`${S.id}: one cluster, the Black Pearl half could not be separated`);
  writeFileSync(join(CACHE, 'items', `${S.id}.ship.json`), JSON.stringify({id: S.id, keep, m, k, fs: FS}));
  rep.models.push(row);
  console.log(`${S.key} ${S.id}: deck ${m.deck} → ${row.after.deck} studs (×${k}), overall ${m.overall.L} × ${m.overall.B} × ${m.overall.H} → ${row.after.overallL} × ${row.after.overallB} × ${row.after.H}, R6 on deck ${row.before.r6OnDeck} → ${row.after.r6OnDeck}${pick ? `, split ${pick.why}` : ''}, removed ${C.base.length} base (${C.base.map(b => b.name + ' ' + b.size.join('x')).join(', ')}) + ${C.floaters} floaters`);
}
const ok = rep.models.filter(x => x.ok);
if (ok.length === SHIPKIT.models.length) {
  // the fleet from the SCALED deck sizes (hull length = deck length + the overhang share of a typical hull; beam = the deck beam)
  const dims = ok.map(r => ({L: r.after.overallL, B: r.after.deckB}));   // round 2: beam to beam = the HULL beam (yards overhang above the neighbours' decks)
  const F = shipFleet(FLEET.spiralPetal, dims), per = ropesPerShip(F.ships.length, F.ropes);   // SHIP-1c: the petal town (exact spiral geometry)
  rep.fleet = {n: F.ships.length, r0: F.r0, b: F.b, armSpacing: F.armSpacing, turns: F.turns, rArmEnd: F.rArmEnd, rOuter: F.rOuter, gaps: F.gaps, ropeKinds: F.ropes.reduce((a, r) => ({...a, [r.kind]: (a[r.kind] ?? 0) + 1}), {}), pitch: s2(F.pitch), lateral: s2(F.lateral ?? 0), gapRatio: F.gapRatio, overlaps: (F.overlaps ?? []).length, spacing: s2(F.spacing), ropes: F.ropes.length, ropesMin: Math.min(...per), ropesMax: Math.max(...per), spokes: F.spokes,
    models: F.models.join(''), clashes: F.clashes, perModel: [0, 1, 2].map(c => F.models.filter(m => m === c).length)};
  rep.gates.neighbourDistinct = F.clashes.length === 0 ? 'PASS' : `FAIL ${F.clashes.length}`;
  rep.gates.ropesPerShip = Math.min(...per) >= 3 ? 'PASS' : `FAIL min ${Math.min(...per)}`;
  rep.gates.noSpokes = F.spokes.radialShare < .25 ? 'PASS' : `FAIL radial ${F.spokes.radialShare}`;
  // floating: every hull of the fleet on the calm sea for 20 s (keel corners under the water, deck corners above), with the varied bob added
  const FL = floatCheck(oceanState({sea: 'calm'}), F.ships, F.models.map(m => ({L: ok[m].after.deck, B: ok[m].after.deckB, draft: ok[m].after.draft, free: ok[m].after.freeboard})), {floatPose, hullPoint, heightAt});
  rep.floating = FL; rep.gates.floating = FL.bad === 0 ? 'PASS' : `FAIL ${FL.bad} of ${FL.checks}`;
  rep.gates.noHullOverlap = (F.overlaps ?? []).length === 0 ? 'PASS' : `FAIL ${F.overlaps.length}`;
  rep.gates.deck75 = ok.every(r => r.after.deck >= SHIPKIT.deckMin - .01) ? 'PASS' : 'FAIL';
  for (const [g, v] of Object.entries(rep.gates)) { console.log('gate', g, v); if (v !== 'PASS') fail.push(g); }
  console.log('fleet', JSON.stringify(rep.fleet));
}
rep.fail = fail; mkdirSync(dirname(OUT), {recursive: true}); writeFileSync(OUT, JSON.stringify(rep, null, 1));
if (fail.length) { console.log('FAIL', fail.join('; ')); process.exit(1); }
