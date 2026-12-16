// engine/sunsetprops.js — SUNSET GAME fix round (opt-in: only a spec with `sunsetProps` loads it; episode.js installs it after the cast).
// Simple primitive story props, no textures beyond one canvas pictogram (no text anywhere, Season 1 no-labels rule):
//   whistle · cake ('12 winters' = 12 snowflakes, candles lit from `lit`) · banner (maypole + pictogram: a snowflake over one standing figure)
//   clipboard · glasses · sun (the low sun disc + glow, sinking behind the mountain: `sink: [[t, y], …]`, gone after its last key)
// Entry: {id, kind, at: [x, y, z] (world) | attach: {actor, pivot, offset, rot}, yaw, scale, from, until, lit?, sink?}. Pure in t: frame(t) only
// toggles visibility and evaluates the keyed values.
import * as T from 'three';

const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const std = (c, o = {}) => new T.MeshStandardMaterial({color: c, roughness: .55, metalness: 0, ...o});
const glow = (c, k = 2) => new T.MeshBasicMaterial({color: new T.Color(c).multiplyScalar(k), toneMapped: false});
function flake(r, mat) {   // a six-spoke snowflake of thin boxes (+ small side ticks)
  const g = new T.Group();
  for (let i = 0; i < 3; i++) { const b = new T.Mesh(new T.BoxGeometry(r * 2, r * .16, r * .08), mat); b.rotation.z = i * Math.PI / 3; g.add(b);
    for (const s of [-1, 1]) for (const u of [-1, 1]) { const tk = new T.Mesh(new T.BoxGeometry(r * .45, r * .12, r * .08), mat); const a = i * Math.PI / 3; tk.position.set(Math.cos(a) * r * .6 * u, Math.sin(a) * r * .6 * u, 0); tk.rotation.z = a + s * Math.PI / 4 * u; g.add(tk); } }
  return g;
}
const BUILD = {
  whistle() { const g = new T.Group(), m = std('#d8dde3', {metalness: .8, roughness: .25});
    const body = new T.Mesh(new T.CylinderGeometry(.16, .16, .3, 20).rotateZ(Math.PI / 2), m); g.add(body);
    const mouth = new T.Mesh(new T.BoxGeometry(.34, .1, .12), m); mouth.position.set(-.26, .08, 0); g.add(mouth);
    const ring = new T.Mesh(new T.TorusGeometry(.07, .02, 8, 16), m); ring.position.set(.12, .15, 0); g.add(ring);
    const cord = new T.Mesh(new T.TorusGeometry(.45, .025, 6, 24, Math.PI), std('#c0392b')); cord.position.set(.12, .55, 0); cord.rotation.z = Math.PI; g.add(cord); return g; },
  cake() { const g = new T.Group(), ice = std('#f4f7fb', {roughness: .4}), flakeM = std('#4fa3e0', {roughness: .3, emissive: new T.Color('#1d5f9a'), emissiveIntensity: .4});
    const plate = new T.Mesh(new T.CylinderGeometry(1.35, 1.3, .08, 40), std('#e9e1d6')); plate.position.y = .04; g.add(plate);
    const t1 = new T.Mesh(new T.CylinderGeometry(1.05, 1.05, .55, 40), ice); t1.position.y = .36; g.add(t1);
    const t2 = new T.Mesh(new T.CylinderGeometry(.72, .72, .45, 40), ice); t2.position.y = .86; g.add(t2);
    const rim = new T.Mesh(new T.TorusGeometry(1.05, .06, 8, 40).rotateX(Math.PI / 2), std('#9fd0f5')); rim.position.y = .64; g.add(rim);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, f = flake(.16, flakeM); f.position.set(Math.sin(a) * 1.07, .36, Math.cos(a) * 1.07); f.rotation.y = a; g.add(f); }   // 12 winters
    const flames = [];
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .3, c = new T.Mesh(new T.CylinderGeometry(.04, .04, .32, 8), std(i % 2 ? '#7fc4f2' : '#ffffff')); c.position.set(Math.sin(a) * .42, 1.25, Math.cos(a) * .42); g.add(c);
      const fl = new T.Mesh(new T.SphereGeometry(.06, 10, 8).scale(1, 1.7, 1), glow('#ffb347', 3)); fl.position.set(c.position.x, 1.47, c.position.z); fl.visible = false; g.add(fl); flames.push(fl); }
    g.userData.flames = flames; return g; },
  banner() { const g = new T.Group(), pole = new T.Mesh(new T.CylinderGeometry(.12, .15, 9, 12), std('#7a5230')); pole.position.y = 4.5; g.add(pole);
    const top = new T.Mesh(new T.SphereGeometry(.25, 14, 10), std('#d4af37', {metalness: .6, roughness: .3})); top.position.y = 9.1; g.add(top);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 320; const x = cv.getContext('2d');
    x.fillStyle = '#1e3d6b'; x.fillRect(0, 0, 256, 320); x.strokeStyle = '#e9f4ff'; x.lineWidth = 10; x.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; x.beginPath(); x.moveTo(128 - Math.cos(a) * 62, 92 - Math.sin(a) * 62); x.lineTo(128 + Math.cos(a) * 62, 92 + Math.sin(a) * 62); x.stroke(); }   // snowflake
    x.fillStyle = '#ffcf66'; x.beginPath(); x.arc(128, 196, 18, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#ffcf66'; x.lineWidth = 14;   // one standing figure
    x.beginPath(); x.moveTo(128, 214); x.lineTo(128, 262); x.moveTo(104, 232); x.lineTo(152, 232); x.moveTo(128, 262); x.lineTo(110, 300); x.moveTo(128, 262); x.lineTo(146, 300); x.stroke();
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const cloth = new T.Mesh(new T.PlaneGeometry(2.6, 3.25, 8, 8), new T.MeshStandardMaterial({map: tex, side: T.DoubleSide, roughness: .8})); cloth.position.set(1.42, 6.9, 0); g.add(cloth); g.userData.cloth = cloth;
    const bar = new T.Mesh(new T.CylinderGeometry(.05, .05, 2.9, 8).rotateZ(Math.PI / 2), std('#7a5230')); bar.position.set(1.42, 8.55, 0); g.add(bar);
    for (const [c, a] of [['#e74c3c', 0], ['#f1c40f', 2.1], ['#3498db', 4.2]]) { const r = new T.Mesh(new T.BoxGeometry(.08, 5, .02), std(c)); r.position.set(Math.sin(a) * .2, 6.3, Math.cos(a) * .2); r.rotation.z = .15; g.add(r); }
    return g; },
  clipboard() { const g = new T.Group(); const b = new T.Mesh(new T.BoxGeometry(.9, 1.2, .05), std('#8b5a2b')); g.add(b);
    const p = new T.Mesh(new T.BoxGeometry(.78, 1.0, .02), std('#fbfbf5')); p.position.set(0, -.05, .035); g.add(p);
    for (let i = 0; i < 5; i++) { const l = new T.Mesh(new T.BoxGeometry(.55, .035, .01), std('#8aa0b8')); l.position.set(-.04, .25 - i * .16, .05); g.add(l); }   // lines, no text
    const c = new T.Mesh(new T.BoxGeometry(.4, .12, .09), std('#b8bec6', {metalness: .8, roughness: .3})); c.position.set(0, .58, .03); g.add(c); return g; },
  glasses() { const g = new T.Group(), m = std('#2b2b2b', {roughness: .3}), lens = new T.MeshStandardMaterial({color: '#cfe6ff', transparent: true, opacity: .25, roughness: .05});
    for (const s of [-1, 1]) { const r = new T.Mesh(new T.TorusGeometry(.17, .035, 8, 24), m); r.position.x = s * .23; g.add(r); const l = new T.Mesh(new T.CircleGeometry(.16, 20), lens); l.position.set(s * .23, 0, -.005); g.add(l); }
    const br = new T.Mesh(new T.BoxGeometry(.12, .035, .035), m); g.add(br); return g; },
  sun() { const g = new T.Group(), disc = new T.Mesh(new T.CircleGeometry(1, 48), glow('#ffd38a', 4.5)); disc.material.fog = false; g.add(disc);
    const halo = new T.Mesh(new T.CircleGeometry(2.6, 48), new T.MeshBasicMaterial({color: new T.Color('#ff9a4a').multiplyScalar(1.6), transparent: true, opacity: .35, depthWrite: false, toneMapped: false, fog: false})); halo.position.z = -.5; g.add(halo); g.userData.halo = halo; return g; },
};
export async function install(E, spec) {
  const {scene, camera} = E.debug, roots = E.castRoots(), items = [];
  const pivotOf = (actor, name) => { const r = roots[actor]; if (!r) return null; let hit = null; r.traverse(o => { if (!hit && o.name === name) hit = o; }); return hit ?? r; };
  for (const e of spec.sunsetProps ?? []) {
    const b = BUILD[e.kind]; if (!b) { console.error(`sunsetprops: unknown kind ${e.kind} (${Object.keys(BUILD).join(' | ')})`); continue; }
    const g = b(); g.name = 'sunsetProp:' + e.id; g.scale.setScalar(e.scale ?? 1); g.visible = false; g.traverse(o => { if (o.isMesh) { o.castShadow = e.kind !== 'sun'; o.name = o.name || 'sunsetPropPart'; } });
    if (e.attach) { const p = pivotOf(e.attach.actor, e.attach.pivot ?? 'rightShoulder'); if (!p) { console.error(`sunsetprops: ${e.id}: no actor ${e.attach.actor}`); continue; } g.position.set(...(e.attach.offset ?? [0, 0, 0])); g.rotation.set(...(e.attach.rot ?? [0, 0, 0]).map(v => v * Math.PI / 180)); g.scale.divideScalar(roots[e.attach.actor].scale.x || 1); p.add(g); }
    else { g.position.set(...e.at); g.rotation.y = (e.yaw ?? 0) * Math.PI / 180; scene.add(g); }
    items.push({e, g});
  }
  const v = new T.Vector3();
  return {items, frame(t) {
    for (const {e, g} of items) {
      const on = (e.windows ?? [[e.from ?? 0, e.until ?? 1e9]]).some(([a, b]) => t >= a && t < b); g.visible = on; if (!on) continue;
      if (e.kind === 'cake') for (const f of g.userData.flames) { f.visible = e.lit != null && t >= e.lit; f.scale.setScalar(1 + .12 * Math.sin(t * 23 + f.position.x * 9)); }
      if (e.kind === 'banner') g.userData.cloth.rotation.y = .12 * Math.sin(t * 1.7);
      if (e.kind === 'sun') {   // keyed height (world y) along its own vertical line, always facing the camera; fades as it slips under the ridge
        const ks = e.sink ?? [[0, e.at[1]]]; let y = ks[0][1]; for (let i = 1; i < ks.length; i++) { const [t0, y0] = ks[i - 1], [t1, y1] = ks[i]; if (t >= t0) y = t >= t1 ? y1 : y0 + (y1 - y0) * sm((t - t0) / (t1 - t0)); }
        g.position.set(e.at[0], y, e.at[2]); g.lookAt(camera.position); g.userData.halo.material.opacity = .35 * (e.haloK ?? 1); }
    }
  }};
}
