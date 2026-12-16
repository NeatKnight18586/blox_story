# Paste-only prompt — THE ONE FIX ROUND (owner fix list + the Gneef camera standard) → REEL 2. One phase, one session. Model: Opus.

```
You are the FIX ROUND session for "THE LAST FLOOR" in NeatKnight18586/blox_story. This is the episode's ONE fix round (LESSONS 0): apply Mark's fix list AND the new camera standard, then render the whole reel again (REEL 2) for Mark's approval.
Branch: claude/noobified-last-floor. FIRST merge origin/main again (it now has docs/CAMERA.md); `npm test` green; push.

READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0 + Verify), docs/CAMERA.md (ALL of it: the camera for this episode), NEXT.md, CLAUDE.md, docs/LIBRARY.md (grep before building: camera moves, punch/PUNCH, heroLow, dutch, post 'cine' = bloom + DOF + fg + rack, acting6 verbs, story6 hand/crowd), stories/last-floor/{BRIEF.md, PICTURE_LOCK.md, CAST.md, script.txt}, review/last-floor/{reel-1-fixlist.md, plan.json}.

LOCKED: the script, the stalk, giant V3D, the cast, wardrobe, scarf. The hook's approved CONTENT (rows 1–3) stays; its camera now follows CAMERA.md (a push-in + 8–15° dutch on rows 1–2).
RULES: no new kit or test sheet: everything plugs into brief2spec as opt-in presets/camera recipes; missing pieces get the closest existing shot and go on the reel-2 fix list. HARD gates block; SOFT gates report. No environment/network/permission changes without asking Mark.

PART A — THE CAMERA STANDARD (docs/CAMERA.md), through brief2spec:
- ≤ 45 SETUPS, ~80–110 CUTS: cut on the stressed word; calm/payoff ~1.7 s, story ~1.0 s, action 0.3–0.9 s; extra cuts = punch-ins (10–20 % tighter, same angle) on the existing setups.
- EVERY CUT MOVES: push-in default (+2–10 %), push-out only on sad/lonely/reveal beats (rows 14, 36–38, 50), tilt/pan ≤ 1 per 4 cuts.
- BIG PEOPLE + LOW CAMERA: convert most DRONE WIDEs to medium/medium-close at knee/chest height looking up. Keep wides only for openers/spectacle (rows 1, 3, 37, 44, 50), each with a character in the foreground. Top-downs ≤ 3 (rows 10, 35, 40).
- A FOREGROUND LAYER on most cuts (fg: leaves/rope/rail/shoulder; blurred); DUTCH 8–15° on the hook + tension beats only (rows 1–2, 29–33, 41–42); FACE + OBJECT (photo wall, notches, turnip, the hand) and the literal noun on its stressed word.
- LIGHT: warm golden low sun beside/behind the camera + bloom + shallow DOF (post 'cine' wired onto the last-floor pages as an opt-in preset: the lfreel1 driver pages must get the same post as other episodes, not a second look path). Never below luma 0.38.
- reel.txt per cut (length, move + amount, camera height, roll, subject size %, foreground y/n); report only.

PART B — MARK'S FIX LIST (owner-approved in chat; apply all, in order):
1. No repeated setups outside rows 1–3 and the bookends (44, 50): every shot shows its own beat.
2. The real cast in their shots: Crest, Mom, Dad, the Gold kid, the new 13-year-old (cast/lastfloor.json, CAST.md); no stand-ins.
3. The Roots town (W1) on screen for rows 4, 11–17, 21–22, 27–28, 30, 49: market, hay pile, photo wall (frames, no text), turnip cart, stepladder.
4. The giant in his world: above the clouds, hugging the stalk (rows 20, 37–39, 47–48), never on the flat look-dev floor; never from behind.
5. No broken frames: no heads on white blocks, no flat grey studio walls; every background is the world.
6. The tiers read as CLOUD, not snow, and the light rises with rank (Mist dim/foggy → Gold warm sun), via the shared deck/haze presets; Gold reads golden (warm light + gold trims/banners on the castle are allowed as in-repo props; the castle model stays untouched).
7. Acting: use the existing acting6/spring6 verbs (walk, climb pose cycle if listed, turn, point, shout, reach, wave, cheer, cower); no single held pose per shot.
8. The missing beats with the closest existing pieces: the pool tub tipping/sliding (row 31, story6 tumble/hand track if it fits), crowds climbing down (row 44, crowdAt), the giant's hand setting a kid in the hay (row 21, handTrack/carry). If none fits, keep a stand-in and list it.
9. VOICE: if stories/last-floor/voice.flac exists, align it (align.py) and re-time everything; otherwise keep the SYNTHETIC cues and say so.
(+ Mark's own additions, if he pasted any below this prompt: apply them too.)

RENDER REEL 2: the whole episode, low-res, one farm run ≤ 20 shards, collect ALWAYS commits → review/last-floor/reel-2.mp4 + reel-2-sheet.png (one frame per CUT, ≤ 1600 px, may span 2 sheets) + reel.txt + reel-2-fixlist.md (whatever still uses a stand-in).
Before reporting: pull, open the sheet(s) yourself with Read + spot-check reel frames; report per sequence what you SAW, the cut count + average length, which fix-list items are done/partial, and the camera-standard soft findings. Mark approves the reel or writes a story-level note.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
