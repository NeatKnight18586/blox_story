# THE LAST FLOOR — storyboard v1 (projected layout)

`layout.json` is the contract: 44 setups, each with exact blocking and camera numbers (pos, look, vfov, roll).
Claude Code renders the reel by COPYING it (layout camera mode). Pages: `layout-p1..4.png`.

- `layout.py`: Pillow port of stories/you-win-again/board/layout.py (cairo is not installed here). `python3 layout.py` writes pages + json; `python3 layout.py 1 4 9` writes a test strip.
- `shots.py`: the 44 setups (script rows merged: 4+5, 8+9, 21+22, 39+40, 42+43, 45+46).
- Units: studs. Scene anchors (also in layout.json `anchors`):
  - RT / SK: origin = stalk axis at ground; −z = the Roots square direction (dress.js sqAz). World = axis + x·E + y·UP + z·N with N = −out, E = −tan; dress at(u,v) = board (−u, ., −235−v). Hook side = board az 125.
  - TI-<tier>: origin = stalk axis at that island floor; −z = that tier's set azimuth (sets2.js).
  - LF: origin = stalk axis at the Last Floor deck top; −z = the way the giant faces.
- Shots 1–3 are illustrative: the reel COPIES the approved R1a / R2b / R3b from hook-shots.json.
- Key close-ups (6): 2, 9, 30, 35, 37, 42. 180° lines drawn on the maps (RT, LF, Gold standoff: hero screen-left).

## v2 contract (board v2 onward)
- Frame 9:16 (render 1080×1920 final, 270×480 previews).
- Each shot adds `expect: [{id, box: [x, y, w, h], minVisible}]` in normalized frame coords (0,0 = top-left). ids: hero, crest, mom, dad, goldkid, new13, giant.head, giant.hand, set:<name> (from world.json).
- MATCH GATE (hard, per shot, first + last frame): projected box centre within 0.05 of frame, box height within ±20 %, visible fraction (ID-buffer pixels / projected pixels) ≥ minVisible (default 0.6), frame not fog (luma std ≥ 0.06). A failing shot is NOT silently moved: it is reported, and the chat fixes the BOARD.
- CLAY CHECK: before the board goes to Mark, every board camera is rendered in the real engine (270×480, first frame) and put beside its panel. Mark approves real-engine pictures, not drawings.

## v2 tools (BOARD v2 PREP, 2026-12-16) — the real world + the tools that hold the render to the board
- **world.json** (`node scripts/v2/lf-world-export.js`, farm keyword `lfgeo`): the REAL pages exported in BOARD scene-local studs (the inverse of `engine/lflayout.js` toEngine; `anchor` = the page's own o / az per scene). Per scene RT, SK, TI-mist, TI-rain, TI-white, TI-gold, LF:
  `stalk` {dy 4, az every 15°, rows [{y, r (trunk median), c, out[24] = outer radius of bark + stems at that azimuth}]} (az = atan2(x, z), 0 = +z, 90 = +x; `barkAt(stalk, y, az)` in lflayout.js interpolates);
  `decks` [{name, top, bottom, outline ≤ 48 pts (the walkable rim where the page has one)}]; `clouds` [{name, bottom, top}];
  `boxes` ≤ 400 {name, kind, c, s, yaw, colour} (buildings, castle parts, stalls, cart, photo wall, hay, rope lines, benches, tub, one box per crowd person; big merged Roblox models are split into their footprints: `name#k`);
  `leaves` (boxes); `walk` (decks, leaf tops, the Roots square); `climb` (bark out + 1.2); LF `giant` {root pos / yaw / scale, poses.hug / poses.wave: head, beard, handL/R, armL/R boxes}.
  `props` (the v2 prop sizes), `faces` (the map below), `clear`, `match` (the gate numbers), `selfCheck` (board-v1 cameras 1, 4, 16, 22, 34, 41 projected through world.json vs the engine's own pixels: ≤ 3 % of frame).
  Use `set:<box name>` in `expect` for a set piece (names are unique in a scene).
- **Opt-in switches in layout.json**: top-level `"v2": true` turns on (for every shot) the face map v2, the v2 props, the MATCH GATE (shots with `expect`); per shot `clear: 40` (or top-level `clear`) = cloud clear radius; per shot `state: {tubSlide: [k0, k1]}`.
- **Props v2** (`engine/fixtures/lastfloor/lfprops.js`, primitives): `"ladder"` (row 11, leans on the bark at the hero's azimuth), `"plank"` (14, blue, under the hero's feet along the bark), `"balloons"` (4, 5 pastel balloons at the hand), `"notches"` (21, cut into the bark from the hero's feet up), `"tub"` (28: the Gold roof tub; slides with `state.tubSlide` 0 → 1: along the roof to the edge, tips, drops). Any of them can be placed exactly: `{"kind": "ladder", "pos": [x, y, z], "yaw": deg}`.
- **Face map v2** (one table for everyone: every cast member wears the AltiWyre Face Pack; `engine/lflayout.js` FACE2 / FACE2_ROLE):

  | board face | Face Pack | note |
  |---|---|---|
  | open | neutral | |
  | smile / happy | happy\|e | the pack smile's eyes + the open `e` mouth: reads at MS (the closed MS smile did not) |
  | sad | sad | worried brows + the sad mouth (v1 sent sad_soft = worried, read neutral) |
  | calm | calm_smile | half-lid eyes + flat brows + the happy mouth (new pack composition, data/roblox.json) |
  | closed | lidded | half-lid eyes + flat brows + neutral mouth (the pack has no closed eyes) |
  | smug | smug | |
  | scared | scared | |
  | determined | determined | |
  | wide / yell / worried | shocked / angry / worried | |
  | giant: smile | the v2 giant smile | mouth-corner + cheek bones up, lower lids up (lfprops.js giantSmile); every other giant face = his own |
- **Cloud clear** (`clear`, default 40 studs): every cloud piece within 40 studs of the lens → look segment is hidden for the cut (instanced billows / tufts; a cloud mesh the lens sits inside), the haze ×0.5 on the Roots / Tiers pages, the Sky page's soft fog off; logged per cut.
- **CLAY CHECK** `node scripts/v2/lf-clay.js --layout <layout.json> --shots 1-44 --ver v2` → `review/last-floor/clay-v2-p<k>.png` (board panel | real engine first frame) + `clay-v2.json` (hard gates + MATCH rows). Panels are cropped from `layout-p<k>.png` (layout.py geometry) or read from `panels/<n>.png`.
- **MATCH GATE**: `npm run v2:plan` (planlf) on a v2 board measures every shot's `expect` at the first + last frame (ID buffer: the subject alone = its projected box; with the world drawn black = its visible pixels) → HARD fails in plan.json + `review/last-floor/match.json`. Numbers: centre ≤ 0.05, height ±20 %, visible ≥ minVisible (0.6), fog = luma std < 0.06. Never moves anything.

## board v2 (2026-12-16, chat) — drawn ON world.json
- `layout2.py` (renderer: world.json stalk / decks / boxes / crowd / giant + v1 figures + the Roots square from dress.js) + `shots2.py` (45 setups) → `layout2.json` + `layout2-p1..4.png`. `python3 layout2.py check` lists key people whose backs face the camera.
- Camera: the Gneef lens (vfov 66-76, camera 4-8 studs, 1.5-3 high) + scale ladder; beats = 2-3 cuts per setup on spoken words (82 cuts total). Hook (1-3) and the bookend (45) copy R1a / R2b / R3b.
- Screen side: looking +z (north), +x is screen-LEFT (three.js); the hero stands at +x in two-shots so he is screen-left.
- Next: CLAY v2 (PROMPT-CLAY2.md) renders every camera in the real engine; the chat fixes the board from it; then Mark approves.

## CLAY v2 (2026-12-16, Claude Code): layout v2 beats + world export fix
- **Layout v2** (opt-in: `v2: true` + `beats` per shot; v1 boards unchanged): each beat = a cut on its word (matched in order inside the shot's own words; a shot may cover part of a script line): `punch` narrows the CURRENT camera, `camera` (`fov` or `vfov`) = a new camera on the same marks, `cast: {who: {pose, face, yaw}}` changes from that word, cumulative (a cast-only beat = same camera, `cut: false`). Per-shot `giant: 'hug' | 'wave'` (LF; wave = the v2 giant smile), `props: ['empty']` hides the dressed crowd of that page's place (Roots square or `dress-crowd-<tier>`), `state.tubSlide` alone brings the Gold roof tub. Spec ids: S12a = setup, S12b.. = beats.
- **world.json** focus export (RT): everything within 120 studs of board (0, 0, -235) first (stalls, cart, photo wall, hay, stepladder, square crowd), then the towns as merged blocks (`<model>@block<k>`, grid cell doubled until they fit 400); `focus` stats per scene. LF: `lastfloor-top` deck + walk entry (board y 0 = the hero mark on the soft top cloud; outline = the top cloud's reach, inner = bark + stems at y 0, `marks` = the v1 hero marks of shots 33-43).
- **Clay**: farm request `lfgeo lfclay2` = world export + `node scripts/v2/lf-clay.js --layout stories/last-floor/board/layout2.json --ver v2` (82 frames) → `review/last-floor/clay-v2-p<k>.png` + `clay-v2.json` (hard gates; MATCH rows of the setup's expect on every frame; fog std).

## CLAY v2b (2026-12-17, Claude Code): re-check of the setups the chat fixed (opt-in switches, layout v2 only; v1 boards + plain clay unchanged)
- **HIDE-NEAR** (`hideNear: R` per shot / layout, or `lf-clay.js --hide-near 6`): a dressed extra (`dress-crowd-*`: the Roots square crowd, the tier crowds; never the board's own `town` figures) within R studs of the lens (start or end of the move), or standing between the lens and a cast member's chest / head, is hidden for that cut (instances zero-scaled, restored on the next cut); logged per cut + `hidden` rows in clay json.
- **HOOK + BOOKEND** (`--hooks` = layoutSpecLF `clayHooks`): clay renders shots 1-3 as the approved hook tiles R1a / R2b / R3b (+ the board punch) and 45 as the R1a set-up (`HOOK_V2`, the reel uses it too on v2 boards) with the board's rise; a beat with its own camera stays a board camera.
- **Beat MATCH** (`--beat-expect`, scripts/v2/lf-beat-expect.py): every beat's expect is projected from THAT beat's camera (punch = narrowed fov) + cumulative cast, with layout2.py's own figures (`expectFrom: beat`).
- Farm: `lfgeo lfclay2 v2b shots=1,2,...` → `review/last-floor/clay-v2b-p<k>.png` + `clay-v2b.json` + `clay-v2b-log.txt`.
