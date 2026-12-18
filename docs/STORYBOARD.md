# STORYBOARD.md — storyboard first (owner decision 2026-12-16; every episode, every session)
Why: without a storyboard, Claude Code guessed every camera from a sentence and we fixed its guesses round after round (You Win Again reels v1–v3). Films and animation studios board every shot first, and layout turns the boards into exact 3D cameras before animation. We do the same.

## The line (extends LESSONS §0)
Script → voice → **STORYBOARD (chat)** → owner approves the board → Claude Code renders the WHOLE reel by COPYING the board → owner's ONE fix list → ONE fix round → final.
- The storyboard is made in the episode's Claude CHAT session (decisions live in chat), never guessed by Claude Code.
- It replaces the BRIEF beats table as the picture spec. BRIEF.md keeps META, cast, world and VO timings.

## What a board is (one entry per setup, ≤ 45 setups, cuts ≈ 0.6–0.8 × voice seconds, a cut every ~1.0–1.6 s)
A projected layout: every scene is blocked in simple R6 boxes at real positions (studs), and every panel is rendered from an exact camera, so the drawing and the numbers are the same thing. Each setup in `stories/<slug>/board/layout.json` has:
scene · cast (who, pos, yaw, scale, pose, face) · props · camera (pos, look, vfov, roll) · size · move (push in/out, pan) · cuts (punch-ins 15 % on the CAPS words, inserts, reverses) · grade · note. Units: studs, scene-local (x east, y up, z north; yaw 0 = facing north), with anchors per scene (e.g. theatre origin = challenger stageMark).
Pages `layout-p*.png`: frame + overhead map (camera, frustum, actors with facing, 180° line) + VO + cuts.

## Shot rules (house style)
1. 180° LINE per scene: all cameras on one side. In confrontations the challenger/hero is screen-LEFT facing right, the opponent screen-RIGHT facing left — every episode.
2. CUT CHANGE: consecutive cuts differ by ≥ 20 % in size or ≥ 30° in angle (no jump cuts).
3. VERTICAL DEPTH: two people are stacked in depth (over-the-shoulder, 3/4), never a flat side-by-side profile in 9:16. Foreground low, subject above, world behind.
4. SIZES = the SCALE LADDER (CAMERA.md): every scene opens on an establish of the whole place, then wide → medium → close. Mix ≈ 25 % establish/wide · 50 % full-figure medium-wide with the Gneef lens (vFOV 65–80°, 4–8 studs, low) · 25 % close + inserts; every background dense and specific (CAMERA.md "The Gneef lens"). Roblox faces are flat boxes, so acting lives in poses seen whole; true close-ups only on ≤ 8 key beats (face 25–35 % of frame width), never a face filling the frame.
5. CONFRONTATION = STANDOFF RHYTHM (Leone): wide → medium → close → ECU eyes, cuts accelerate.
6. EVERY SHOT SHOWS ITS LINE: the subject of the words is on screen at the word; faces to camera on the line beats (backs only for walking/journeys/groups or an OTS); nothing blocks the lens.
7. ANGLES CARRY MEANING (low = power/threat, high = small/fear of falling, eye level = honesty; they turn when the story turns), every cut moves (CAMERA.md). Vertical frame: top = above, middle = subject, bottom = below; key action clear of the Shorts UI (bottom ~20 %, right ~15 %). NO MANGA EFFECTS (no screentone, speed/impact lines, eye strips, sparkles); film grades only where the story needs them (e.g. a flashback).
8. Lines the engine can't act are boarded as close inserts that need only a pose (hands + object); build the real animation only if the reel shows it is lacking.

## Draw the board ON THE REAL WORLD (owner 2026-12-16, after The Last Floor board reel matched 26/44)
A board drawn on a hand-made toy copy of the sets is wrong wherever the toy differs (a fatter stalk put climbers inside the bark, houses and castles stood elsewhere, the giant 26 studs off). So:
1. WORLD EXPORT first (Claude Code): `stories/<slug>/board/world.json` = the real sets in board scene-local studs (stalk/terrain profiles, deck outlines, cloud heights, oriented boxes for every building/prop, walkable marks, big characters' poses). The chat draws the board over it, never over invented boxes.
2. Each setup carries `expect: [{id, box: [x, y, w, h], minVisible}]` (normalized 9:16 frame, 0,0 top-left) for every key subject.
3. CLAY CHECK before the owner sees the board: Claude Code renders every board camera in the real engine (270×480, first frame) beside its panel (`review/<slug>/clay-*.png`). The chat fixes the board until they match; the owner approves real-engine frames, not drawings.

## Tool (reference implementation)
`stories/you-win-again/board/layout.py` + `camtune.py` (branch claude/rostoriez-you-win-again until merged). To board a new episode: copy both into `stories/<slug>/board/`, replace the sets (boxes), the blocking marks and the shot list; aim cameras by intent with `aim(target, span, az, elev, fov)` (span = studs of subject filling the frame height; az = compass direction from target to camera); `python3 layout.py 3 7 12` renders a test strip of those shots, `python3 layout.py` writes layout.json + pages. Look at every panel before showing the owner. Since 2026-12-16 the board script loads world.json for the sets (stories/last-floor/board/layout.py is the Pillow port: no cairo needed).

## Render (Claude Code)
The reel path's opt-in "layout" camera mode copies layout.json exactly (cast marks + camera pos/look/vfov/roll + moves + punch-ins on the CAPS words' cue times). MATCH GATE (hard, per cut, first + last frame): each `expect` box's centre within 0.05 of the frame, its height within ±20 %, visible fraction (ID buffer) ≥ minVisible (default 0.6), and the frame not fog (luma std ≥ 0.06). A failing cut is REPORTED, never silently moved; the fix goes into the board. Deliver the reel + vs-board pages (board frame next to the rendered frame at its sync word) + match.json; report matches X/N (the target is N/N). No re-solving, no test sheets, no new kits.

## Episodes already in flight
Switch at the next reel or fix round: board the remaining reel in the chat session first, then render from the board. Never start another guessed-camera render round.

## Every cut carries an ACTION — full rules + schema in docs/MOTION.md (owner 2026-12-18, after The Last Floor reel v2: 62 of 83 cuts frozen)
"Copy the board" means copy the marks, cameras and timing, NOT freeze the actors. Each cast entry carries `act`: walk (from → to), climb (dy), turn / look-at, a gesture on a word, react; everyone is ALIVE on top (breathing, blinks, eye darts, head turns; crowds idle with variety). The MATCH GATE checks the FIRST frame against the start marks and the LAST frame against the end marks; motion in between is free. Interacting characters face EACH OTHER (eyelines), not the lens; nobody holds a stiff arms-out pose for a whole cut. Light every subject (no faces lost in shadow).
- Captions (owner 2026-12-18/19): word-by-word captions are allowed (they are not labels). The style is the LOCKED `pop-shorts-v7` (captions/pop-shorts-v7.json: one word, #FFE135, Lilita One, outline 20, y 1250 of 1920) burned by the existing scripts/v2/captions.py + assemble.py. Never a new caption style or renderer.
- The first 3 seconds are the hook: open on the most striking, curious image of the episode's world, never on texture, fog or a close bark/leaf frame.

## Who sets the camera numbers (owner 2026-12-19)
The chat writes the SHOT INTENT per setup (line, action per actor on its word, size, angle, what must read, which earlier passing frame to start from: stories/<slug>/board/INTENT-*.md). The Claude Code session that can SEE real engine frames sets the exact camera numbers and marks in-engine (like a DP looking through the lens), clay-checks first / middle / last frames, and fixes its own misses for up to 4 farm rounds before reporting. The owner approves the clay sheet, then the reel renders. Reason: cameras placed on a drawing missed the real engine by small amounts every round (leaf heights, extras in the lens), and each human round trip cost hours.
