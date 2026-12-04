// scripts/v2/ship-shortlist.js — SHIP-1a: rank the fetched Roblox ship models by DETAIL (not triangle count alone) and write the list the sheet renders.
// Detail score = distinct named part groups that read as hull planking / stern gallery + windows / figurehead + bowsprit / rigging / sails / masts / cannons,
// plus meshes with textures, plus a capped tri term. Reads the gitignored cache (D6); writes ids + names + counts only (review/sea/ship-candidates.json).
//   node scripts/v2/ship-shortlist.js [--cache assets/roblox] [--cc0 renders/cache/ships/cc0/cc0.json] [--n 8]
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const CACHE = arg('--cache', 'assets/roblox'), N = +arg('--n', 8), CC0 = arg('--cc0', 'renders/cache/ships/cc0/cc0.json');
const CAT = {planking: /plank|hull|deck|keel|board|wood/i, gallery: /gallery|stern|transom|window|aft|cabin|poop|rudder/i, bow: /bow|prow|figure|stem|sprit|head/i, rigging: /rope|rigging|shroud|ratline|stay|line|chain/i, sails: /sail|canvas|cloth/i, masts: /mast|yard|boom|spar|crow/i, cannons: /cannon|gun|port/i};
const ships = JSON.parse(readFileSync(`${CACHE}/ships.json`, 'utf8')).ships, rows = [];
for (const s of ships) {
  const f = `${CACHE}/items/${s.id}.json`; if (!existsSync(f)) continue; const it = JSON.parse(readFileSync(f, 'utf8')); if (!it.ok) continue;
  const names = (it.meshes ?? []).map(m => m.name ?? ''), cats = Object.fromEntries(Object.entries(CAT).map(([k, re]) => [k, names.filter(n => re.test(n)).length]));
  const texd = (it.meshes ?? []).filter(m => m.tex).length, realMesh = (it.meshes ?? []).filter(m => m.pos || m.idx).length, parts = (it.meshes ?? []).length, tris = it.tris ?? 0;
  const distinct = new Set(names).size, covered = Object.values(cats).filter(v => v > 0).length;
  const score = covered * 12 + Math.min(distinct, 60) * .5 + Math.min(texd, 20) + Math.min(realMesh, 30) * .5 + Math.min(Math.log10(tris + 10) * 4, 24) + (parts > 8 ? 4 : -10);
  rows.push({id: s.id, name: it.name ?? s.name, creator: s.creator ?? null, keyword: s.keyword, tris, parts, texParts: texd, meshParts: realMesh, unionBoxes: it.unionBoxes ?? 0, cats, score: +score.toFixed(1), source: 'roblox Creator Store (cache only, D6)'});
}
rows.sort((a, b) => b.score - a.score);
const top = rows.slice(0, N), cc0 = existsSync(CC0) ? JSON.parse(readFileSync(CC0, 'utf8')) : [];
mkdirSync('review/sea', {recursive: true}); mkdirSync('renders/cache/ships', {recursive: true});
writeFileSync('review/sea/ship-candidates.json', JSON.stringify({note: 'ids + names + counts only; no Roblox files (D6)', ranked: rows.map(({cats, ...r}) => ({...r, cats})), shortlist: top.map(r => r.id), cc0: cc0.map(({links, ...r}) => r)}, null, 1));
writeFileSync('renders/cache/ships/list.json', JSON.stringify([...top.map(r => ({...r, kind: 'roblox'})), ...cc0.filter(c => c.ok).map(c => ({id: c.id, name: c.name, kind: 'glb', file: c.file, licence: c.licence, source: c.source}))]));
console.log('discovered', ships.length, 'digested', rows.length, 'shortlist', top.map(r => `${r.id} ${r.name} [${r.score}]`).join(' | '), '| cc0', cc0.filter(c => c.ok).length + '/' + cc0.length);
