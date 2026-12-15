// CAST 2 tier scarf (parts/scarf.js): presets + the attach transform. Pure maths, plus three.js scene-graph checks (no DOM).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SCARF_TIERS, SCARF_ROUGHNESS, R6_HEAD, scarfTier, scarfSpec, ringCentre, ringPoint, endPoint, scarfAttach, buildScarf, attachScarf} from '../../parts/scarf.js';
import {PARTS} from '../../avatar-style/body.js';
import {deltaE2000} from '../../avatar-style/deltae.js';

const hsl = hx => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hx.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let h = 0; if (d) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4); return [(h + 360) % 360, s, l]; };
const S = scarfSpec([2, 2, 1]), N = 120;

test('presets: exactly the five tiers, valid hex; names are case-insensitive; an unknown tier is a hard error', () => {
  assert.deepEqual(Object.keys(SCARF_TIERS), ['ROOTS', 'MIST', 'RAIN', 'WHITE', 'GOLD']);
  for (const h of Object.values(SCARF_TIERS)) assert.match(h, /^#[0-9A-F]{6}$/i);
  assert.equal(scarfTier('gold'), 'GOLD'); assert.equal(scarfTier(' Roots '), 'ROOTS');
  for (const bad of ['red', '', null, 'GOLDEN', 'toString']) assert.throws(() => scarfTier(bad), /unknown tier/);
});
test('preset colours read as their tier: ROOTS brown, MIST grey, RAIN blue (apart from MIST), WHITE, GOLD warm yellow-gold (not orange, not red)', () => {
  const [hR, sR, lR] = hsl(SCARF_TIERS.ROOTS); assert.ok(hR >= 20 && hR <= 40 && sR > .15 && lR > .2 && lR < .45, 'ROOTS brown ' + [hR, sR, lR]);
  const [, sM, lM] = hsl(SCARF_TIERS.MIST); assert.ok(sM < .08 && lM > .55 && lM < .75, 'MIST mid-light neutral grey');
  const [hB, sB, lB] = hsl(SCARF_TIERS.RAIN); assert.ok(hB >= 205 && hB <= 225 && sB >= .28 && sB < .45 && lB > .4 && lB < .65, 'RAIN a calm blue (CAST 3: bluer, was a muted blue-grey) ' + [hB, sB, lB]);
  assert.ok(deltaE2000(SCARF_TIERS.RAIN, SCARF_TIERS.MIST) >= 15, 'RAIN separates from MIST: dE ' + deltaE2000(SCARF_TIERS.RAIN, SCARF_TIERS.MIST).toFixed(1));
  const [, , lW] = hsl(SCARF_TIERS.WHITE); assert.ok(lW > .85, 'WHITE light');
  const [hG, sG, lG] = hsl(SCARF_TIERS.GOLD); assert.ok(hG >= 38 && hG <= 52, 'GOLD hue ' + hG + ' (orange < 35, red < 20)'); assert.ok(sG > .6 && lG > .45 && lG < .65, 'GOLD saturated mid-light');
  for (const k of ['ROOTS', 'MIST', 'RAIN', 'GOLD']) { const [h, sat] = hsl(SCARF_TIERS[k]); assert.ok(!((h <= 20 || h >= 340) && sat > .45), k + ' is not red (the hero owns red)'); }
});
test('attach transform: a child of the torso, identity in the torso frame (it follows every torso pose)', () => {
  const A = scarfAttach('adult_m'); assert.equal(A.parent, 'torso'); assert.deepEqual(A.position, [0, 0, 0]); assert.deepEqual(A.rotation, [0, 0, 0]); assert.deepEqual(A.scale, [1, 1, 1]);
});
test('the roll sits round the neck: on the shoulders, never inside the head, never above the mouth', () => {
  const headBottom = S.top + R6_HEAD.bottomAbove; let minR = 9, maxY = -9;
  for (let i = 0; i < N; i++) for (let j = 0; j < 24; j++) { const [x, y, z] = ringPoint(S, i / N, j / 24), r = Math.hypot(x, z);
    if (y > headBottom) assert.ok(r >= R6_HEAD.r + .01, `inside the head at u ${i / N} v ${j / 24}: r ${r.toFixed(3)} y ${(y - S.top).toFixed(3)}`);
    minR = Math.min(minR, r); maxY = Math.max(maxY, y); }
  assert.ok(maxY <= S.top + R6_HEAD.mouthAbove - .05, 'below the mouth line: top ' + (maxY - S.top).toFixed(3));
  for (const u of [.25, .75]) { const c = ringCentre(S, u).p; assert.ok(Math.abs(c[0]) < S.torso[0] / 2 && Math.abs(c[1] - S.top) < .1, 'rests on the shoulder at u ' + u); }
  const f = ringCentre(S, 0).p; assert.ok(f[2] > S.torso[2] / 2 && f[1] < S.top, 'the front drapes onto the chest'); assert.ok(Math.abs(f[0]) < 1e-9);
  const b = ringCentre(S, .5).p; assert.ok(b[2] < -S.torso[2] / 2 && b[1] > f[1], 'the back sits higher than the front');
  for (let i = 0; i < N; i++) { const p = ringPoint(S, i / N, .5), c = ringCentre(S, i / N).p; assert.ok(Math.hypot(p[0], p[2]) < Math.hypot(c[0], c[2]), 'v = .5 is the inner side'); }
  for (let i = 0; i < N; i++) { const p = ringPoint(S, i / N, .5); if (p[2] > 0 && Math.abs(p[0]) < .3) assert.ok(p[2] >= S.torso[2] / 2, 'the front roll lies on the chest, not in it'); }
});
test('one short hanging end on the chest: in front of the torso, inside its width, ends above the waist, no fringe below the torso', () => {
  const E = S.end; let minZ = 9, minY = 9;
  for (let i = 0; i <= 40; i++) for (let j = 0; j < 16; j++) { const s = i / 40, t = j / 16 * 2 * Math.PI, [x, y, z] = endPoint(S, s, Math.cos(t), Math.sin(t));
    if (s >= .35) minZ = Math.min(minZ, z); minY = Math.min(minY, y); assert.ok(Math.abs(x) < S.torso[0] / 2 - .3, 'clear of the arms'); }
  assert.ok(minZ >= S.torso[2] / 2, 'never inside the chest: ' + minZ.toFixed(3));
  assert.ok(E.len >= .8 && E.len <= 1.2, 'short: ' + E.len); assert.ok(minY - S.fringe.len > -S.torso[1] / 2 + .3, 'ends above the waist');
  const top = endPoint(S, 0, 0, 0), rc = ringCentre(S, 0).p; assert.ok(Math.abs(top[2] - rc[2]) < S.ring.tubeR && Math.abs(top[1] - rc[1]) < S.ring.tubeV, 'the end starts inside the roll (no seam shows)');
  const w0 = endPoint(S, .995, 1, 0)[0] - endPoint(S, .995, -1, 0)[0], w1 = endPoint(S, .5, 1, 0)[0] - endPoint(S, .5, -1, 0)[0]; assert.ok(w0 < w1 / 2, 'the bottom rounds shut');
});
test('CAST 3 polish: a slim roll (no neck pillow): tube radius <= .1 stud, the roll at most .26 stud tall at the sides (CAST 2 roll: ~.35), still round the neck', () => {
  assert.ok(S.ring.tubeR <= .1 && S.ring.tubeV <= .11, 'slim tube ' + [S.ring.tubeR, S.ring.tubeV]);
  let lo = 9, hi = -9; for (let i = 0; i < N; i++) for (let j = 0; j < 24; j++) { const y = ringPoint(S, i / N, j / 24)[1]; if (Math.abs(ringCentre(S, i / N).p[2]) > .3) continue; lo = Math.min(lo, y); hi = Math.max(hi, y); }
  assert.ok(hi - lo <= .26, 'roll height at the sides ' + (hi - lo).toFixed(3));
});
test('knit relief: rib ridges on the roll, stitch columns on the end (geometry only)', () => {
  const r = u => { const p = ringPoint(S, u, 0), c = ringCentre(S, u).p; return Math.hypot(p[0] - c[0], p[2] - c[2]); }, rs = Array.from({length: 300}, (_, i) => r(.25 + i / 3000));
  assert.ok(Math.max(...rs) / Math.min(...rs) > 1.05, 'ridges across the roll');
  const z = a => endPoint(S, .6, a, 1)[2], zs = Array.from({length: 101}, (_, i) => z(-.9 + 1.8 * i / 100)); assert.ok(Math.max(...zs) - Math.min(...zs) > .01, 'stitch columns on the end');
});
test('three: the group is plain matte wool (no map, no glow, metalness 0), all meshes cast shadows; attachScarf parents it to the torso and it follows the pose', () => {
  const g = buildScarf(T, 'gold'); let n = 0;
  g.traverse(o => { if (!o.isMesh) return; n++; const m = o.material; assert.equal(m.map, null); assert.equal(m.metalness, 0); assert.equal(m.roughness, SCARF_ROUGHNESS);
    assert.equal(m.emissive.getHex(), 0); assert.equal('#' + m.color.getHexString(T.SRGBColorSpace).toUpperCase(), SCARF_TIERS.GOLD); assert.ok(o.castShadow); assert.ok(!o.geometry.attributes.color); });
  assert.ok(n >= 3, 'roll + end + fringe');
  // a minimal R6 actor: root → torso mesh at PARTS.torso.at
  const root = new T.Group(), torso = new T.Mesh(new T.BoxGeometry(...PARTS.torso.size), new T.MeshStandardMaterial()); torso.position.set(...PARTS.torso.at); root.add(torso);
  const actor = {root, parts: {torso}, build: 'adult_m'}, rep = attachScarf(T, actor, 'ROOTS');
  assert.equal(rep.parent, 'torso'); assert.deepEqual(rep.size, [2, 2, 1]); assert.equal(torso.getObjectByName('scarf').parent, torso); assert.equal(actor.attachments.scarf.userData.scarf, 'ROOTS');
  attachScarf(T, actor, 'MIST'); assert.equal(torso.children.filter(c => c.name === 'scarf').length, 1, 'a second call replaces, never stacks');
  root.position.set(3, 0, -2); root.rotation.set(.3, 1.1, -.2); root.scale.setScalar(.96); root.updateMatrixWorld(true);
  const sc = torso.getObjectByName('scarf'), want = torso.matrixWorld.clone(); assert.ok(sc.matrixWorld.equals(want), 'world = torso world (identity attach)');
  const p = new T.Vector3(...ringPoint(scarfSpec([2, 2, 1]), 0, 0)).applyMatrix4(sc.matrixWorld), q = new T.Vector3(...ringPoint(scarfSpec([2, 2, 1]), 0, 0)).applyMatrix4(torso.matrixWorld); assert.ok(p.distanceTo(q) < 1e-9);
  assert.throws(() => attachScarf(T, actor, 'crimson'), /unknown tier/); assert.throws(() => attachScarf(T, {parts: {}}, 'GOLD'), /no torso/);
});
