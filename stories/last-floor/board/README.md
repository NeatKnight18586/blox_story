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
