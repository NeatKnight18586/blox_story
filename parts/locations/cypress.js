// parts/locations/cypress.js — GREEK-5 cypress card (browser): a SLIM dark-green column with a POINTED tip (theatre review: "cypress slimmer, pointed tips"), drawn once to a canvas card texture.
// cypressCard(T, {pointed, halfW}) -> {slot, id, tex, aspect, base, size}; hw(t) is pure (tested): half-width as a fraction of the card width, t = 0 at the top.
export const CYPRESS = {W: 80, H: 640, halfW: .3, pointed: true, tipT: .26};
export function cypressHalfWidth(t, {halfW = CYPRESS.halfW, pointed = CYPRESS.pointed, tipT = CYPRESS.tipT} = {}) {
  const wob = 1 + .06 * Math.sin(t * 9);
  if (t < tipT) return halfW * wob * (pointed ? Math.pow(t / tipT, .85) : Math.sqrt(Math.max(0, 1 - ((tipT - t) / tipT) ** 2)));   // pointed: ~linear taper to a point (t = 0); else the old rounded top
  if (t > .93) return halfW * wob * (.55 + (1 - t) / .07 * .45);
  return halfW * wob;
}
export function cypressCard(T, o = {}) {
  const {W, H} = CYPRESS, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let sd = 7; const u = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 6500; i++) { const t = .01 + u() * .98, w = cypressHalfWidth(t, o), x = .5 + (u() * 2 - 1) * w, lit = Math.max(0, Math.min(1, .5 + (x - .5) / (2 * w + 1e-6) * .9 + (u() - .5) * .5)), l = 12 + lit * 17 + u() * 5;
    g.fillStyle = `hsl(${104 + u() * 14},${34 + u() * 10}%,${l}%)`; g.beginPath(); g.ellipse(x * W, t * H, 2 + u() * 2.4, 5 + u() * 7, (u() - .5) * 1.1, 0, 6.283); g.fill(); }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; return {slot: 'cypress_column', id: 'procedural column card (slim, pointed)', tex, aspect: W / H, base: 0, size: [W / H, 1, W / H]};
}
