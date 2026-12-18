// scripts/v2/golden-shot-save.js — save an OWNER-APPROVED deck-set frame as a golden shot (tests/v2/golden-shots.json + a 270x480 thumbnail).
//   node scripts/v2/golden-shot-save.js --id DS-01 --report review/sea-rope/deckset.json --png <frame.png> [--note "owner approved ..."]
// Needs the farm's deckset.json (frames[id].inputs = the actors' eye points / head heights / feet / facing, .numbers.cam = the solved camera) and the rendered PNG. Never run before the owner approves the frame.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {decodePng, thumb, dhash, encodePng} from './png.js';
const A = process.argv.slice(2), arg = k => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : null; };
const id = arg('id'), rep = arg('report'), png = arg('png'); if (!id || !rep || !png) { console.error('usage: --id DS-01 --report deckset.json --png frame.png [--note text]'); process.exit(2); }
const R = JSON.parse(readFileSync(rep, 'utf8')), fr = R.frames?.[id]; if (!fr) { console.error('no frame ' + id + ' in ' + rep); process.exit(1); }
const meas = fr.measured, num = fr.numbers; if (!meas || !num?.cam) { console.error(id + ' is not a set frame (no setup camera numbers)'); process.exit(1); }
const inputs = fr.inputs ?? R.frames?.[id]?.inputs; if (!inputs) { console.error(id + ': the report has no actor inputs (re-run the deckset job)'); process.exit(1); }
const SF = JSON.parse(readFileSync('stories/sea-rope/sets.json', 'utf8')).sets[0].frames.find(f => f.id === id) ?? {};
const th = thumb(decodePng(readFileSync(png))), hash = dhash(th); mkdirSync('tests/v2/golden-shots', {recursive: true}); writeFileSync(`tests/v2/golden-shots/${id}.png`, encodePng(th));
const G = JSON.parse(readFileSync('tests/v2/golden-shots.json', 'utf8')); G.shots = G.shots.filter(s => s.id !== id);
G.shots.push({id, note: arg('note') ?? 'owner approved', spec: {setup: fr.setup, yaw: fr.yaw, light: fr.light, aspect: 540 / 960, params: SF.spec ?? null, turn: SF.marks?.[SF.subjects?.[0]]?.turn ?? 0, subjects: SF.subjects ?? null}, inputs, camera: {position: num.cam.position, target: num.cam.target, fov: num.cam.fov}, thumb: `tests/v2/golden-shots/${id}.png`, hash});
writeFileSync('tests/v2/golden-shots.json', JSON.stringify(G, null, 1) + '\n'); console.log('saved golden shot', id, hash.slice(0, 16) + '...');
