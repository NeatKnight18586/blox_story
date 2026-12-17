// the clay check's pure parts: the reel's PAGE function is extractable, every board setup maps to real actors, the join script parses (docs/STORYBOARD.md CLAY CHECK)
import {test} from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'; import {execFileSync} from 'node:child_process';
import {layoutSpec} from '../../engine/sealayout.js';
test('the reel PAGE function is extractable by the clay script', () => { const s = readFileSync('scripts/v2/searope-reel.js', 'utf8'), a = s.indexOf('const PAGE = async () => {'), b = s.indexOf('window.__A = Q; return rep;\n  };', a); assert.ok(a > 0 && b > a); });
test('45 setups: every cast member gets an actor; every expect id is a cast member', () => {
  const L = JSON.parse(readFileSync('stories/sea-rope/board/layout.json', 'utf8')).shots; assert.equal(L.length, 45);
  for (const s of L) { const sp = layoutSpec(s, {t0: 0, t1: 1}, () => null, {}); assert.ok(sp.cast.every(c => c.id), `setup ${s.shot} has an unassigned actor`); for (const x of s.expect ?? []) assert.ok(s.cast.some(c => c.who === x.id), `setup ${s.shot} expects ${x.id}`); } });
test('searope-clay.js and the join parse', () => { execFileSync('node', ['--check', 'scripts/v2/searope-clay.js']); execFileSync('python3', ['-c', "import ast,sys;ast.parse(open('scripts/v2/searope-clay-join.py').read())"]); });
