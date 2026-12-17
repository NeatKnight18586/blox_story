# Paste-only prompt — REEL v2 (resume 4: render the reel). One phase, one session. Model: Opus.

```
You are the REEL v2 session for "THE LAST FLOOR" in NeatKnight18586/blox_story (resume 4).
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: stories/last-floor/PROMPT-REEL-V2.md (full brief), review/last-floor/clay-v2f-review.md, review/last-floor/reel-v2-movement.md, stories/last-floor/board/layout2.json.
WHAT CHANGED (chat, after clay v2f): 41 only. Crest stands 1.4 studs nearer the lens than the hero (z -160.8 vs -159.4) so his reaching arm is in FRONT on TOOK; TOOK is a 12 % punch (Crest's centre passed at 15 %, failed at 25 %). Everything else is unchanged; 4 passed.

0. CLAY 41 with its beats (clay-v2g). Open it. If 41c still misses the gate by ≤ 0.01 on centre ONLY, log it as a known miss and GO ON (owner wants the reel now); anything worse → STOP and report.
1. Render the WHOLE reel: steps 1-4 of PROMPT-REEL-V2.md (layout2.json, voice, low-res 9:16, MATCH GATE on every cut with expectFix, vs-board sheets, timing rules, "matches X/83", reel-v2-fixlist.md). Keep your held-punch fix (cast-only beats keep the punch).
2. Also write review/last-floor/reel-v2-contact.png: one frame per cut at its sync word, in order, ≤ 1600 px, numbered — the chat judges flow from it.
npm test + golden:check stay green. Commit + push. Report ≤ 15 lines. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
