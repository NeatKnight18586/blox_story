# Paste-only prompt — REEL FROM THE BOARD (layout camera mode). One phase, one session. Model: Opus. Supersedes PROMPT-REEL3.md.

```
You are the BOARD REEL session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first).

READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0 + Verify; STORYBOARD FIRST), stories/last-floor/PREFLIGHT.md (from "WORLD DRESSING VERDICT" to the end), stories/last-floor/board/README.md + board/layout.json + board/layout-p1..4.png, stories/last-floor/{CAST.md, script.txt, hook-shots.json}, docs/LIBRARY.md (grep before building).
REFERENCE (read, don't edit): branch claude/rostoriez-you-win-again, engine/ywalayout.js + scripts/v2/ywa-reel-spec.js = the proven LAYOUT camera mode.
LOCKED (approved): the script, the voice, the storyboard v1, the stalk, giant V3D, the cast, the dressed places (&dress=1), the hook R1a/R2b/R3b.

RULE: COPY, DON'T SOLVE. Every cast member goes to its board pos / yaw / pose / face; the camera sits EXACTLY at camera.pos looking at camera.look with camera.vfov + roll. No re-framing, no shot solver, no new setups.

1. STEP 0 VOICE: align stories/last-floor/voice.flac (v2:align / align.py) -> cues.json; replace any synthetic cues. Each board shot owns its "vo" line; cuts land on the CAPS words; punch-ins / inserts named in "cuts" go on that word.
2. QUICK DRESSING FIXES (PREFLIGHT "WORLD DRESSING VERDICT", no proof sheet): tier haze ~1/3 on wides; Roots: town copy in the background, cart + photo wall toward camera, warmer grass; Gold: castle 11882184982 tinted warm gold (material colour only, owner exception), warm deck top, roof tub visible.
3. LAYOUT MODE for this episode, opt-in only (new file engine/lflayout.js + BRIEF META `camera: layout`; nothing existing changes; npm test + golden:check stay green): scene-local board studs -> engine by ONE rigid transform per scene from the board anchors (README): RT/SK = stalk axis at ground, -z = square direction (dress.js sqAz), dress at(u,v) = board (-u, ., -235-v), hook side = board az 125; TI-<tier> = stalk axis at the island floor, -z = that tier's set azimuth (sets2.js); LF = stalk axis at the Last Floor deck top, -z = the giant's facing. Map board who/pose/face to the real cast + clips (CAST.md; giant = V3D hug/wave). Shots 1-3: use the approved R1a/R2b/R3b from hook-shots.json as they are.
   Deviation allowed ONLY to clear a hard gate (camera in geometry, actor in bark): move <= 1.5 studs, log it per shot.
4. RENDER the whole reel: low-res, WITH the voice track, one farm run <= 20 shards, collect ALWAYS commits -> review/last-floor/reel-board.mp4 + vs-board sheets (each cut beside its board panel, <= 1600 px) + reel.txt (per cut: shot, length, size, move, deviation) + reel-board-fixlist.md.
5. Before reporting: pull, open every vs-board sheet yourself with Read; per shot say MATCH / OFF (why). Report "matches X/44", cut count, deviations, stand-ins. Judge harshly: is every place, height and face readable?

Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report: Mark writes ONE fix list.
```
