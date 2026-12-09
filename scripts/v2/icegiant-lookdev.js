// scripts/v2/icegiant-lookdev.js — Sunset Giant GIANT LOOK-DEV: writes the look-dev specs (stories/sunset-game/lookdev/*.json; world =
// stories/sunset-game/world.js = the village world + parts/icegiant.js, the same code path an episode uses), renders every tile through
// engine/episode.html and measures the LESSONS 2 gates per tile on the live scene after the frame:
//   share      = subject pixels visible in the frame (depth-tested against everything) / frame
//   unoccluded = visible subject pixels / subject-only silhouette pixels (depth test vs. the rest of the scene)
//   clearance  = nearest static geometry to the camera (14 rays; points / lines / transparent excluded) in studs
// Subject = the giant (A, B) or giant + hero (C). Out: renders/sunset-giant/<tile>.png + review/sunset-giant/gates.json.
//   node scripts/v2/icegiant-lookdev.js [--only A1,C] [--out renders/sunset-giant]
import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {startServer} from './server.js';
import {launch} from './browser.js';
import {rot} from './sunset-location.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'renders/sunset-giant'), ONLY = arg('--only', null)?.split(','), DIR = 'stories/sunset-game/lookdev';
mkdirSync(OUT, {recursive: true}); mkdirSync(DIR, {recursive: true}); mkdirSync('review/sunset-giant', {recursive: true});

const base = {slug: 'sunset-giant-lookdev', fps: 24, format: 6, acting: 6, rig: 'r6', twos: false, faceLife: true, labels: false, world: 'stories/sunset-game/world.js',
  cues: 'engine/fixtures/acting6/cues.json', post: 'cine', grade: 'clear', look4: 'dusk', look: 'dawn'};
const cam = (position, target, fov) => ({from: {position, target, fov}, to: {position, target, fov}});
const shot = (id, c, extra = {}) => ({id, frames: 24, duration: 1, size: 'ws', mood: 'awe', move: 'static-drift', angle: 'eye', ...c, ...extra});

// A + B: the stage (open snowy ground), giant 8 studs per model unit (≈ 50 studs tall), turntable by giantYaw, faces by giantFace
const S = 8, TT = [['A1-front', 0], ['A2-34', 40], ['A3-side', 90], ['A4-back', 180]];
const stage = {...base, note: 'Sunset Giant look-dev A (turntable) + B (faces): giantStage dusk, giant scale 8.', location: 'giantStage', skyDist: 760, cast: {},
  giant: {scale: S, at: [0, 0, 0], anim: 'idle', t0: .4, face: 'neutral', snowFall: false},
  shots: [...TT.map(([id]) => shot(id, cam([0, 27, 112], [0, 25, 0], 34))),
    ...['B1-neutral', 'B2-tired', 'B3-smile'].map(id => shot(id, cam([-1.2, 38.6, 45], [-3.4, 37.0, 13], 30), {size: 'cu'}))],
  worldState: {giantYaw: [...TT.map(([, y], i) => [i + .01, y]), [4.01, 0]], giantFace: [[0, 'neutral'], [4.01, 'neutral'], [5.01, 'tired'], [6.01, 'smile']], giantT: [[0, .4]]}};

// C: FRAME 0 — festival plaza at dusk, lantern strings, the giant RISING behind the snowy ridge (backlit by the low sun), 3 kids frozen
// mid-run in clear ice blocks, the hero foreground right.
// staged in festivalPlaza's own coordinates (camera south of the maypole, looking up the establish axis), then rotated into sunsetPlaza
const C0 = [10, 3.2, 50], F0 = [-.026, -1], R0 = [1, -.026], o3 = (d, o) => [C0[0] + F0[0] * d + R0[0] * o, 0, C0[2] + F0[1] * d + R0[1] * o];
const W3 = p => { const [x, z] = rot([p[0], p[2]]); return [x, p[1], z]; }, CAM = W3(C0), FW = rot(F0);
const at = (d, o) => W3(o3(d, o)), STREET = W3([0, 0, 6]), PEAK = W3([0, 200, -270]);
const yawTo = (from, to) => +(Math.atan2(to[0] - from[0], to[2] - from[2]) * 180 / Math.PI).toFixed(1);   // actor rotation.y: rest faces +z
const off = p => [+(p[0] - STREET[0]).toFixed(2), 0, +(p[2] - STREET[2]).toFixed(2)];
const kidAt = [[at(17, -3.5), 'LEAD'], [at(23, 1.5), 'LITTLE'], [at(29, -6.5), 'LEAD']], heroAt = at(10.5, 3.3);
const kids = kidAt.map(([p, tr], i) => ['kid' + i, tr, p, +(yawTo(p, CAM) + (i - 1) * 25).toFixed(1)]);   // running away from the giant, toward camera
const heroYaw = (() => { const toCam = yawTo(heroAt, CAM), toG = yawTo(heroAt, PEAK); let d = toG - toCam; while (d > 180) d -= 360; while (d < -180) d += 360; return +(toCam + d * .3).toFixed(1); })();
const target = [+(CAM[0] + FW[0] * 100).toFixed(1), +(CAM[1] + 100 * Math.tan(12 * Math.PI / 180)).toFixed(1), +(CAM[2] + FW[1] * 100).toFixed(1)];
// a jagged RIDGE (library titan peaks) every 40 studs across the giant's shoulders: saddles ≈ 160, so only head + shoulders clear it
const RIDGE = [-200, -160, -120, -80, -40, 40, 80, 120, 160, 200].map((side, i) => ({side, back: (i % 3) * 6 - 6, r: 150, h: Math.round(200 - Math.abs(side) * .12 - (i % 2) * 12), seed: 30 + i}));
// giant root BEHIND the mountain centre (its face is 1.72 model units forward of the root); LIFT so its shoulder line sits on the ridge line as
// the camera sees it (a nearer ridge hides more of a farther giant): apparent ridge height at the shoulder's distance, + 6
const MTN = W3([0, 0, -270]), BEHIND = 190, TW = [-MTN[0], -MTN[2]].map(v => v / Math.hypot(MTN[0], MTN[2])), ROOT = [MTN[0] - TW[0] * BEHIND, MTN[2] - TW[1] * BEHIND];
const dR = Math.hypot(MTN[0] - CAM[0], MTN[2] - CAM[2]), dS = Math.hypot(ROOT[0] + TW[0] * 25 - CAM[0], ROOT[1] + TW[1] * 25 - CAM[2]), RIDGE_H = 196, APPARENT = CAM[1] + (RIDGE_H - CAM[1]) * dS / dR, LIFT = Math.round(APPARENT - 200 - 22);   // ridge cuts at the upper chest (beard tips hidden)
const frame0 = {...base, note: 'Sunset Giant look-dev C: FRAME 0 still (sunsetPlaza dusk): the giant rises behind the snowy ridge into the low sun; 3 kids frozen mid-run in ice; the hero foreground right.', location: 'sunsetPlaza', skyDist: 760,
  cast: {...Object.fromEntries(kids.map(([n, tr, p, yaw]) => [n, {style: 'v5', troupe: tr, at: 'street', offset: off(p), yaw, keys: [[0, 'run']], face: 'shock'}])),
    hero: {style: 'v5', troupe: 'HERO', at: 'street', offset: off(heroAt), yaw: heroYaw, keys: [[0, 'idle']], face: 'shock'}},
  giant: {rise: true, behind: BEHIND, lift: LIFT, anim: 'idle', t0: 1.2, face: 'neutral', slide: {n: 700, size: 26, spread: .45}, snowFallN: 600, snowFallSize: 14, fog: false,
    ridge: RIDGE,
    iceBlocks: kids.map(([, , p, yaw]) => ({at: p, yaw}))},
  shots: [shot('C-frame0', cam(CAM, target, 62), {size: 'xw'})]};
writeFileSync(`${DIR}/stage.json`, JSON.stringify(stage, null, 1)); writeFileSync(`${DIR}/frame0.json`, JSON.stringify(frame0, null, 1));

const TILES = [...stage.shots.map((s, i) => ({spec: `${DIR}/stage.json`, id: s.id, frame: i * 24 + 12, W: 540, H: 960, subject: ['iceGiant']})),
  {spec: `${DIR}/frame0.json`, id: 'C-frame0', frame: 12, W: 1080, H: 1920, subject: ['iceGiant', 'cast:hero'], above: Math.round(APPARENT + 4)}].filter(t => !ONLY || ONLY.includes(t.id) || ONLY.includes(t.id[0]));

const server = await startServer(process.cwd()), browser = await launch(), gates = {}; let page = null, cur = null;
try { for (const t of TILES) {
    if (t.spec !== cur) { await page?.close(); page = await browser.newPage(); const errs = []; page.on('pageerror', e => { errs.push(String(e).slice(0, 300)); if (process.env.IG_DEBUG) console.log('pageerror:', String(e).slice(0, 400)); }); page.on('console', m => { if (process.env.IG_DEBUG) console.log('console:', m.text().slice(0, 300)); });
      await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(t.spec)}&aa=1`); await page.waitForFunction(() => window.__episode, null, {timeout: +(process.env.IG_WAIT ?? 300000)}).catch(e => { throw Error(errs.join('\n') || e.message); }); cur = t.spec; }
    const r = await page.evaluate(async ([f, W, H, subject, above]) => { const E = window.__episode; E.renderFrame(f, W, H); const url = E.debug.renderer.domElement.toDataURL('image/png');
      const {scene, renderer, camera} = E.debug, T = await import('three');
      const isSub = o => { for (let p = o; p; p = p.parent) { if (subject.includes(p.name)) return true; if (p.userData?.castName && subject.includes('cast:' + p.userData.castName)) return true; } return false; };
      // cast roots: episode actors carry their name somewhere up the chain; fall back to the hero group named like the cast key
      const heroRoot = subject.includes('cast:hero') ? (() => { let h = null; scene.traverse(o => { if (!h && (o.name === 'hero' || o.userData?.cast === 'hero' || o.userData?.name === 'hero')) h = o; }); return h; })() : null;
      const sub = o => isSub(o) || (heroRoot && (() => { for (let p = o; p; p = p.parent) if (p === heroRoot) return true; return false; })());
      const rt = new T.WebGLRenderTarget(W / 4, H / 4), w = W / 4, h = H / 4, px = new Uint8Array(w * h * 4), white = new T.MeshBasicMaterial({color: '#ffffff'}), black = new T.MeshBasicMaterial({color: '#000000'});
      const pass = (hideOthers) => { const saved = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; saved.push([o, o.material, o.visible]);
          if (o.isPoints || o.isLine || o.isSprite || (o.material?.transparent && !sub(o))) { o.visible = false; return; } if (sub(o)) o.material = white; else if (hideOthers) o.visible = false; else o.material = black; });
        const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000'); scene.fog = null; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null);
        scene.background = bg; scene.fog = fog; for (const [o, m, v] of saved) { o.material = m; o.visible = v; } let n = 0; for (let i = 0; i < w * h; i++) if (px[i * 4] > 127) n++; return n; };
      const vis = pass(false), sil = pass(true);
      let aboveRidge = null; if (above !== null) { const plane = new T.Plane(new T.Vector3(0, 1, 0), -above), wasClip = renderer.localClippingEnabled; renderer.localClippingEnabled = true; white.clippingPlanes = [plane];   // the giant's part above the ridge line (y > above) vs the hero kept whole
        const keepHero = sub; const v2 = pass(false), s2 = pass(true); white.clippingPlanes = null; renderer.localClippingEnabled = wasClip; aboveRidge = {share: v2 / (w * h), unoccluded: s2 ? v2 / s2 : 0}; }
      const ray = new T.Raycaster(), dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1],[-1,1,1],[-1,1,-1],[-1,-1,1],[-1,-1,-1]]; let clr = Infinity;
      for (const d of dirs) { ray.set(camera.position, new T.Vector3(...d).normalize()); ray.far = 50; const hit = ray.intersectObjects(scene.children, true).find(x => x.object.isMesh && x.object.visible && !x.object.material?.transparent); if (hit) clr = Math.min(clr, hit.distance); }
      rt.dispose(); const cd = camera.getWorldDirection(new T.Vector3()); return {cam: camera.position.toArray().map(v => +v.toFixed(2)), dir: cd.toArray().map(v => +v.toFixed(2)), fov: camera.fov, url, aboveRidge, share: vis / (w * h), unoccluded: sil ? vis / sil : 0, clearance: clr, heroFound: !!heroRoot, eye: window.__sunset?.giant.eyeWorld().toArray().map(v => +v.toFixed(2)) ?? null}; }, [t.frame, t.W, t.H, t.subject, t.above ?? null]);
    writeFileSync(`${OUT}/${t.id}.png`, Buffer.from(r.url.split(',')[1], 'base64')); delete r.url;
    const min = t.id.startsWith('C') ? .08 : .25; r.pass = {share: r.share >= min, unoccluded: (r.aboveRidge?.unoccluded ?? r.unoccluded) >= .9, clearance: r.clearance >= 2}; if (r.aboveRidge) r.note = 'C: the giant rises behind the ridge by design; unoccluded is judged on its part above the ridge line (y > 196) + the hero; full-body figure kept as `unoccluded`'; r.minShare = min; gates[t.id] = r; console.log(t.id, JSON.stringify(r)); } }
finally { await browser.close(); await server.close(); }
const prev = (() => { try { return JSON.parse(readFileSync('review/sunset-giant/gates.json', 'utf8')); } catch { return {}; } })();
writeFileSync('review/sunset-giant/gates.json', JSON.stringify({...prev, ...gates}, null, 1));
