// tests/v2/ywapanel.test.js — board panel -> panel camera targets (YWA-REEL-3): head / body / giant / eyes items become head-centre targets; every one of the 45 panels converts; the spec carries panel views when BRIEF META says `camera: panel`.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boardTargets, panelViews, PX} from '../../engine/ywapanel.js';
import {SHOTS} from '../../engine/ywapresets.js';
const board = JSON.parse(readFileSync('stories/you-win-again/board/board.json', 'utf8'));
assert.equal(board.length, 45);
const b = boardTargets([['body', 'hero', .5, 1.0, .5, 'x'], ['head', 'mae', .3, .4, .5, 'x', 1, 'R'], ['giant', .7, .2, .36, 'stare'], ['eyes', 'medusa', .45]]);
assert.deepEqual(b.targets.map(t => t.id), ['hero', 'mae', 'medusa', 'medusa']);
assert.ok(Math.abs(b.targets[0].y - .55) < 1e-9 && Math.abs(b.targets[0].w - .1778) < 1e-3, 'body -> head centre y = foot - .9 h');
assert.equal(b.targets[1].look, 'R'); assert.equal(b.targets[3].w, 1.1);
assert.equal(boardTargets([['body', 'hero', .2, .97, .21, 'scared', .7]]).targets[0].id, 'heroKid');
for (const p of board) {
  const shot = {views: SHOTS[p.n].views, dur: 6}, v = panelViews(p, shot, a => a.startsWith('w:') ? 3.2 : 3 + (parseFloat(a.slice(1)) || 0));
  assert.ok(v.length >= 1 && v[0].from === 0 && v.every(x => x.panel), `panel ${p.n} views`);
  assert.ok(v.every(x => x.panel.keep || x.panel.insert || x.panel.targets.length || x.panel.objs.length), `panel ${p.n} has a target`);
  assert.ok(v.every((x, i) => i === 0 || x.from > v[i - 1].from), `panel ${p.n} views in order`);
}
assert.equal(Object.keys(PX).length, 45);
console.log('ywapanel ok: 45 panels convert');
