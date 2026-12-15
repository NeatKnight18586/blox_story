// scripts/v2/ywa-previs-seq.js — the SCALE RULES (shotkit sequenceRules) over the picked set of review/you-win-again/hook-gates.json -> hook-seq.json (+ printed). The previs never switches a rule off (LESSONS 3).
import {readFileSync, writeFileSync} from 'node:fs';
import {loadHook, checkSequence} from './ywa-hook-lib.js';
const dir = process.argv[2] ?? 'review/you-win-again', H = loadHook(), G = JSON.parse(readFileSync(`${dir}/hook-gates.json`, 'utf8'));
const picks = H.rows.map(r => { const id = `${r.row}${G.picks[r.row]}`, t = G.tiles[id] ?? {}, v = r.variants.find(x => x.k === G.picks[r.row]); return {row: r.row, shot: r.shot, beat: v.beat ?? r.beat, chars: t.heights ?? {}, anchorH: v.anchor ? t.heights?.[{'HERO-KID': 'heroKid'}[v.anchor] ?? v.anchor] : undefined}; });
const out = checkSequence(picks); writeFileSync(`${dir}/hook-seq.json`, JSON.stringify({picks: picks.map(p => ({row: p.row, shot: p.shot, size: p.shot}) ), ...out}, null, 1)); console.log('sequenceRules', out.pass ? 'PASS' : 'FAIL'); for (const f of out.fails) console.log(' -', f); process.exit(0);
