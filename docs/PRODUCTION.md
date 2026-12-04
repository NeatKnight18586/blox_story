# PRODUCTION STANDARD: "plays like a studio made it" (owner, 2026-12-01)
Every episode, every session (chat or Claude Code), story and picture. Read with RULEBOOK.md. If a frame or a line would
look like a cheap Roblox animation, it fails this doc even when every measured gate passes.

## A. Story (checked in chat before the owner voices the script)
1. Fair-play mystery: every misleading clue must ALSO be true under the twist. Rewatching must show the ending was set up,
   never cheated (e.g. "Kevin heard chewing" = Kevin eating marshmallows).
2. One key clue planted twice, the second time wider (frame 0 small, mid-episode big). Frame 0 holds the clue.
3. Every setup pays off; every joke lands twice (setup, then a callback that changes meaning).
4. A cast with jobs: the loved one = stakes; the comic one = relief who becomes proof; a first victim = shows the rule's threat.
   No character appears without a job. Recurring cast keeps continuity (docs/CONTINUITY.md, earlier episodes' traits).
5. Three acts + two set pieces (one spectacle moment mid-story, one reveal at the climax). Turn at ~60 % of the runtime.
6. Humour comes from character and timing (deadpan, understatement, callback), never inserted gags or random memes.
7. Escalation: each beat is bigger than the last; no joke or image repeats unchanged.
8. Emotional turn shown as one image (e.g. red eyes turning gold), not explained by narration.
9. Last line twists the opening rule's wording. Family-safe: taken / lost / scared off / found, never hurt or dead.
10. Hook ladder (RULEBOOK §4): frame 0 mid-action spectacle, the rule, a strange concrete object, stakes by 10 s.

## B. Picture: characters (checked on every look/acting sheet)
1. R6 bodies are ONE connected figure: arms, legs and head rotate only around their shoulder/hip/neck pivots. A limb never
   translates, detaches, floats, gaps from the torso or intersects it in any pose or move. Any visible gap = FAIL.
2. Movement looks like real Roblox: the classic stiff-limbed R6 walk/run/jump/climb/sit and emotes. Natural held poses with a
   slight idle sway; a specific action only when the line needs it, never forced acting. Snaps only for shock reactions.
3. Every crowd member has a different pose; no clones in the same frame.
4. 60 fps on every frame (no animation on twos).
5. Faces: classic simple Roblox faces (look v3 set), swapped on the beat.

## C. Picture: camera, world, light
1. Camera = flight rail (RULEBOOK §5): each place opens with an establish, the move is motivated (follow a moving thing or
   glide to the next named subject), one direction, no backtracking, never a dead still frame. Cuts on place/time change.
2. Subjects are staged along the camera path in narration order (flight plan in the picture lock). The camera never hunts.
3. Every frame has depth: a foreground layer, the subject, a lit background. Blur by shot size; wides stay crisp.
4. Look v3: no outlines, real textures, natural warm palette, soft shadows + contact shadows, rim light on characters.
5. Light is a story tool: hook light differs from story light; night = moonlight + practical light (fire, lanterns) on faces.
6. ONE hero spectacle asset per episode gets hyperreal materials and the only real animation; it must hold a 100 % crop.
7. No floating props, no z-fighting, no visible seams, no empty frame edges, no labels, no Roblox logo, no UI.

## D. Review gate (every PREVIS / ANIMATIC / FINAL report)
Before reporting, check the sheet against A–C and list any FAIL by item number (e.g. "B1 FAIL S12: left arm gap").
A B1 or C7 failure blocks the next stage.

## E. Craft steals (from top Roblox story Shorts; apply every episode)
E1. Every noun gets a frame: when the VO names an object (flyer, board, axe, seat), cut to an insert of it.
E2. Open with ONE geography move (≤4 s): wide → camp → subject, so the viewer knows the world.
E3. Colour tiers: cold blue = danger/outside, warm amber = safety, a distant warm glow = where the answer is.
E4. Light anchors: every dark frame has one light shape to read against (pale horizon band, moon rim, fire reflection, fog band). Night = "Roblox night": visibly night, MUST SEE subject luminance ≥ 0.40.
E5. Visual rhyme: repeat one composition early and late (same angle, one thing changed) so the change reads as the emotion.
E6. Reveal grammar: detail ECU (claw, glove) → slow tilt up to the face/eyes. Creatures: realistic vs blocky kids, cropped, eyes in darkness, silhouette against a pale sky; never a fully lit full-frame creature face.
E7. Depth particles in every shot (embers, fog drift, snow, sparks); hard cuts on staccato lines; captions one word, centred.

## F. Process lessons (99 Nights cost ~30 % of two weekly limits; never repeat)
F1. Write for the camera: before the owner voices, smoke-render every lock row with EXISTING assets; any action/prop the engine can't show is rewritten or priced BEFORE voicing.
F2. Engine work happens BETWEEN episodes, never during one. Mid-episode gaps get a data workaround or a rewritten row.
F3. New characters/creatures: owner reference images → 6 silhouette thumbnails → pick → build. Never design by prose loops. Max 2 design rounds.
F4. Shots are CHOSEN from rendered candidates (scripts/v2/shotpick.js, 270×480 thumbnails); the flight rail only connects chosen frames. Never let the solver compose.
F5. One consolidated prompt per stage, continue the same session for fixes, ≤ 2 review rounds per stage, Sonnet executes, Opus only for new reusable tools. Judge thumbnails before rendering any video.
E8. Faces, not backs: the camera sees the subject's face (camera within ±100° of where they face). Backs only when the row needs it (walking away into the dark, over-the-shoulder toward a reveal), and then the thing they look at is in frame.
E9. Nothing blocks the lens: the subject is ≥ 85 % unoccluded; no shoulder, head, prop or tree in front of it unless it is a deliberate OTS with the subject still clear.
E10. Zero dead or awkward frames: every shot has a motion, a face, or a reveal; no untextured/blank blob filling > 15 % of frame; no insert where the object is unlit or unreadable; the hook (first 3 s) is the strongest picture in the episode.
F6. Review full-size pages, never shrunken montages: errors hide when thumbnails are scaled down. The reviewer (chat) and the picker both apply E8–E10 as HARD rejects before scoring.
E11. Stage FOR the camera (blocking before cameras): groups sit/stand in an open half-circle with the open side to camera (theatre staging), ≥ 1.5 studs between kids, faces cheated toward the lens; actors may be re-blocked per row. Cameras are searched only after blocking. A row with no clean candidate means re-block, not re-rule.
F7. Code style (repeat bug, cost many fix loops): never put a `//` comment at the end of a code line, in JS or GLSL; comments go on their own line. After every edit, grep the changed lines for code after `//`.
F8. Roblox items (R1): verify every Roblox id on the farm and judge it on a 390 px sheet before curating; the Open Cloud key refuses some Creator Store items (403) and some unions arrive physics-only, so curate from what actually renders, never from names. Roblox files never enter git (D6).
F9. Walking R6 actors: never set ground speed by hand; the root travels with the planted foot (engine/rbxclips.js stride travel, gate scripts/v2/movegate.js ≤ 2 cm/frame). A crowd that fills a phone frame darkens it: run lookmetrics on every new clip, not only on stills.
F10. Steady travel + camera (R2c, D15): the root moves at ONE constant ground speed (Roblox Humanoid), the clip plays on top; a following camera tracks a smoothed proxy (spring ≈ 0.6 s, bob ignored, dead zone 8 %), never the raw root; gates `v2:smooth` (root speed) + `v2:camsmooth`. Never hand-place a follow camera on the actor's position.
F11. The hero stands out (R2c, D14): crowd = light / mid tones, no navy / near-black tops, ≤ 10 % blue and none near him; his sweater renders ≈ #8F98BA in every golden shot and move test; a fix is a fill or a material calibrated on the RENDER, never a spec change, never a per-clip exposure lift. `npm run golden:check` guards the style lock (docs/STYLE_LOCK.md).
E12. Frame 0 = the spectacle: the episode's bizarre asset (creature, giant, impossible image) is on screen in the FIRST frame, shocking or curious within 1 s (e.g. ECU of its eyes → pull back to reveal scale, characters unaware). Cold viewers swipe by 2–3 s; never make them wait.

## G. Quality bar + 99 Nights post-mortem (owner, 2026-12-03; read before EVERY episode)
G1. Target = Volze / Sensblox: blocky Roblox kids in a world that looks rendered in Blender. Crisp 3D, real PBR textures, hard contrast (deep shadow + one bright key + rim), volumetric light/fog shafts, wet/specular highlights. Satisfying, bizarre, amazing to look at. Never flat, grey, murky or "game-engine default". Test every hero shot: "would this pass as a Blender still?" If no, it is not done.
G2. 99 Nights got 60 % stayed-to-watch (Toy House/Nobody/Egg: 80–87 %). The viewer felt it was boring. Likely causes to check in the retention graph: slow flight-rail drifts and long holds; similar campfire group shots in a row; night too flat/dark to be satisfying; VO ran straight through with no audio punctuation. Next episode fixes these BEFORE previs, not after the final.
G3. Energy rule: no camera move slower than it needs; no drift > 3 s without a cut, a reveal or a new action; two consecutive shots never share size AND angle AND location. Every 1.5 s something changes.
G4. Stayed-to-watch is decided at 0–2 s: frame 0 must stop a stranger's thumb (E12). Before the build prompt, make ONE still of frame 0 and judge it as a thumbnail at 390 px; rebuild it until it is the most striking image in the episode.
G5. Session start routine (every new session, every episode): read RULEBOOK.md, this file (§A–G), the last rows of docs/RESULTS.md, then only the files the prompt names. Lessons learned in a session are written HERE in the same session (one numbered line), never left in chat.
G6. Farm downloads: the auto-mode classifier blocks artifact downloads (blob host). Don't retry; the owner downloads `<slug>-final` from the run page by hand. Draft releases are skipped.
G7. Open debt from 99 Nights: plan gate must support `fixed` flight stops (then delete stories/99nights/planwaive.js and its render.yml waiver); add the frame-0 thumbnail test (G4) to the episode-intake checklist.

## H. Volze study (owner, 2026-12-03)
H1. docs/STUDY_VOLZE.md §8 (V1–V9) is part of this standard. V1 look gate: `python3 scripts/v2/lookmetrics.py <sheet> --tiles CxR` must PASS on every look, previs and animatic sheet; a LOOK FAIL blocks the next stage like B1/C7.
H2. A gate that passes a cheap-looking frame is a broken gate: report it, never trust it (27/27 city frames passed and looked like a browser game).
H3. lookmetrics is a veto, never an approval: S1 passed 5/6 with confetti crowds and a sock-puppet creature. The owner's side-by-side against a matched Volze frame decides.
H4. A gate must never push texture onto characters: the S2 blob gate made the hero's head look like felt.
