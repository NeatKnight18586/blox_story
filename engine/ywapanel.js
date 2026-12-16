// engine/ywapanel.js — PANEL camera preset for the You Win Again reel (YWA-REEL-3; opt-in: BRIEF META `camera: panel` -> scripts/v2/ywa-reel-spec.js calls panelViews). Pure data + maths, no three, no DOM.
// RULE (owner 2026-12-16): each reel shot = its board panel (stories/<slug>/board/board.json). A panel view carries `panel: {targets, objs, cam, dutch, move, insert}`; the stage page (engine/fixtures/greek5 panelView)
// solves the camera with engine/panelcam.js so every listed FACE (head centre) lands at the panel's frame fractions (x right, y DOWN) at the panel's size, from the panel's camera height (low / eye / high), with its dutch.
// Board item -> target: head [who,x,y,w,kind,scale,look] = head centre (x,y), head width w · body [who,x,footY,h] = head centre (x, footY - .9 h), head width .3556 h (R6: head 1 / torso 2 / legs 2 units on a 9:16 frame)
// · giant [x,headY,w] = MEDUSA (4x) face first · eyes [who,y] = the eye strip: head centre (.5,y), head width 1.1 frame · statue / pet / jar / banner / sign / plate / mirror / chariot / hand = object targets (position + size).
// `cuts` = EXTRA views (a second set-up on a word: ECU eyes, CU face, reverse, insert); the punch-ins on the CAPS word are the reel's stressed-word cuts, applied about the primary face.
const ASP = 384 / 216, HW = h => +(h * ASP / 5).toFixed(4);
export const WHO = {hero: 'hero', mae: 'mae', mom: 'mom', zeus: 'zeus', medusa: 'medusa', teacher: 'teacher', mino: 'mino'};
const ID = (who, scale, taken) => who === 'town' ? (['folk0', 'folk1', 'folk2', 'folk3'].find(x => !taken.has(x)) ?? 'folk0') : who === 'hero' && scale < 1 ? 'heroKid' : who === 'mae' && scale < 1 ? 'maeKid' : WHO[who] ?? who;
// board items -> {targets: [{id, x, y, w, look, weight}], objs: [{kind, x, y, w, weight}]}
export function boardTargets(items, o = {}) {
  const targets = [], objs = [], taken = new Set(), W = o.weights ?? {};
  const T = (id, x, y, w, extra = {}) => { taken.add(id); targets.push({id, x, y, w, ...extra}); };
  for (const it of items) { const k = it[0];
    if (k === 'head') T(ID(it[1], it[6] ?? 1, taken), it[2], it[3], it[4], {look: it[7] ?? null, weight: W[it[1]] ?? 1});
    else if (k === 'body') { const id = ID(it[1], it[6] ?? 1, taken); T(id, it[2], +(it[3] - .9 * it[4]).toFixed(4), HW(it[4]), {weight: it[1] === 'town' ? .25 : (W[it[1]] ?? 1), body: true}); }
    else if (k === 'giant') T('medusa', it[1], it[2], it[3], {weight: 1});
    else if (k === 'eyes') T(ID(it[1], 1, taken), .5, it[2], o.eyeW ?? 1.1, {eyes: true, weight: 1});
    else if (k === 'statue') T('statue:' + (it[4] ? 5 : (o.statueIdx ?? 3)), it[1], +(it[2] - .9 * it[3]).toFixed(4), HW(it[3]), {weight: it[4] ? 1 : .35});
    else if (['pet', 'jar', 'banner', 'sign', 'chariot', 'mirror', 'plate', 'hand'].includes(k)) objs.push({kind: k === 'hand' ? 'hand:' + it[1] : k === 'plate' ? 'plate:' + objs.filter(x => x.kind.startsWith('plate')).length : k, x: k === 'hand' ? it[2] : it[1], y: k === 'hand' ? it[3] : it[2], w: k === 'hand' ? it[4] : it[3], weight: .6});
  }
  return {targets, objs};
}
const SP = (pts) => ({type: 'sparkle', pts});
const SP_FACE = [[.22, .2, .05, .1], [.8, .27, .04, .5], [.14, .62, .035, .8], [.86, .7, .05, .3], [.5, .08, .035, .65]];
const FX = {
  tone: o => ({type: 'tone', dark: .52, ...o}), focus: o => ({type: 'focus', inner: .32, alpha: .5, ...o}), speed: o => ({type: 'speed', ...o}), sparkle: o => ({type: 'sparkle', pts: SP_FACE, ...o}), glow: o => ({type: 'glow', amount: .35, ...o}),
  eye: o => ({type: 'eyestrip', y0: .27, y1: .55, ...o}), desat: o => ({type: 'desat', ...o}), flat: o => ({type: 'flatbg', color: [250, 222, 110], ...o}), impact: o => ({type: 'impact', ...o}),
};
// per-shot panel plan. views: [{at (mark: '@', '@-1.3', 'w:beanie', or frac), stage (index of the staged view of ywapresets SHOTS[n]), items ('board' | board items), cam, move, fx, insert, keep, patch(stage) -> stage, weights}]
const V = (o = {}) => ({items: 'board', stage: 0, ...o});
const noHero = st => ({...st, actors: st.actors.filter(a => a.id !== 'hero')});
export const PX = {
  1: {views: [V({off: {heroKid: 32}})]},
  2: {views: [V({fx: [FX.tone(), FX.focus({inner: .3})]})]},
  3: {views: [V({fx: [FX.tone({dark: .4}), FX.eye()]})]},
  4: {views: [V({keep: true, insert: true, fx: [FX.tone({dark: .45})]})]},
  5: {views: [V({keep: true, insert: true}), V({keep: true, insert: true, stage: 1, at: .62})]},
  6: {views: [V({insert: true})]},
  7: {views: [V({fx: [FX.sparkle({t0: '@'})]}), V({at: '@', stage: 1, items: [['head', 'zeus', .5, .42, .62, 'smile']], fx: [FX.sparkle({})]})]},
  8: {views: [V(), V({at: '@', stage: 1, items: [['head', 'hero', .5, .45, .6, 'smug']]})]},
  9: {views: [V({insert: false})]},
  10: {views: [V(), V({at: '@', stage: 1, items: [['head', 'teacher', .5, .45, .6, 'smile']]})]},
  11: {views: [V({fx: [{type: 'flatbg', mask: 'hero', color: [250, 222, 110]}], mask: 'hero'})]},
  12: {views: [V({fx: [FX.speed({angle: 0, n: 30, gap: .2, cy: .55})]})]},
  13: {views: [V({insert: true})]},
  14: {views: [V({stage: 1}), V({at: '@', stage: 1, items: [['head', 'hero', .5, .45, .55, 'scared']]})]},
  15: {views: [V({fx: [FX.glow(), FX.sparkle({pts: [[.2, .18, .04, .1], [.84, .35, .05, .6], [.12, .75, .035, .3], [.9, .82, .04, .8]]})]})]},
  16: {views: [V(), V({at: '@-1.3', items: [['eyes', 'mae', .45]], eyeW: .75}), V({at: '@', items: [['head', 'mae', .5, .5, .55, 'smile']]})]},
  17: {views: [V()]},
  18: {views: [V({stage: 1, insert: true})]},
  19: {views: [V()]},
  20: {views: [V({insert: true, items: [['mirror', .62, .45, .28], ['head', 'mae', .62, .47, .16, 'stare']], weights: {mae: .5}}), V({at: '@', insert: true, items: [['mirror', .5, .45, .85], ['head', 'mae', .5, .45, .45, 'stare']], weights: {mae: .5}})]},
  21: {views: [V({fx: [FX.tone({dark: .6})]})]},
  22: {views: [V()]},
  23: {views: [V()]},
  24: {views: [V(), V({keep: true, insert: true, stage: 1, at: .5})]},
  25: {views: [V({fx: [FX.tone(), FX.eye()]}), V({at: .55, stage: 1, items: [['eyes', 'medusa', .45]], fx: [FX.tone(), FX.eye()]})]},
  26: {views: [V({fx: [FX.focus({n: 64, inner: .34, color: '40,34,28', alpha: .55})]}), V({at: '@', stage: 1, items: [['body', 'hero', .5, 1.0, .6, 'yell']]})]},
  27: {views: [V({off: {mom: 30}}), V({at: '@', items: [['head', 'mom', .5, .4, .65, 'blank']], off: {mom: 30}})]},
  28: {views: [V(), V({at: '@', stage: 1, items: [['head', 'hero', .6, .42, .13, 'sad'], ['head', 'mae', .2, 1.0, .5, 'sad']], weights: {mae: .35}})]},
  29: {views: [V({off: {heroKid: 32}, fx: [FX.desat()]}), V({at: 'w:beanie', items: [['head', 'hero', .5, .5, .55, 'scared', .7]], fx: [FX.desat()]})]},
  30: {views: [V({fx: [FX.desat()]}), V({at: 'w:forgot', stage: 1, items: [['body', 'hero', .5, .95, .3, 'neutral', .7]], fx: [FX.desat()]})]},
  31: {views: [V({fx: [{type: 'desat', keep: 'maeKid'}], mask: 'maeKid'}), V({at: 'w:won', stage: 1, items: [['body', 'mae', .38, .95, .4, 'smile', .7], ['body', 'hero', .62, .95, .4, 'smile', .7]], fx: [{type: 'desat', keep: 'maeKid'}], mask: 'maeKid'})]},
  32: {views: [V({fx: [FX.glow(), FX.sparkle()]})]},
  33: {views: [V()]},
  34: {views: [V({fx: [FX.tone({dark: .42}), FX.eye()]}), V({at: '@', stage: 1, items: [['head', 'hero', .5, .45, .5, 'shock']]})]},
  35: {views: [V({stage: 2}), V({at: 'w:carved', stage: 2, items: [['statue', .5, 1.0, .5, true]]})]},
  36: {views: [V()]},
  37: {views: [V({fx: [FX.speed({angle: 0, n: 34, gap: .26, cy: .45})]}), V({at: '@', stage: 1, items: [['body', 'hero', .5, 1.0, .6, 'determined']]})]},
  38: {views: [V({items: [['giant', .6, .22, .4, 'stare'], ['head', 'hero', .06, 1.02, .5, 'neutral']], weights: {hero: .35}}), V({at: 'w:scared', stage: 1, items: [['head', 'hero', .5, .48, .5, 'calm']]})]},
  39: {views: [V({patch: noHero, fx: [FX.glow({amount: .3})]})]},
  40: {views: [V({patch: noHero, fx: [FX.impact({t0: '@', t1: '@+.27'})]}), V({keep: true, insert: true, stage: 1, at: .72})]},
  41: {views: [V({patch: st => ({...st, actors: [{id: 'folk0', at: [-2.6, 3, -13.5], yawDeg: 180, pose: 'idle', faces: [[0, 'smile']]}, {id: 'heroKid', at: [2.2, 3, -13.5], yawDeg: 180, pose: 'idle', faces: [[0, 'smile']]}]}), fx: [FX.glow(), FX.sparkle()]})]},
  42: {views: [V({items: [['body', 'mom', .5, 1.0, .55, 'tears']]}), V({at: '@', items: [['head', 'mom', .5, .48, .55, 'tears']], fx: [FX.sparkle(), FX.glow({amount: .45})]})]},
  43: {views: [V(), V({at: '@', stage: 1, items: [['head', 'medusa', .5, .5, .5, 'smile']]})]},
  44: {views: [V(), V({at: '@-.3', items: [['eyes', 'hero', .5]], eyeW: .8})]},
  45: {views: [V({fx: [FX.glow({amount: .3}), FX.sparkle({pts: [[.12, .2, .04, .2], [.9, .3, .05, .6], [.5, .1, .03, .8], [.1, .8, .04, .4], [.88, .85, .035, .1]]})]})]},
};
export const FACE_CAM = new Set(['hero', 'heroKid', 'mae', 'maeKid', 'mom', 'zeus', 'medusa', 'teacher', 'folk0', 'folk1', 'folk2', 'folk3', 'kid0', 'kid1']);
// ---- board panel + shot (spec shot object with views from ywapresets SHOTS) -> the panel views. `markSec(at)` resolves a mark to shot seconds (spec: '@', '@s0', '@-1.3', 'w:word') ----
export function panelViews(panel, shot, markSec) {
  const px = PX[panel.n] ?? {views: [V()]}, stages = shot.views, out = [];
  px.views.forEach((pv, k) => {
    const base = stages[Math.min(pv.stage ?? 0, stages.length - 1)], items = pv.items === 'board' ? panel.items : pv.items, fromAt = pv.at == null ? 0 : typeof pv.at === 'number' ? pv.at : Math.max(.001, (markSec(pv.at) - .04) / shot.dur);
    const res = boardTargets(items, {weights: pv.weights, eyeW: pv.eyeW});
    let stage = pv.patch ? pv.patch(structuredClone(base.stage)) : structuredClone(base.stage);
    const fxList = (pv.fx ?? []).map(f => { const g = {...f}; for (const q of ['t0', 't1']) if (typeof g[q] === 'string') g[q] = markSec(g[q]); return g; });
    out.push({...(pv.keep ? {...base, stage, from: fromAt, keep: true} : {from: fromAt, type: base.type, subjects: base.subjects, move: panel.move === 'in' ? 'push' : 'drift', stage}),
      panel: {n: panel.n, k, cam: panel.cam, dutch: panel.dutch ?? 0, move: panel.move, targets: res.targets, objs: res.objs, insert: !!pv.insert, keep: !!pv.keep, off: pv.off ?? null, size: panel.size, ...(pv.fmax != null ? {fmax: pv.fmax} : {}), ...(pv.arrange ? {arrange: pv.arrange} : {}), ...(pv.fixed ? {fixed: pv.fixed} : {}), ...(pv.dir !== undefined ? {dir: pv.dir} : {}), ...(pv.with ? {with: pv.with} : {}), ...(pv.keepAll ? {keepAll: true} : {})},
      ...(fxList.length ? {fx: fxList} : {}), ...(pv.mask ? {maskActor: pv.mask} : {})});
  });
  out.sort((a, b) => a.from - b.from); out[0].from = 0; return out;
}
