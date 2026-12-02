// scripts/v2/shotpick-fixtures.js — captures the REGRESSION fixtures for tests/v2/shotreject.test.js: the raw R1–R4 measurements (masks, luminance, camera)
// of the picks that the owner rejected by eye (2026-12-02), from the candidate specs those picks were rendered from (stories/99nights/build/pick/spec-cands*.json, 6 types A–F per row).
//   node scripts/v2/shotpick-fixtures.js  → tests/v2/fixtures/shotpick/<name>.json.gz
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {MEASURE, itemsFor, openSpec, yawAt, subjectOf} from './shotpick.js';
import {saveFixture} from './shotreject.js';
const cfg = JSON.parse(readFileSync('stories/99nights/build/pick-rows.json', 'utf8')), base = JSON.parse(readFileSync(cfg.spec, 'utf8')), geo = JSON.parse(readFileSync('stories/99nights/build/pick/geo.json', 'utf8'));
const OLD = ['A', 'B', 'C', 'D', 'E', 'F'], old = JSON.parse(readFileSync(process.argv[2] ?? 'review/99nights/picks.json', 'utf8')).picks;
const CASES = [{name: 'row01-crane-start', row: 1, t: 'A', pose: old[1].flight[0].pose, spec: 'spec-cands.json'}, {name: 'row02-F-group', row: 2, t: 'F', spec: 'spec-cands.json'},
  {name: 'row12-insert', row: 12, t: 'E', spec: 'spec-cands-v3RobloxDawn.json'}, {name: 'row14b-insert', row: 14, t: 'E', spec: 'spec-cands.json'}];
mkdirSync('tests/v2/fixtures/shotpick', {recursive: true});
const server = await startServer(), browser = await launch();
try { for (const spec of [...new Set(CASES.map(c => c.spec))]) { const page = await openSpec(browser, server, `stories/99nights/build/pick/${spec}`);
    for (const c of CASES.filter(x => x.spec === spec)) { const r = cfg.rows.find(x => x.row === c.row), g = geo[c.row]; for (const [n, v] of Object.entries(g)) if (v?.visible) v.yaw = yawAt(base.cast, n, r.frame / 60);
      const I0 = subjectOf(r.insert, g, cfg.anchors, cfg.eyesK), S0 = subjectOf(r.subject, g, cfg.anchors, cfg.eyesK) ?? I0, P = c.pose ?? old[c.row].pose, {items, aloneKeys} = itemsFor(r, c.t, S0, I0, P, g, cfg.anchors);
      const mm = await page.evaluate(MEASURE, [r.frame + OLD.indexOf(c.t), 270, 480, 135, 240, items, aloneKeys, false]);
      const cast = Object.fromEntries(Object.keys(mm.area).filter(k => base.cast[k]).map(k => [k, {yaw: base.cast[k].yaw, marks: base.cast[k].marks.map(([t0, v]) => [t0, {yaw: v.yaw}])}]));
      writeFileSync(`tests/v2/fixtures/shotpick/${c.name}.json.gz`, saveFixture({row: {row: r.row, frame: r.frame, geo: g}, t: c.t, mm, S0, I0, P, cast}));
      console.log(c.name, Object.keys(mm.area).length, 'items'); }
    await page.close(); } } finally { await browser.close(); await server.close(); }
