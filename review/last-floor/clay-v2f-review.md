# CLAY v2f review (THE LAST FLOOR, REEL v2D): run 50122463634, sheets clay-v2f-p1/p4.png, numbers clay-v2f.json
Board v2 = 45 setups / 83 cuts (episode.json: 86 spec shots = 83 cuts + 3 cast-only beats: 4 LIFE, 19 ME, 19 WORSE). Tooling fix: a cast-only beat used to reset the punch to 0 %
(LIFE would have zoomed back out = a hidden cut); engine/lflayout.js beatsOf + scripts/v2/lf-beat-expect.py now hold the punch in force (a new camera resets it); the reel collect
folds a cast-only beat into the cut before it (length, timing, match). Hard gates pass on all 9 frames. I opened both sheets. GATE: **OFF (41)** -> no reel.
| tag | MATCH (centre / height / visible) |
|---|---|
| 4 / 4b / 4c / 4d | new13 .003 -7 % ; .007 -3 % ; .010 -4 % ; .015 -4 % PASS |
| 4e WHEREVER (45 %) / 4f LIFE (cast only) | new13 .022 -2 % 1.00 ; .031 +2 % .985 PASS |
| 41 | hero .019 +2 % ; crest .036 -15 % PASS |
| 41b FIRST (15 %) | hero .029 +5 % ; crest .048 -11 % .995 PASS |
| 41c TOOK (25 %) | hero .044 +12 % PASS ; crest **centre .056** (> .05) -6 % .98 |
- 4 OK: the kid + balloons at the stalk foot, the punches walk in 15/25/35/45 %; LIFE keeps the 45 % frame (no cut), only her face changes (scared -> sad; too small to read at 270x480).
- 41 OFF (41c TOOK): the same frame as v2e 41c (same camera, same 25 % punch, luma .546/.212 identical): Crest's centre .056 (over by .006); the hero's arm crosses to Crest's chest and
  Crest's own reaching arm is hidden behind it, so the hands still don't read as meeting. 41 and 41b FIRST read well (two-shot, both faces clear).
- For the chat (not moved): Crest's centre drifts .036 -> .048 -> .056 as the punch grows (15 % passes, 25 % misses); the reach reads only if Crest's arm is in front of the hero's.
Movement (static, from the board + the driver, no render): review/last-floor/reel-v2-movement.md: nobody walks or climbs inside a cut; held-pose setups 33/41 (+4 hook tiles), held-pose cuts 62/83.
