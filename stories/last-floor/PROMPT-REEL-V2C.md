# Paste-only prompt — REEL v2 (resume 2). One phase, one session. Model: Opus.

```
You are the REEL v2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story (resume 2).
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: stories/last-floor/PROMPT-REEL-V2.md (your full brief: every rule still holds), review/last-floor/clay-v2d-review.md, stories/last-floor/board/layout2.json.
WHAT CHANGED (chat, after clay v2d): 45 setups / 86 cuts.
- 4: the board had DROPPED the script line "Wherever you stop, that's you. For life." (that is why 4d ran 3.65 s). Shot 4 now carries it: WHEREVER = a cut low up the stalk from the square (key: none), LIFE = a 20 % punch.
- 18: no climbing kid (the stand-in could not reach the bark on the giant page); the shot is the giant's hand coming round the stalk, key: giant.
- 41: hero and Crest now stand 3.4 studs apart (were 6), so the hands meet on TOOK. Cameras unchanged.
- 5, 5b, 6b: the chat looked at the v2d frames: they read as the board. layout2.json `expectFix` gives the board box for S05a, S05b, S06b (the engine box): gate those against it.

0. CLAY GATE: clay setups 4, 18, 41 with all their beats (clay-v2e-p*.png). Open them. ANY OFF → commit, report one line each, STOP.
1. If all OK: run steps 1-4 of PROMPT-REEL-V2.md: the whole reel from layout2.json, voice, low-res 9:16, MATCH GATE on every cut (expectFix honoured), vs-board sheets, timing rules, report "matches X/86", reel-v2-fixlist.md.
npm test + golden:check stay green. Commit + push. Report ≤ 15 lines. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
