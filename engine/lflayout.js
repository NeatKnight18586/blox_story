// engine/lflayout.js — LAYOUT camera mode for THE LAST FLOOR board reel (opt-in: BRIEF SPEC FLAGS `camera: layout` -> scripts/v2/brief2spec.js -> layoutSpecLF).
// Pure data + maths (node + browser), no three, no DOM. Pattern: engine/ywalayout.js (branch claude/rostoriez-you-win-again), adapted to this episode's 4 scenes.
// RULE (owner 2026-12-16): COPY, DON'T SOLVE. Every cast member goes to its board pos / yaw / pose / face; the camera sits EXACTLY at camera.pos looking at
// camera.look with camera.vfov + roll (stories/last-floor/board/layout.json = the contract). No re-framing, no shot solver, no new setups.
// Scene-local board studs -> engine world by ONE rigid transform per scene (stories/last-floor/board/README.md anchors), resolved ON THE PAGE (the world's
// sun azimuth / tier heights / giant spot live there): anchor = {o: [x, y, z] (engine world of the board origin), az (deg: the ENGINE azimuth the board's -z points to)}.
//   RT / SK : o = the stalk axis at ground (0, 0, 0); az = the Roots square azimuth (dress.js sqAz = sunAz + 35 + DRESS.square.az).
//   TI-<t>  : o = the stalk axis at that island floor; az = that tier's set azimuth (sets2.js: sunAz + SETS2.tiers[t].az).
//   LF      : o = the stalk axis at the Last Floor deck top; az = the giant's facing (rig3c world: yaw 0 = +z).
// world = o + x·E + y·UP + z·N with N = −out, E = −tan, out = (sin az, 0, cos az), tan = (out.z, 0, −out.x) (a proper rotation: screen handedness kept).
// Cuts (the board's `cuts` text): the base cut at the shot's first VO word, every punch-in on its CAPS word (same camera, fov narrowed), every named insert on
// its word (INS below: board-local cameras in the same marks; 39 cuts to the Gold page). Shots 1–3 = the approved hook tiles R1a / R2b / R3b, as they are.
export const D = Math.PI / 180;
export const norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, '').replace(/'/g, '');
// ---- the transform (pure) ----
export const outOf = az => [Math.sin(az * D), 0, Math.cos(az * D)];
export function toEngine(A, p) { const o = outOf(A.az), t = [o[2], 0, -o[0]], E = [-t[0], 0, -t[2]], N = [-o[0], 0, -o[2]];
  return [0, 1, 2].map(i => +(A.o[i] + p[0] * E[i] + (i === 1 ? p[1] : 0) + p[2] * N[i]).toFixed(4) + 0); }
export const yawEngine = (A, yaw) => +(((yaw + A.az - 180) % 360 + 540) % 360 - 180).toFixed(3);   // degrees (three's Ry: facing (sin, cos))
export const fromEngine = (A, w) => { const o = outOf(A.az), t = [o[2], 0, -o[0]], E = [-t[0], 0, -t[2]], N = [-o[0], 0, -o[2]], d = [w[0] - A.o[0], w[1] - A.o[1], w[2] - A.o[2]];
  return [d[0] * E[0] + d[2] * E[2], d[1], d[0] * N[0] + d[2] * N[2]].map(v => +v.toFixed(4) + 0); };
// ---- scenes -> pages (parts/locations/lfb*.json: the dressed reel pages + &board=1, the quick dressing fixes) ----
export const PAGE = {RT: 'lfbBase', SK: 'lfbTiers', TI: 'lfbTiers', LF: 'lfbSky'};
export const HOOK = {1: {tile: 'R1a', loc: 'lfbBase'}, 2: {tile: 'R2b', loc: 'lfbBase'}, 3: {tile: 'R3b', loc: 'lfbHigh'}};   // the approved hook frames (hook-shots.json), as they are
export const sceneKind = s => s.startsWith('TI-') ? 'TI' : s;
export const pageOf = (n, scene) => HOOK[n]?.loc ?? PAGE[sceneKind(scene)];
// LIGHT BY RANK (REEL 2 TIERLIGHT, engine/presets/lastfloor.js): the place's trim + colour correction on the shared post
export const lightOf = (scene, camY = 0) => scene === 'LF' ? 'sky' : scene.startsWith('TI-') ? scene.slice(3) : scene === 'SK' ? (camY > 845 ? 'gold' : camY > 625 ? 'white' : camY > 400 ? 'rain' : camY > 175 ? 'mist' : 'roots') : 'roots';
// ---- board who / pose / face -> the real cast + clips (stories/last-floor/CAST.md; the giant = GIANT_V3D hug / wave on the giant page) ----
export const ROLE = {hero: 'hero', crest: 'crest', mom: 'mom', dad: 'dad', goldkid: 'goldkid', new13: 'new13', giant: 'giant', town: 'town'};
export const POSE = {stand: 'idle', climb: 'climb', cling: 'climb', reach: 'point', wave: 'wave', crouch: 'kneel', armsUp: 'cheer', wring: 'shiver', cross: 'armsCrossed', point: 'point', handUp: 'pointUp', hug: 'eggHold', lookUp: 'lookUp'};
export const CROWD_POSE = {stand: 'idle', climb: 'cheer', cling: 'cheer', reach: 'point', wave: 'wave', armsUp: 'cheer', point: 'point', handUp: 'wave', crouch: 'idle', wring: 'hips', cross: 'hips'};   // look5 CROWD_POSES
export const FACE = {open: 'neutral', smile: 'smile', scared: 'scared', wide: 'awe', sad: 'sad_soft', closed: 'sleepy', smug: 'smirk', calm: 'warm', yell: 'yell', happy: 'smile'};   // faces6 names / aliases (Face Pack)
export const GIANT_POSE = {hug: 'hugLow', wave: 'waveLow'};
export const SCARF = scene => scene.startsWith('TI-') ? scene.slice(3).toUpperCase() : 'ROOTS';
// ---- moves (pure in the shot's u): the board camera is the START; push 8 % of the lens→look distance along the view ray, etc. ----
export const MOVE = {'push in': {dolly: .08}, 'push out': {dolly: -.08}, 'slow push': {dolly: .05}, drift: {side: .04}, pan: {pan: 6}, rise: {rise: .06}, 'tilt up': {tilt: true}, static: {}};
const sm = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map(v => v * k), len = a => Math.hypot(...a);
// cam (board-local {pos, look, vfov, roll}) at shot-u -> board-local {pos, look, vfov, roll}; tiltTo = the look's end height (tilt up) reached at uLand
export function camAt(cam, move, u, {tiltTo = null, uLand = 1, fovK = 1} = {}) {
  const M = MOVE[move] ?? {}, f = sub(cam.look, cam.pos), d = len(f), fw = mul(f, 1 / d), right = [-fw[2], 0, fw[0]], rl = len(right) || 1, r = mul(right, 1 / rl), k = sm(u);
  let pos = cam.pos.slice(), look = cam.look.slice();
  if (M.dolly) { const s = M.dolly * Math.min(d, 220) * k; pos = add(pos, mul(fw, s)); look = add(look, mul(fw, s)); }
  if (M.side) { const s = M.side * Math.min(d, 220) * k; pos = add(pos, mul(r, s)); look = add(look, mul(r, s)); }
  if (M.rise) { const s = M.rise * Math.min(d, 220) * k; pos = add(pos, [0, s, 0]); look = add(look, [0, s, 0]); }
  if (M.pan) { const a = M.pan * D * (k - .5), c = Math.cos(a), sn = Math.sin(a), v = sub(look, pos); look = add(pos, [v[0] * c + v[2] * sn, v[1], -v[0] * sn + v[2] * c]); }
  if (M.tilt && tiltTo != null) { const kk = sm(Math.min(1, u / Math.max(.05, uLand))); look = [look[0], look[1] + (tiltTo - look[1]) * kk, look[2]]; }
  const vfov = 2 * Math.atan(Math.tan(cam.vfov * D / 2) * fovK) / D;
  return {pos: pos.map(v => +v.toFixed(4)), look: look.map(v => +v.toFixed(4)), vfov: +vfov.toFixed(3), roll: cam.roll ?? 0};
}
export const fovOfPunch = pct => 1 - pct;
// ---- the VO words of each board shot in cues.json (sequential match) ----
export function flatWords(cues) { const out = []; for (const L of cues.lines ?? []) for (const w of L.words ?? []) out.push({w: w.w, n: norm(w.w), start: w.start, end: w.end}); return out; }
export function matchShots(shots, words) {
  let cur = 0; const out = [];
  for (const s of shots) { const toks = s.vo.split(/\s+/).map(t => ({raw: t.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, ''), n: norm(t)})).filter(t => t.n);
    let i0 = -1; for (let i = cur; i < words.length && i0 < 0; i++) { let ok = true; for (let k = 0; k < Math.min(3, toks.length); k++) if (words[i + k]?.n !== toks[k].n) { ok = false; break; } if (ok) i0 = i; }
    if (i0 < 0) { out.push({shot: s.shot, error: `vo "${s.vo.slice(0, 40)}…" not found in cues.json after word ${cur}`}); continue; }
    const ws = words.slice(i0, i0 + toks.length), caps = toks.map((t, k) => ({...t, k})).filter(t => /^[A-Z][A-Z']+$/.test(t.raw) && t.raw.length >= 2).map(t => ({word: t.raw, t: ws[t.k]?.start ?? null}));
    out.push({shot: s.shot, i0, n: toks.length, start: ws[0].start, end: ws.at(-1).end, words: ws.map(w => ({w: w.w, n: w.n, t: w.start})), caps}); cur = i0 + toks.length; }
  return out;
}
// ---- INSERTS (board `cuts` text): board-local cameras on the shot's own marks; `scene` switches the page (39: Crest on his Gold balcony) ----
const C = (pos, look, vfov, roll = 0) => ({pos, look, vfov, roll});
export const INS = {
  4: {word: 'stop', name: 'hand-standin', punch: .35, standin: 'insert "a kid\'s hand stops on a leaf, scarf round the wrist": no hand / leaf insert in the kit; a 35 % punch on the board camera at STOP (fix list)'},
  36: {word: 'heavier', name: 'topdown', cam: C([-24, 70, -66], [0, -760, -150], 50), move: 'push in', standin: 'TOP-DOWN down the stalk: the giant page has no tier crowds and no bend; the camera looks down the stalk from the Last Floor rim (fix list)'},
  38: {word: 'believed', name: 'goldkid-up', cam: C([-10, -208.2, -181.2], [-10, -211.4, -190], 40), move: 'push in', cast: [{who: 'goldkid', pos: [-10, -216, -190], yaw: 0, scale: 1, pose: 'lookUp', face: 'smile'}], standin: 'the Gold kid looks up and smiles (no nod / start-down clip); she stands at Gold height on the giant page (no Gold island there)'},
  39: {word: 'crest', name: 'crest-balcony', scene: 'TI-gold', cam: C([-1.5, 35.5, -116.5], [0, 36.4, -105.5], 40), move: 'push in', cast: [{who: 'crest', pos: [0, 32.2, -105.5], yaw: 180, scale: 1, pose: 'stand', face: 'sad'}]},
  40: {word: 'took', name: 'hands', cam: C([.8, 4.7, -156.2], [0, 3.7, -150], 34), move: 'push in', pose: {hero: 'point', crest: 'point'},
    cast: [{who: 'hero', pos: [-2.3, 0, -150], yaw: 90, scale: 1, pose: 'reach', face: 'smile'}, {who: 'crest', pos: [2.3, 0, -150], yaw: 270, scale: 1, pose: 'reach', face: 'sad'}]},   // the two marks a step closer (the hands meet in frame)
};
export const TILT = {7: {word: 'sun', to: 905}};   // 7: tilt up from White, landing on the Gold deck at SUN (the look rises to y 905, board-local)
export const punchesOf = cuts => { const out = []; for (const m of (cuts ?? '').matchAll(/punch (?:(\d+)% )?on ((?:"[^"]+"(?:\s*and\s*)?)+)/g)) { const ws = [...m[2].matchAll(/"([^"]+)"/g)].map(x => x[1]); ws.forEach((w, k) => out.push({word: w, pct: (m[1] ? +m[1] : 15) / 100 * (k + 1)})); } return out; };
// ---- the spec (pure): board + cues -> episode.json (one spec shot per CUT; `lay` carries the board data the page copies) ----
export function layoutSpecLF(layout, cues, {slug = 'last-floor', fps = 30, end = null} = {}) {
  const errors = [], soft = [], words = flatWords(cues), M = matchShots(layout.shots, words), end0 = end ?? +(cues.duration + .6).toFixed(3), cuts = [];
  for (const m of M) if (m.error) errors.push(`shot ${m.shot}: ${m.error}`);
  const ok = M.filter(m => !m.error), startOf = n => n === 1 ? 0 : +(ok.find(m => m.shot === n)?.start ?? NaN).toFixed(3);
  layout.shots.forEach((L, i) => {
    const m = ok.find(x => x.shot === L.shot); if (!m) return;
    const t0 = startOf(L.shot), nx = layout.shots[i + 1], t1 = nx ? startOf(nx.shot) : end0, dur = +(t1 - t0).toFixed(3), wordT = w => { const x = m.words.find(q => q.n === norm(w)); return x ? +x.t.toFixed(3) : null; };
    const base = {n: L.shot, scene: L.scene, size: L.size, move: L.move, vo: L.vo, rows: L.rows, shotT0: t0, shotDur: dur, cam: L.camera, cast: L.cast, props: L.props, note: L.note, caps: m.caps.map(c => ({...c, t: c.t == null ? null : +c.t.toFixed(3)}))};
    const list = [{t: t0, kind: 'base', name: 'base', fovK: 1}];
    for (const p of punchesOf(L.cuts)) { const t = wordT(p.word); if (t == null) { errors.push(`shot ${L.shot}: punch word "${p.word}" not spoken in its VO`); continue; } list.push({t, kind: 'punch', name: `punch ${Math.round(p.pct * 100)}%`, word: p.word, fovK: fovOfPunch(p.pct)}); }
    const I = INS[L.shot]; if (I) { const t = wordT(I.word); if (t == null) errors.push(`shot ${L.shot}: insert word "${I.word}" not spoken`); else list.push({t, kind: I.punch ? 'punch' : 'ins', name: I.name, word: I.word.toUpperCase(), fovK: I.punch ? fovOfPunch(I.punch) : 1, ins: I.punch ? null : I, standin: I.standin ?? null}); }
    list.sort((a, b) => a.t - b.t);
    const tilt = TILT[L.shot] ? {to: TILT[L.shot].to, uLand: Math.min(1, Math.max(.2, ((wordT(TILT[L.shot].word) ?? t1) - t0) / dur))} : null;
    list.forEach((c, k) => { const id = `S${String(L.shot).padStart(2, '0')}${list.length > 1 ? 'abcdefgh'[k] : ''}`, hook = HOOK[L.shot]?.tile ?? null, scene = c.ins?.scene ?? L.scene;
      const loc = c.ins?.scene ? PAGE[sceneKind(c.ins.scene)] : pageOf(L.shot, L.scene), cam = c.ins?.cam ?? L.camera;
      cuts.push({id, at: +c.t.toFixed(3), loc, size: L.size, move: c.ins?.move ?? L.move, vo: L.vo, why: `${id} board shot ${L.shot} ${scene} ${L.size} ${c.ins?.move ?? L.move} · ${c.name}${c.word ? ' on ' + c.word : ''}`.slice(0, 200), see: [L.note],
        lay: {...base, scene, kind: c.kind, name: c.name, word: c.word ?? null, fovK: +c.fovK.toFixed(4), hook, cam, insCast: c.ins?.cast ?? null, insPose: c.ins?.pose ?? null, standin: c.standin ?? null, tilt: c.ins ? null : tilt,
          light: lightOf(scene, (c.ins?.cam ?? L.camera).pos[1] + (scene === 'SK' ? 0 : 0))}}); });
  });
  for (let k = 0; k < cuts.length; k++) { const nx = cuts[k + 1]?.at ?? end0; if (!(nx > cuts[k].at)) errors.push(`${cuts[k].id}: starts at ${cuts[k].at}, not before the next cut (${nx})`); if (nx - cuts[k].at < .3) soft.push(`${cuts[k].id}: cut ${(nx - cuts[k].at).toFixed(2)} s (< .3 s)`); }
  for (const s of layout.shots) { const m = ok.find(x => x.shot === s.shot); if (m && !m.caps.length) soft.push(`shot ${s.shot}: no CAPS word in its VO`); }
  const locations = [...new Set(cuts.map(c => c.loc))];
  const spec = {slug, preset: 'lastfloor', camera: 'layout', post: 'cine', fps, end: end0, format: 6, labels: false, hero: 'hero', synthetic: !!cues.synthetic,
    note: `Written by scripts/v2/brief2spec.js (preset lastfloor, camera: layout = engine/lflayout.js) from stories/${slug}/board/layout.json (${layout.shots.length} board shots, ${cuts.length} cuts). Edit the board, not this file.`,
    brief: {title: layout.title, board: layout.version}, locations, cast: {hero: {file: 'cast/hero-beanie.json'}}, emphasis: ok.flatMap(m => m.caps.filter(c => c.t != null).map(c => ({word: c.word.toLowerCase(), t: +c.t.toFixed(3), shot: m.shot}))),
    shots: cuts};
  return {spec, errors, soft};
}
