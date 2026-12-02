// stories/99nights/picks2episode.js — LOCKED shot picks → episode.json (99 Nights ANIMATIC, PRODUCTION §E/§F).
//   node stories/99nights/previs.js && node stories/99nights/picker.js && node stories/99nights/picks2episode.js --story 99nights
// Reads review/<slug>/picks.json (locked: row → pose) + stories/<slug>/build/pick-rows.json (rows: frames, place, look, lights, unlit) + the
// animatic episode.json (previs.js output: mood / size / cue per base shot). Every pick = a `fixed` flight stop at its row start + a slow DRIFT stop
// (a dolly toward the target, DRIFT of its distance per second) at the row end. Consecutive rows of the same base shot + place + look + unlit + hookLight
// are ONE flight (the rail connects the picks); a place / look / time change is a HARD CUT (a new shot). A pick with `cut: true` STARTS a new shot (a hard cut before it: row 40, so its arrival has no blur); the rows after it join it. The shot before the twist shot is `tension` (plan rule d). Row 1 ends on its `rhymeEnd` pose (row 40's camera).
import {readFileSync, writeFileSync} from 'node:fs';
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const slug = arg('story', '99nights'), DRIFT = +arg('drift', .04), F = 60, r3 = v => +v.toFixed(3);
const D = `stories/${slug}`, epPath = `${D}/episode.json`, ep = JSON.parse(readFileSync(epPath, 'utf8'));
if (/^SHOT PICKER picks/.test(ep.note ?? '')) throw Error('episode.json already holds the picks: run previs.js first');
const picks = JSON.parse(readFileSync(`review/${slug}/picks.json`, 'utf8')).locked, rows = JSON.parse(readFileSync(`${D}/build/pick-rows.json`, 'utf8')).rows;
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), scl = (a, k) => a.map(v => v * k), len = a => Math.hypot(...a);
const drift = (P, dt) => { const d = sub(P.target, P.position); return {...P, position: add(P.position, scl(d, DRIFT * dt)).map(r3)}; };
const baseOf = n => ep.shots.find(s => s.rows?.includes(`S${String(n).padStart(2, '0')}`));
const SC = .01, lightEntry = (id, L, t0, t1) => ({kind: 'campfire', id, at: L.at, scale: SC, seed: 1, light: {color: L.color ?? [1, .85, .65], i: r3(L.i / SC), range: r3(L.range / Math.sqrt(SC)), up: 0}, fade: L.fade ? {at: r3(t0), ...L.fade} : {at: r3(t0), from: 0, to: 1, dur: .04}, out: {at: r3(t1), dur: .04}});
const info = rows.map(r => { const p = picks[r.row]; if (!p) throw Error(`row ${r.row}: no locked pick`); const b = baseOf(r.row), look = p.pose.look ?? r.look ?? null;
  return {r, p, b, look, key: [b.id, r.place, look, !!p.unlit, !!r.hookLight].join('|')}; });
const groups = []; for (const x of info) { const g = groups.at(-1); if (g && g.key === x.key && !x.p.cut) g.items.push(x); else groups.push({key: x.key, items: [x]}); }
const shots = groups.map((g, gi) => { const first = g.items[0], at0 = first.r.f0 / F, stops = [], arrivals = g.items.map(x => r3(x.r.f0 / F - at0));
  for (const x of g.items) { const {r, p} = x, s0 = r.f0 / F - at0, s1 = r.f1 / F - at0, row = String(r.row);
    if (p.crane) {
      const k = p.rhymeEnd ? .74 : 1; for (const f of p.flight) stops.push({type: 'fixed', t: r3(Math.max(.1, f.at * k)), row, pose: f.pose});
      if (p.rhymeEnd) stops.push({type: 'fixed', t: r3(s1 - .1), row, pose: p.rhymeEnd}); continue; }
    const t0 = Math.max(.1, s0 + .12), t1 = s1 - .05; stops.push({type: 'fixed', t: r3(t0), row, pose: p.pose});
    if (t1 - t0 > .4) stops.push({type: 'fixed', t: r3(t1), row, pose: drift(p.pose, t1 - t0), drift: true}); }
  const b = first.b, last = g.items.at(-1), dur = (last.r.f1 - first.r.f0) / F;
  return {id: `P${String(first.r.row).padStart(2, '0')}${g.items.length > 1 ? '-' + String(last.r.row).padStart(2, '0') : ''}`, at: r3(at0), move: 'flight', mood: b.mood, size: b.size, loc: b.loc ?? 'n99camp', why: `rows ${g.items.map(x => x.r.row).join(', ')}: locked picks`,
    see: [...new Set(g.items.flatMap(x => x.b.see ?? []))], rows: g.items.map(x => `S${String(x.r.row).padStart(2, '0')}`), cue: [r3(at0), r3(at0 + dur)], ...(first.b.vo ? {vo: first.b.vo} : {}),
    ...(first.r.hookLight ? {hookLight: true} : {}), ...(first.p.unlit ? {unlit: true} : {}), ...(first.look ? {look: first.look} : {}), ...(gi === 0 ? {openHit: true} : {}), ...(g.items.some(x => baseOf(x.r.row).twist) ? {twist: true} : {}), arrivals, flight: {stops}}; });
for (let i = 0; i + 1 < shots.length; i++) if (shots[i].mood === 'payoff' && shots[i + 1].mood === 'payoff') shots[i].mood = 'tension';
{ const ti = shots.findIndex(x => x.twist); if (ti > 0) shots[ti - 1].mood = 'tension'; }
const lights = rows.flatMap(r => (r.lights ?? []).filter(L => Array.isArray(L.at)).map((L, k) => lightEntry(`pick_${r.row}_${k}`, L, r.f0 / F, r.f1 / F)));
ep.fx3 = [...lights, ...(ep.fx3 ?? []).filter(f => !/^pick_/.test(f.id))]; ep.shots = shots;
ep.note = `SHOT PICKER picks (stories/99nights/picks2episode.js): ${rows.length} locked rows as fixed flight stops + ${DRIFT * 100} %/s drift; ${shots.length} shots (hard cuts on place / look / time changes). Rebuild: previs.js, picker.js, picks2episode.js.`;
writeFileSync(epPath, JSON.stringify(ep, null, 1) + '\n'); console.log(JSON.stringify({shots: shots.length, rows: rows.length, lights: lights.length}));
