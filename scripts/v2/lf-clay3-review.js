// scripts/v2/lf-clay3-review.js — CLAY v3 review (THE LAST FLOOR): one line per setup from the clay rounds (the latest round that rendered a setup wins), the movegate
// of that round, the DP's visual verdict (stories/last-floor/board/visual3.json: must-read / faces / float-clip, from the sheets) and the intent changes (layout3-changes.json)
// -> review/last-floor/clay-v3-review.md.   node scripts/v2/lf-clay3-review.js --rounds v3,v3b[,v3c] [--runs "v3=5040…,v3b=…"] [--final v3]
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const MD = 'review/last-floor', rounds = arg('--rounds', 'v3').split(','), runs = Object.fromEntries((arg('--runs', '') || '').split(',').filter(Boolean).map(t => t.split('=')));
const VIS = JSON.parse(readFileSync('stories/last-floor/board/visual3.json', 'utf8')), CH = JSON.parse(readFileSync('stories/last-floor/board/layout3-changes.json', 'utf8'));
const layout = JSON.parse(readFileSync('stories/last-floor/board/layout3.json', 'utf8')), best = {}, mg = {};
for (const v of rounds) { const f = `${MD}/clay-${v}.json`; if (!existsSync(f)) { console.log('missing', f); continue; } const J = JSON.parse(readFileSync(f, 'utf8')), got = {};
  for (const s of J.shots) (got[s.shot] ??= []).push(s); for (const [n, cuts] of Object.entries(got)) best[n] = {ver: v, cuts};
  const t = `${MD}/clay-${v}-movegate.txt`; if (existsSync(t)) for (const l of readFileSync(t, 'utf8').split('\n')) { const m = l.match(/^(PASS|FAIL) shot (\d+):/); if (m && got[m[2]]) mg[m[2]] = {pass: m[1] === 'PASS', line: l.replace(/^(PASS|FAIL) shot \d+: /, ''), ver: v}; } }
const rows = [], fails = []; let pass = 0;
for (const S of layout.shots) { const n = S.shot, B = best[n], V = VIS[n] ?? {ok: false, note: 'not reviewed'}, M = mg[n];
  if (!B) { rows.push(`${n} | NOT RENDERED`); fails.push(n); continue; }
  const hard = B.cuts.flatMap(c => c.hard.map(h => `${c.id}: ${h}`)), why = [...hard.map(h => h.slice(0, 160)), ...(M && !M.pass ? ['movegate: ' + M.line.slice(0, 160)] : []), ...(V.ok ? [] : [V.note])];
  const ok = !why.length; if (ok) pass++; else fails.push(n);
  rows.push(`${n} | ${ok ? 'PASS' : 'FAIL: ' + why.join('; ')} | clay-${B.ver} (${B.cuts.map(c => c.id).join(' ')})${V.ok && V.note ? ' | ' + V.note : ''}${CH[n] ? ' | CHANGED: ' + CH[n] : ''}`); }
const out = [`# CLAY v3 review — THE LAST FLOOR (board v3, ${new Date().toISOString().slice(0, 10)})`, '',
  `**${pass} / ${layout.shots.length} setups PASS.** Rounds: ${rounds.map(v => `clay-${v}${runs[v] ? ` (run ${runs[v]})` : ''}`).join(', ')}; a setup's line comes from the latest round that rendered it. Sheets: ${arg('--final', rounds.at(-1)) === 'v3' ? 'clay-v3-p<k>.png' : `clay-${arg('--final', rounds.at(-1))}-p<k>.png`} (each cut first | middle | last).`,
  '', 'A setup PASSES when every cut has no hard gate (MATCH GATE v3 on first + last frames, GATE v3 marks, camera / actor in geometry, empty frame), the movegate passes for every clip it plays (the real R2c clips, farm), and the DP\'s visual check of the sheet finds its must-read column visible, no face covered by a body or a foreground object and nobody floating or clipping.',
  '', 'MATCH expects: setups unchanged since round 1 carry the engine\'s own measured boxes from round 1 (the v2e expectFix precedent: the DP checked those frames by eye; the camera / marks / acts are identical, checked by signature against layout3-r1.json); changed setups use the box model calibrated on round 1 (R6 = 4 studs wide with the arms, rendered height per actor: hero 1.12, dad 1.19, mom 1.05, crest 1.0, goldkid .92, new13 .9 of 5.25 studs; crouch renders standing).',
  '', 'Engine limits met on the way (logged per setup below as CHANGED): the acts idle renders `crouch` / base poses standing; a planned climber is on the bark from its shot\'s first frame (no stand -> climb or run -> climb inside one cut); no gesture plays on the bark; the instanced crowd cannot walk / climb / laugh (one acting extra per shot = the NEW13 actor); the giant has only the locked hug / wave poses; a Roblox head has no face on its side.',
  '', '| # | result | round (cuts) | notes / changed intent |', '|---|---|---|---|', ...rows.map(r => '| ' + r.split(' | ').concat(['', '', '']).slice(0, 4).join(' | ') + ' |'), ''];
writeFileSync(`${MD}/clay-v3-review.md`, out.join('\n')); console.log(`${pass}/${layout.shots.length} PASS; fail: ${fails.join(',') || '-'}`);
