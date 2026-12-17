# Paste-only prompt — REEL v2 (resume 3). One phase, one session. Model: Opus.

```
You are the REEL v2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story (resume 3).
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: stories/last-floor/PROMPT-REEL-V2.md (your full brief: every rule still holds), review/last-floor/clay-v2e-review.md, stories/last-floor/board/layout2.json.
WHAT CHANGED (chat, after clay v2e): the two failing beat CAMERAS are gone; both shots now cut only by PUNCHES on cameras that already passed.
- 4: WHEREVER = a 45 % punch on the birthday kid (face scared); LIFE = her face turns sad, NO cut.
- 41: FIRST = a 15 % punch on the passing two-shot; TOOK = a 25 % punch, Crest reaches (marks stay 3.4 studs apart).
- CUT COUNT: a cut = a setup + each beat with `punch` or `camera`; beats with only `cast` change the actors without a cut. The board is 45 setups / 83 cuts (the "86" before counted cast-only beats). Gate and report X/83.

0. CLAY GATE: clay setups 4 and 41 with all their beats (clay-v2f-p*.png). Open them. If either is OFF → commit, report, STOP. Otherwise go straight on (no stop):
1. Run steps 1-4 of PROMPT-REEL-V2.md: the whole reel from layout2.json, voice, low-res 9:16, MATCH GATE on every cut (expectFix honoured), vs-board sheets, timing rules, report "matches X/83", reel-v2-fixlist.md.
2. ALSO report MOVEMENT honestly: per setup, does anyone move during the cut (walk, climb, gesture, idle), or is it a held pose under a camera push? Count held-pose cuts.
npm test + golden:check stay green. Commit + push. Report ≤ 18 lines. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
