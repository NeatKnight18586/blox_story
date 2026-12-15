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

const RULER = arg('--ruler', null)?.split(',').map(Number);   // look-dev 4: --ruler h,floor,top (model units: head height, idle floor, rest top) → per A tile the screen y of every head-unit line (model sheet)
const STANDIN = process.argv.includes('--standin'), MASKS = process.argv.includes('--masks');   // --masks: write <tile>.masks.json/.png for scripts/v2/giantread.py   // LOCAL CODE TESTS ONLY (LESSONS 5): procedural granite + pines; the sheet refuses these tiles
const base = {slug: 'sunset-giant-lookdev2', fps: 24, format: 6, acting: 6, rig: 'r6', twos: false, faceLife: true, labels: false, world: 'stories/sunset-game/world.js',
  cues: 'engine/fixtures/acting6/cues.json', post: 'cine', grade: 'clear', look4: 'blueHour', look: 'blueHour'};
const cam = (position, target, fov) => ({from: {position, target, fov}, to: {position, target, fov}});
const shot = (id, c, extra = {}) => ({id, frames: 24, duration: 1, size: 'ws', mood: 'awe', move: 'static-drift', angle: 'eye', ...c, ...extra});

// A + B: the stage (open snowy ground) at BLUE HOUR, giant 8 studs per model unit (≈ 48 studs to the peak tops), turntable by giantYaw, faces by giantFace
// (eye ≈ model (0, 3.86, 2.21) in the hunched pose → world (0, 32.5, 17.7) at scale 8; B = a 3/4-front close-up from a little below)
const S = 8, TT = [['A1-front', 0], ['A2-34', 40], ['A3-side', 90], ['A4-back', 180]];
const stage = {...base, note: 'Sunset Giant look-dev 3 A (turntable, plain blue-hour sky) + B (faces, cool key 45 deg + 30 % fill): giantStage blue hour, giant scale 8.', location: 'giantStage', skyDist: 760, cast: {}, clouds: false,
  giant: {scale: S, at: [0, 0, 0], anim: 'idle', t0: 1.2, face: 'neutral', faceLight: {color: '#d6e6ff', i: 5, el: 45, az: 0, fill: .3}},
  shots: [...TT.map(([id]) => shot(id, cam([0, 24, id === 'A3-side' ? +(arg('--a3d', 145)) : +(arg('--ad', 200))], [0, 22, 0], 34))),   // look-dev 4: pulled back for the wider top-heavy Giant (was 150 / A3 128)
    ...['B1-neutral', 'B2-tired', 'B3-kind'].map(id => shot(id, cam(JSON.parse(arg('--bcam', '[7.6, 28.4, 51]')), [0, 29.0, 16.3], 30), {size: 'ws'}))],   // look-dev 4: B re-framed on the smaller head (eye ~ (0, 29.2, 16.3)); was [12, 28.5, 72] -> [0, 30.2, 17.7]
  worldState: {giantYaw: [...TT.map(([, y], i) => [i + .01, y]), [4.01, 0]], giantFace: [[0, 'neutral'], [4.01, 'neutral'], [5.01, 'tired'], [6.01, 'kind']], giantT: [[0, 1.2]]}};

// C: FRAME 0 — camera LOW in the snowy festival plaza looking UP; the Giant RISING behind the ridge ~1000 studs out, hands gripping two
// ridge peaks, snow sheets avalanching off its shoulders, eyes just opened; it fills the top half of the frame. Staged in festivalPlaza's own
// coordinates (camera south of the maypole, looking up the establish axis), rotated into sunsetPlaza. The location's titanCave mountain is
// moved INTO the ridge line (world opt-in giant.locationMountain). Kids frozen mid-run in chunky ice; the hero back-3/4, midground right.
const C0 = [+(arg('--cx', 22)), 2.2, 50], F0 = [-.026, -1], R0 = [1, -.026], o3 = (d, o, y = 0) => [C0[0] + F0[0] * d + R0[0] * o, y, C0[2] + F0[1] * d + R0[1] * o];
const W3 = p => { const [x, z] = rot([p[0], p[2]]); return [+x.toFixed(2), p[1], +z.toFixed(2)]; }, CAM = W3(C0);
const at = (d, o, y = 0) => W3(o3(d, o, y)), STREET = W3([0, 0, 6]);
const yawTo = (from, to) => +(Math.atan2(to[0] - from[0], to[2] - from[2]) * 180 / Math.PI).toFixed(1);   // rotation.y that turns +z toward `to`
const off = p => [+(p[0] - STREET[0]).toFixed(2), 0, +(p[2] - STREET[2]).toFixed(2)];
const tan = d => Math.tan(d * Math.PI / 180);
const PITCH = +(arg("--pitch", 13)), FOV = 60, DG = +(arg('--dg', 760)), E_TOP = +(arg('--etop', 34)), E_RIDGE = +(arg('--eridge', 17.5)), CUT = +(arg('--cut', 3.0)), TOP = 6.0;   // degrees above horizontal; model y of the ridge cut / peak tops
const GS_ = +((tan(E_TOP) - tan(E_RIDGE)) * DG / (TOP - CUT)).toFixed(2), GY = +(C0[1] + DG * tan(E_TOP) - TOP * GS_).toFixed(1);   // giant scale + root height
const GROOT = at(DG, 0), RIDGE_D = +(arg('--dr', 520)), ridgeH = d => C0[1] + d * tan(E_RIDGE);   // ridge peak height so its top sits on the E_RIDGE line
const RIDGE = [-1.25, -.9, -.55, -.2, .2, .55, .9, 1.25].map((u, i) => { const lat = u * RIDGE_D * tan(18), d = RIDGE_D + (i % 3 - 1) * 40, h = Math.round(ridgeH(d) * (1 + ((i * 37) % 7 - 3) * .03)); const p = at(d, lat); return {at: [p[0], p[2]], r: Math.round(h * .95), h, seed: 30 + i}; });
const LMTN = at(RIDGE_D + 40, -.05 * RIDGE_D), LMH = ridgeH(RIDGE_D + 60) * 1.04;
const kidAt = [[at(16 * 1.3, -3.6 * 1.3), 'LEAD'],   // look-dev 3: the front-left kid 30 % further from the camera
   [at(21, 0.6), 'LITTLE'], [at(27, -7.0), 'LEAD']], heroAt = at(27, 6.2);
const kids = kidAt.map(([p, tr], i) => ['kid' + i, tr, p, +(yawTo(p, CAM) + (i - 1) * 18).toFixed(1)]);   // running away from the giant, toward camera
const heroYaw = +(yawTo(heroAt, GROOT) - 32).toFixed(1);   // back-3/4: faces the giant, turned a little toward the camera side
const target = at(100, 0, +(C0[1] + 100 * tan(PITCH)).toFixed(1));
const C4 = {skyGlow: {k: .15, r: [.3, .15]}, floorGrade: {from: .3, to: .15, k: .75}, bloomRadius: .12};   // look-dev 3 C4 VALUE: sky band behind the head + shoulders (+15 %), plaza -25 %, lantern bloom radius .2 -> .12 (-40 %)
const frame0 = {...base, ...C4, note: 'Sunset Giant look-dev 2 C: FRAME 0 (sunsetPlaza, blue hour): low plaza camera looking up; the stone Giant rises behind the snowy ridge gripping two peaks, snow sheets slide off its shoulders, eyes just opened; kids frozen mid-run in chunky ice; the hero back-3/4 midground right.', location: 'sunsetPlaza', skyDist: 890,
  cast: {...Object.fromEntries(kids.map(([n, tr, p, yaw]) => [n, {style: 'v5', troupe: tr, at: 'street', offset: off(p), yaw, keys: [[0, 'run']], face: 'shock'}])),
    hero: {style: 'v5', troupe: 'HERO', at: 'street', offset: off(heroAt), yaw: heroYaw, keys: [[0, 'idle']], face: 'shock'}},
  giant: {standIn: STANDIN || undefined, fogK: .5, skyGlow: {up: 0}, place: {at: [GROOT[0], GROOT[2]], y: GY, yaw: yawTo(GROOT, CAM), scale: GS_, aimEyesAt: [CAM[0], CAM[2]]}, anim: 'idle', t0: 1.2, face: 'neutral', pose: {headPitch: -2, armScale: 1.0},
    grip: {L: [2.25, 2.45, 2.2], R: [-2.25, 2.45, 2.2], pole: [4.5, 4.5, -.5], curl: 70}, gripPeaks: {r: 0.0, sink: .15, dx: 0},
    ridge: RIDGE, locationMountain: {at: [LMTN[0], LMTN[2]], h: +LMH.toFixed(1)},
    // look-dev 3 C5: 4 big sheets off BOTH shoulders (peaks 5 = seed 131 left, 8 = seed 134 right; len >= .6 x the 4.0 shoulder span), 18 billows each
    avalanche: {seed: 7, period: 8, billows: 6, sheets: [   // look-dev 4 R1 (owner): billows 18 -> 6, puff x .6 (the small head no longer hides them)
      {peak: 5, at: [1.55, 5.2, .75], dir: [.4, -.5, .76], side: [.9, 0, -.45], len: 3.0, w: .85, slide: .5, puff: .3, phase: .62},
      {peak: 5, at: [1.1, 5.4, .6], dir: [.18, -.55, .82], side: [1, 0, -.2], len: 2.5, w: .7, slide: .6, puff: .27, phase: .35},
      {peak: 8, at: [-1.45, 5.0, .75], dir: [-.4, -.5, .76], side: [.9, 0, .45], len: 2.8, w: .8, slide: .5, puff: .3, phase: .74},
      {peak: 8, at: [-1.05, 5.15, .6], dir: [-.18, -.55, .82], side: [1, 0, .2], len: 2.4, w: .65, slide: .6, puff: .24, phase: .2}]},
    // look-dev 3 C5: 6 birds on the beast kit BIRD rig (CINDER's mesh, glow parts stripped, slate), ~150 studs out on the camera -> chest ray
    birds: {n: 5, chestRay: {from: CAM, d: 150, up: .55}, dir: [R0[0], 0, R0[1]], span: 34, rise: 6, size: 11, seed: 3, speed: 5, rig: {preset: 'CINDER', colors: {body: '#3b4556', dark: '#2a3240', pale: '#56627a', bone: '#9aa3b2'}}},
    iceBlocks: kids.map(([, , p, yaw]) => ({at: p, yaw, bevel: .15, bubbles: 26, edge: {pow: 1.5, k: 1}}))},   // look-dev 3: frosted white edges, inner bubbles, .15 bevel
  worldState: {giantT: [[0, 1.2]]},
  shots: [shot('C-frame0', cam(CAM, target, FOV), {size: 'ws'})]};
{ const [dx, dz] = rot([R0[0], R0[1]]); frame0.giant.birds.dir = [dx, 0, dz]; }
frame0.giant.gripPeaks.r = Math.round(GS_ * 1.3);
writeFileSync(`${DIR}/stage.json`, JSON.stringify(stage, null, 1)); writeFileSync(`${DIR}/frame0.json`, JSON.stringify(frame0, null, 1));
if (STANDIN) stage.giant.standIn = true;
if (STANDIN) writeFileSync(`${DIR}/stage.json`, JSON.stringify(stage, null, 1));
console.log('frame0: giant scale', GS_, 'root y', GY, 'dist', DG, 'ridge d', RIDGE_D, 'ridge h', RIDGE.map(r => r.h).join(','));

const TILES = [...stage.shots.map((s, i) => ({spec: `${DIR}/stage.json`, id: s.id, frame: i * 24 + 12, W: 540, H: 960, subject: ['iceGiant']})),
  {spec: `${DIR}/frame0.json`, id: 'C-frame0', frame: 12, W: 1080, H: 1920, subject: ['iceGiant', 'cast:hero'], giantOnly: ['iceGiant']}].filter(t => !ONLY || ONLY.includes(t.id) || ONLY.includes(t.id[0]));

const server = await startServer(process.cwd()), browser = await launch(), gates = {}; let page = null, cur = null;
try { for (const t of TILES) {
    if (t.spec !== cur) { await page?.close(); page = await browser.newPage(); const errs = []; page.on('pageerror', e => { errs.push(String(e).slice(0, 300)); if (process.env.IG_DEBUG) console.log('pageerror:', String(e).slice(0, 400)); }); page.on('console', m => { if (process.env.IG_DEBUG) console.log('console:', m.text().slice(0, 300)); });
      await page.goto(`${server.url}/engine/episode.html?spec=${encodeURIComponent(t.spec)}&aa=1${STANDIN ? '&standin=1' : ''}`); await page.waitForFunction(() => window.__episode, null, {timeout: +(process.env.IG_WAIT ?? 300000)}).catch(e => { throw Error(errs.join('\n') || e.message); }); cur = t.spec; }
    const r = await page.evaluate(async ([f, W, H, subject, giantOnly, mk, rl]) => { const E = window.__episode; E.renderFrame(f, W, H); const url = E.debug.renderer.domElement.toDataURL('image/png');
      const {scene, renderer, camera} = E.debug, T = await import('three');
      const inSet = (o, set) => { for (let p = o; p; p = p.parent) { if (set.includes(p.name)) return true; if (p.userData?.castName && set.includes('cast:' + p.userData.castName)) return true; } return false; };
      const heroRoot = subject.includes('cast:hero') ? (() => { let h = null; scene.traverse(o => { if (!h && (o.name === 'hero' || o.userData?.cast === 'hero' || o.userData?.name === 'hero')) h = o; }); return h; })() : null;
      const under = (o, r) => { for (let p = o; p; p = p.parent) if (p === r) return true; return false; };
      const isRidge = o => { for (let p = o; p; p = p.parent) if (['mountain', 'ridgeMountain', 'gripPeak', 'titanMountain'].includes(p.name)) return true; return false; };
      const rt = new T.WebGLRenderTarget(W / 4, H / 4), w = W / 4, h = H / 4, px = new Uint8Array(w * h * 4), white = new T.MeshBasicMaterial({color: '#ffffff'}), black = new T.MeshBasicMaterial({color: '#000000'});
      // mode 'all': subject white, every other opaque thing black (depth occluders); 'alone': subject only; 'ridge': subject + the ridge/mountains as occluders
      const pass = (sub, mode) => { const saved = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; saved.push([o, o.material, o.visible]);
          if (o.isPoints || o.isLine || o.isSprite || (o.material?.transparent && !sub(o))) { o.visible = false; return; } if (sub(o)) o.material = white; else if (mode === 'all' || (mode === 'ridge' && isRidge(o))) o.material = black; else o.visible = false; });
        const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000'); scene.fog = null; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null);
        scene.background = bg; scene.fog = fog; for (const [o, m, v] of saved) { o.material = m; o.visible = v; } let n = 0; for (let i = 0; i < w * h; i++) if (px[i * 4] > 127) n++; return n; };
      const subAll = o => inSet(o, subject) || (heroRoot && under(o, heroRoot));
      const vis = pass(subAll, 'all'), sil = pass(subAll, 'alone');
      let aboveRidge = null; if (giantOnly) { const sg = o => inSet(o, giantOnly), v = pass(sg, 'all'), rr = pass(sg, 'ridge'), al = pass(sg, 'alone'); aboveRidge = {share: v / (w * h), unoccluded: rr ? v / rr : 0, ofWhole: al ? rr / al : 0}; }
      const ray = new T.Raycaster(); ray.camera = camera; const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1],[-1,1,1],[-1,1,-1],[-1,-1,1],[-1,-1,-1]]; let clr = Infinity;
      for (const d of dirs) { ray.set(camera.position, new T.Vector3(...d).normalize()); ray.far = 50; const hit = ray.intersectObjects(scene.children, true).find(x => x.object.isMesh && x.object.visible && !x.object.material?.transparent); if (hit) clr = Math.min(clr, hit.distance); }
      rt.dispose(); const cd = camera.getWorldDirection(new T.Vector3()); const S = window.__sunset;
      // --masks (look-dev 3, scripts/v2/giantread.py): at 390 wide, depth-tested: R = giant (no avalanche), G = eyes, B = sky (no geometry); face box; bird spans
      let masks = null; if (mk) { const mw = 390, mh = Math.round(390 * H / W), mrt = new T.WebGLRenderTarget(mw, mh), mp = new Uint8Array(mw * mh * 4);
        const isAv = o => { for (let p = o; p; p = p.parent) if (p.name === 'giantAvalanche') return true; return false; };
        const mpass = sel => { const saved = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; saved.push([o, o.material, o.visible]); const k = sel(o);
            if (k === 'w') o.material = white; else if (k === 'k') o.material = black; else o.visible = false; });
          const bg = scene.background, fog = scene.fog; scene.background = new T.Color('#000'); scene.fog = null; renderer.setRenderTarget(mrt); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(mrt, 0, 0, mw, mh, mp); renderer.setRenderTarget(null);
          scene.background = bg; scene.fog = fog; for (const [o, m, v] of saved) { o.material = m; o.visible = v; } const out = new Uint8Array(mw * mh); for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) out[y * mw + x] = mp[((mh - 1 - y) * mw + x) * 4] > 127 ? 255 : 0; return out; };
        const occ = o => !(o.isPoints || o.isLine || o.isSprite || o.material?.transparent);
        const gI = mpass(o => inSet(o, ['iceGiant']) && !isAv(o) && !o.isSprite && !o.isPoints ? 'w' : occ(o) ? 'k' : null);
        const eI = mpass(o => o.name === 'giantEye' ? 'w' : occ(o) ? 'k' : null);
        const anyI = mpass(o => (o.isMesh && o.visible) ? 'w' : null);
        const cv = document.createElement('canvas'); cv.width = mw; cv.height = mh; const cx = cv.getContext('2d'), id = cx.createImageData(mw, mh);
        for (let i = 0; i < mw * mh; i++) { id.data[i * 4] = gI[i]; id.data[i * 4 + 1] = eI[i]; id.data[i * 4 + 2] = 255 - anyI[i]; id.data[i * 4 + 3] = 255; } cx.putImageData(id, 0, 0);
        const box = [Infinity, Infinity, -Infinity, -Infinity], v3 = new T.Vector3(); scene.updateMatrixWorld(true);
        scene.traverse(o => { if (!o.isMesh || !(o.name === 'giantBrow' || o.name === 'giantJaw' || o.userData.part === 'cheek' || o.userData.part === 'nose')) return; const p = o.geometry.attributes.position;
          for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(camera); const x = (v3.x + 1) / 2 * mw, y = (1 - v3.y) / 2 * mh; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); } });
        const tips = S?.birdTips?.() ?? null, birds = tips ? tips.map(([a, b]) => { const pa = a.clone().project(camera), pb = b.clone().project(camera); return {on: Math.abs(pa.x) < 1 && Math.abs(pa.y) < 1 && pa.z < 1, span: Math.hypot((pa.x - pb.x) / 2 * mw, (pa.y - pb.y) / 2 * mh)}; }).filter(b => b.on).map(b => +b.span.toFixed(2)) : null;
        masks = {size: [mw, mh], png: cv.toDataURL('image/png'), faceBox: box.map(v => +v.toFixed(1)), plaza: .3, birds}; mrt.dispose(); }
      let ruler = null; if (rl && S?.giant) { const g = S.giant, [hh, fl, top] = rl, n = Math.ceil((top - fl) / hh - 1e-6), wv = new T.Vector3(); g.root.updateMatrixWorld(true); ruler = [];
        for (let k = 0; k <= n; k++) { const y = fl + k * hh; wv.set(0, y, 0); g.root.localToWorld(wv); wv.project(camera); ruler.push([k, +((1 - wv.y) / 2 * H).toFixed(1)]); }
        wv.set(0, top, 0); g.root.localToWorld(wv); wv.project(camera); ruler.push(['H', +((1 - wv.y) / 2 * H).toFixed(1), +((top - fl) / hh).toFixed(2)]); }
      return {ruler, cam: camera.position.toArray().map(v => +v.toFixed(2)), dir: cd.toArray().map(v => +v.toFixed(2)), fov: camera.fov, url, aboveRidge, share: vis / (w * h), unoccluded: sil ? vis / sil : 0, clearance: clr, heroFound: !!heroRoot,
        standIn: !!S?.standIn, eye: S?.giant.eyeWorld().toArray().map(v => +v.toFixed(1)) ?? null, eyeNdc: S ? S.giant.eyeWorld().project(camera).toArray().slice(0, 2).map(v => +v.toFixed(3)) : null, masks}; }, [t.frame, t.W, t.H, t.subject, t.giantOnly ?? null, MASKS, t.id[0] === 'A' ? RULER : null]);
    writeFileSync(`${OUT}/${t.id}.png`, Buffer.from(r.url.split(',')[1], 'base64')); delete r.url;
    if (r.masks) { writeFileSync(`${OUT}/${t.id}.masks.png`, Buffer.from(r.masks.png.split(',')[1], 'base64')); r.masks.png = `${t.id}.masks.png`; writeFileSync(`${OUT}/${t.id}.masks.json`, JSON.stringify(r.masks)); }
    delete r.masks;
    const min = t.id.startsWith('C') ? .08 : .25; r.pass = {share: r.share >= min, unoccluded: (r.aboveRidge?.unoccluded ?? r.unoccluded) >= .9, clearance: r.clearance >= 2, ...(r.aboveRidge ? {aboveRidge20: r.aboveRidge.share >= .2} : {}), realAssets: !r.standIn};
    if (r.aboveRidge) r.note = 'C: aboveRidge.share = the Giant\'s visible pixels (depth-tested against everything: the ridge hides the rest) / frame (gate >= 0.20); aboveRidge.unoccluded = visible / Giant-with-only-the-ridge-as-occluder (foreground occlusion, gate >= 0.9)';
    r.minShare = min; gates[t.id] = r; console.log(t.id, JSON.stringify(r)); } }
finally { await browser.close(); await server.close(); }
const GATES = arg('--gates', 'review/sunset-giant/gates2.json'), prev = (() => { try { return JSON.parse(readFileSync(GATES, 'utf8')); } catch { return {}; } })();
writeFileSync(GATES, JSON.stringify({...prev, ...gates}, null, 1));
