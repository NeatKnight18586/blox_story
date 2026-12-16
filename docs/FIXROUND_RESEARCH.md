# FIX ROUND research — how experts do it, mapped onto our setup (THE LAST FLOOR → REEL 2)

Written 2026-12-16 for the session that runs `stories/last-floor/PROMPT-FIXROUND.md`. It does not change the prompt; it says HOW to execute it
with the pieces we already have, and where the expert practice changes a number or an order. Read alongside docs/CAMERA.md.

---

## 0. The one structural finding (read first)

`engine/presets/lastfloor.js` is a **second shot system**: fixed setups on fixture pages (`hookworld.html`, `rig3c.html`), its own
`camMove` (push / pull / drift / rise), no roll, no `fg`, no punch, and `hookworld.js` runs its **own** post (`LOOK5` tone, bloom .5, `dofK`)
instead of `engine/cinelook.js`. Every Part A item (punch, roll, fg, rack, cine post) already exists, but only on the episode path
(`camera: 'cine'`, `post: 'cine'`, camtpl). So the main job of Part A is **wiring, not building**:

| Need (CAMERA.md) | Already in the library | Where it's missing |
|---|---|---|
| punch-ins 10–20 % | `camera.js punchScale / PUNCH`, brief2spec `punch @ word` | `briefToSpecLF` ignores `punch` |
| push-in +2–10 % | camtpl `push` (`m.dist = 1 + k − k·e`) | lastfloor `MOVE_K.push = .14` (see §2: too strong) |
| dutch 8–15° | flight `lowDutch` (roll 8–15°, default 11, sign = side) | camtpl returns `roll: 0`; lastfloor has no roll |
| low camera | `heroLow` (0.6–1.2 up, fov 60–70), `lowAuthority`, `angle: 'low'` | setups R1a… are fixed heights |
| foreground layer | post 'cine' `fg: leaves\|crowd\|post\|lantern`, `ots: actor`, keyArt fg `railing\|fence\|piling` | not on lf pages |
| shallow DOF + rack | post 'cine' `rack {from, to, at, dur}`, cinelook `BG_SIZE` falloff | hookworld's own dofK |
| bloom + warm sun | cinelook UnrealBloom (threshold 1.0), look4 `sunRays`, `dusk` | hookworld's own post |
| acting | acting6 24 verbs, r6keys, r6clips (walk/run/climb…) | lf pages: one held pose per shot |
| hand / crowd / tumble | story6 `hand`, `crowd` (+`spread/partial/avoid`), `tumble`, `carry` (pickVerb) | not called by lf pages |

**Recommendation:** add ONE opt-in hook in `briefToSpecLF` that passes `punch`, `roll`, `fg`, `rack`, `height`, `verb @ word` through to
the shot (same names as the main brief2spec path, LESSONS 5), and one opt-in query flag on the lf pages (`&post=cine`) that renders through
`cinelook.js` instead of the page's own post. That is "the same post as other episodes, not a second look path", and it keeps
`npm run golden:check` green because nothing changes unless the flag is set.

---

## 1. Pace: cut on the stressed word (and how editors actually place the cut)

**Expert practice**
- Murch's Rule of Six ranks **emotion (51 %) > story (23 %) > rhythm (10 %)** > eye trace > 2D plane > 3D space. When a cut-count target
  fights a beat, the beat wins. Rhythm is the first thing to give way. [StudioBinder](https://www.studiobinder.com/blog/walter-murch-rule-of-six/), [UT wiki](https://cloud.wikis.utexas.edu/wiki/spaces/rtf318/pages/80022510/Murch+s+Rule+of+Six)
- Cutting et al.: modern average shot length is about 4 s for features. More importantly, shot lengths that **vary in a 1/f pattern** (runs of
  short cuts, then a long one) hold attention better than a uniform beat. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3485803), [Cornell](https://news.cornell.edu/node/271563)
- Dialogue limits the shot length (Bordwell/Cinemetrics): a line can't be cut faster than it is spoken. [Cinemetrics](https://cinemetrics.uchicago.edu/article/7026830d-73a7-4b27-b8fe-41ebe823589b)
- Editors usually land the picture change **a few frames before** the stressed syllable, so the new image is already readable when the
  word hits. A cut placed exactly on the onset feels late. (Common editing practice, not a sourced number. Use 2–3 frames at 30 fps.)

**In our setup**
- `episode.json` already has `emphasis` (54 stressed words) and every shot's `syncs`. Turn 45 shots into ~95 cuts in `briefToSpecLF`, using
  pure logic plus a unit test:
  1. Classify each row as calm / story / action from its `mood` (mood6) and target 1.7 / 1.0 / 0.3–0.9 s.
  2. Split at stressed-word onsets minus 3 frames. Keep every cut ≥ 0.3 s and ≤ 3.0 s.
  3. Alternate within a beat: setup A → punch-in A′ → setup B. **Never the same setup and size twice in a row** (CAMERA.md).
  4. Aim for 121 s / ~95 cuts ≈ 1.27 s on average. Check that the lengths are uneven (bursts on rows 29–33, 41–42; long holds on 14, 36–38, 50),
     not all ≈1 s.
- Report the cut count, the average and the distribution of lengths in reel.txt.

---

## 2. Every cut moves: getting the numbers right

**Push-in math (important).** Screen size ∝ 1/distance at a fixed fov. Moving the camera a fraction *k* of the way toward the subject makes it grow by
1/(1−k) − 1. lastfloor's `MOVE_K.push = .14` gives **+16 %**, which is outside CAMERA.md's +2–10 %. For a growth *g*, move
**k = g / (1+g)**: +4 % → 3.8 %, +6 % → 5.7 %, +10 % → 9.1 %. Alternatively, keep the camera still and narrow the fov by the same factor
(a zoom flattens depth; a dolly keeps parallax with the fg layer, so **dolly is better** when there's a foreground).
- Ease-in-out (smoothstep is already used) is right. Experts aim the push at the **eyes** so the move carries the character's feeling.
  [CG Channel layout tips](https://www.cgchannel.com/2018/10/10-essential-tips-to-improve-your-cg-layout-work/)
- Push-out only on sad, lonely or reveal beats: rows 14, 36–38, 50, as the prompt says.
- Tilt/pan at most 1 per 4 cuts: enforce it as a soft check over the cut list.

**Punch-ins are jump cuts by definition.** Layout guides warn that a similar angle and lens across a cut reads as a jolting jump cut
(same CG Channel source). Short-form editors make it work by (a) a **big enough size change**, (b) cutting **on the stressed word**, and
(c) changing the **expression** on the cut. A 10 % punch is close to the "did the frame glitch?" zone. **Use 15–20 %**, and put a face
change or verb on the punch (`verb @ word`).

**Per-cut keyed camera** (CAMERA.md "start + end pose solved from subjects", the Moon Animator way). The research agrees with LESSONS 8:
Toric-space solvers (Lino & Christie, SIGGRAPH 2015) are good at two-subject framing but are known to be "very sensitive to character
motion, hard to get a stable push-in" ([EG 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf13949/v39i2pp523-533.pdf),
[Toric](https://sites.google.com/site/christophelino/research/toric-space)). So keep it simple: fixed setup = start pose, end pose = the
start scaled by k toward the face. Don't solve per frame.

---

## 3. Big people + low camera + dutch

**Expert practice:** a low angle makes a character big and powerful. A **low push-in adds weight** to a line and builds tension. A subtle
version sits just below eye level. The dutch angle means imbalance or anxiety, so it fits the hook and tension beats only.
[PremiumBeat low angles](https://www.premiumbeat.com/blog/4-ways-improve-low-angle-shots/), [StudioBinder techniques](https://www.studiobinder.com/blog/example/cinematography-techniques)

**In our setup**
- The R6 kid is ~5 studs tall. **Knee ≈ 1.0–1.3 studs, chest ≈ 2.8–3.2.** `heroLow` (0.6–1.2) is the outdoor preset. Use chest height on
  the decks. Medium = `SIZE_BAND` MS .90–1.20, MCU .75–.95, so a medium-close face fills 25–40 % of the width (CAMERA.md).
- Dutch: reuse the flight `lowDutch` constants (8–15°, default 11, **sign = the side the subject leans toward**) as one opt-in `roll` on the
  shot. Rows 1–2, 29–33, 41–42 only. Alternate the sign across a tension burst so cuts don't all lean the same way. That's a classic way to
  build unease without breaking screen direction.
- Keep wides only on rows 1, 3, 37, 44, 50, **each with a character in the foreground** (key-art rule: low lens, subject on a third, fg ≤ 6
  studs). Top-downs ≤ 3 (rows 10, 35, 40).
- **The 180° rule** still applies with many cuts: in rows 45–46 (the hand clasp) and the giant/hero exchanges, keep every setup on one side
  of the line, or the subjects swap sides.

---

## 4. Foreground layer, DOF, face + object

**Expert practice:** depth comes from separate planes at different distances. When the camera moves, near layers move faster (parallax),
which is why a **dolly** push plus a near fg layer reads as 3D, and a zoom doesn't. Blur the background to stress a reaction, or sharpen it to
show the world. [CG-Wire layout](https://blog.cg-wire.com/animation-layout), [CG Channel](https://www.cgchannel.com/2018/10/10-essential-tips-to-improve-your-cg-layout-work/)

**In our setup**
- `fg` is fixed in the world at the shot's first camera (good: true parallax). Map the prompt's fg words to existing kinds:
  leaves → `leaves`, shoulder → `ots: <actor>`, crowd → `crowd`, rail/rope → keyArt `railing` / `post` (**rope is not a kind**: closest =
  `post`, list it on the reel-2 fix list).
- Format 7 has a no-fg-leak rule (`v2:fgleak`): fg cover ≤ the LEAK limit, on the non-subject third. Run it on the reel spec as a soft
  report.
- FACE + OBJECT: **rack focus** from the object to the face on the stressed word (`rack {from: object, to: face, at: word − 0.1, dur: .3}`).
  That's the photo wall (row 17), the notches (24), the turnip (28) and the hand (21, 45–46). The literal noun is on screen at its word.

---

## 5. Light: golden, rising with rank, never murky

**Expert practice (real-time):**
- Render HDR into a half-float buffer, run bloom on values > 1, and **tone-map once at the end** (turn renderer tone mapping off, or it's applied
  twice). A typical order is DOF → bloom → grade/tonemap → vignette. [pmndrs postprocessing](https://github.com/pmndrs/postprocessing), [Filament](https://www.mintlify.com/google/filament/rendering/post-processing)
  Our `cinelook.js` already does this (HDR target, UnrealBloom threshold 1.0). That's one more reason to route the lf pages through it rather
  than tune hookworld's post.
- Golden hour = a low sun **beside or behind** the camera for a warm key, plus a rim from a sun behind the subject. Use bloom on highlights and
  sun rays only when the sun is in frame (look4 `sunRays`).

**Light rising with rank (fix 6), within LESSONS 6 (one HDRI + one sun + one exposure; ±0.5 stop trim per shot):** don't grade each tier
separately. Change the **world**: more haze density and fog colour and lower sun visibility on Mist, cleaner air and a warmer sun on Gold,
through the shared deck/haze presets. Then use the per-shot exposure trim (−0.3 Mist … +0.3 Gold). Gold reads golden because of warm light
plus gold trims/banners as props (castle model untouched). Reel 1 measured Mist .394 → Gold .420: the ramp exists but is too flat, and
**Mist is close to the 0.38 floor**, so raise Gold rather than darken Mist.

---

## 6. Tiers read as CLOUD, not snow (fix 6)

Why reel 1 read as snow: **flat tops + hard, even edges + uniform white + texture**. Snow is a ground plane: flat, textured, lit from above.
Clouds are volumes. [Draw Paint Academy](https://drawpaintacademy.com/clouds/), [Muddy Colors](https://www.muddycolors.com/?p=6189), [Tucson Art Academy](https://tucsonartacademyonline.squarespace.com/blog/2025/3/21/the-color-and-structure-of-clouds)

What makes a cloud read as cloud (all doable with the existing deck/haze presets, no new kit):
1. **Soft edges are the default.** Keep hard edges only on sunlit highlights. Break the deck rim with haze/wisps so no clean silhouette line
   remains.
2. **Volume, not a slab:** rounded billows on the sides and **underside**, with an underside darker and cooler than the top ("cool bottoms,
   warm tops").
3. **Backlight:** with the sun behind, edges glow (a forward-scattering **silver lining**), and thick centres go darker. Schneider's
   Horizon Zero Dawn cloud model = Beer's law + a "powder" term that darkens dense interiors and brightens edges.
   [HZD study](https://depersonalizc.github.io/portfolio/clouds.html), [Blender study](https://blenderartists.org/t/cloud-rendering-in-cycles-study-using-the-horizon-zero-dawns-volume-rendering-techniques/1392665/2)
   A cheap fake on our decks: a fresnel rim brighter toward the sun plus a darker core. Our low golden sun beside or behind the camera already
   sets this up.
4. **Low value range** across the cloud (no bright-white plus grey-shadow contrast like snow), and **aerial perspective**: farther tiers
   lower in contrast and bluer.
5. Buildings sit **in** the cloud (bases fade into haze), not **on** it. A sharp contact line is what made the decks look like snowy ground.

---

## 7. Acting, cast, world (fix 2–5, 7–8): process, not research

- **One code path** (LESSONS 5): cast swaps on the hook/tier pages must call `engine/cast5.js` (the code that built CAST.md's sheet), not a page
  copy. A missing asset = hard FAIL with its id (LESSONS Verify 3).
- **No single held pose:** every cut gets a verb from acting6/r6keys (walk, turn, point, shout, reach, wave, cheer, cower), with the verb's
  anticipation → action → settle timed so the action peaks on the stressed word (`verb @ word`). `idleLife` on anyone not acting.
- Missing beats with the closest pieces: tub slide (row 31) → story6 `tumble` on the tub prop; town climbing down (row 44) → `crowd` with
  `spread`; hand + hay (row 21) → story6 `hand` + `carry` (pickVerb). If one doesn't fit, it stays a stand-in and goes on reel-2-fixlist.md.
- **Giant in his world (fix 4)** is the biggest gap: `lfGiant` = `rig3c.html` (a look-dev floor). The closest existing world with stalk +
  clouds + haze is the `lfHigh` page. The giant needs to load there (V3D file unchanged, never from behind). This is page wiring, but it touches
  the locked giant's page, so name it as an assumption in the report.

---

## 8. Voice (fix 9)

`stories/last-floor/voice.flac` is **not** on the branch (checked 2026-12-16), so REEL 2 stays on the SYNTHETIC cues; say so. When the voice
arrives: the peer-reviewed comparison (Interspeech 2024) finds the **Montreal Forced Aligner** more accurate on word boundaries than
WhisperX, while WhisperX is the practical choice when you also need a transcript ([arXiv 2406.19363](https://arxiv.org/html/2406.19363v1)).
We already have the script text, so `scripts/v2/align.py` (whatever backend it uses) is fine. Don't add a tool in this round. Re-time the cuts
after alignment, because the stressed-word onsets move.

---

## 9. Process lessons from story-reel practice

- At Pixar, the story reel (boards + scratch voice + timing) is where pacing and timing changes are **cheap**, and they get much more expensive
  later. That's exactly why LESSONS 0 puts the whole low-res reel first. [Frame.io](https://blog.frame.io/2019/07/15/animation-editing/), [Avid](https://www.avid.com/resource-center/the-film-editors-role-in-creating-an-animated-film)
- So for REEL 2: **timing and camera first, polish never**. Low-res, one farm run, show it.

## 10. Suggested execution order (fits the prompt)

1. Merge origin/main → `npm test` → push.
2. Part A wiring: `briefToSpecLF` passthrough (punch / roll / fg / rack / height / verb), push k from growth (§2), cut splitter (§1) with
   unit tests in `tests/v2/`, `&post=cine` on the lf pages, reel.txt writer. `npm test` + `golden:check` → commit + push.
3. Part B in fix-list order. Edit **BRIEF.md** (not episode.json) for setups, cast, fg, verbs; regenerate. Commit + push.
4. Local spot render of ~6 cuts (hook, a tier, the giant, a tension burst) at 270×480 **before** the farm, to catch wiring errors cheaply.
5. One farm run ≤ 20 shards (≈ 5 cuts per shard), keywords on line 1 of `assets/farm.request`; collect commits always.
6. Pull, open the sheet(s) with Read, report what you saw, then STOP.

## Risks to name in the report

- 10 % punches reading as glitches (use 15–20 %).
- Dutch on every cut of a burst becoming noise (alternate the sign, rows listed only).
- Mist luma near 0.38 once the haze is denser (trim exposure up, check reel.txt luma).
- Rack/fg on the lf pages changing the approved hook look → the hook's CONTENT stays; only camera + post change, and that's what the prompt asks.
- Giant page move = the one change near a locked asset.
