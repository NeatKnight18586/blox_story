// engine/fixtures/lastfloor/boardfix.js — the BOARD REEL's QUICK DRESSING FIXES (stories/last-floor/PREFLIGHT.md "WORLD DRESSING VERDICT"; opt-in `&board=1` on the
// dressed hookworld pages, after dress.js). No proof sheet (owner): the fixes are seen in the reel. Nothing else on the page changes.
//   · ROOTS: one more copy of the Roots town in the background of the square cameras (board az 75: behind the stalls' far side, where the board's RT lenses look);
//            the cart + photo wall stay on the board's marks (layout.py uses dress.js at() for both: the board's lenses frame them); warmer grass = the page's
//            &ground=green4w (parts/groundgreen.js); the tier haze slabs at 1/3 = TIERHAZE_BOARD (engine/aerial.js, chosen by hookworld when &board=1).
//   · GOLD (owner exception): the castle 11882184982 TINTED warm sandstone-gold (material colour only, geometry untouched), the Gold deck top warm (not snow),
//            Crest's roof tub scaled up so it reads from the deck.
import {placeTown} from '../../../parts/townkit.js';
import * as TD from '../../../parts/tierdeck.js';
export const BOARDFIX = {townAzBoard: 75, castle: '#d8b46a', castleTrim: '#e6c27a', goldTop: '#f3e0b6', goldUnder: '#a99a82', tubK: 1.8};
export function installBoardFix(c) {
  const {T, scene, towns, STALK_R, sunAz, dirAz, SETSR, DRESS, info} = c, R = info.boardfix = {placed: []};
  const hookAz = sunAz() + 35, sqAz = hookAz + DRESS.square.az, roots = scene.getObjectByName('dress-roots') ?? scene;
  // the extra town copy: board az 75 = the square's azimuth − 105° (board square = az 180)
  const t0 = towns.find(Boolean); if (t0) { const side = sqAz - 180 + BOARDFIX.townAzBoard - hookAz, d = dirAz(hookAz), P = placeTown(t0.m, {stalkR: STALK_R, dir: [d.x, d.z], side}), cp = t0.prop.clone(true);
    cp.name = 'board-town'; cp.visible = true; cp.position.set(P.at[0], 0, P.at[1]); cp.rotation.set(0, P.yaw, 0); roots.add(cp); R.placed.push({town: t0.id, side: +side.toFixed(1), at: P.at.map(v => +v.toFixed(0))}); }
  // the cart + photo wall: kept on the board's marks (layout.py draws them at dress.js at(12, 22) / at(-12, -4), facing the square's lenses): the board cameras frame them
  for (const n of ['prop-turnipcart', 'prop-photowall']) if (!scene.getObjectByName(n)) c.errors.push('boardfix: ' + n + ' missing');
  // GOLD
  const gold = SETSR?.dress?.('gold', 0) ?? null;
  if (gold?.crest) { let n = 0; gold.crest.traverse(o => { if (!o.isMesh) return; const ms = [].concat(o.material).map(m => { const q = m.clone(); q.color = new T.Color(n % 7 === 3 ? BOARDFIX.castleTrim : BOARDFIX.castle); return q; }); o.material = Array.isArray(o.material) ? ms : ms[0]; n++; });
    R.placed.push({castleTint: n + ' meshes (material colour only)'}); }
  else if (SETSR) c.errors.push('boardfix: the Gold castle (11882184982) is not on the page to tint');
  if (SETSR?.islands?.gold) { TD.toneDeck(T, SETSR.islands.gold.mesh, {...TD.CLOUDTONE_DRESS.gold, top: BOARDFIX.goldTop, under: BOARDFIX.goldUnder}); R.placed.push({goldDeck: BOARDFIX.goldTop}); }
  if (gold?.tub) { gold.tub.scale.multiplyScalar(BOARDFIX.tubK); R.placed.push({tubScale: BOARDFIX.tubK}); }
  return R;
}
