// scripts/v2/greek3-entries.js — GREEK-3 (You Win Again episode cast): the farm cache digests -> cast/greek3.json (ids + recipes only, D6). NO new code path: every person = ONE store6 entry (engine/store6.js, r6genuine)
// built from the SAME whole() split as GREEK-2, with hair / hat fitted on real face pixels by engine/cand5.js (hatFit solve). A tile whose item did not load stays in the file as ok:false naming the id (LESSONS 4).
//   TILES (sheet order): MED1 Medusa 1x, MED2 Medusa 2.5x, MA MB MC (Mae), OA OB (Mom), ZEUS, MINO (axe off), PET (cat size), T1..T6 (crowd).
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
import {whole, loadFailures} from './greek2-entries.js';
const CACHE = 'assets/roblox', OUT = 'cast/greek3.json';
const rd = f => (existsSync(`${CACHE}/${f}`) ? JSON.parse(readFileSync(`${CACHE}/${f}`, 'utf8')) : null);
const HATFIT = face => ({solve: true, faces: [face], lifts: Array.from({length: 19}, (_, i) => +(i * .05).toFixed(3)), tilts: Array.from({length: 11}, (_, i) => i * 3)});
const BODY = {G206: 1058144111, G245: 77566837, G247: 823024702, ZEUS: 2683482724};
const CAT = {WHITE: 126795757748952, MEDUSA: 12476783909, GOLD: 74764038491083, SILVERW: 118243975317446, PEARLW: 71044758701924, PEARL2: 85499110609748};   // run 1: G112 / G70 / G63 / G160 had no downloadable mesh
const itemOk = id => { const d = rd(`items/${id}.json`); return !!(d?.ok && d.mesh); };
const storeKey = (bodyId, re) => (rd(`store/${bodyId}.json`)?.accessories ?? []).find(a => a.ok && re.test(a.name))?.key ?? null;
const AMER = () => storeKey(BODY.G206, /Americasweetheart/i), BUSHY = () => storeKey(BODY.ZEUS, /Hair_BushyLong|Bushy/i);   // verified in GREEK-2: G206's brown hair (listed as a hat there), Zeus's white bushy hair. NOT the G247 long hair: its headband is red (the hero's beanie is the only strong red)
// one person: body = the R6 layout + dress templates of a store model; `dress` 'own' = that model's shirt/pants templates, else a SOLID tunic colour (torso + legs, arms = skin)
function person({body, skin, face = 'neutral', scale = 1, hair = null, hat = null, dress = 'own', name}) {
  const d = rd(`store/${body}.json`); if (!d?.ok) return {ok: false, why: `asset_loaded FAIL body ${body} (store digest missing)`};
  const bad = loadFailures(d); if (bad.length) return {ok: false, why: `asset_loaded FAIL ${body}: ${bad.join('; ')}`};
  const e = whole(d, body, {dropHat: true}); e.hair = null; e.hat = null; e.extras = []; e.bodyAcc = []; e.weapons = []; e.hatFit = HATFIT(face);
  e.preset = {...e.preset, skin, face, scale};
  if (dress === 'own') { if (!(e.shirt || e.pants)) return {ok: false, why: `asset_loaded FAIL ${body}: no shirt/pants templates in the digest`}; } else { delete e.shirt; delete e.pants; delete e.tshirt; e.torsoBase = dress; e.legBase = dress; }
  const miss = []; const ref = (x, role) => { if (!x) return null; const id = String(x.id ?? x); if (!itemOk(id)) miss.push(`${role} ${id}`); return {id, name: x.name ?? role}; };
  if (hair) e.hair = ref(hair, 'hair'); if (hat) { e.hat = ref(hat, 'hat'); if (e.hat) { e.hat.scale = 1; e.hat.lift = 0; } }
  if (miss.length) return {ok: false, why: 'asset_loaded FAIL not digested: ' + miss.join(', ')};
  return {ok: true, entry: e, name, hairCheck: !!e.hair}; }
const A = n => ({id: CAT[n], name: n});
function build() {
  const L = AMER(), B = BUSHY(), ah = {id: L ?? 'store Americasweetheart (G206 digest)', name: 'Americasweetheart'}, bh = {id: B ?? 'store BushyLong (Zeus digest)', name: 'BushyLong'}, T = [];
  const add = (key, n, label, r, extra = {}) => T.push({key, n, label, ...r, ...extra});
  const P = (o) => { try { return person(o); } catch (e) { return {ok: false, why: 'asset_loaded FAIL ' + e.message}; } };
  // A. MEDUSA: G2 wig as HAIR on the G206 female R6 body, sage skin, G206 dress templates, calm open-eyed face; 1x and 2.5x
  for (const [key, sc] of [['MED1', 1], ['MED2', 2.5]]) add(key, key === 'MED1' ? 1 : 2, `Medusa ${sc}x`, P({body: BODY.G206, skin: '#7FA37A', face: 'neutral', scale: sc, hair: A('MEDUSA'), name: 'Medusa'}));
  // B. MAE: teen, one clear accent (sky / teal / lilac), warm face, hair unlike the crowd's (the crowd gets no brown updo / no G73 hair)
  add('MA', 3, 'Mae M-A sky blue, brown updo', P({body: BODY.G206, skin: '#F1C7A5', face: 'happy', hair: ah, dress: '#5BB4E5', name: 'Mae'}));
  add('MB', 4, 'Mae M-B teal, white long hair', P({body: BODY.G206, skin: '#E3B9A2', face: 'happy', hair: A('WHITE'), dress: '#1FA79A', name: 'Mae'}));
  add('MC', 5, 'Mae M-C lilac, brown updo + pearl wreath', P({body: BODY.G206, skin: '#F1C7A5', face: 'happy', hair: ah, hat: A('PEARLW'), dress: '#B18CE0', name: 'Mae'}));
  // C. MOM: adult woman, calm colours
  add('OA', 6, 'Mom-A cream dress (G206 templates), white bushy hair', P({body: BODY.G206, skin: '#E3B9A2', face: 'neutral', scale: 1.05, hair: bh, name: 'Mom'}));
  add('OB', 7, 'Mom-B warm taupe tunic, brown updo', P({body: BODY.G247, skin: '#F1C7A5', face: 'neutral', scale: 1.05, hair: ah, dress: '#B7A99A', name: 'Mom'}));
  // D. ZEUS unchanged (control). The model carries one accessory with no Handle (LaurelLeaves): dropped in GREEK-2 too (owner approved Zeus as seen), the ONLY allow-listed drop, shown in the tile + report
  { const d = rd(`store/${BODY.ZEUS}.json`), bad = d?.ok ? loadFailures(d, [/LaurelLeaves has no handle/]) : ['digest missing'];
    add('ZEUS', 8, 'Zeus 2683482724 (control)', d?.ok && !bad.length ? {ok: true, entry: whole(d, BODY.ZEUS), knownDrop: 'LaurelLeaves (no Handle in the model, as in GREEK-2)'} : {ok: false, why: 'asset_loaded FAIL zeus: ' + bad.join('; ')}); }
  add('MINO', 9, 'Minotaur 303180922 (axe off)', itemOkProp(303180922), {kind: 'prop', id: 303180922, noWeapon: true});
  add('PET', 10, 'Pet snake G292 (cat size)', itemOkProp(100153507472972), {kind: 'prop', id: 100153507472972, longest: 2.3, beside: true});
  // E. CROWD: heads first (hair / wreath, no glasses), calm palette, gold only on T5 (G190)
  const C = [['T1', 'G245', '#E0A77A', 'neutral', {hair: bh}, '#A9B8A2'], ['T2', 'G206', '#C08457', 'happy', {hat: A('SILVERW')}, 'own'], ['T3', 'G247', '#FBDCC0', 'neutral', {hat: A('PEARL2')}, '#B3B58A'],
    ['T4', 'G245', '#F1C7A5', 'neutral', {hair: bh, hat: A('PEARLW')}, '#E8DFC8'], ['T5', 'G206', '#8D5A3B', 'happy', {hat: A('GOLD')}, '#A9A3B8'], ['T6', 'G247', '#E3B9A2', 'neutral', {}, '#D6C7A6']];
  C.forEach(([k, b, skin, face, o, dress], i) => add(k, 11 + i, `Townsfolk ${k}`, P({body: BODY[b], skin, face, ...o, dress, name: k})));
  return T; }
function itemOkProp(id) { const d = rd(`items/${id}.json`); return d?.ok && d.meshes?.length ? {ok: true, parts: d.meshes.length} : {ok: false, why: `asset_loaded FAIL prop ${id} not digested`}; }
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const tiles = build(), hero = JSON.parse(readFileSync('cast/greek2-hero.json', 'utf8')).HERO;
  mkdirSync('cast', {recursive: true}); writeFileSync(OUT, JSON.stringify({_doc: 'GREEK-3 (scripts/v2/greek3-entries.js): ids + recipes only.', HERO: hero, TILES: tiles}, null, 1));
  for (const t of tiles) console.log(`greek3 ${t.key} ${t.ok ? 'OK ' : 'FAIL'} ${t.label}${t.why ? ' - ' + t.why : ''}`);
  const bad = tiles.filter(t => !t.ok); console.log(`greek3 entries: ${tiles.length - bad.length}/${tiles.length} ok; not ok: ${bad.map(b => b.key).join(', ') || 'none'}`); }
