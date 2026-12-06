// parts/underwater.js — SEA-2 UNDERWATER (opt-in camera mode on the ocean, picture lock F10). Kit pieces, no new look (look5 post, one exposure per preset):
//   · UNDER2 preset (data) → ocean.setUnder2(P): depth colour ramp blue-green → dark teal (never black), Snell window fading by Fresnel into total internal
//     reflection of the lit deep, caustics on what sits under the surface near the top (hulls, tentacles), clearer water (far) so hull bottoms read overhead.
//     The medium is still decided per pixel at the near plane (ocean.js), so a camera THROUGH the surface draws the waterline split + meniscus with no pop.
//   · god rays: a screen-space radial blur toward the refracted sun (technique + pass structure after three.js examples/jsm/shaders/GodRaysShader.js, MIT:
//     mask → 3 generate passes of 6 taps with shrinking step → additive combine), run on the frame AFTER the look5 post; its mask = the bright Snell window.
//   · marine snow + hanging light cards stay the ocean's own (ocean.js under group).
//   Credits (MIT): three.js GodRaysShader (Sousa 2008 / Crytek technique); pmndrs drei-vanilla Caustics (area-ratio caustics, ocean.js ocCaust);
//   WaterThreeJS (gitee.com/theyn/WaterThreeJS, underwater view / marine snow / volumetrics): NOT reachable from the build container (proxy 403), no code taken.
export const UNDER2 = {
  color: '#3f8f8c', deep: '#1d4f5a', lift: 1.15, ramp: 140, caustics: .85, far: 150,   // shallow blue-green → dark teal over `ramp` studs; far = the under fog distance
  rays: {k: .5, thresh: .55, res: .5, steps: [1, 1 / 6, 1 / 36], decay: .92, tint: [.85, 1, .95]},
  enter: 3,                                                                            // studs below the surface for the full god-ray strength (fades in: no jump)
};
// the direction to look toward the sun from under a flat surface (Snell, n = 1.333), key = unit vector toward the sun
export function sunUnder(key) { const eta = 1 / 1.333, I = [-key[0], -key[1], -key[2]], d = I[1], k = 1 - eta * eta * (1 - d * d); if (k < 0) return null;   // GLSL refract(I, N = +y, eta)
  const t = [eta * I[0], eta * I[1] - (eta * d + Math.sqrt(k)), eta * I[2]], l = Math.hypot(...t); return t.map(v => -v / l); }
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function createGodRays(T, renderer, P = UNDER2.rays) {
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; sc.add(quad);
  const mk = (frag, uniforms) => new T.ShaderMaterial({uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false});
  const maskM = mk(`varying vec2 vUv; uniform sampler2D tIn; uniform float thr; void main() { vec3 c = texture2D(tIn, vUv).rgb; float l = dot(c, vec3(.299, .587, .114)); gl_FragColor = vec4(vec3(max(l - thr, 0.) / (1. - thr)), 1.); }`, {tIn: {value: null}, thr: {value: P.thresh}});
  // GodRaysGenerateShader: 6 taps toward the sun per pass, the step shrinking 6× per pass (6 × 6 × 6 = 216 effective taps)
  const genM = mk(`varying vec2 vUv; uniform sampler2D tIn; uniform vec2 sun; uniform float stepK; uniform float decay;
    void main() { vec2 d = sun - vUv; float dist = length(d); vec2 sv = stepK * d / max(dist, 1e-4) * min(dist, .5) / .5 * .5; vec2 uv = vUv; float c = 0., w = 1., ws = 0.;
      for (int i = 0; i < 6; i++) { if (uv.x >= 0. && uv.x <= 1. && uv.y >= 0. && uv.y <= 1.) c += texture2D(tIn, uv).r * w; ws += w; w *= decay; uv += sv / 6.; }
      gl_FragColor = vec4(vec3(c / ws), 1.); }`, {tIn: {value: null}, sun: {value: new T.Vector2()}, stepK: {value: 1}, decay: {value: P.decay}});
  const combM = mk(`varying vec2 vUv; uniform sampler2D tCol; uniform sampler2D tRays; uniform float k; uniform vec3 tint; void main() { vec3 c = texture2D(tCol, vUv).rgb, r = texture2D(tRays, vUv).rgb;
    gl_FragColor = vec4(c + k * r * tint * (1. - c), 1.); }`, {tCol: {value: null}, tRays: {value: null}, k: {value: 0}, tint: {value: new T.Vector3(...P.tint)}});
  let src = null, rts = [], W = 0, H = 0;
  function sizeTo(w, h) { if (w === W && h === H) return; W = w; H = h; src?.dispose(); rts.forEach(r => r.dispose()); src = new T.FramebufferTexture(w, h); src.colorSpace = T.NoColorSpace;
    const rw = Math.max(8, Math.round(w * P.res)), rh = Math.max(8, Math.round(h * P.res)); rts = [0, 1].map(() => new T.WebGLRenderTarget(rw, rh, {type: T.HalfFloatType, colorSpace: T.NoColorSpace})); }
  const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(sc, cam); };
  return {
    // the frame already drawn to the canvas (w × h) gets rays toward `sun` (uv, may lie off screen) at strength k (0 = untouched, no pass runs)
    apply(w, h, sun, k) { if (!(k > 0) || !sun) return false; sizeTo(w, h); const keep = {ac: renderer.autoClear, tm: renderer.toneMapping, cs: renderer.outputColorSpace};
      renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(src, new T.Vector2(0, 0)); renderer.autoClear = true; renderer.toneMapping = T.NoToneMapping;
      maskM.uniforms.tIn.value = src; pass(maskM, rts[0]); let a = 0;
      for (const s of P.steps) { genM.uniforms.tIn.value = rts[a].texture; genM.uniforms.sun.value.set(...sun); genM.uniforms.stepK.value = s; pass(genM, rts[1 - a]); a = 1 - a; }
      renderer.outputColorSpace = T.LinearSRGBColorSpace;   // the canvas bytes are already graded sRGB: write them back untouched + the rays
      combM.uniforms.tCol.value = src; combM.uniforms.tRays.value = rts[a].texture; combM.uniforms.k.value = k; renderer.setRenderTarget(null); renderer.setViewport(0, 0, w, h); quad.material = combM; renderer.render(sc, cam);
      renderer.autoClear = keep.ac; renderer.toneMapping = keep.tm; renderer.outputColorSpace = keep.cs; return true; }};
}
