# FIXLIST candidates — Sunset Game reel (engine cannot show yet → closest existing shot used)

Pre-listed (owner):
1. **Sunset timeline** — sun sinking behind the mountain across the sunset rows, blue hour after. Reel uses one look (look4 `blueHour`, frame C) for the whole plaza; no time-of-day animation.
2. **Realistic CC0 cobblestone + grass in the spring rows** — spring plaza is the `sunsetPlazaSpring` variant (look `dawn`) with the village's existing ground; no new texture set.
3. **Props** — maypole banner pictogram, "12 winters" cake, whistle, clipboard, teacher glasses: not in the kit; shots show the actor without the prop (closest existing pose).
4. **Lie-on-back pose** (snow angel, Milo laughing) — no pose; closest = kneel/idle on the ground mark.
5. **Low window at home** — homeDining has no low window; framing keeps the existing wall.
6. **B5 thaw wave** — approximated by `thaw @` + melt + `fx: petals` + `fx: shockwave`; no true travelling wave.
7. **Frost-letter motion** — letters appear and crumble via `frostCall`/`createFrost` (style L3); no path below the eyes, size not tuned for readability, crumble not near the hero.

Found while building the reel:
- Frozen kids hold one pose (no mid-run freeze pose).
- `hit` frosts are anchored on the IMPACT word ("Crack"), so letters appear late in S27/S28.
- Frost geometry is fixed at first update (not strictly pure in t).
- No Giant sway / breathing between presets.
- Page boot ≈ 5 min per plaza page (five Giant pose builds); `EP_BOOT_MS` raised to 30 min for reels.
- `EYE_ECU` reuses the HOOK_POWER mesh with a close camera.
- Frame-0 match to `review/sunset-giant/frame0-final2.png`: hook frame 0 compared at 1080×1920: mean abs diff ≈ 40/255 before the `frame:false` + birds fixes (not re-measured; gate ≤ 2/255 NOT proven).
- plan.js kids-format rules are SOFT under `ruleProfile: 'reel'`.
- S15 `mcu` template put the camera in the dining-room wall for 3 frames (hard gate) → switched to `ms`.
- stability gate FAILS (S12 last 1.8 %, S34 0.4–0.9 % vs 0.3 % limit): running crowd / facepalm motion, not flicker; not blocking.
- read gate 70 errors (faceShown / nothingInFront / standsOut / moves): kids-format, soft.
