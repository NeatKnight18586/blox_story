// scripts/v2/greek2-entries.js — GREEK-2: the farm cache digests (assets/roblox/store/<id>.json, items/<id>.json, greek2/rows.json) -> cast/greek2.json (ids + recipes only, D6).
// Every R6 / R15 character = ONE store6 entry built AS-IS from its own digest (the same split as scripts/v2/cast-remix.py `whole`: hat / hair / face accessories, body accessories, rest weapons,
// shirt / pants templates): no re-modelling. Non-character models (creatures, snakes, sets) = prop rows (roblox prop digest AS-IS). Hermes = the townsfolk body + the winged helmet.
// A row that did not load stays in the file with ok:false (the render step fails it by id, LESSONS 4); nothing is ever replaced.
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const CACHE = arg('cache', 'assets/roblox'), OUT = arg('out', 'cast/greek2.json'), M = JSON.parse(readFileSync('data/roblox.json', 'utf8')), G = M.greek2;
const HAIR = /hair|ponytail|braid|bun|dread|curl|mane|afro|bob\b|locks/i, FACE = /eyepatch|eye patch|patch|beard|mustache|moustache|monocle|glasses|goatee/i;
const rd = f => (existsSync(`${CACHE}/${f}`) ? JSON.parse(readFileSync(`${CACHE}/${f}`, 'utf8')) : null);
const PRESET = {tier: 'hero', body: 'v5', build: 'adult_m', scale: 1, face: 'neutral', faceStyle: 'v6', hair: null};
const HATFIT = face => ({solve: true, faces: [face], lifts: Array.from({length: 19}, (_, i) => +(i * .05).toFixed(3)), tilts: Array.from({length: 11}, (_, i) => i * 3)});
export function splitHead(d) { const hats = [], hairs = [], extras = [];
  for (const a of d.accessories ?? []) { if (!a.ok || a.part !== 'head') continue; const att = a.attachment ?? '';
    if (att === 'HairAttachment' || (HAIR.test(a.name) && !/hat|cap|helmet|hood/i.test(a.name))) hairs.push(a); else if (FACE.test(a.name) || /^Face(Front|Center)Attachment$/.test(att)) extras.push(a); else hats.push(a); }
  return {hats, hairs, extras}; }
// GREEK-3: a model whose accessory / mesh did not load is a hard FAIL naming the ids (LESSONS 4): the G38 Medusa rendered plain teal (crown + hair silently dropped) and was reported PASS
export function loadFailures(d, allow = []) { const bad = [];
  for (const a of d.accessories ?? []) if (!a.ok) bad.push(`accessory ${a.key} ${a.name ?? ''} (${a.why ?? 'did not load'})`);
  for (const w of d.weapons ?? []) if (!w.ok) bad.push(`weapon ${w.key} ${w.name ?? ''} (${w.why ?? 'did not load'})`);
  for (const l of d.loose ?? []) if (l.why) bad.push(`piece ${l.name ?? ''} (${l.why})`);
  for (const n of d.notes ?? []) if (/has no handle/.test(n)) bad.push(n);
  return bad.filter(b => !allow.some(re => re.test(b))); }   // `allow` = a documented KNOWN drop the owner has seen (named in the report), never a blanket pass
// the ONE documented known drop (Zeus's LaurelLeaves has no Handle in the model; dropped since GREEK-2, owner approved Zeus as seen)
export const KNOWN_DROPS = {2683482724: [/LaurelLeaves has no handle/]};
const he = (a, o = {}) => (a ? {id: a.key, name: a.name, ...o} : null);
export function whole(d, mid, {dropHat = false, hat = null} = {}) {
  const {hats, hairs, extras} = splitHead(d), h0 = dropHat ? null : hats[0] ?? null, c = d.clothing ?? {};
  const e = {kit: 'store6', rig: 'r6genuine', preset: {...PRESET}, body: {from: mid}, hair: he(hairs[0]), hat: hat ?? he(h0, {scale: 1, lift: 0}),
    extras: [...(dropHat ? [] : hats.slice(1)), ...hairs.slice(1), ...extras].map(a => ({id: a.key, name: a.name})),
    bodyAcc: (d.accessories ?? []).filter(a => a.ok && a.part !== 'head').map(a => ({key: a.key, part: a.part, name: a.name})),
    weapons: (d.weapons ?? []).filter(w => w.ok).map(w => ({key: w.key, kind: w.weapon, name: w.name, rest: w.rest ?? null})), hatFit: HATFIT('neutral'), source: mid};
  for (const k of ['shirt', 'pants', 'tshirt']) if (c[k]?.ok) e[k] = c[k].id;
  if (typeof d.colors?.head === 'string') e.preset.skin = d.colors.head;
  return e; }
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const rows = rd('greek2/rows.json') ?? [], byId = Object.fromEntries(rows.map(r => [r.id, r])), out = {_doc: 'GREEK-2 (scripts/v2/greek2-entries.js): ids + recipes only. ACTORS = store6 entries AS-IS, PROPS = prop-digest items AS-IS, SETS = prop-digest sets, HERMES = townsfolk body + winged helmet.', HERO: JSON.parse(readFileSync('cast/greek2-hero.json', 'utf8')).HERO, ACTORS: [], PROPS: [], SETS: [], HERMES: null, STATUE: G.statue, ROWS: rows};
  for (const m of G.models) { const r = byId[m.id] ?? {ok: false, why: 'no row (fetch did not run)'}, base = {n: m.n, id: m.id, name: m.name, role: m.role, pick: m.pick, ok: !!r.ok, why: r.why ?? null, rig: r.rig ?? null};
    if (m.role === 'set') { out.SETS.push(base); continue; }
    const d = r.ok && /^store6/.test(r.route ?? '') ? rd(`store/${m.id}.json`) : null;
    if (d?.ok && loadFailures(d, KNOWN_DROPS[m.id] ?? []).length) out.ACTORS.push({...base, ok: false, why: 'asset_loaded FAIL, did not load: ' + loadFailures(d, KNOWN_DROPS[m.id] ?? []).join('; ')});
    else if (d?.ok) out.ACTORS.push({...base, entry: whole(d, m.id), facts: {parts: r.parts, meshes: r.meshes, accessories: (d.accessories ?? []).length, weapons: (d.weapons ?? []).length, loose: (d.loose ?? []).length, extraModels: d.extraModels ?? [], notes: d.notes ?? [], dropped: d.dropped ?? {}}});
    else if (/^store6/.test(r.route ?? '')) out.ACTORS.push({...base, ok: false, why: r.why ?? 'store digest missing'});
    else out.PROPS.push(base); }
  { const body = out.ACTORS.find(a => a.id === G.hermes.body), d = body?.ok ? rd(`store/${G.hermes.body}.json`) : null;
    out.HERMES = d ? {n: 'H', id: G.hermes.hat, name: 'Hermes = ' + G.hermes.hatName + ' on ' + body.name, ok: true, body: G.hermes.body, entry: whole(d, G.hermes.body, {dropHat: true, hat: {id: G.hermes.hat, name: G.hermes.hatName, scale: 1, lift: 0}})} : {n: 'H', id: G.hermes.hat, ok: false, why: 'Hermes body ' + G.hermes.body + ' did not load'}; }
  mkdirSync(OUT.replace(/\/[^/]*$/, ''), {recursive: true}); writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log(`greek2 entries: ${out.ACTORS.length} actors, ${out.PROPS.length} props, ${out.SETS.length} sets, hermes ${out.HERMES.ok ? 'ok' : 'MISSING'}; not ok: ${[...out.ACTORS, ...out.PROPS, ...out.SETS].filter(x => !x.ok).map(x => x.id).join(', ') || 'none'}`);
}
