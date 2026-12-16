// engine/mangafx.js — MANGA TOUCHES for the You Win Again reel v3 (YWA-REEL-3, opt-in: only where a board panel's fx says so). 2D-canvas post effects on a finished frame; every one is a pure function of
// (frame pixels, params, t) so shard seams stay equal. ctx = a 2D context holding the rendered frame (w x h). `mask` = a canvas whose WHITE pixels are the subject (from the stage's mask pass).
//   tone(ctx,w,h,{dark,dots,edge}) screentone: darken + a 45-degree dot screen, strongest at the frame edge   · focus(ctx,w,h,{cx,cy,inner,n,color,alpha,t}) radial focus lines (jittered at 12 fps)
//   speed(ctx,w,h,{angle,n,color,alpha,t,gap}) parallel speed lines outside a clear band                     · impact(ctx,w,h,{cx,cy,t}) IMPACT FRAME: black-and-white ink + a white burst + black radial lines
//   sparkle(ctx,w,h,{pts,t}) 4-point glints twinkling                                                       · glow(ctx,w,h,{amount,blur}) soft bloom (blur + screen)
//   eyestrip(ctx,w,h,{y0,y1,roll}) everything outside the band y0..y1 (frame fractions) becomes dark screentone · desat(ctx,w,h,{keep:mask,tint}) grey flashback (keep = the subject's mask stays in colour)
//   flatbg(ctx,w,h,{mask,color}) the background replaced by a flat colour (mask = the subject)
const rnd = (seed) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let DOT = null;
function dotPattern(ctx, size = 5) {   // a 45-degree dot screen tile
  if (!DOT || DOT.size !== size) { const c = mk(size * 2, size * 2), g = c.getContext('2d'); g.fillStyle = '#000'; for (const [x, y] of [[0, 0], [size, size]]) { g.beginPath(); g.arc(x + size / 2, y + size / 2, size * .3, 0, 7); g.fill(); } DOT = {size, pat: ctx.createPattern(c, 'repeat')}; }
  return DOT.pat;
}
export function tone(ctx, w, h, {dark = .5, dots = .38, edge = 1} = {}) {
  ctx.save(); ctx.fillStyle = `rgba(14,14,20,${dark})`; ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .18, w / 2, h / 2, Math.hypot(w, h) * .55); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${.45 * edge})`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = dots; ctx.fillStyle = dotPattern(ctx, Math.max(3, Math.round(w / 54))); ctx.fillRect(0, 0, w, h); ctx.restore();
}
export function focus(ctx, w, h, {cx = .5, cy = .5, inner = .3, n = 56, color = '255,255,255', alpha = .55, t = 0} = {}) {
  const r = rnd(1000 + Math.floor(t * 12)), X = cx * w, Y = cy * h, R = Math.hypot(w, h), r0 = inner * Math.min(w, h) * 1.1; ctx.save();
  for (let i = 0; i < n; i++) { const a = (i + r() * .6) / n * Math.PI * 2, wd = .012 + r() * .03, rin = r0 * (1 + r() * .8), c0 = Math.cos(a), s0 = Math.sin(a), c1 = Math.cos(a + wd), s1 = Math.sin(a + wd);
    ctx.fillStyle = `rgba(${color},${alpha * (.5 + r() * .5)})`; ctx.beginPath(); ctx.moveTo(X + c0 * R, Y + s0 * R); ctx.lineTo(X + c1 * R, Y + s1 * R); ctx.lineTo(X + c0 * rin * .5 + c1 * rin * .5, Y + s0 * rin * .5 + s1 * rin * .5); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
export function speed(ctx, w, h, {angle = 0, n = 26, color = '255,255,255', alpha = .6, t = 0, gap = .22, cy = .5} = {}) {
  const r = rnd(2000 + Math.floor(t * 15)), a = angle * Math.PI / 180, R = Math.hypot(w, h); ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(a);
  for (let i = 0; i < n; i++) { const y = (r() - .5) * R, band = Math.abs(y + (.5 - cy) * h) / h; if (band < gap && Math.abs(y) < gap * h) continue; const len = (.25 + r() * .6) * R, x0 = (r() - .5) * R * 1.2, th = .8 + r() * 2.2;
    ctx.fillStyle = `rgba(${color},${alpha * (.5 + r() * .5)})`; ctx.fillRect(x0 - len / 2, y - th / 2, len, th); }
  ctx.restore();
}
export function impact(ctx, w, h, {cx = .5, cy = .5, t = 0, ink = .5} = {}) {
  const src = mk(w, h), g = src.getContext('2d'); g.drawImage(ctx.canvas, 0, 0); ctx.save(); ctx.filter = 'grayscale(1) contrast(4) brightness(1.5)'; ctx.drawImage(src, 0, 0); ctx.filter = 'none';
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(255,240,170,.38)'; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over'; ctx.restore();
  const r = rnd(3000 + Math.floor(t * 30)), X = cx * w, Y = cy * h, R = Math.hypot(w, h); ctx.save();
  for (let i = 0; i < 70; i++) { const a = (i + r() * .7) / 70 * Math.PI * 2, wd = .008 + r() * .02, rin = Math.min(w, h) * (.28 + r() * .22); ctx.fillStyle = `rgba(0,0,0,${.78 + r() * .2})`; ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * R, Y + Math.sin(a) * R); ctx.lineTo(X + Math.cos(a + wd) * R, Y + Math.sin(a + wd) * R); ctx.lineTo(X + Math.cos(a + wd / 2) * rin, Y + Math.sin(a + wd / 2) * rin); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
export function sparkle(ctx, w, h, {pts = [], t = 0, color = '255,246,190'} = {}) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, s, ph] of pts) { const k = Math.max(0, Math.sin(t * 5 + ph * 6.28)) ** 2, S = s * Math.min(w, h) * (.4 + .6 * k); if (k < .05) continue; const X = x * w, Y = y * h;
    ctx.fillStyle = `rgba(${color},${.35 + .6 * k})`; ctx.beginPath(); ctx.moveTo(X, Y - S); ctx.quadraticCurveTo(X, Y, X + S * .35, Y); ctx.quadraticCurveTo(X, Y, X, Y + S); ctx.quadraticCurveTo(X, Y, X - S * .35, Y); ctx.quadraticCurveTo(X, Y, X, Y - S); ctx.fill();
    ctx.beginPath(); ctx.moveTo(X - S * .55, Y); ctx.quadraticCurveTo(X, Y, X, Y - S * .12); ctx.quadraticCurveTo(X, Y, X + S * .55, Y); ctx.quadraticCurveTo(X, Y, X, Y + S * .12); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
export function glow(ctx, w, h, {amount = .38, blur = 0} = {}) {
  const src = mk(w, h), g = src.getContext('2d'); g.drawImage(ctx.canvas, 0, 0); ctx.save(); ctx.filter = `blur(${blur || Math.round(w / 28)}px) brightness(1.15)`; ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = amount; ctx.drawImage(src, 0, 0); ctx.restore();
}
export function eyestrip(ctx, w, h, {y0 = .3, y1 = .56, roll = 0} = {}) {
  ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(roll * Math.PI / 180); ctx.translate(-w / 2, -h / 2); const R = Math.hypot(w, h);
  for (const [a, b] of [[-R, y0 * h], [y1 * h, R * 2]]) { ctx.fillStyle = 'rgb(46,46,54)'; ctx.fillRect(-R, a, w + 2 * R, b - a); ctx.globalAlpha = .3; ctx.fillStyle = dotPattern(ctx, Math.max(3, Math.round(w / 54))); ctx.fillRect(-R, a, w + 2 * R, b - a); ctx.globalAlpha = 1; }
  ctx.fillStyle = 'rgba(0,0,0,.85)'; ctx.fillRect(-R, y0 * h - 2, w + 2 * R, 3); ctx.fillRect(-R, y1 * h - 1, w + 2 * R, 3); ctx.restore();
}
export function desat(ctx, w, h, {keep = null, tint = [1.0, .93, .82], amount = .92} = {}) {
  const im = ctx.getImageData(0, 0, w, h), d = im.data; let m = null; if (keep) { const g = keep.getContext('2d').getImageData(0, 0, w, h).data; m = g; }
  for (let i = 0; i < d.length; i += 4) { const k = m ? m[i] / 255 : 0, y = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2], a = amount * (1 - k);
    d[i] = d[i] + (y * tint[0] - d[i]) * a; d[i + 1] = d[i + 1] + (y * tint[1] - d[i + 1]) * a; d[i + 2] = d[i + 2] + (y * tint[2] - d[i + 2]) * a; }
  ctx.putImageData(im, 0, 0);
}
export function flatbg(ctx, w, h, {mask, color = [250, 220, 112]} = {}) {
  const im = ctx.getImageData(0, 0, w, h), d = im.data, m = mask.getContext('2d').getImageData(0, 0, w, h).data;
  for (let i = 0; i < d.length; i += 4) { const k = m[i] / 255; d[i] = color[0] + (d[i] - color[0]) * k; d[i + 1] = color[1] + (d[i + 1] - color[1]) * k; d[i + 2] = color[2] + (d[i + 2] - color[2]) * k; }
  ctx.putImageData(im, 0, 0);
}
// the effect list of a view at shot time lt -> applied in order; each fx = {type, t0?, t1? (shot seconds), ...params}
export function applyFx(ctx, w, h, list, lt, masks = {}) {
  for (const f of list ?? []) { if ((f.t0 != null && lt < f.t0) || (f.t1 != null && lt >= f.t1)) continue; const o = {...f, t: lt};
    switch (f.type) { case 'tone': tone(ctx, w, h, o); break; case 'focus': focus(ctx, w, h, o); break; case 'speed': speed(ctx, w, h, o); break; case 'impact': impact(ctx, w, h, o); break; case 'sparkle': sparkle(ctx, w, h, o); break;
      case 'glow': glow(ctx, w, h, o); break; case 'eyestrip': eyestrip(ctx, w, h, o); break; case 'desat': desat(ctx, w, h, {...o, keep: f.keep ? masks[f.keep] : null}); break; case 'flatbg': flatbg(ctx, w, h, {...o, mask: masks[f.mask]}); break; } }
}
