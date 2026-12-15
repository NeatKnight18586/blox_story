// scripts/v2/segments.js — multi-location episodes by SEGMENTS (tuft 4A). A spec with `locations: [..]` is NOT one merged world:
// each location is its own page (spec.location = L, its own baked light) and renders only the frames whose shot.loc === L into the
// shared frames dir (same names, same cache). render / stability / read / bench all go through `segmentPlan`.
// A spec without `locations` has exactly one segment = the spec file itself (nothing changes for it).
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import path from 'node:path';
import {layoutShots} from '../../engine/timeline.js';

// Pure: the spec as seen by the page of location `loc`. `data` = parts/locations/<loc>.json. Everything addressed to another
// location (anchors, props, markers) is dropped: it is never on screen in this page.
export function segmentSpec(spec, loc, data = {}, {fps = spec.fps ?? 30} = {}) {
  const shots = layoutShots(spec);
  const mine = t => { const s = shots.findLast(q => t >= q.start / fps - 1e-6); return !s || (s.loc ?? spec.locations[0]) === loc; };
  const anchors = new Set(Object.keys(data.anchors ?? {}));
  const V = spec.locationVariants?.[loc];   // opt-in (SUNSET reel): a variant page = another look of the same set (own look4, same location file)
  const out = {...spec, location: V?.of ?? loc, look4: spec.locationLook4?.[loc] ?? spec.look4, look: spec.locationLook4?.[loc] ?? spec.look, skyDist: data.skyDist ?? 650, ...(data.puffBall ? {puffBall: data.puffBall} : {})};
  delete out.locations; delete out.locationLook4;
  if (spec.giantReel && (V || loc !== spec.giantReel.location)) { out.giant = {fogK: spec.giant?.fogK ?? .5, anim: 'idle', t0: 1.2, face: 'neutral', scale: .01, at: [0, -500, 0]}; delete out.giantReel; delete out.worldState; delete out.skyGlow; delete out.floorGrade; }   // the Giant lives on the winter plaza page only (interiors / spring: a 1 cm Giant far below, as the previs did)
  out.shots = spec.shots.map(sh => (sh.loc ?? spec.locations[0]) === loc ? sh : {...sh, ...(sh.beasts ? {beasts: sh.beasts.map(({to, ...b}) => b)} : {})});
  for (const k of ['props2b', 'props']) if (spec[k]) out[k] = spec[k].filter(p => !p.loc || p.loc === loc);
  // fearbell ENGINE fix (opt-in by data): a location JSON that names its own `world` (parts/locations/cityDining.json → parts/city/rooms.js) renders
  // its page from THAT world (the room), not the spec's main world; then creatures / clock events / props addressed to a room (`room` or `loc`) live
  // only on that room's page, and the main world's page drops them. Locations without `world` (or the same world) are unchanged.
  const own = data.world && data.world !== spec.world, where = o => o.room ?? o.loc ?? null;
  if (own) { out.world = data.world; delete out.cityLiving; }
  if (spec.locations.some(L => L !== loc) && ['creatures', 'clock', 'props'].some(k => spec[k]?.some(where)))
    for (const k of ['creatures', 'clock', 'props']) if (spec[k]) out[k] = spec[k].filter(o => own ? where(o) === loc : !where(o) || where(o) === loc);
  if (spec.story6) {
    const s6 = {...spec.story6}, keep = q => mine(q.t) && (!q.anchor || anchors.has(q.anchor));
    for (const k of ['hand', 'tumbles', 'splashes']) if (s6[k]) s6[k] = s6[k].filter(keep);
    if (s6.crowd) s6.crowd = {...s6.crowd, steps: s6.crowd.steps.filter(keep), startAt: s6.crowd.startAt && anchors.has(s6.crowd.startAt) ? s6.crowd.startAt : null};
    out.story6 = s6;
  }
  return out;
}

// Node side: [{loc, specPath, shotIds: Set | null}]. null shotIds = every shot (the spec has no `locations`).
export function segmentPlan(specPath, {root = '.'} = {}) {
  const spec = JSON.parse(readFileSync(specPath, 'utf8'));
  if (!spec.locations?.length) return {spec, segments: [{loc: null, specPath, shotIds: null}]};
  const dir = path.join(path.dirname(specPath), 'build', 'segments'); mkdirSync(dir, {recursive: true});
  const segments = spec.locations.map(loc => {
    const f = `${root}/parts/locations/${spec.locationVariants?.[loc]?.of ?? loc}.json`, data = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
    const p = path.join(dir, `${path.basename(specPath, '.json')}.${loc}.json`);
    writeFileSync(p, JSON.stringify(segmentSpec(spec, loc, data), null, 1) + '\n');
    return {loc, specPath: p, shotIds: new Set(spec.shots.filter(s => (s.loc ?? spec.locations[0]) === loc).map(s => s.id))};
  }).filter(s => s.shotIds.size);
  return {spec, segments};
}
