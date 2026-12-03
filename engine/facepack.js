// engine/facepack.js — R2a D11 FACE PACK loader (owner 2026-12-03): AltiWyre's Face Pack (Creator Store asset 6557969904) is the face set of everyone.
// The decal images are Roblox files: they exist only in the farm cache + gitignored assets/roblox/tex/ (D6). data/roblox.json `faces.map` holds the IDS and
// the mapping {our expression name: decal texture id}; this loader fetches those images in the page and hands them to faces6.js setFacePack6.
//   await loadFacePack(base)            → installs the pack (the drawn faces stay the fallback for names the pack lacks), returns {loaded, missing, names}
//   faceName(expr, vis) → 'expr|vis': the expression with a viseme mouth (R2b mouth flaps; faces6 composes it on first use)
//   facePackOff()                       → back to the drawn set
import {setFacePack6} from '../avatar-style/faces6.js';
const img = url => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
// a map entry is one decal id (a whole face) or a list of ids = LAYERS drawn in order on one 1024 canvas (eyes, brows, mouth: the pack's parts share one UV)
const load1 = async (base, id) => { for (const ext of ['png', 'jpg']) { const im = await img(new URL(`assets/roblox/tex/${id}.${ext}`, base).href); if (im) return im; } return null; };
export async function loadFacePack(base, {manifest = null, names = null} = {}) {
  const M = manifest ?? await (await fetch(new URL('data/roblox.json', base))).json(), map = M.faces?.map ?? {}, out = {}, missing = [], layers = {};
  await Promise.all(Object.entries(map).filter(([n]) => !names || names.includes(n)).map(async ([n, e]) => {
    const ids = [].concat(e), ims = await Promise.all(ids.map(id => load1(base, id)));
    if (ims.some(i => !i)) { missing.push(n); return; }
    layers[n] = ims;
    if (ims.length === 1) { out[n] = ims[0]; return; }
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); for (const im of ims) g.drawImage(im, 0, 0, 1024, 1024); out[n] = c; }));
  for (const [k, v] of Object.entries(M.faces?.aliases ?? {})) if (!out[k] && out[v]) out[k] = out[v];   // our classic names resolve to the mapped expression
  // R2b visemes (opt-in mouth flaps): mouth-only layers; 'expr|vis' = the expression's eyes + brows (its layers minus the mouth) + the viseme mouth, composed lazily
  const vis = {}; await Promise.all(Object.entries(M.faces?.visemes ?? {}).filter(([k]) => !k.startsWith('_')).map(async ([k, id]) => { const im = await load1(base, id); if (im) vis[k] = im; else missing.push('vis:' + k); }));
  const compose = name => { const [e, v] = String(name).split('|'), L = layers[e] ?? layers[M.faces?.aliases?.[e]], m = vis[v]; if (!L || !m) return null;
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); for (const im of (L.length > 1 ? L.slice(0, -1) : [])) g.drawImage(im, 0, 0, 1024, 1024); g.drawImage(m, 0, 0, 1024, 1024); return c; };
  setFacePack6(out, {heroDrop: M.faces?.heroDrop, compose}); return {visemes: Object.keys(vis), loaded: Object.keys(out).length, missing, names: Object.keys(out), mapped: Object.keys(map).filter(n => out[n]), faces: out, mix: M.faces?.crowdMix ?? [['neutral', 1]]};
}
export const facePackOff = () => setFacePack6(null);
export const faceName = (expr, vis) => vis ? `${expr}|${vis}` : expr;
