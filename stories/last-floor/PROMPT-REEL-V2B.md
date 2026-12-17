# Paste-only prompt — REEL v2 (resume after the clay gate). One phase, one session. Model: Opus.

```
You are the REEL v2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story (resume).
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: stories/last-floor/PROMPT-REEL-V2.md (your full brief: every rule there still holds), stories/last-floor/PREFLIGHT.md (from "STORYBOARD v2 APPROVED"), review/last-floor/clay-v2c-review.md, stories/last-floor/board/layout2.json.
WHAT CHANGED (chat, after clay v2c): the board is now 45 setups / 84 cuts.
- 4: the reverse is gone; EVERYONE splits into punches on FRONT + EVERYONE (no cut > 3.0 s). 18: + a punch on BARN (no cut > 3.0 s).
- 10: the hero STANDS on the leaf (the crouch rendered as a sit, off his mark).
- 41: FIRST reverse carries `key: ['crest']` (the hero is only the OTS shoulder); TOOK is a 25 % punch on the two-shot (the insert showed the palace wall).
- 5, 6, 7 cameras are UNCHANGED: the clay frames read as the board (full-figure kid, shacks / houses behind). The MATCH miss there is in the measuring, not the frame: on all three the measured box stops at the waist (e.g. 7: box ends at 0.60 of frame height; the kid's feet are at ~0.78 in the image).

0. FIX THE MEASURE: the ID mask for dressed / 'town' extras must include every part (legs, accessories), like the cast. Re-measure 5, 6, 7 on the v2c frames and show the new rows. Support a beat-level `key` (only those ids are gated on that beat).
1. FACES ON EXTRAS (opt-in): a 'town' cast member's `face` (sad / smile / scared / wide) applies the same Face Pack face as the cast table; 5 and 6 sad, 7 smile must read.
2. CLAY GATE: clay setups 4, 5, 6, 7, 10, 18, 41 with their beats (clay-v2d-p*.png). Open them. ANY OFF → commit, report one line each, STOP.
3. If all OK: run steps 1-4 of PROMPT-REEL-V2.md (the whole reel from layout2.json, voice, low-res 9:16, MATCH GATE on every cut, vs-board sheets, timing rules, "matches X/84", reel-v2-fixlist.md).
npm test + golden:check stay green. Commit + push. Report ≤ 15 lines. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
