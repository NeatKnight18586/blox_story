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
// CLAY v2b (opt-in, layout v2 only): the BOOKEND 45 = the R1a set-up (the approved worm's-eye) with the board's rise; hookOf(n, v2) = the hook tile of a setup
export const HOOK_V2 = {45: {tile: 'R1a', loc: 'lfbBase', bookend: true}};
export const hookOf = (n, v2 = false) => HOOK[n] ?? (v2 ? HOOK_V2[n] : null) ?? null;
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
// ---- LAYOUT v2 beats (opt-in: layout.v2 + shot.beats; v1 boards unchanged): beats[k] = {word, do, punch?, camera?, cast?: {who: {pose?, face?, yaw?}}}.
// Each beat is a cut on its word (matched in order inside the shot's own words): `punch` = the CURRENT camera, fov narrowed; `camera` = a NEW camera on the same marks
// (fov key `fov` or `vfov`); `cast` = changes from that word, cumulative through the shot (a cast-only beat keeps the camera: `cut: false`, same picture, new acting).
export const camOf = c => c ? {pos: c.pos, look: c.look, vfov: c.vfov ?? c.fov, roll: c.roll ?? 0} : c;
export function applyCast(cast, ch) { if (!ch) return cast; return cast.map(c => ch[c.who] ? {...c, ...Object.fromEntries(Object.entries(ch[c.who]).filter(([k]) => ['pose', 'face', 'yaw', 'pos'].includes(k)))} : c); }
export function beatsOf(L, m, errors = []) { const out = []; let cam = camOf(L.camera), cast = L.cast, from = 1, held = 1;   // REEL v2D: `held` = the punch in force; a cast-only beat (no cut) keeps it, a new camera resets it
  for (const [k, b] of (L.beats ?? []).entries()) { const n = norm(b.word), i = m.words.findIndex((w, j) => j >= from && w.n === n);
    if (i < 0) { errors.push(`shot ${L.shot}: beat word "${b.word}" not spoken in its VO (after word ${from})`); continue; } from = i + 1;
    let fovK = held, kind = 'pose'; if (b.camera) { cam = camOf(b.camera); kind = 'cam'; fovK = 1; } if (b.punch != null) { fovK = fovOfPunch(+b.punch); kind = b.camera ? 'cam' : 'punch'; } held = fovK;
    if (b.cast) { for (const w of Object.keys(b.cast)) if (!cast.some(c => c.who === w)) errors.push(`shot ${L.shot}: beat "${b.word}" changes ${w}, who is not in the shot's cast`); cast = applyCast(cast, b.cast); }
    out.push({...(b.expect ? {expect: b.expect, ...(b.expectEnd ? {expectEnd: b.expectEnd} : {})} : {}), t: +m.words[i].t.toFixed(3), kind, name: `beat ${k + 1}${b.punch != null ? ' punch ' + Math.round(b.punch * 100) + '%' : ''}${b.camera ? ' camera' : ''}${b.cast ? ' cast' : ''}`, word: b.word.toUpperCase(), fovK, beat: k + 1, cam, cast, do: b.do, cut: !!(b.camera || b.punch != null)}); }
  return out; }
// ---- LAYOUT v3 (opt-in `v3: true`, MOTION KIT engine/acts.js; v1 / v2 boards unchanged): the board's acts ride on the cast entries (`act: [...]`, kept as they are),
// plus the shot's spoken words (acts keyed to a word), the end marks (`expectEnd`: the LAST frame's boxes), the per-shot light (`light: {fill, key}`) and the
// caption switch (`captions: false` on a shot keeps its words off screen). This adapter only carries board data; the motion lives in engine/acts.js.
// BOARD v3 (opt-in, layout v3 only): `hooks: false` = board cameras on 1-3 + 45 (no hook tiles); `captionStyle` = the LOCKED caption style for captions.py + assemble.py
// (then no white acts-captions burn: that stays the motion test's); shot `tilt: {to, word?}` = the tilt-up target (board y) landing on word; `cutGate: true` = GATE v3 per cut
// (each cut's first / last frame vs the plan's marks at that frame); beat `expect` / `expectEnd` = that cut's own boxes (the shot's expect / expectEnd = its BASE cut's).
export function v3Of(L, m) { return {v3: true, words: m.words.map(w => ({w: w.w, n: w.n, t: +w.t.toFixed(3)})), ...(L.expectEnd ? {expectEnd: L.expectEnd} : {}), ...(L.light ? {fill: L.light} : {}), ...(L.captions === false ? {captions: false} : {})}; }
// ---- the spec (pure): board + cues -> episode.json (one spec shot per CUT; `lay` carries the board data the page copies) ----
export function layoutSpecLF(layout, cues, {slug = 'last-floor', fps = 30, end = null, clay = false, clayHooks = false, hideNear = null, townFaces = false} = {}) {   // townFaces (opt-in, REEL v2B): every 'town' extra wears its board face (eplayout -> dress crowdAt -> crowd5 packFace)   // clayHooks (opt-in, CLAY v2b): clay renders the hook tiles of 1-3 + the v2 bookend 45 (what the reel uses); hideNear (opt-in, v2): studs   // clay (opt-in, BOARD v2 PREP): one base cut per board shot, the board camera even on 1-3 (scripts/v2/lf-clay.js)
  const errors = [], soft = [], words = flatWords(cues), M = matchShots(layout.shots, words), end0 = end ?? +(cues.duration + .6).toFixed(3), cuts = [];
  for (const m of M) if (m.error) errors.push(`shot ${m.shot}: ${m.error}`);
  const ok = M.filter(m => !m.error), startOf = n => n === 1 ? 0 : +(ok.find(m => m.shot === n)?.start ?? NaN).toFixed(3);
  layout.shots.forEach((L, i) => {
    const m = ok.find(x => x.shot === L.shot); if (!m) return;
    const t0 = startOf(L.shot), nx = layout.shots[i + 1], t1 = nx ? startOf(nx.shot) : end0, dur = +(t1 - t0).toFixed(3), wordT = w => { const x = m.words.find(q => q.n === norm(w)); return x ? +x.t.toFixed(3) : null; };
    const base = {n: L.shot, scene: L.scene, ...(L.giant ? {giant: L.giant} : {}), size: L.size, move: L.move, vo: L.vo, rows: L.rows, shotT0: t0, shotDur: dur, cam: L.camera, cast: L.cast, props: L.props, note: L.note, ...(L.expect ? {expect: L.expect} : {}), ...(layout.v3 ? v3Of(L, m) : {}), ...(L.state ? {state: L.state} : {}), ...((L.clear ?? layout.clear) != null ? {clear: L.clear ?? layout.clear} : {}), caps: m.caps.map(c => ({...c, t: c.t == null ? null : +c.t.toFixed(3)}))};
    const list = [{t: t0, kind: 'base', name: 'base', fovK: 1}], B2 = layout.v2 && Array.isArray(L.beats);
    if (B2) { const bs = beatsOf(L, m, errors); list.push(...bs); }   // LAYOUT v2 (opt-in): the board's beats = the cuts (punch / new camera / cast change on a spoken word), in clay too
    else if (!clay) for (const p of punchesOf(L.cuts)) { const t = wordT(p.word); if (t == null) { errors.push(`shot ${L.shot}: punch word "${p.word}" not spoken in its VO`); continue; } list.push({t, kind: 'punch', name: `punch ${Math.round(p.pct * 100)}%`, word: p.word, fovK: fovOfPunch(p.pct)}); }
    const I = clay || B2 ? null : INS[L.shot]; if (I) { const t = wordT(I.word); if (t == null) errors.push(`shot ${L.shot}: insert word "${I.word}" not spoken`); else list.push({t, kind: I.punch ? 'punch' : 'ins', name: I.name, word: I.word.toUpperCase(), fovK: I.punch ? fovOfPunch(I.punch) : 1, ins: I.punch ? null : I, standin: I.standin ?? null}); }
    list.sort((a, b) => a.t - b.t);
    const tilt = layout.v3 && L.tilt ? {to: L.tilt.to, uLand: Math.min(1, Math.max(.2, ((L.tilt.word ? wordT(L.tilt.word) ?? t1 : t1) - t0) / dur))} : !B2 && TILT[L.shot] ? {to: TILT[L.shot].to, uLand: Math.min(1, Math.max(.2, ((wordT(TILT[L.shot].word) ?? t1) - t0) / dur))} : null;
    list.forEach((c, k) => { const id = `S${String(L.shot).padStart(2, '0')}${list.length > 1 ? 'abcdefgh'[k] : ''}`, HK = (clay && !clayHooks) || (layout.v3 && layout.hooks === false) ? null : hookOf(L.shot, !!layout.v2 && (clay ? clayHooks : true)), hook = HK?.tile ?? null, scene = c.ins?.scene ?? L.scene;
      const loc = c.ins?.scene ? PAGE[sceneKind(c.ins.scene)] : HK && !(c.beat && c.kind === 'cam') ? HK.loc : clay ? PAGE[sceneKind(L.scene)] : pageOf(L.shot, L.scene), cam = c.beat ? c.cam : c.ins?.cam ?? L.camera;
      cuts.push({id, at: +c.t.toFixed(3), loc, size: L.size, move: c.ins?.move ?? L.move, vo: L.vo, why: `${id} board shot ${L.shot} ${scene} ${L.size} ${c.ins?.move ?? L.move} · ${c.name}${c.word ? ' on ' + c.word : ''}`.slice(0, 200), see: [L.note],
        lay: {...base, ...(c.beat ? {cast: c.cast, beat: c.beat, beatDo: c.do ?? null, cut: c.cut} : {}), ...(c.beat && c.expect ? {expect: c.expect, expectFrom: 'beat', ...(c.expectEnd ? {expectEnd: c.expectEnd} : {})} : {}), ...(layout.v3 && layout.cutGate ? {cutGate: true} : {}), scene, kind: c.kind, name: c.name, word: c.word ?? null, fovK: +c.fovK.toFixed(4), hook: c.beat && c.kind === 'cam' ? null : hook, ...(HK?.bookend && !(c.beat && c.kind === 'cam') ? {bookend: true} : {}), ...((L.hideNear ?? layout.hideNear ?? hideNear) != null && (layout.v2 || clay) ? {hideNear: +(L.hideNear ?? layout.hideNear ?? hideNear)} : {}), ...(townFaces ? {townFaces: true} : {}), cam, insCast: c.ins?.cast ?? null, insPose: c.ins?.pose ?? null, standin: c.standin ?? null, tilt: c.ins ? null : tilt,
          light: lightOf(scene, (c.ins?.cam ?? L.camera).pos[1] + (scene === 'SK' ? 0 : 0))}}); });
  });
  for (let k = 0; k < cuts.length; k++) { const nx = cuts[k + 1]?.at ?? end0; if (!(nx > cuts[k].at)) errors.push(`${cuts[k].id}: starts at ${cuts[k].at}, not before the next cut (${nx})`); if (nx - cuts[k].at < .3) soft.push(`${cuts[k].id}: cut ${(nx - cuts[k].at).toFixed(2)} s (< .3 s)`); }
  for (const s of layout.shots) { const m = ok.find(x => x.shot === s.shot); if (m && !m.caps.length) soft.push(`shot ${s.shot}: no CAPS word in its VO`); }
  const locations = [...new Set(cuts.map(c => c.loc))];
  const spec = {slug, preset: 'lastfloor', camera: 'layout', post: 'cine', ...(clay ? {clay: true} : {}), ...(clay || layout.v2 || layout.v3 ? {v2: true} : {}), ...(layout.v3 ? {acts: true, ...(layout.captions && !clay && !layout.captionStyle ? {captions: true} : {})} : {}), ...(layout.v3 && layout.captionStyle ? {captionStyle: layout.captionStyle} : {}), fps, end: end0, format: 6, labels: false, hero: 'hero', synthetic: !!cues.synthetic,
    note: `Written by scripts/v2/brief2spec.js (preset lastfloor, camera: layout = engine/lflayout.js) from stories/${slug}/board/layout.json (${layout.shots.length} board shots, ${cuts.length} cuts). Edit the board, not this file.`,
    brief: {title: layout.title, board: layout.version}, locations, cast: {hero: {file: 'cast/hero-beanie.json'}}, emphasis: ok.flatMap(m => m.caps.filter(c => c.t != null).map(c => ({word: c.word.toLowerCase(), t: +c.t.toFixed(3), shot: m.shot}))),
    shots: cuts};
  return {spec, errors, soft};
}
// ==== BOARD v2 PREP (opt-in, 2026-12-16): world.json maths, the face map, the cloud clear, the MATCH GATE (pure; the page + scripts call these) ====
// ---- engine yaw -> board yaw (the inverse of yawEngine) ----
export const yawBoard = (A, yawE) => +(((yawE - A.az + 180) % 360 + 540) % 360 - 180).toFixed(3);
// ---- an oriented box {c: [x, y, z] centre, s: [sx, sy, sz] full size, yaw (deg, three's Ry: local +x -> (cos, 0, -sin), local +z -> (sin, 0, cos))} ----
export function boxCorners(b) { const a = (b.yaw ?? 0) * D, c = Math.cos(a), s = Math.sin(a), h = b.s.map(v => v / 2), out = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const lx = sx * h[0], ly = sy * h[1], lz = sz * h[2]; out.push([b.c[0] + lx * c + lz * s, b.c[1] + ly, b.c[2] - lx * s + lz * c]); }
  return out; }
// ---- the camera basis exactly as three builds it (lookAt with up +y, then rotateZ(roll)); project a point to the 9:16 frame (0..1, 0,0 = top-left) ----
export function camBasis(cam) { const sub3 = (a, b) => a.map((v, i) => v - b[i]), nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const z = nrm(sub3(cam.pos, cam.look)); let x = cr([0, 1, 0], z); if (Math.hypot(...x) < 1e-9) x = cr([0, 0, 1], z); x = nrm(x); const y = cr(z, x), r = (cam.roll ?? 0) * D, c = Math.cos(r), s = Math.sin(r);
  return {x: x.map((v, i) => v * c + y[i] * s), y: y.map((v, i) => -x[i] * s + v * c), z}; }
export function projectPoint(cam, p, aspect = 9 / 16) { const B = cam.basis ?? camBasis(cam), d = p.map((v, i) => v - cam.pos[i]), vx = d[0] * B.x[0] + d[1] * B.x[1] + d[2] * B.x[2], vy = d[0] * B.y[0] + d[1] * B.y[1] + d[2] * B.y[2], vz = d[0] * B.z[0] + d[1] * B.z[1] + d[2] * B.z[2];
  const t = Math.tan((cam.vfov ?? cam.fov) * D / 2); if (vz >= -1e-6) return {x: null, y: null, depth: -vz, behind: true};
  const nx = vx / -vz / (t * aspect), ny = vy / -vz / t; return {x: (nx + 1) / 2, y: (1 - ny) / 2, depth: -vz, behind: false}; }
// the screen box [x, y, w, h] of a set of points (null when every point is behind the lens); `partial` when some are behind
export function projectBox(cam, pts, aspect = 9 / 16) { const B = {...cam, basis: camBasis(cam)}, P = pts.map(p => projectPoint(B, p, aspect)), f = P.filter(q => !q.behind); if (!f.length) return null;
  const xs = f.map(q => q.x), ys = f.map(q => q.y), x0 = Math.min(...xs), y0 = Math.min(...ys); return {box: [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0], partial: f.length < P.length, depth: Math.min(...f.map(q => q.depth))}; }
// ---- the MATCH GATE (README "v2 contract"): one expect vs its measured box + visible fraction; the frame's fog ----
// REEL v2C (opt-in, layout `expectFix: {<cut id>: {<who>: box}}`): the chat moved a board box onto the engine box (camera unchanged); the cut is gated against it
export function applyExpectFix(layout, shots) { const F = layout?.expectFix; if (!F) return 0; let n = 0;
  for (const s of shots) { const fx = F[s.id]; if (!fx || !s.lay?.expect) continue; s.lay.expect = s.lay.expect.map(e => fx[e.id] ? (n++, {...e, box: fx[e.id], fixed: 'expectFix'}) : e); }
  return n; }
export const MATCH = {centre: .05, height: .2, minVisible: .6, fogStd: .06};
export function matchExpect(e, m, M = MATCH) { const fails = [], min = e.minVisible ?? M.minVisible;
  if (!m || !m.box || !(m.box[3] > 0)) return {id: e.id, pass: false, fails: [`${e.id}: not in frame (no measured pixels)`], dc: null, dh: null, visible: m?.visible ?? 0};
  const ce = [e.box[0] + e.box[2] / 2, e.box[1] + e.box[3] / 2], cm = [m.box[0] + m.box[2] / 2, m.box[1] + m.box[3] / 2], dc = Math.hypot(cm[0] - ce[0], cm[1] - ce[1]), dh = m.box[3] / Math.max(1e-6, e.box[3]) - 1;
  if (dc > M.centre) fails.push(`${e.id}: centre off by ${dc.toFixed(3)} of frame (> ${M.centre}; board ${ce.map(v => v.toFixed(2))}, render ${cm.map(v => v.toFixed(2))})`);
  if (Math.abs(dh) > M.height) fails.push(`${e.id}: height ${(dh * 100).toFixed(0)} % vs the board (> ±${M.height * 100} %)`);
  if (!(m.visible >= min)) fails.push(`${e.id}: visible ${(m.visible ?? 0).toFixed(2)} < ${min}`);
  return {id: e.id, pass: !fails.length, fails, dc: +dc.toFixed(4), dh: +dh.toFixed(4), visible: +(m.visible ?? 0).toFixed(3), box: m.box.map(v => +v.toFixed(4)), expect: e.box}; }
export function matchShot(expect, measured, fog, M = MATCH) { const rows = (expect ?? []).map(e => matchExpect(e, measured?.[e.id], M)), fails = rows.flatMap(r => r.fails);
  const fogFail = fog && fog.std != null && fog.std < M.fogStd; if (fogFail) fails.push(`fog: luma std ${fog.std} < ${M.fogStd} (the frame is fog)`);
  return {pass: !fails.length, fails, rows, fog: fog ?? null}; }
// ---- FACE MAP (board face -> the Face Pack expression; data/roblox.json faces.map + aliases; `a|v` = the expression's eyes + brows with viseme mouth v) ----
// One table for everyone (every cast member wears the same AltiWyre pack; CAST.md); per-role overrides where a role's default face fights the board.
// lidded / calm_smile = opt-in pack compositions (data/roblox.json faces.map: the smug half-lid eyes + flat brows + the neutral / happy mouth): the pack has no closed eyes.
export const FACE2 = {open: 'neutral', smile: 'happy|e', happy: 'happy|e', sad: 'sad', calm: 'calm_smile', closed: 'lidded', smug: 'smug', scared: 'scared', determined: 'determined', wide: 'shocked', yell: 'angry', worried: 'worried'};
export const FACE2_ROLE = {hero: {}, crest: {}, mom: {}, dad: {}, goldkid: {}, new13: {}};
export const faceOf2 = (who, face) => FACE2_ROLE[who]?.[face] ?? FACE2[face] ?? 'neutral';
// ---- CLOUD CLEAR (opt-in per shot `clear: R` or layout `clear`): the capsule round the lens -> look segment; cloud pieces inside it are hidden for the cut ----
export const CLEAR = {r: 40, haze: .5};
export function segDist(p, a, b) { const ab = b.map((v, i) => v - a[i]), ap = p.map((v, i) => v - a[i]), L2 = ab.reduce((s, v) => s + v * v, 0), t = L2 ? Math.min(1, Math.max(0, ap.reduce((s, v, i) => s + v * ab[i], 0) / L2)) : 0;
  return Math.hypot(...p.map((v, i) => v - (a[i] + ab[i] * t))); }
export const inClear = (p, cam, r = CLEAR.r) => segDist(p, cam.pos, cam.look) < r;
// ---- world.json helpers: the stalk surface radius at (board y, board az) from a scene's stalk table, + the climb offset ----
export function barkAt(stalk, y, az) { const rows = stalk?.rows; if (!rows?.length) return null; const k = Math.max(0, Math.min(rows.length - 1, (y - rows[0].y) / stalk.dy)), i = Math.floor(k), j = Math.min(rows.length - 1, i + 1), f = k - i;
  const n = stalk.az.length, a = (((az % 360) + 360) % 360) / (360 / n), a0 = Math.floor(a) % n, a1 = (a0 + 1) % n, g = a - Math.floor(a), R = r => r == null ? null : r, rr = row => { const u = R(row.out[a0]), v = R(row.out[a1]); return u == null ? v : v == null ? u : u * (1 - g) + v * g; };
  const r0 = rr(rows[i]), r1 = rr(rows[j]); return r0 == null ? r1 : r1 == null ? r0 : r0 * (1 - f) + r1 * f; }
export const CLIMB_OFF = 1.2;
