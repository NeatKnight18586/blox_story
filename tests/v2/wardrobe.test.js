// npm run v2:test — CAST 3 wardrobe kit (parts/wardrobe.js): template layout, garments as data, no text / prints, palette rules. Pure (no DOM).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TEMPLATE, templateRects} from '../../engine/cast5.js';
import {assetNeeds} from '../../engine/cast5.js';
import {GARMENTS, TOPS, BOTTOMS, OP_TYPES, WARDROBE_PALETTE as P, HERO_TOP, garmentOps, garmentColours, wardrobeSpec, rasterize, layerImage, regionMean, coverage, faceRects,
  colourRules, isRed, isBlue, outfitRules, measureOutfit, hsl} from '../../parts/wardrobe.js';
import {deltaE2000} from '../../avatar-style/deltae.js';
import {DEMO} from '../../scripts/v2/wardrobe-swatch.js';

const inRect = ([x, y], [rx, ry, rw, rh], e = .51) => x >= rx - e && x <= rx + rw + e && y >= ry - e && y <= ry + rh + e;
const opPoints = o => o.t === 'rect' ? [[o.x, o.y], [o.x + o.w, o.y + o.h]] : o.t === 'circle' ? [[o.x - o.r, o.y - o.r], [o.x + o.r, o.y + o.r]] : o.p;
const FACES = faceRects();
const allOps = () => Object.keys(GARMENTS).map(g => [g, garmentOps(GARMENTS[g].layer, g, garmentColours(g, DEMO[g]))]);

test('the kit: 8 tops on the shirt template, 3 bottoms on the pants template (the garments the owner listed)', () => {
  assert.deepEqual(TOPS, ['tee', 'collared', 'cardigan', 'dress', 'apron', 'overalls', 'tunic', 'waistcoat']);
  assert.deepEqual(BOTTOMS, ['trousers', 'work', 'skirt']);
  for (const [g, G] of Object.entries(GARMENTS)) { assert.ok(G.need.includes('main'), g); assert.ok(G.about.length > 10, g); }
});
test('template UV layout: every op lies inside ONE face rect of the standard 585 x 559 R6 template (nothing in the gutters, nothing off the image)', () => {
  for (const [g, ops] of allOps()) for (const o of ops) {
    const pts = opPoints(o), hit = FACES.filter(([, r]) => pts.every(p => inRect(p, r)));
    assert.ok(hit.length >= 1, `${g}: op ${JSON.stringify(o).slice(0, 120)} spans faces or leaves the template`); }
});
test('the rasterized pixels sit only on template faces; shirts cover the whole torso, pants the whole legs (they wrap the R6 body like Roblox clothing)', () => {
  for (const g of Object.keys(GARMENTS)) { const img = layerImage({g, c: DEMO[g]});
    assert.equal(img.w, TEMPLATE.w); assert.equal(img.h, TEMPLATE.h);
    let inside = 0, total = 0; for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { if (img.data[(y * img.w + x) * 4 + 3] < 1) continue; total++; if (FACES.some(([, r]) => inRect([x + .5, y + .5], r, 0))) inside++; }
    assert.equal(inside, total, g + ': opaque pixels outside the faces');
    if (GARMENTS[g].layer === 'shirt') for (const f of ['front', 'back', 'right', 'left', 'top']) assert.ok(coverage(img, TEMPLATE.torso[f]) > .999, `${g} torso ${f} covered`);
    else for (const s of ['right', 'left']) for (const f of ['front', 'outer', 'back', 'inner', 'top']) assert.ok(coverage(img, TEMPLATE[s][f]) > .999, `${g} ${s} leg ${f} covered`); }
});
test('sleeves: short (tee, dress, overalls) leave the forearm transparent = skin; long (collared, cardigan, waistcoat) stop at the wrist (the hand stays skin)', () => {
  const low = (g, s = 'right') => { const r = TEMPLATE[s].front; return coverage(layerImage({g, c: DEMO[g]}), [r[0], r[1] + Math.round(r[3] * .9), r[2], Math.round(r[3] * .1)]); };
  const mid = (g, s = 'right') => { const r = TEMPLATE[s].front; return coverage(layerImage({g, c: DEMO[g]}), [r[0], r[1] + Math.round(r[3] * .5), r[2], Math.round(r[3] * .2)]); };
  for (const g of ['tee', 'dress', 'overalls']) { assert.equal(mid(g), 0, g + ' forearm'); assert.equal(low(g), 0, g + ' hand'); }
  for (const g of ['collared', 'cardigan', 'waistcoat']) { assert.ok(mid(g) > .999, g + ' long sleeve'); assert.equal(low(g), 0, g + ' hand'); assert.equal(low(g, 'left'), 0, g + ' left hand'); }
});
test('left and right limbs follow the template sides (templateRects): the same garment draws both arms / legs', () => {
  for (const g of ['tee', 'trousers']) { const img = layerImage({g, c: DEMO[g]}); for (const f of ['front', 'top']) assert.equal(coverage(img, TEMPLATE.right[f]), coverage(img, TEMPLATE.left[f]), g + ' ' + f); }
  const r = templateRects('arm', 'right'), l = templateRects('arm', 'left'); assert.deepEqual(r.front, TEMPLATE.right.front); assert.deepEqual(l.front, TEMPLATE.left.front);
});
test('NO text, logos, symbols or prints: the only ops are rects, polygons and circles, every colour is one of the garment\'s own (shaded .58-1.35)', () => {
  for (const [g, ops] of allOps()) { const c = garmentColours(g, DEMO[g]);
    for (const o of ops) { assert.ok(OP_TYPES.includes(o.t), g + ' op ' + o.t); assert.ok(o.c in c, g + ' colour ' + o.c); assert.ok(o.k >= .58 && o.k <= 1.35, g + ' shade ' + o.k); }
    // derived colours are shades of the given ones or the palette's shoe colour
    for (const [k, v] of Object.entries(c)) if (!(k in DEMO[g])) assert.ok(k === 'shoe' ? v === P.shoe : true, g + '.' + k); }
  assert.ok(!/fillText|strokeText|font|drawImage|\bsvg\b|emoji/i.test(readFileSync(new URL('../../parts/wardrobe.js', import.meta.url), 'utf8').split('// ---- browser')[0]), 'no text drawing in the kit');
  // a plain garment is mostly one colour: the dominant colour (+-8 %) covers >= 60 % of the torso front (no all-over print)
  for (const g of TOPS) { const img = layerImage({g, c: DEMO[g]}), [x0, y0, w, h] = TEMPLATE.torso.front, m = regionMean(img, TEMPLATE.torso.front); let near = 0;
    const want = garmentColours(g, DEMO[g])[g === 'apron' ? 'apron' : g === 'overalls' ? 'bib' : 'main'], [R, G, B] = [1, 3, 5].map(i => parseInt(want.slice(i, i + 2), 16));
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * img.w + x) * 4; if (Math.abs(img.data[i] - R) + Math.abs(img.data[i + 1] - G) + Math.abs(img.data[i + 2] - B) < 3 * 255 * .08) near++; }
    assert.ok(near / (w * h) >= (g === 'overalls' || g === 'apron' || g === 'waistcoat' ? .4 : .6), `${g} front ${m}: plain share ${(near / (w * h)).toFixed(2)}`); }
});
test('fabric: soft noise + panel-edge shading, deterministic, never more than +-12 % off the flat colour', () => {
  const ops = [{t: 'rect', x: 231, y: 74, w: 128, h: 128, c: 'main', k: 1}], c = {main: '#808080'}, a = rasterize(ops, c), b = rasterize(ops, c);
  assert.deepEqual(a.data, b.data, 'deterministic'); let mn = 255, mx = 0; for (let y = 74; y < 202; y++) for (let x = 231; x < 359; x++) { const v = a.data[(y * a.w + x) * 4]; mn = Math.min(mn, v); mx = Math.max(mx, v); }
  assert.ok(mx > mn + 3, 'not flat'); assert.ok(mn >= 128 * .88 - 1 && mx <= 128 * 1.12 + 1, `within +-12 %: ${mn}..${mx}`);
  assert.equal(regionMean(a, [231, 74, 128, 128]).length, 7);
});
test('spec: an unknown garment, a top in the bottom slot, a missing or bad colour, an unknown colour key = a hard error (never a default outfit)', () => {
  const ok = {top: {g: 'tee', c: {main: P.apricot}}, bottom: {g: 'trousers', c: {main: P.brown}}};
  assert.equal(wardrobeSpec(ok).bottom.c.shoe, P.shoe);
  assert.throws(() => wardrobeSpec({...ok, top: {g: 'tuxedo', c: {main: P.oat}}}), /unknown garment/);
  assert.throws(() => wardrobeSpec({...ok, bottom: {g: 'tee', c: {main: P.oat}}}), /shirt garment, not a bottom/);
  assert.throws(() => wardrobeSpec({...ok, top: {g: 'cardigan', c: {main: P.oat}}}), /needs colour "under"/);
  assert.throws(() => wardrobeSpec({...ok, top: {g: 'tee', c: {main: 'red'}}}), /needs colour "main"/);
  assert.throws(() => wardrobeSpec({...ok, top: {g: 'tee', c: {main: P.oat, logo: '#000000'}}}), /no colour "logo"/);
  assert.throws(() => wardrobeSpec({top: ok.top}), /no bottom/);
  assert.deepEqual(assetNeeds({wardrobe: ok, shirt: 123, pants: 456, hair: {id: 9}}), [{id: '9', role: 'hair'}], 'a wardrobe outfit needs no Roblox clothing ids');
});
test('palette rules (STYLE_LOCK crowd): no strong red, tops light / mid (no navy, no near-black), not near the hero\'s cream top; pants not near-black, not his green', () => {
  assert.ok(isRed('#D42A2A') && isRed('#F5585A') && !isRed(P.rose) && !isRed(P.apricot) && !isRed(P.mauve));
  assert.ok(!colourRules('#1F2A44', 'top').ok, 'navy'); assert.ok(!colourRules('#222222', 'top').ok, 'near-black'); assert.ok(!colourRules(HERO_TOP, 'top').ok, 'the hero\'s cream');
  assert.ok(!colourRules('#F2EDE2', 'top').ok, 'near-white like the hero'); assert.ok(!colourRules('#C0392B', 'top').ok, 'red');
  assert.ok(colourRules(P.sage, 'top').ok && colourRules(P.slate, 'top').ok && colourRules(P.dove, 'top').ok);
  assert.ok(!colourRules('#111111', 'bottom').ok && !colourRules('#2E3F35', 'bottom').ok && colourRules(P.charcoal, 'bottom').ok);
  for (const [k, v] of Object.entries(P)) assert.ok(!isRed(v), 'palette ' + k + ' is not red');
  assert.ok(isBlue(P.slate) && !isBlue(P.sage) && !isBlue(P.seaglass) && !isBlue(P.lavender));
});
test('every demo outfit (the swatch strip) passes the palette rules', () => {
  for (const g of TOPS) { const r = outfitRules({top: {g, c: DEMO[g]}, bottom: {g: 'trousers', c: DEMO.trousers}}); assert.ok(r.ok, g + ': ' + r.why.join('; ')); }
});
// ---- the cast file (cast/lastfloor.json, CAST 3): every look is a wardrobe outfit that passes the rules; the roles stay apart --------------------------------------------------
const CAST = JSON.parse(readFileSync(new URL('../../cast/lastfloor.json', import.meta.url), 'utf8'));
const looks = () => Object.entries(CAST.roles).flatMap(([role, R]) => Object.entries(R.variants).map(([v, e]) => [role, v, e]));
test('cast: 5 roles x 3 wardrobe looks, each passing the palette rules; Crest + the Gold kid GOLD, Mom / Dad / the 13-year-old look a with the ROOTS option', () => {
  assert.deepEqual(Object.keys(CAST.roles).sort(), ['CREST', 'DAD', 'GOLDKID', 'MOM', 'NEW13']);
  for (const [role, v, e] of looks()) { assert.ok(e.wardrobe, role + v + ' wardrobe'); assert.equal(e.shirt, undefined); assert.equal(e.pants, undefined);
    const r = outfitRules(e.wardrobe); assert.ok(r.ok, `${role} ${v}: ${r.why.join('; ')}`);
    if (role === 'CREST' || role === 'GOLDKID') assert.equal(e.scarf, 'GOLD', role + v); else assert.equal(e.scarf, undefined, role + v);
    if (['MOM', 'DAD', 'NEW13'].includes(role)) assert.equal(e.scarfOption ?? null, v === 'a' ? 'ROOTS' : null, role + v); }
  const blue = looks().filter(([, , e]) => isBlue(measureOutfit(e.wardrobe).top)); assert.ok(blue.length / looks().length <= .1, 'blue-family tops <= 10 %: ' + blue.map(x => x[0] + x[1]));
});
test('cast: Crest always wears the owner\'s top hat 116538314513981 + long blond hair 376526888 + GOLD, no red, a smart waistcoat + collar the gold stands out on', () => {
  for (const [v, e] of Object.entries(CAST.roles.CREST.variants)) { assert.equal(String(e.hat?.id), '116538314513981', v); assert.equal(String(e.hair?.id), '376526888', v);
    assert.equal(e.wardrobe.top.g, 'waistcoat', v); const top = measureOutfit(e.wardrobe).top; assert.ok(deltaE2000(top, '#D69E1A') >= 25, `${v}: the GOLD scarf stands out (dE ${deltaE2000(top, '#D69E1A').toFixed(1)})`); }
});
test('cast: roles never share a hair item, and no two looks of different roles share a colour family (top hue family) + silhouette (top garment + hat)', () => {
  const hair = new Map(); for (const [role, v, e] of looks()) if (e.hair?.id != null) { const k = String(e.hair.id), o = hair.get(k); assert.ok(!o || o === role, `hair ${k} on ${o} and ${role}`); hair.set(k, role); }
  const fam = h => { const [hh, s, l] = hsl(h); return s < .12 ? 'neutral' : hh < 50 ? 'warm' : hh < 75 ? 'yellow-olive' : hh < 160 ? 'green' : hh < 200 ? 'teal' : hh < 255 ? 'blue' : hh < 300 ? 'violet' : 'pink'; };
  const L = looks().filter(([, , e]) => !e.retired).map(([role, v, e]) => ({id: role + v, role, top: measureOutfit(e.wardrobe).top, g: e.wardrobe.top.g, hat: e.hat?.id ?? null}));   // CAST 4: retired looks (b / c) are data only
  for (const a of L) for (const b of L) { if (a.role >= b.role) continue;
    assert.ok(deltaE2000(a.top, b.top) >= 10, `${a.id} vs ${b.id}: tops dE ${deltaE2000(a.top, b.top).toFixed(1)} < 10`);
    assert.ok(!(fam(a.top) === fam(b.top) && a.g === b.g && String(a.hat) === String(b.hat)), `${a.id} vs ${b.id}: same colour family + silhouette`); }
  // the Gold kid: a different colour family AND hair from Crest (both GOLD)
  for (const g of Object.values(CAST.roles.GOLDKID.variants)) for (const c of Object.values(CAST.roles.CREST.variants)) { assert.notEqual(fam(measureOutfit(g.wardrobe).top), fam(measureOutfit(c.wardrobe).top)); assert.notEqual(String(g.hair?.id), String(c.hair?.id)); }
});

// ---- CAST 4 (owner picks 2026-12-15): look a of every role; b / c retired (kept as data); the three fixes ----------------------------------------------------------------------
test('cast 4: look a is the pick of every role, b / c retired; NEW13 a moss green (not skin, >= 10 from Crest sage)', () => {
  for (const [role, v, e] of looks()) assert.equal(!!e.retired, v !== 'a', role + v);
  const n = CAST.roles.NEW13.variants.a, top = measureOutfit(n.wardrobe).top, crest = measureOutfit(CAST.roles.CREST.variants.a.wardrobe).top;
  assert.equal(n.wardrobe.top.c.main, P.mosstop); const [h] = hsl(top); assert.ok(h >= 60 && h <= 100, 'moss hue ' + h);
  assert.ok(deltaE2000(top, crest) >= 10, `NEW13 a vs CREST a sage dE ${deltaE2000(top, crest).toFixed(1)} < 10`);
  assert.ok(deltaE2000(top, n.preset.skin) >= 20, `NEW13 a top vs her skin dE ${deltaE2000(top, n.preset.skin).toFixed(1)} < 20`);
});
test('cast 4: DAD a wears the pinned red-free straw hat 84675967666946 (pinned in data/roblox.json lastfloorCast3)', () => {
  assert.equal(String(CAST.roles.DAD.variants.a.hat?.id), '84675967666946');
  const R = JSON.parse(readFileSync(new URL('../../data/roblox.json', import.meta.url), 'utf8')); assert.ok(R.lastfloorCast3.items.some(x => String(x.id) === '84675967666946' && x.kind === 'hat'));
});
test('cast 4: MOM a wears the pinned ash-grey hair 16358815092 (pinned in data/roblox.json lastfloorCast3), shared with no other role', () => {
  assert.equal(String(CAST.roles.MOM.variants.a.hair?.id), '16358815092');
  const R = JSON.parse(readFileSync(new URL('../../data/roblox.json', import.meta.url), 'utf8')); assert.ok(R.lastfloorCast3.items.some(x => String(x.id) === '16358815092' && x.kind === 'hair'));
});
test('cast 5: candidates are fetched (lastfloorCast5) but NOT pinned: no candidate id enters the cast file or lastfloorCast3 (LESSONS 19)', () => {
  const C5 = JSON.parse(readFileSync(new URL('../../stories/last-floor/cast5-candidates.json', import.meta.url), 'utf8')), R = JSON.parse(readFileSync(new URL('../../data/roblox.json', import.meta.url), 'utf8'));
  const fetched = new Set([...R.lastfloorCast5.items.map(x => String(x.id)), ...R.lastfloorCast5.storeModels.map(x => 's' + x.id)]), pinned = new Set(R.lastfloorCast3.items.map(x => String(x.id))), cast = JSON.stringify(Object.values(CAST.roles).flatMap(r => Object.values(r.variants).filter(e => !e.retired)));   // look a only (b / c are retired data)
  for (const role of ['DAD', 'MOM']) for (const it of C5[role].items) {
    assert.ok([...fetched].some(f => f === it.id || it.id.startsWith(f + '_')) || pinned.has(it.id), `${role} #${it.n} ${it.id} is fetched`);
    if (it.id !== '16358815092') assert.ok(!cast.includes('"' + it.id + '"'), `${it.id} must not be in the cast file yet`); }
  assert.deepEqual(C5.DAD.items.map(x => x.n), [1, 2, 3, 4, 5]);
});
