// R2a D12 (owner 2026-12-03): crowd hair colours follow the calm palette: >= 85 % black / brown / blonde / grey, <= 15 % accents,
// red / orange / auburn <= 5 % of the used set. Pure data check on data/roblox.json (the used hairs are picked by a uniform seeded hash).
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const M = JSON.parse(readFileSync('data/roblox.json', 'utf8')), used = M.hair.filter(h => h.use);
const hsv = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = d === 0 ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return {h: h * 60, s: mx ? d / mx : 0, v: mx}; };
export function hairClass(tone) {
  const {h, s, v} = hsv(tone);
  if (v < .16) return 'black'; if (s < .2) return v > .6 ? 'grey' : 'black';
  if ((h >= 345 || h < 20) && s > .5 && v > .35) return 'red';   // #721218 / #8d1f0a / #6f1b02 (not the dark brown #442010)
  if (h >= 24 && h < 40 && s > .85 && v < .6) return 'auburn';         // #673503 (saturated orange-brown)
  if (v > .7 && h >= 36 && h < 56) return 'blonde';
  if (h < 40 && v <= .8) return 'brown';
  return 'accent'; }
const cls = used.map(h => hairClass(h.tone)), share = k => cls.filter(c => c === k).length / cls.length, calm = ['black', 'brown', 'blonde', 'grey'].reduce((a, k) => a + share(k), 0);
assert.ok(used.length >= 12, 'at least 12 hairs in the used set: ' + used.length);
assert.ok(calm >= .85, `calm hair share ${calm}`); assert.ok(share('red') + share('auburn') <= .05, 'red / auburn hair ' + (share('red') + share('auburn')));
for (const h of M.hair.filter(h => !h.use && h.dropped)) assert.ok(['red', 'auburn'].includes(hairClass(h.tone)), 'dropped hair is a red / auburn one: ' + h.name);
console.log(`PASS crowd hair calm (D12): ${used.length} hairs, calm ${(calm * 100).toFixed(0)} %, black ${(share('black') * 100).toFixed(0)} %, brown ${(share('brown') * 100).toFixed(0)} %, blonde ${(share('blonde') * 100).toFixed(0)} %, red/auburn ${((share('red') + share('auburn')) * 100).toFixed(0)} %`);
