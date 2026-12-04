// engine/fixtures/ocean/flight.js — the SEA-1 review dive as pure maths (fixture + scripts/v2/oceangate.js): PCHIP (monotone cubic, C1) through the
// shots.json flight keys per channel x y z pitch; yaw fixed. cam(n) → {p, pitch, t (aim point 10 studs ahead), fwd}.
export function pchip(xs, ys) {
  const n = xs.length, h = [], d = [], m = new Array(n).fill(0); for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); d.push((ys[i + 1] - ys[i]) / h[i]); }
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } }
  return x => { let i = 0; while (i < n - 2 && x > xs[i + 1]) i++; const t = Math.min(1, Math.max(0, (x - xs[i]) / h[i])), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]; };
}
// FL.surface {from, to, off: [a, b], ease}: through the crossing the camera RIDES the wave (y = heightAt + an offset moving linearly a → b), blended in / out over
// `ease` s, so the waterline sweeps the lens at a controlled speed whatever the swell does (o = parts/ocean.js oceanState, the same sea as the render).
import {heightAt} from '../../../parts/ocean.js';
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
export function flightPath(FL, o = null) {
  const KT = FL.keys.map(k => k[0]), CH = [0, 1, 2].map(a => pchip(KT, FL.keys.map(k => k[1][a]))).concat([pchip(KT, FL.keys.map(k => k[2]))]), SF = FL.surface;
  return n => { const s = n / FL.fps, p = [CH[0](s), CH[1](s), CH[2](s)], pitch = CH[3](s), pr = pitch * Math.PI / 180, y = FL.yaw * Math.PI / 180, fwd = [-Math.sin(y) * Math.cos(pr), Math.sin(pr), -Math.cos(y) * Math.cos(pr)];
    if (SF && o && s > SF.from && s < SF.to) { const e = SF.ease ?? .35, b = sm((s - SF.from) / e) * sm((SF.to - s) / e), c = o.centre; o.centre = [p[0], p[2]];
      const h = heightAt(o, p[0], p[2], FL.t0 + s); o.centre = c; p[1] = p[1] * (1 - b) + (h + SF.off[0] + (SF.off[1] - SF.off[0]) * Math.min(1, Math.max(0, (s - SF.from) / (SF.to - SF.from)))) * b; }
    return {p, pitch, fwd, t: p.map((v, i) => v + fwd[i] * 10)}; };
}
