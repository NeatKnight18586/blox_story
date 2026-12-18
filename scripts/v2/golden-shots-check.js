// scripts/v2/golden-shots-check.js — compare fresh set renders with the approved golden shots (thumbnail dHash). node scripts/v2/golden-shots-check.js --dir renders/dsj
// No approved shots = nothing to compare (exit 0, said out loud); a missing frame or a hash further than tol.hamming bits is a FAIL (exit 1).
import {readFileSync, existsSync} from 'node:fs';
import {decodePng, thumb, dhash, hamming} from './png.js';
const A = process.argv.slice(2), dir = A[A.indexOf('--dir') + 1] ?? 'renders/dsj', G = JSON.parse(readFileSync('tests/v2/golden-shots.json', 'utf8'));
if (!G.shots.length) { console.log('golden shots: none approved yet, nothing to compare'); process.exit(0); }
let bad = 0; for (const s of G.shots) { const f = `${dir}/${s.id}.png`; if (!existsSync(f)) { console.log('FAIL', s.id, 'no fresh frame ' + f); bad++; continue; }
  const d = hamming(dhash(thumb(decodePng(readFileSync(f)))), s.hash), ok = d <= G.tol.hamming; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', s.id, 'dHash distance', d, 'of 256 (tol', G.tol.hamming + ')'); }
process.exit(bad ? 1 : 0);
