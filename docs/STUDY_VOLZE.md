# STUDY_VOLZE — why Volze looks premium and we look cheap, and what we do about it (owner + chat, 2026-12-03)
> **SUPERSEDED for camera (owner 2026-12-16):** the camera findings below (fly-through, bimodal CU/super-wide sizes, V4, lens at the face) are history. The house camera is docs/CAMERA.md v2 + docs/STORYBOARD.md. The look findings still apply.
Source: 9 Volze Shorts the owner screen-recorded (2 on 2026-11-21, 7 on 2026-12-03), studied frame by frame in chat, measured
with scripts/v2/lookmetrics.py, and compared with our own review sheets (99nights, city 1E, realism spike). Reference footage is
NOT in this repo (public repo, not ours); only numbers and findings are. Read this before any look, camera or hook work.

## 0. Verdict in five lines
1. The gap is not polish. Our worlds are built from coded primitives with flat, saturated colours under one sun + a hemisphere light.
   Volze's worlds are real textured assets under real sky light. No camera rule or story rule can close that gap.
2. Our own Nov-25 realism spike (review/realism, CC0 row: HDRI sky + Poly Haven textures + baked AO) already scores 4 of 6 on the
   Volze look metrics. We proved the fix and then built the city in flat procedural colour instead. Revive it.
3. Volze's camera barely cuts (1–9 hard cuts per 13–23 s). It FLIES: continuous, fast, through space, between bimodal sizes
   (huge ECU or epic super-wide). Our gates force every shot into one eye-level medium line-up of 3 kids. The gates make the sameness.
4. His hook has the spectacle or the hero inside the spectacle in frame 0, the rule as the first line, a scale reveal by ~3 s,
   then a fast "life under the rule" montage. Ours waits up to 10 s for the hero and reveals scale late or never.
5. We keep making slop copies because we copy SURFACE (rule names, his creature types, his words) into prose rules, while the
   engine underneath cannot produce his picture. Every gate PASSES while the frame looks cheap. Steal the mechanics, measure the picture.

## 1. The 9 clips (frame 0 and hook timing, measured on 8 fps sheets)
| clip | title (as recorded) | frame 0 | spectacle/rule object | scale reveal | hero | first hard cut |
|---|---|---|---|---|---|---|
| c01 | Only Their Boots Come Back | pale giant holding a bell, gold light shafts | 0 s | town + banner ~1.5 s | ~1.5 s | 3.9 s |
| c02 | We Only Move When It Blinks | ECU of a giant eye in the sky | 0 s | pull-down to town 0.5 s | 0.5 s | > 10 s |
| c03 | We Jump Every Nine Seconds | hero mid-jump over a giant rope | 0 s | one continuous pull-back to a mountain-size rope, 1–3 s | 0 s | 6.4 s |
| c04 | (title unread) "Don't Be Last" | hero CU in a crowd, "DON'T BE LAST." walls | creature 0.8 s | corridor of thousands later | 0 s | 0.8 s |
| c05 | The Last Thing We'll Ever See | hero wearing a black photo, tall photographer behind | 0 s | gym of kids later | 0 s | 6.3 s |
| c06 | Three Seconds On The Ice | top-down: leviathan shadow under the ice, crowd ring | 0.1 s | 0.1 s | ~4.5 s | 3.1 s |
| c07 | Who Did It | bronze bell creature right behind the hero | 0 s | drone over rooftops 2–5 s | 0 s | 4.6 s |
| c08 | (title unread) theatre | giant audience in a dark theatre watching our town as a stage | 0 s | 0 s (the whole world is a set) | ~3.5 s | 4.4 s |
| c09 | Don't Look Down | ECU of a sculpted, realistic giant face | 0 s | whip to tiny climbers 0.6 s | ~2 s | 8.8 s |
Upload frame rate: true 60 fps (frame-to-frame differences show no 30 fps doubling).

## 2. LOOK — measured (scripts/v2/lookmetrics.py, 270 px wide, top 60 % so captions are excluded)
| | luma | RMS contrast | tonal range | colourfulness | saturation | fine detail |
|---|---|---|---|---|---|---|
| Volze (157 frames) | 0.52 | 0.194 | 0.64 | 39 | **0.25** | **664** |
| ours, 99 Nights | **0.21** | 0.188 | 0.59 | 39 | **0.63** | **106** |
| ours, city day 1E | 0.45 | **0.116** | **0.36** | **114** | **0.68** | **49** |
| our Nov realism spike (CC0 row) | 0.42 | 0.205 | 0.60 | 65 | 0.43 | 530 |
Read it plainly: our frames are 2.5× too saturated (toy colours), 6–13× too smooth (no texture), flat in day and murky at night.
Detail is resolution-sensitive: always score sheets with tiles ≥ 270 px wide.
Look v3 (2026-12-02, review/look3) only put an HDRI sky behind coded low-poly props (cone fires, faceted rocks, flat tiled grass) and
saturated clothes: still the cheap look. The Nov realism street (real CC0 maps on every surface) is the path to revive.

### Why his frames look premium (each item is visible in the recordings)
- L1 Real sky light: photographic HDRI skies with real clouds, a low sun (golden hour or soft overcast), coloured bounce light, ambient
  occlusion in every crevice. Our sky is a two-colour gradient with box clouds and one sun.
- L2 Texture on EVERY surface: cobblestone, roof tiles, wood grain, cracked ice, grass blades, denim, plaid. Nothing is a flat colour fill.
- L3 Muted world, saturated accents: the world sits at ~0.25 saturation; colour is spent on a few accents (rope, bunting, hero shirt,
  rule object). Ours is saturated everywhere, so nothing pops and everything reads as a toy.
- L4 The characters are plastic, not flat: R6 boxes with bevelled edges, soft specular highlights, textured clothes, detailed 3D hair.
- L5 Density: hundreds to thousands of people, props, flags and bunting per frame. Ours: three kids standing in a row in an empty place.
- L6 Contrast of realities: ONE hyperreal or sculpted thing (giant face, bronze creature, iris macro, leviathan) against blocky
  Roblox people. That contrast is the thumbnail. Our spectacle assets are built from the same flat primitives as everything else.
- L7 Lens: real depth of field and real motion blur on every move; wide lens close to faces; no outlines, no grain.
- L8 Day first: 8 of 9 clips are day, golden hour or bright overcast. Night is the hardest thing to make satisfying; both our last
  episodes were night.

## 3. CAMERA — measured and observed
- C1 It flies, it rarely cuts. Hard cuts per clip: 1–9 in 13–23 s (median gap 1–4 s, several stretches of 8–10 s with no cut).
  Places connect with motion-blurred whips; the whip IS the transition.
- C2 Bimodal sizes. Either a huge close-up (face, eye, hands, a black photo filling the frame) or an epic super-wide (thousands of
  people, a mountain, a world-long corridor). Very little medium-wide. Ours is almost all medium-wide.
- C3 It moves THROUGH the world: between ladders, over rooftops, along the ice, down from the sky to the street. Ours orbits or glides
  in front of a line-up.
- C4 It uses the vertical frame: tall things stacked top to bottom (eye above town, rope above crowd, wall of climbers, tower).
  Ours treats 9:16 like a cropped 16:9.
- C5 Angles vary hard: top-down, worm's-eye, over-the-shoulder, drone height, lens inches from a face. Our format-8 gates pin the lens at
  0.60–0.75 × subject height, 5–8 studs away, ±10° pitch, never within 4 studs of a face. That is why every frame looks the same.
- C6 Faces into the lens. The hero and side characters look at the camera on the key lines (stare-at-camera deadpan).

## 4. HOOK + SEQUENCE pattern (what repeats across all 9)
1. Frame 0: the spectacle, or the hero standing inside it, mid-action. Never a setup shot.
2. First line = the rule in ≤ 6 words, and it is the title ("We jump every nine seconds"). The world executes the rule on screen as it is said.
3. By ~3 s: a continuous move reveals the SCALE (mountain-size rope, leviathan under the ice, a world-long corridor, the town is a stage).
4. Line 2–3: the cost of the rule ("Any longer and it opens", "Whoever finishes last never…").
5. 3–6 s montage of everyday life under the rule, each a 1–2 s vignette with deadpan faces to camera: weddings, surgeons, soup,
   haircuts, sleep, babies born into it. Birth-to-old-age shows the rule is total. This is the comedy engine.
6. Hero identity line: often the hero is GOOD at the rule ("I'm the fastest climber"), and a loved one is bad at it. That is the stakes.
7. A visible clock repeats the rule (rope sweep, blink, three-second count, bell), so the viewer can count along.
8. A readable in-world artifact as rewind bait (a crossed-out list of names, signs, banners). One even signs the channel name in-world.
9. Same hero every episode, same caption style, same render look. The style never changes between videos; only the world does.
10. The video loops: the last line runs into the first (c06 opens on "and…").

## 5. Why we keep producing slop copies (our process, honestly)
- P1 We copy the surface into prose rules (names, creatures, words) and hand them to an engine that cannot make the picture.
- P2 Our gates measure compliance (camera height, subject %, joint gaps), never quality. 27 of 27 city frames said PASS and looked like
  a 2012 browser game. A rule that passes cheap frames is worse than no rule.
- P3 Style churn: R6/R15, 24/60 fps, outline on/off, palette candy/warm, camera v1/v2 in 3 weeks. Volze's style is identical across
  9 videos. Brand = sameness of look, novelty of world.
- P4 Ideas start from a source (a game, an anime) instead of from ONE impossible image + one mundane rule.
- P5 Engine work inside episodes (99 Nights cost ~30 % of two weekly limits) left no budget for the look.
- P6 Rulebook growth: every failure added a rule. The rulebook is now longer than the picture is good.

## 6. Steal like an artist (adopt) vs copy (never)
| steal the mechanic | never copy |
|---|---|
| frame 0 = impossible image of scale; rule = title | his rules, titles, creatures, worlds, the VOLZE list gag |
| muted world + saturated accents, texture on everything, real sky light | his hero's look (blonde swoop hair, blue shirt) |
| fly-through camera, bimodal sizes, whips as transitions | his exact shots or compositions |
| life-under-the-rule montage of mundane vignettes | his specific gags (brides, surgeons, soup) |
| constant style, recurring hero, in-world signature | his channel name or captions verbatim |
Our own layer on top: the channel promise "Every rule has a loophole", our recurring hero, the Governor and the island city,
the fair-play mystery twist. Sameness of look is HIS lesson; the content must stay ours.

## 7. What an AI engineer + a top YouTuber would do now
- Measure before building: every look change is judged by lookmetrics.py against the Volze numbers plus a 390 px side-by-side.
  No "looks better" without a number. (AI engineer: evals first.)
- One golden test: a fixed GOLDEN shot set (one day wide, one hero CU, one crowd super-wide, one spectacle ECU) re-rendered after every
  engine change. Regressions show at once. Never test the look on an episode.
- Buy quality with assets, not tokens: CC0 asset libraries (Poly Haven HDRIs + textures + models) and the farm's free minutes do the
  heavy lifting; Claude only places and arranges. Coded geometry is the slop source.
- Fewer rules, more kits: delete rules that pass cheap frames; replace them with reusable kits (shot palette, crowd kit, look kit).
- Freeze the style once it hits the targets; vary the world only. (YouTuber: brand consistency.)
- Thumbnail first: make frame 0 as a still before writing the script, judge it at 390 px against a Volze frame. If it does not stop
  your own thumb, the idea is not ready.
- Ship and read the curve: 48 h retention graph per episode; fix the exact second viewers leave, not the whole system.
- Shorter, sharper: his clips hit the rule, scale and montage inside 10 s. Every second before the scale reveal costs viewers.

## 8. Standing rules from this study (every episode, every session)
V1. Look gate: every look/world sheet runs `python3 scripts/v2/lookmetrics.py <sheet> --tiles CxR` (tiles ≥ 270 px). LOOK FAIL blocks
    the episode. Bands: luma 0.38–0.62, RMS contrast 0.17–0.26, tonal range 0.58–0.80, colourfulness 28–60, saturation 0.18–0.38,
    detail ≥ 400. Never loosen a band; fix the picture.
V2. No coded geometry where a CC0 asset exists; every visible surface carries a real texture (Poly Haven / ambientCG via the farm).
    Sky = HDRI, never a gradient dome. Colour: muted world, saturated accents only on the hero, the rule object and 1–2 props.
V3. Frame 0 = the spectacle (the episode's bizarre creature / impossible thing, or the hero inside it) mid-action; the rule is
    line 1 (≤ 6 words, = the title); the spectacle's SCALE is revealed by 3 s (owner D3). Hero timing: RULEBOOK §4 (10 s) until the owner changes it.
V4. Camera flies through the world; hard cuts only on place/time change; whips connect places. Sizes are bimodal: ECU/CU or
    super-wide; medium-wide only when blocking needs it. At least 3 different camera heights per episode (top-down, drone, worm's-eye, lens at face).
V5. Density: a wide never shows an empty place; instanced crowds of hundreds are the default for wides.
V6. Time of day is decided per episode (owner D4). Whatever is chosen must pass V1 (a night episode still needs luma ≥ 0.38:
    moonlit sky, practical lights, bright accents; never murky).
V7. One hyperreal/sculpted spectacle asset per episode, deliberately NOT Roblox-styled; it holds a 100 % crop.
V8. Life-under-the-rule montage (3–5 vignettes of 1–2 s) inside the first 15 s.
V9. Style lock: once the golden set passes V1 and the owner approves, the look, hero, captions and camera kit freeze. Episodes change the world only.
V10. Characters: smooth solid-colour plastic with zero surface texture; realism comes from light, AO, shadows and DOF only. The world carries the texture.
    Allowed maps on characters: the face decal and the clothing PAINT layer (classic Roblox shirt/pants template, engine/paint5.js). Paint = flat colours + crisp shapes only (≤ 12 distinct colours per part after anti-aliasing, no noise, gradient, fabric or photo texture; ≥ 128 px/stud). Any other map FAILS the character-surface gate. Clothing is paint, never geometry; held / worn flat items (photos, badges, signs) are separate thin props, never paint.

## 9. Sprint plan (between episodes; owner chose rework BEFORE Fool Night, 2026-12-03)
Each phase = one new Claude Code session, paste-only prompt, ≤ 20-line report, STOP for owner review, ≤ 2 review rounds.
- S1 LOOK (Opus): revive the realism path (parts/location.js + assets.yml CC0 cache) as the island's default look. Golden set of 4
  stills. Gate: lookmetrics V1 PASS + owner side-by-side. If it fails after 2 rounds → Blender spike (see 10).
- S2 CAMERA (Opus): shot palette in engine/camtpl.js (ECU-giant, top-down, drone pass, through-object, super-wide crowd, whip),
  replace the format-8 lowWide distance/height gates the owner removes. Golden 6 s flight. Gate: owner review + no V4 violation.
- S3 DENSITY + HOOK (Sonnet): crowd kit at 500+ instanced people in a wide; a 6 s test hook of the Fool Night frame 0 idea.
  Gate: V1 + V3 + V5 PASS. Then the engine and style freeze (V9) and Fool Night starts at IDEA.

### S1 LOOK — exact spec (Claude Code reads this; Opus 5.5, new session on main)
Read only: NEXT.md, RULEBOOK.md §0 + §2, this file §0 §2 §8 §10, docs/LIBRARY.md lines for Phase R / Kit 1 / LOOK V3, parts/location.js,
engine/lookv3.js, engine/fixtures/realism/, assets/realism.json, .github/workflows/assets.yml. Do not explore the rest of the repo.
Goal: the GOLDEN set, four 1080×1920 stills of the Downtown plaza that pass V1 and read as "rendered in Blender" at 390 px.
 G1 super-wide: plaza + Governor's Hall, ≥ 300 instanced posed people, sky in the top third, late-morning light.
 G2 hero CU, worm's-eye, wide lens close to the face (face ≈ 50 % of frame height), plaza soft behind.
 G3 top-down from drone height onto the crowd and cobblestones.
 G4 spectacle ECU: the Deer creature kit's head (beasts/), hyperreal material, cropped, eyes catching the light, against a pale sky.
Build it as an OPT-IN look (`spec.look5: true`); old specs render exactly as before (npm test green).
 1. Every surface the golden cameras see gets a CC0 PBR set (albedo + normal + rough + AO) through parts/location.js materials:
    cobblestone, red brick, plaster, roof tiles, wood planks, grass. Add missing slots to assets/realism.json; fetch on the farm.
 2. Replace coded props in frame with Poly Haven glTF models where they exist (lamps, benches, barrels, crates, planters, flags).
    Coded geometry only for what no CC0 asset supplies.
 3. Light: HDRI grounded sky (late morning), sun direction from the HDRI, AO × sun-visibility bake on the static set, contact shadows.
 4. Characters: R6 parts get a small bevel and soft plastic (roughness ≈ .45, clear specular); crowd clothes muted (saturation ≤ .45),
    saturated colour only on the hero and the rule object (V2). Classic faces unchanged.
 5. Lens/grade: AgX, real DOF by shot size, no grain, no outline, no vignette above .04.
 6. Render the four stills on the farm (assets.yml dispatch), make review/golden/golden-sheet.png (4 tiles, each ≥ 540 px wide) and
    review/golden/phone-390.png, run `pip install opencv-python-headless numpy` then
    `python3 scripts/v2/lookmetrics.py review/golden/golden-sheet.png --tiles 4x1 --json review/golden/look.json`.
Gate: LOOK PASS (6/6), s/frame per still reported, owner side-by-side review. ≤ 2 fix rounds; still failing → report the numbers and
propose the Blender Cycles spike (D1). Add LIBRARY.md lines, update NEXT.md, commit + push to main, report ≤ 20 lines, STOP.

## 10. Owner decisions (filled in by chat after the owner picks)
D1 renderer: REVIVE THE THREE.JS REALISM PATH (parts/location.js: HDRI grounded skybox, CC0 PBR maps, AO × sun bake). A Blender
   Cycles spike happens only if the golden set fails V1 after 2 rounds.
D2 camera: the format-8 lowWide gates (lens 0.60–0.75 × subject height, 5–8 studs, pitch ±10°, never within 4 studs of a face, lens
   28–35 mm at arrivals, subject 45–65 %) are RETIRED and replaced by the shot palette (S2). Kept: R6 joints, subject occlusion
   (fgleak), no dead endings, stability. Until S2 lands the code, framecheck may still report them; treat as WARN.
D3 hook: frame 0 = the bizarre creature / impossible thing; its scale revealed by 3 s. (Owner read "hero" as the creature; the
   recurring hero's own on-screen time stays at RULEBOOK §4's 10 s until the owner decides.)
D4 time of day: decided per episode; V1 brightness still applies at night.
D5 Roblox items (owner 2026-12-03): we use real Roblox items (owner's call); never items with brand logos or text marks (Decals, Textures and
   GUIs are never digested, so a prop never draws its printed text; each curated item is checked on review/roblox/*.png).
D6 NEVER COMMIT ROBLOX FILES (the repo is public): Roblox meshes, textures, animations and models live only in the farm cache (actions/cache
   `roblox-*`) and the gitignored assets/roblox/. The repo holds our code + data/roblox.json (ids, names, creators, heights). `npm test` runs
   tests/roblox-tracked.js: FAIL if any file under assets/roblox/ (or any .rbxm/.rbxmx/.mesh) is tracked.
D7 The hero keeps OUR hat, hair, face and Casual paint outfit: no Roblox item on the hero (the character-surface gate FAILs one).
D8 Crowd + side characters wear real Roblox hair (data/roblox.json `use`, picked by seed); their clothing stays our flat paint (paint5).
D9 Roblox PROPS may be placed in our realistic CC0 world, at real-world height. No whole Roblox maps.
D10 The renderer stays three.js (Roblox files are read by the vendored BlockRig readers, third_party/blockrig, MIT).
D11 FACES (owner 2026-12-03, R2a): AltiWyre's Face Pack (Creator Store asset 6557969904, public, fetchable with ROBLOX_API_KEY on the farm) is the face set of EVERYONE, hero included. It is a PARTS kit
   (798 decals: single eyes E1-E10 each with 6 pupil variants + lashes, 6 brow pairs, 44 mouth stills, 30 speech visemes, 27 additions, plus an old 82-face "Full Faces" set), so a face = LAYERS
   [eye R, eye L, brow R, brow L, mouth] on one 1000 px decal UV. Never commit its images (D6): scripts/v2/roblox-fetch.js --facepack fills the cache; data/roblox.json `faces.map` holds the ids and the
   mapping (neutral, happy, worried, scared, shocked, smug, determined, sad, angry, talk_a, talk_o; our classic names alias to them). The hero's default neutral = big soft eyes, thin flat brows, a thin flat mouth
   (calm, not angry). Our drawn brow faces stay in the library, opt-in (setFacePack6(null)). The face decal may be a Roblox texture from the cache (character-surface gate: the decal was always exempt).
D12 CROWD HAIR CALM (owner 2026-12-03, R2a): crowd hair colours follow the calm palette: >= 85 % black / dark-mid-light brown / blonde / grey, <= 15 % accents, red / orange / auburn <= 5 % and never next to
   the hero. data/roblox.json drops the 4 reds / auburn (use:false + dropped); the used set is 16 hairs, 100 % calm, 0 % red (tests/crowdhair.js in npm test).
   AMENDED R2b (owner 2026-12-03): no GREY crowd hair either: the hero owns silver (tests/crowdhair.js asserts grey 0 %). Crowd skin: no grey-white
   (every crowd skin warm, HSL lightness <= .78, saturation >= .3; the pale #f2d3b3 / #f0c8a0 became #ebc29c / #e2b48e).
D13 CLOSE-UP FRAMING (owner 2026-12-03, R2b; answers the R2a question): volzeCU keeps the WHOLE hat + propeller in frame, so the face lands at about
   24-27 % of the frame height (the kit framing of R2a stands). The emotion shot is the ecu (eyes + mouth fill the frame, hat may crop).
D14 THE HERO STANDS OUT (owner 2026-12-04, R2c): crowd clothing uses light and mid tones (cream, light grey, tan, sage, soft brown, muted white); no navy or near-black tops; at most 10 % blue-family tops, none within 3 m of the hero or in his frame.
   The hero's sweater must RENDER periwinkle (sample about #8F98BA, dE2000 <= 6) under look5 in every golden scene and the move test: fix the material or the light, never his spec. Removed: the per-clip 1.75x exposure of the move test
   (every golden scene and the move test pass lookmetrics at the default exposure). The hero is visible in every golden render (>= 85 % of his pixels unoccluded, >= 0.2 % of the frame). Code: engine/crowd5.js CALM14 / `colors: 'calm14'` + `blueAround`.
D15 STEADY TRAVEL + CAMERA (owner 2026-12-04, R2c): the root travels like a Roblox Humanoid: ONE constant ground speed along its path (0.25 s ramp up, 0.3 s ramp down), the walk / run clip plays on top with its cycle rate matched to that speed;
   foot slide may rise to 3 cm / frame; the root never pulses speed per step. Cameras that follow use a smoothed PROXY of the actor, never the raw root: critically damped spring (about 0.6 s) on the planned path, vertical bob ignored, a dead zone of about 8 % of the frame
   before it recentres (engine/steadycam.js; opt-in `shot.steady` for engine/camera.js, default ON in the camtpl palette). New gate: camera smoothness (`npm run v2:camsmooth`, same 3x rule as v2:smooth). V9 STYLE LOCK: docs/STYLE_LOCK.md + `npm run golden:check`.
