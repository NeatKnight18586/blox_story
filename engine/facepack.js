// engine/facepack.js — R2a D11 FACE PACK loader (owner 2026-12-03): AltiWyre's Face Pack (Creator Store asset 6557969904) is the face set of everyone.
// The decal images are Roblox files: they exist only in the farm cache + gitignored assets/roblox/tex/ (D6). data/roblox.json `faces.map` holds the IDS and
// the mapping {our expression name: decal texture id}; this loader fetches those images in the page and hands them to faces6.js setFacePack6.
//   await loadFacePack(base)            → installs the pack (the drawn faces stay the fallback for names the pack lacks), returns {loaded, missing, names}
//   facePackOff()                       → back to the drawn set
import {setFacePack6} from '../avatar-style/faces6.js';
const img = url => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
export async function loadFacePack(base, {manifest = null, names = null} = {}) {
  const M = manifest ?? await (await fetch(new URL('data/roblox.json', base))).json(), map = M.faces?.map ?? {}, out = {}, missing = [];
  await Promise.all(Object.entries(map).filter(([n]) => !names || names.includes(n)).map(async ([n, id]) => {
    let im = null; for (const ext of ['png', 'jpg']) { im = await img(new URL(`assets/roblox/tex/${id}.${ext}`, base).href); if (im) break; }
    if (im) out[n] = im; else missing.push(n); }));
  setFacePack6(out); return {loaded: Object.keys(out).length, missing, names: Object.keys(out)};
}
export const facePackOff = () => setFacePack6(null);
