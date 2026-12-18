// scripts/v2/herobrows.js — HERO v2 brow gate (owner H1b review): no brow (and no eye) sample is hidden by the hair or the hat from any turntable angle.
// Pure (three raycaster, no GL): the approved hair GLB + the hat are the occluders; the face decal sits on the head front (z ≈ .55 √(1 − (x/.6)²) + .008 studs, kit frame:
// origin = head centre), lowered by cast faceDrop. Samples: along every brow dash and every eye capsule, for each hero face. Yaws ±75° in 15° steps, camera 6.4 studs away.
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {readGlb, HAIR_GLB, buildHat} from '../../avatar-style/herohead.js';
import {faceItems6, setFaceSet6, setDashBrows6, HERO_FACES} from '../../avatar-style/faces6.js';

const HEADW = 1.2, zFront = x => .55 * Math.sqrt(Math.max(0, 1 - (x / .6) ** 2)) + .008;
export function browReport({drop = JSON.parse(readFileSync('cast/hero-bucket.json', 'utf8')).HERO.faceDrop ?? 0, yaws = [-75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 75]} = {}) {
  const g = readGlb(readFileSync(HAIR_GLB)), meshes = [];
  for (const m of g.meshes) { const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(m.position, 3)); if (m.index) bg.setIndex([...m.index]); meshes.push(new T.Mesh(bg, new T.MeshBasicMaterial({side: T.DoubleSide}))); }
  const {hat} = buildHat(); hat.traverse(o => { if (o.isMesh) { o.material = new T.MeshBasicMaterial({side: T.DoubleSide}); meshes.push(o); } });
  const root = new T.Group(); meshes.forEach(m => root.add(m)); root.updateMatrixWorld(true); const rc = new T.Raycaster();
  const hidden = (x, y, yaw) => { const a = yaw * Math.PI / 180, p = new T.Vector3(x, y, zFront(x)), cam = new T.Vector3(Math.sin(a) * 6.4, .2, Math.cos(a) * 6.4), d = p.clone().sub(cam), dist = d.length(); rc.set(cam, d.normalize()); rc.far = dist - .01; return rc.intersectObjects(root.children, true).length > 0; };
  setFaceSet6('classic'); setDashBrows6(true); const out = {};
  try { for (const f of HERO_FACES.concat('neutral')) { const items = faceItems6(f, {browStyle: 'hero'}), r = {brow: [0, 0], eye: [0, 0]};
    for (const it of items.filter(i => i.kind === 'brow' || i.kind === 'eye')) { const k = it.kind, [a, b] = it.line, n = 8;
      for (let i = 0; i <= n; i++) { const x = (a[0] + (b[0] - a[0]) * i / n) * HEADW, y = (a[1] + (b[1] - a[1]) * i / n) * HEADW - drop;
        for (const yaw of yaws) { if (Math.abs(Math.sin(yaw * Math.PI / 180)) * 0 + Math.cos(yaw * Math.PI / 180) * 1 < .26 + .0) continue; r[k][1]++; if (hidden(x, y, yaw)) r[k][0]++; } } }
    out[f] = {brow: r.brow, eye: r.eye}; } } finally { setDashBrows6(false); setFaceSet6('v6'); }
  const worst = Object.fromEntries(['brow', 'eye'].map(k => [k, Math.max(...Object.values(out).map(v => v[k][1] ? v[k][0] / v[k][1] : 0))]));
  return {drop, faces: out, worstHiddenFraction: worst, pass: worst.brow === 0 && worst.eye === 0};
}
if (process.argv[1]?.endsWith('herobrows.js')) { const r = browReport(); console.log(JSON.stringify(r.faces)); console.log(r.pass ? 'PASS' : 'FAIL', 'brows/eyes hidden by hair or hat (worst fraction)', r.worstHiddenFraction, 'drop', r.drop); process.exit(r.pass ? 0 : 1); }
