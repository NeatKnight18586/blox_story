// parts/tierprops.js — W-SETS IN-REPO PROPS (THE LAST FLOOR; only where no Creator Store model fits, PROMPT-SETS). Opt-in, three builders + pure maths.
// Plain materials only (MeshStandard, no text / logos / prints), lit by the scene's one sun + one HDRI. Every prop is a Group in its OWN local frame (y up,
// built on y = 0), meant to be parented to a tier group (parts/tierdeck.js attachToDeck) so it rides the deck's lean / bend.
//   · catenary(a, b, sag, n)          pure: n + 1 points of a hanging rope from a to b (parabola approximation, sag = drop at mid-span)
//   · ropeBridge(T, a, b, o)          MIST row 6: plank walkway + two hand ropes + ties between two deck-local points (studs)
//   · ropeLine(T, pts, o)             GOLD row 18: short posts + one sagging rope along a polyline (the Gold-edge rope line)
//   · poolTub(T, o)                   GOLD rows 25 / 31: Crest's roof pool as ONE SOLID BASIN (rim, walls, floor, a still water top): it can tip and slide whole later
//                                     (owner 2026-12-10: no water-sheet kit), + floaties (rings) and a folded towel as separate props
//   · puddles(T, spots, o), drips(T, spots, o)   RAIN row 7: small FX only (flat wet patches on the cloud, a few falling beads)
const lerp = (a, b, t) => a + (b - a) * t;
export const TIERPROPS = {
  wood: '#7b6a55', woodDark: '#5d5040', rope: '#b9a57e', ropeGold: '#d8b25a', post: '#e7d8b0',
  tubRim: '#efe3c2', tubWall: '#f4f1ea', water: '#5fb3cf', floaty: ['#f2c94c', '#4fb3a9'], towel: ['#f6f3ea', '#5aa9b8'], puddle: '#8d98a3',
};
export function catenary(a, b, sag, n = 16) { const out = []; for (let k = 0; k <= n; k++) { const t = k / n; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 4 * sag * t * (1 - t), lerp(a[2], b[2], t)]); } return out; }
const mat = (T, c, o = {}) => new T.MeshStandardMaterial({color: c, roughness: o.rough ?? .85, metalness: 0, ...o.extra});
function tube(T, pts, r, m) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))); const g = new T.TubeGeometry(c, Math.max(8, pts.length * 3), r, 6, false); const me = new T.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; return me; }
// a rope bridge: deck width w, planks every `step` studs along the sagging walkway, hand ropes `rail` studs above it
export function ropeBridge(T, a, b, {w = 3.4, step = 1.15, sag = null, rail = 2.8, o = TIERPROPS} = {}) {
  const g = new T.Group(); g.name = 'prop-ropebridge'; const L = Math.hypot(b[0] - a[0], b[2] - a[2]), s = sag ?? Math.max(.6, L * .07), n = Math.max(4, Math.round(L / step));
  const P = catenary(a, b, s, n), dir = new T.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize(), side = new T.Vector3(-dir.z, 0, dir.x), mW = mat(T, o.wood), mD = mat(T, o.woodDark), mR = mat(T, o.rope, {rough: .95});
  const plank = new T.BoxGeometry(w, .22, step * .72);
  for (let k = 0; k <= n; k++) { const p = P[k], q = P[Math.min(n, k + 1)], r = P[Math.max(0, k - 1)], m = new T.Mesh(plank, (k * 7) % 5 === 0 ? mD : mW);
    m.position.set(...p); const f = new T.Vector3(q[0] - r[0], q[1] - r[1], q[2] - r[2]).normalize(); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, new T.Vector3().crossVectors(f, side).normalize(), f));
    m.rotateY(((k * 37) % 11 - 5) * .006); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  for (const sd of [-1, 1]) { const off = side.clone().multiplyScalar(sd * w * .5), rp = catenary([a[0] + off.x, a[1] + rail, a[2] + off.z], [b[0] + off.x, b[1] + rail, b[2] + off.z], s * .8, n);
    g.add(tube(T, rp, .09, mR)); g.add(tube(T, P.map(p => [p[0] + off.x, p[1] - .05, p[2] + off.z]), .07, mR));
    for (let k = 0; k <= n; k += 3) g.add(tube(T, [[P[k][0] + off.x, P[k][1], P[k][2] + off.z], [rp[k][0], rp[k][1], rp[k][2]]], .045, mR));
    for (const e of [a, b]) { const post = new T.Mesh(new T.CylinderGeometry(.22, .26, rail + 1.4, 8), mD); post.position.set(e[0] + off.x, e[1] + (rail + 1.4) / 2 - .9, e[2] + off.z); post.castShadow = true; g.add(post); } }
  g.userData = {span: +L.toFixed(1), sag: +s.toFixed(2), planks: n + 1}; return g; }
// the Gold-edge rope line: posts every `every` studs along pts (deck-local, each [x, y, z] = the post foot), one gold rope sagging between post tops
export function ropeLine(T, pts, {h = 3, every = 7, o = TIERPROPS} = {}) {
  const g = new T.Group(); g.name = 'prop-ropeline'; const mP = mat(T, o.post, {rough: .5}), mR = mat(T, o.ropeGold, {rough: .6}), tops = [];
  for (const p of pts) { const m = new T.Mesh(new T.CylinderGeometry(.2, .24, h, 10), mP); m.position.set(p[0], p[1] + h / 2 - .3, p[2]); m.castShadow = true; m.receiveShadow = true; g.add(m);
    const cap = new T.Mesh(new T.SphereGeometry(.32, 12, 8), mR); cap.position.set(p[0], p[1] + h - .2, p[2]); cap.castShadow = true; g.add(cap); tops.push([p[0], p[1] + h - .5, p[2]]); }
  for (let k = 0; k + 1 < tops.length; k++) g.add(tube(T, catenary(tops[k], tops[k + 1], .45, 10), .08, mR));
  g.userData = {posts: pts.length, every}; return g; }
// Crest's roof pool: a solid rounded basin W × D, wall height H; the water top sits `free` below the rim; everything ONE group (tips / slides whole)
export function poolTub(T, {W = 14, D = 9, H = 2.6, wall = .7, free = .45, o = TIERPROPS} = {}) {
  const g = new T.Group(); g.name = 'prop-pooltub'; const mRim = mat(T, o.tubRim, {rough: .45}), mWall = mat(T, o.tubWall, {rough: .55}), add = (geo, m, x, y, z) => { const me = new T.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; g.add(me); return me; };
  add(new T.BoxGeometry(W, .5, D), mWall, 0, .25, 0);   // the floor slab
  add(new T.BoxGeometry(W, H, wall), mWall, 0, H / 2, D / 2 - wall / 2); add(new T.BoxGeometry(W, H, wall), mWall, 0, H / 2, -D / 2 + wall / 2);
  add(new T.BoxGeometry(wall, H, D - 2 * wall), mWall, W / 2 - wall / 2, H / 2, 0); add(new T.BoxGeometry(wall, H, D - 2 * wall), mWall, -W / 2 + wall / 2, H / 2, 0);
  for (const [w, d, x, z] of [[W + .5, wall + .5, 0, D / 2 - wall / 2], [W + .5, wall + .5, 0, -D / 2 + wall / 2], [wall + .5, D, W / 2 - wall / 2, 0], [wall + .5, D, -W / 2 + wall / 2, 0]]) add(new T.BoxGeometry(w, .3, d), mRim, x, H + .15, z);   // the coping
  const water = add(new T.PlaneGeometry(W - 2 * wall, D - 2 * wall).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({color: o.water, roughness: .06, metalness: 0, envMapIntensity: 1.4}), 0, H - free, 0); water.name = 'pooltub-water'; water.castShadow = false;
  g.userData = {W, D, H, waterY: H - free}; return g; }
export function floaty(T, {r = 1.15, tube: tr = .42, colour = TIERPROPS.floaty[0]} = {}) { const m = new T.Mesh(new T.TorusGeometry(r, tr, 12, 28).rotateX(Math.PI / 2), mat(T, colour, {rough: .35})); m.position.y = tr; m.castShadow = true; m.receiveShadow = true; m.name = 'prop-floaty'; return m; }
// a folded towel: two stacked soft slabs, a plain two-colour stripe (no print)
export function towel(T, {w = 2.6, d = 1.3, o = TIERPROPS} = {}) { const g = new T.Group(); g.name = 'prop-towel';
  [[o.towel[0], .14, 0], [o.towel[1], .14, .15], [o.towel[0], .12, .29]].forEach(([c, h, y]) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(T, c, {rough: .95})); m.position.y = y + h / 2; m.castShadow = true; m.receiveShadow = true; g.add(m); }); return g; }
// RAIN: wet patches (flat, slightly glossy discs just above the cloud top) and a few falling drops (small beads); spots = [[x, y, z, r]]
export function puddles(T, spots, {o = TIERPROPS} = {}) { const g = new T.Group(); g.name = 'fx-puddles'; const m = new T.MeshStandardMaterial({color: o.puddle, roughness: .08, metalness: 0, transparent: true, opacity: .55, depthWrite: false});
  spots.forEach(([x, y, z, r], k) => { const me = new T.Mesh(new T.CircleGeometry(r, 24).scale(1, .62 + .2 * ((k * 7) % 3) / 2, 1).rotateX(-Math.PI / 2), m); me.position.set(x, y + .04, z); me.rotation.y = k * 1.3; me.receiveShadow = true; me.renderOrder = 2; g.add(me); }); return g; }
export function drips(T, spots, {o = TIERPROPS} = {}) { const g = new T.Group(); g.name = 'fx-drips'; const m = new T.MeshStandardMaterial({color: '#cfe1ec', roughness: .05, metalness: 0, transparent: true, opacity: .8});
  const geo = new T.SphereGeometry(.09, 8, 6).scale(1, 2.2, 1); spots.forEach(([x, y, z], k) => { for (let j = 0; j < 3; j++) { const me = new T.Mesh(geo, m); me.position.set(x + ((k + j) % 3 - 1) * .3, y - j * (.9 + .3 * ((k * 5 + j) % 3)), z); g.add(me); } }); return g; }
