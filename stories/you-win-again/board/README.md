# Storyboard v2.1 — projected layout (owner 2026-12-16: a real storyboard, NO manga effects)
layout.py + camtune.py are the single source → layout.json + layout-p1..4.png. Every panel is projected from an exact camera onto simple R6 box blocking, so the drawing and the numbers are the same thing.
- layout.json per shot: scene, cast (who, pos, yaw, scale, pose, face), props, camera (pos, look, vfov, roll), move, cuts, grade, note. Units: studs, scene-local (x east, y up, z north; yaw 0 = facing north). Anchors in layout.json.
- Rules baked in: 180° line per scene (theatre: cameras WEST of the stare line → challenger screen-left, Medusa screen-right; house: cameras NORTH of the stare line); ≥ 20 % size or ≥ 30° angle change between cuts; vertical frames stack depth (OTS / 3/4) instead of flat side-by-side; CU = head + shoulders (face 25–40 % of frame width); Leone standoff rhythm in 25 and 37–40 (wide → medium → close → ECU eyes, cuts accelerate).
- v2.1 (owner 2026-12-16): Roblox faces are flat boxes, so emotion is acted with poses → mostly medium close-ups (head, chest, hands); true close-ups ONLY on 8 key beats: 2, 25, 27, 33, 39, 40, 42, 45. ~110 cuts from 45 setups (punch-ins 15 % on the CAPS words, listed per shot).
- Only grade: the flashback (29–31) desaturated. No screentone, speed lines, impact frames or other manga effects.
- Rough panels to refine IN INTENT in the engine: 4 (snake ECU), 13 (pet under the bench), 27 (hand on sleeve), 31 (little Mae in the crowd), 35 (beanie statue needs its beanie), 41 (the hug).
- board.py / board-p*.png = the retired manga-panel board v1 (reference only).

## v3 (2026-12-16) — board3.py / board3.json / board3-p1..4.png  (SUPERSEDES layout.json v2.1)
- Drawn on the REAL sets: `node export_sets.mjs` exports the real kit triangles (buildTheatre/buildAgora/buildHouse) + marks + the 300 crowd seats to `sets.json`; `board3.py` imports layout.py's projector and draws over them. Kit world coordinates, NO transforms.
- Camera standard v2 (docs/CAMERA.md): Gneef lens (vFOV 66–76°, 4–8 studs, low), scale ladder; closes only on 2/30, 25, 33, 39, 42, 45 (+27 insert).
- Theatre blocking: challenger mark (-7,3,-16.5) facing east (cheated 30° to the audience), Medusa (3,3,-19.5) at 4x facing west (cheated); cameras on the audience side.
- `expect` boxes per setup for the MATCH GATE; `python3 clear3.py` = kit-occlusion check (camera→heads); `python3 search3.py N` = clear camera candidates.
- No sound effects (owner): voice only.
