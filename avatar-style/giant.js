// avatar-style/giant.js — THE GIANT's accessory kit (F3 silhouette candidates, episode The Sunset Game): original winter-giant dressing
// for a SCALED classic R6 actor (Actor v5, scale 8 ≈ 40 studs). Every piece is a rigid child of the root (root coordinates: torso 2 × 2 × 1,
// y 2…4, front z .5, shoulders x ±1.5) or of the head pivot (head coordinates: centre y .58, front z ≈ .55); no limb is touched, so the
// R6 pivots / joints stay exactly as authored. Registered by accessories.js under the names gi* (HEAD ones in GIANT_HEAD).
//   giEye {r}                one large centred glowing pale-blue eye (dome + ink ring + dark pupil + soft halo), head
//   giBeard {tip, w, braids, cut}  frost beard, extruded faceted silhouette to y = tip; braids 2 = split in two plaited strands, head
//   giHair {style: 'wild'|'sides'|'wisp'}  frost-white hair, head
//   giHood {tall, depth}     soft hood (open at the front; tall = pointed hood), head
//   giCrown {n, h}           ring of ice spikes on the bare head, head
//   giCloak {len, trail, snow}  back cloak: shoulders to the ground, optional trailing train + snow dust, root
//   giSheets {n}             cloak of n layered snow sheets, flaring toward the ground, root
//   giMantle {fur}           thick fur mantle over the shoulders with a hem of tufts, root
//   giScarf {turns, tail, flag}  scarf wound round the neck (turns high), faded-orange tail down the chest (flag: a long end streaming sideways), root
//   giPauldrons {n}          ice-shard pauldrons on both shoulders, root
//   giHump {k}               hump of cloak + snow on the upper back (hunch), root
//   giPatch                  small faded-orange patch (the one warm accent), root
import * as T from 'three';

export const GIANT = {frost: '#eef5fb', frost2: '#cfe0ee', ice: '#a9d4ee', grey: '#7d93a8', slate: '#566b82', deep: '#3a4a5e', skin: '#c3d1dd', glow: '#74d0ff',
  warm: '#d98a4a', warmDeep: '#b9703a'};
const cache = new Map(), c = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const mat = (col, o = {}) => c('m:' + col + JSON.stringify(o), () => new T.MeshStandardMaterial({color: col, roughness: .6, flatShading: true, ...o}));
const put = (p, g, m, at = [0, 0, 0], rot = [0, 0, 0], sc = null) => { const x = new T.Mesh(g, m); x.position.set(...at); x.rotation.set(...rot); if (sc) x.scale.set(...sc); x.castShadow = true; p.add(x); return x; };
// extruded polygon (x, y) with depth d centred on z = 0
const slab = (pts, d, bevel = .04) => { const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))); const g = new T.ExtrudeGeometry(s, {depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1}); g.translate(0, 0, -d / 2); return g; };
// mirrored half profile [[y, halfWidth] …] (top → bottom) → closed polygon
const sym = prof => [...prof.map(([y, w]) => [-w, y]), ...prof.slice().reverse().map(([y, w]) => [w, y])];

export function giEye(o = {}) {
  const g = new T.Group(), r = o.r ?? .33, y = o.y ?? .6, z = .545;
  const glow = new T.MeshBasicMaterial({color: GIANT.glow, toneMapped: false}), ink = new T.MeshBasicMaterial({color: '#0d1b2a', polygonOffset: true, polygonOffsetFactor: -3}),
    pup = new T.MeshBasicMaterial({color: '#2b5f86', polygonOffset: true, polygonOffsetFactor: -5}), halo = new T.MeshBasicMaterial({color: '#8fdcff', transparent: true, opacity: .34, depthWrite: false, toneMapped: false});
  const dome = (rad, m, dz, sz = .22) => put(g, c('dome' + rad, () => new T.SphereGeometry(rad, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2)), m, [0, y, z + dz], [0, 0, 0], [1, 1, sz / rad]);
  dome(r * 1.7, halo, -.02, .02); dome(r * 1.12, ink, 0, .04); dome(r, glow, .004, .05); dome(r * .46, pup, .01, .05);
  g.userData.eyeAt = [0, y, z]; return g;
}
export function giBeard(o = {}) {
  const g = new T.Group(), w = o.w ?? .8, tip = o.tip ?? -1.5, top = .52, m = mat(o.color ?? GIANT.frost), m2 = mat(GIANT.frost2);
  if ((o.braids ?? 0) === 2) {   // two plaited strands hanging from the chin corners: stacked tapering knots
    for (const s of [-1, 1]) { const n = 9, L = top - tip; for (let i = 0; i < n; i++) { const t = i / (n - 1), sz = .2 * (1 - .55 * t) + .05;
      put(g, c('br', () => new T.IcosahedronGeometry(1, 0)), i % 2 ? m2 : m, [s * (.3 - .03 * t), top - L * t * .96, .56 - .03 * t], [i * .6, i * .8, 0], [sz * 1.1, L / n * .75, sz]); }
    put(g, c('brtip', () => new T.ConeGeometry(.1, .3, 5)), m, [s * .27, tip - .12, .53], [Math.PI, 0, 0]); }
    put(g, c('bchin', () => slab(sym([[.42, .5], [.1, .46], [-.1, .3], [-.22, .0]]), .32, .03)), m, [0, 0, .42]); return g; }
  const prof = o.cut ? [[.5, w * .62], [.2, w * .56], [tip * .2, w * .5], [tip * .6, w * .35], [tip, 0]]
    : [[.5, w * .5], [.15, w * .56], [-.3, w * .5], [tip * .55, w * .38], [tip * .85, w * .2], [tip, 0]];
  put(g, c('beard' + JSON.stringify(prof), () => slab(sym(prof), .34, .05)), m, [0, 0, .44]);
  put(g, c('beard2' + w, () => slab(sym([[.34, w * .7], [.02, w * .74], [-.4, w * .55], [-.75, w * .24], [-.95, 0]]), .22, .04)), m2, [0, 0, .6]);
  return g;
}
export function giHair(o = {}) {
  const g = new T.Group(), m = mat(GIANT.frost), m2 = mat(GIANT.frost2), st = o.style ?? 'wild';
  if (st === 'wild') {   // a cap of frost hair + spiky tufts swept back and out
    put(g, c('hcap', () => new T.SphereGeometry(.72, 10, 6, 0, Math.PI * 2, 0, Math.PI * .55)), m, [0, .6, -.06], [-.25, 0, 0], [1.03, 1, .98]);
    for (const [x, y, z, rx, rz, h] of [[0, 1.18, -.15, -.5, 0, .55], [.38, 1.1, -.12, -.4, -.7, .5], [-.38, 1.1, -.12, -.4, .7, .5], [.6, .85, -.1, -.2, -1.15, .5], [-.6, .85, -.1, -.2, 1.15, .5], [.25, 1.22, -.3, -.9, -.3, .6], [-.25, 1.22, -.3, -.9, .3, .6]])
      put(g, c('htuft', () => new T.ConeGeometry(.2, 1, 5)), m2, [x, y, z], [rx, 0, rz], [1, h * 1.2, 1]);
  } else if (st === 'sides') {   // long hair falling behind the ears
    for (const s of [-1, 1]) put(g, c('hside', () => slab(sym([[.2, .26], [-.5, .3], [-1.2, .22], [-1.7, 0]]), .3, .03)), m, [s * .62, .5, -.05], [0, 0, s * .06]);
    put(g, c('hback', () => slab(sym([[1.1, .6], [.5, .7], [-.6, .62], [-1.4, .4], [-2.1, 0]]), .3, .03)), m, [0, .4, -.5]);
    put(g, c('hcap2', () => new T.SphereGeometry(.7, 10, 6, 0, Math.PI * 2, 0, Math.PI * .5)), m, [0, .62, -.04]);
  } else {   // thin wisps only
    put(g, c('hcap3', () => new T.SphereGeometry(.68, 9, 5, 0, Math.PI * 2, 0, Math.PI * .42)), m, [0, .64, -.1]);
  }
  return g;
}
export function giHood(o = {}) {
  const g = new T.Group(), m = mat(o.color ?? GIANT.slate), tall = o.tall ?? 0, d = o.depth ?? 0;
  // a full dome sitting back on the head: its front stays behind the face plane (the decal reads in front), no cut edges
  put(g, c('hooddome', () => new T.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * .8)), m, [0, .62 + tall * .1, -.2], [0, 0, 0], [.86 + d * .05, .86 + tall * .3, .7 + d * .02]);
  put(g, c('hoodfold', () => new T.TorusGeometry(.7, .16, 6, 18, Math.PI)), mat(GIANT.slate), [0, .36, -.02], [Math.PI / 2, 0, Math.PI], [1, 1, 1.15]);
  if (tall) put(g, c('hoodtip', () => new T.ConeGeometry(.55, 1.7 * tall, 8)), m, [0, 1.35 + tall * .62, -.3], [-.25, 0, 0]);
  return g;
}
export function giCrown(o = {}) {
  const g = new T.Group(), n = o.n ?? 9, ice = mat(GIANT.ice, {transparent: true, opacity: .9, roughness: .15}), base = mat(GIANT.frost2);
  put(g, c('cband', () => new T.CylinderGeometry(.68, .7, .14, 16)), base, [0, 1.12, -.02]);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = [1, .6, .85, .5, 1.15][i % 5], h = (o.h ?? 1.05) * k;
    put(g, c('cspike', () => new T.ConeGeometry(.12, 1, 5)), ice, [Math.sin(a) * .62, 1.2 + h / 2, Math.cos(a) * .6 - .02], [Math.cos(a) * .12, 0, -Math.sin(a) * .12], [1, h, 1]); }
  return g;
}
export function giCloak(o = {}) {
  const g = new T.Group(), L = o.len ?? 4, m = mat(o.color ?? GIANT.slate), m2 = mat(GIANT.deep);
  // back panel: top at the shoulders, flaring toward the ground (root coords; sits just behind the torso)
  put(g, c('clk' + L, () => slab([[-1.35, 4.25], [1.35, 4.25], [(o.flare ?? 1.75) + L * .12, 4.25 - L], [-(o.flare ?? 1.75) - L * .12, 4.25 - L]], .22, .05)), m, [0, 0, -.62]);
  put(g, c('clkh' + L, () => slab([[-1.2, 4.2], [1.2, 4.2], [(o.flare ?? 1.75) - .2 + L * .1, 4.2 - L * .96], [-(o.flare ?? 1.75) + .2 - L * .1, 4.2 - L * .96]], .12, .03)), m2, [0, 0, -.76]);
  if (o.capelet !== false) put(g, c('capelet', () => new T.CylinderGeometry(1.45, 1.75, .9, 12, 1, true, 0, Math.PI * 2)), mat(o.color ?? GIANT.slate, {side: T.DoubleSide}), [0, 4.0, -.05], [0, 0, 0], [1, 1, .82]);
  if (o.trail) { const tr = new T.Group(); tr.rotation.x = -(o.lean ?? 0) * Math.PI / 180; g.add(tr);   // counter-pitch: the train stays on the ground when the body leans
    put(tr, c('train' + o.trail, () => slab([[-1.4, 0], [1.4, 0], [2.6, -o.trail], [-2.6, -o.trail]], .16, .04).rotateX(-Math.PI / 2)), mat(GIANT.frost2), [0, .12, -.7]); }
  if (o.snow) { for (const [x, y, z, s] of [[-1.75, 4.15, -.1, .5], [1.75, 4.18, -.1, .55], [-1.0, 4.1, -.62, .45], [1.0, 4.12, -.6, .5], [0, 3.6, -.75, .55]]) put(g, c('snow', () => new T.IcosahedronGeometry(1, 0)), mat(GIANT.frost), [x, y, z], [x, y, 0], [s * 1.3, s * .55, s]);
    put(g, c('snowline', () => new T.BoxGeometry(2.6, .16, .1)), mat(GIANT.frost), [0, 1.2, -.78]); }
  return g;
}
export function giSheets(o = {}) {
  const g = new T.Group(), n = o.n ?? 5, tones = [GIANT.frost, GIANT.frost2, '#b7cadb', GIANT.frost2, '#c4d6e5'];
  for (let i = 0; i < n; i++) { const t = i / (n - 1), top = 4.35 - t * 3.2, bot = 4.35 - (t + .3) * 3.7, w0 = 1.45 + t * .55, w1 = w0 + .9 + t * .8;
    put(g, c('sheet' + i + n, () => slab([[-w0, top], [w0, top], [w1, Math.max(bot, .05)], [-w1, Math.max(bot, .05)]], .1, .03)), mat(tones[i % 5]), [0, 0, .6 + (i % 2 ? .12 : .02) - t * 1.3 + .3], [i % 2 ? .05 : -.04, 0, (i % 2 ? .03 : -.03)]); }
  put(g, c('sheetback', () => slab([[-2, 4.2], [2, 4.2], [3.4, 0], [-3.4, 0]], .2, .04)), mat(GIANT.slate), [0, 0, -.9]);
  return g;
}
export function giMantle(o = {}) {
  const g = new T.Group(), fur = mat(o.color ?? GIANT.frost2, {roughness: .9, side: T.DoubleSide}), fur2 = mat(GIANT.frost);
  put(g, c('mantskirt', () => new T.CylinderGeometry(1.0, 2.35, 1.05, 12, 1, true)), fur, [0, 3.95, 0], [0, 0, 0], [1, 1, .72]);
  // hanging fur locks: two staggered rows round the hem + a tuft row down the chest
  for (let row = 0; row < 2; row++) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + row * .2, x = Math.cos(a) * (2.15 - row * .35), z = Math.sin(a) * (1.55 - row * .25), h = .75 + ((i * 7 + row * 3) % 5) * .12;
    put(g, c('lock', () => new T.ConeGeometry(.4, 1, 5).rotateX(Math.PI)), (i + row) % 2 ? fur2 : fur, [x, 3.55 - row * .35 - h / 2 + .5, z], [0, a, 0], [1, h, 1]); }
  for (let i = 0; i < 5; i++) put(g, c('lock', () => new T.ConeGeometry(.3, 1, 5).rotateX(Math.PI)), i % 2 ? fur : fur2, [(i - 2) * .5, 3.4 - Math.abs(i - 2) * .15, .82], [0, 0, 0], [1.1, 1.4 - Math.abs(i - 2) * .15, 1]);
  put(g, c('mantcollar', () => new T.TorusGeometry(.95, .36, 7, 14)), fur2, [0, 4.32, -.02], [Math.PI / 2, 0, 0], [1.05, 1, .9]);
  return g;
}
export function giScarf(o = {}) {
  const g = new T.Group(), n = o.turns ?? 1, m = mat(GIANT.warm, {roughness: .85}), md = mat(GIANT.warmDeep, {roughness: .85});
  for (let i = 0; i < n; i++) put(g, c('scf', () => new T.TorusGeometry(.68, .19, 7, 16)), i % 2 ? md : m, [0, 4.06 + i * .15, .0], [Math.PI / 2 + .06, 0, 0], [1.02, 1, 1.05]);
  if (o.flag) put(g, c('scfflag', () => { const top = [], bot = []; for (let i = 0; i <= 14; i++) { const x = i * .34, y = .32 * Math.sin(i * .55) + i * .03, w = .5 * (1 - .65 * i / 14); top.push([x, y + w / 2]); bot.unshift([x, y - w / 2]); } return slab([...top, ...bot], .1, .03); }), m, [.6, 4.25, -.2], [0, -.45, .12]);
  put(g, c('scftail', () => slab([[-.28, 0], [.28, 0], [.34, -1.8], [-.34, -1.8]], .12, .03)), m, [.5, 3.3 - (o.tail ?? 0) * .2, .6], [0, 0, -.06]);
  put(g, c('scftail2', () => slab([[-.28, 0], [.28, 0], [.28, -1.2], [-.28, -1.2]], .12, .03)), md, [.3, 3.65, .52], [.1, 0, .12]);
  return g;
}
export function giPauldrons(o = {}) {
  const g = new T.Group(), ice = mat(GIANT.ice, {transparent: true, opacity: .92, roughness: .15}), base = mat(GIANT.frost2, {roughness: .4}), n = o.n ?? 4;
  for (const s of [-1, 1]) {
    put(g, c('pbase', () => new T.BoxGeometry(1.5, .42, 1.35)), base, [s * 1.66, 4.18, 0], [0, 0, -s * .18]);
    for (let i = 0; i < n; i++) { const t = i / (n - 1), h = [1.5, 2.1, 1.7, 1.15][i % 4] * (o.h ?? 1);
      put(g, c('pshard', () => new T.ConeGeometry(.3, 1, 4)), ice, [s * (1.25 + t * .95), 4.3 + h / 2 * .9, (t - .5) * .5], [(t - .5) * .5, .4, -s * (.15 + t * .5)], [1, h, 1]); }
  }
  return g;
}
export function giHump(o = {}) {
  const g = new T.Group(), k = o.k ?? 1;
  put(g, c('hump', () => new T.IcosahedronGeometry(1, 1)), mat(GIANT.slate), [0, 3.5, -1.0], [0, 0, 0], [1.5 * k, 1.1 * k, 1.0 * k]);
  put(g, c('humpsnow', () => new T.IcosahedronGeometry(1, 1)), mat(GIANT.frost), [0, 4.3, -1.05], [0, 0, 0], [1.15 * k, .45, .85]);
  return g;
}
export function giPatch() {
  const g = new T.Group(); put(g, c('pat', () => new T.BoxGeometry(.7, .8, .06)), mat(GIANT.warm, {roughness: .9}), [-.42, 3.2, .54], [0, 0, .08]);
  put(g, c('pat2', () => new T.BoxGeometry(.5, .6, .02)), mat(GIANT.warmDeep, {roughness: .9}), [-.42, 3.2, .575], [0, 0, .08]); return g;
}
export const GIANT_ACCESSORIES = {giEye, giBeard, giHair, giHood, giCrown, giCloak, giSheets, giMantle, giScarf, giPauldrons, giHump, giPatch};
export const GIANT_HEAD = ['giEye', 'giBeard', 'giHair', 'giHood', 'giCrown'];
