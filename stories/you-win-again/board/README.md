# Storyboard v2 — projected layout (owner 2026-12-16: a real storyboard, NO manga effects)
layout.py + camtune.py are the single source → layout.json + layout-p1..4.png. Every panel is projected from an exact camera onto simple R6 box blocking, so the drawing and the numbers are the same thing.
- layout.json per shot: scene, cast (who, pos, yaw, scale, pose, face), props, camera (pos, look, vfov, roll), move, cuts, grade, note. Units: studs, scene-local (x east, y up, z north; yaw 0 = facing north). Anchors in layout.json.
- Rules baked in: 180° line per scene (theatre: cameras WEST of the stare line → challenger screen-left, Medusa screen-right; house: cameras NORTH of the stare line); ≥ 20 % size or ≥ 30° angle change between cuts; vertical frames stack depth (OTS / 3/4) instead of flat side-by-side; CU = head + shoulders (face 25–40 % of frame width); Leone standoff rhythm in 25 and 37–40 (wide → medium → close → ECU eyes, cuts accelerate).
- Only grade: the flashback (29–31) desaturated. No screentone, speed lines, impact frames or other manga effects.
- Rough panels to refine IN INTENT in the engine: 4 (snake ECU), 13 (pet under the bench), 27 (hand on sleeve), 31 (little Mae in the crowd), 35 (beanie statue needs its beanie), 41 (the hug).
- board.py / board-p*.png = the retired manga-panel board v1 (reference only).
