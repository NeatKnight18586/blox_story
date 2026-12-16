# STORYBOARD.md — storyboard first (owner decision 2026-12-16; every episode, every session)
Why: without a storyboard, Claude Code guessed every camera from a sentence and we fixed its guesses round after round (You Win Again reels v1–v3). Films and animation studios board every shot first, and layout turns the boards into exact 3D cameras before animation. We do the same.

## The line (extends LESSONS §0)
Script → voice → **STORYBOARD (chat)** → owner approves the board → Claude Code renders the WHOLE reel by COPYING the board → owner's ONE fix list → ONE fix round → final.
- The storyboard is made in the episode's Claude CHAT session (decisions live in chat), never guessed by Claude Code.
- It replaces the BRIEF beats table as the picture spec. BRIEF.md keeps META, cast, world and VO timings.

## What a board is (one entry per setup, ≤ 45 setups, ~80–110 cuts)
A projected layout: every scene is blocked in simple R6 boxes at real positions (studs), and every panel is rendered from an exact camera, so the drawing and the numbers are the same thing. Each setup in `stories/<slug>/board/layout.json` has:
scene · cast (who, pos, yaw, scale, pose, face) · props · camera (pos, look, vfov, roll) · size · move (push in/out, pan) · cuts (punch-ins 15 % on the CAPS words, inserts, reverses) · grade · note. Units: studs, scene-local (x east, y up, z north; yaw 0 = facing north), with anchors per scene (e.g. theatre origin = challenger stageMark).
Pages `layout-p*.png`: frame + overhead map (camera, frustum, actors with facing, 180° line) + VO + cuts.

## Shot rules (house style)
1. 180° LINE per scene: all cameras on one side. In confrontations the challenger/hero is screen-LEFT facing right, the opponent screen-RIGHT facing left — every episode.
2. CUT CHANGE: consecutive cuts differ by ≥ 20 % in size or ≥ 30° in angle (no jump cuts).
3. VERTICAL DEPTH: two people are stacked in depth (over-the-shoulder, 3/4), never a flat side-by-side profile in 9:16. Foreground low, subject above, world behind.
4. SIZES: Roblox faces are flat boxes, so acting lives in poses → MEDIUM CLOSE-UP (head, chest, hands) by default; true close-ups only on ≤ 8 key beats (the ones the story hinges on); wides open places and show spectacle, with a character in the foreground; CU framing = face 25–40 % of frame width (CAMERA.md).
5. CONFRONTATION = STANDOFF RHYTHM (Leone): wide → medium → close → ECU eyes, cuts accelerate.
6. EVERY SHOT SHOWS ITS LINE: the subject of the words is on screen at the word; faces to camera (no backs, except an OTS shoulder); nothing blocks the lens.
7. LOW CAMERA, every cut moves (CAMERA.md). NO MANGA EFFECTS (no screentone, speed/impact lines, eye strips, sparkles); film grades only where the story needs them (e.g. a flashback).
8. Lines the engine can't act are boarded as close inserts that need only a pose (hands + object); build the real animation only if the reel shows it is lacking.

## Tool (reference implementation)
`stories/you-win-again/board/layout.py` + `camtune.py` (branch claude/rostoriez-you-win-again until merged). To board a new episode: copy both into `stories/<slug>/board/`, replace the sets (boxes), the blocking marks and the shot list; aim cameras by intent with `aim(target, span, az, elev, fov)` (span = studs of subject filling the frame height; az = compass direction from target to camera); `python3 layout.py 3 7 12` renders a test strip of those shots, `python3 layout.py` writes layout.json + pages. Look at every panel before showing the owner.

## Render (Claude Code)
The reel path's opt-in "layout" camera mode copies layout.json exactly (cast marks + camera pos/look/vfov/roll + moves + punch-ins on the CAPS words' cue times). Deviation only on a HARD gate (camera in geometry, listed face blocked): ≤ 1.5 studs along the view ray or sideways, logged. Deliver the reel + vs-board pages (board frame next to the rendered frame at its sync word); report matches X/N. No re-solving, no test sheets, no new kits.

## Episodes already in flight
Switch at the next reel or fix round: board the remaining reel in the chat session first, then render from the board. Never start another guessed-camera render round.
