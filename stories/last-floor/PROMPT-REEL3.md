# Paste-only prompt — REEL 3 (real voice + world-first camera). One phase, one session. Model: Opus. Run AFTER the WORLD DRESSING session AND after Mark commits stories/last-floor/voice.flac.

```
You are the REEL 3 session for "THE LAST FLOOR" in NeatKnight18586/blox_story.
Work ONLY on branch claude/noobified-last-floor (git pull first).

READ FIRST, nothing else unless named: docs/season1/LESSONS.md (section 0 + Verify), RULEBOOK.md (Format 8 framing: establish + lowWide), docs/CAMERA.md (for what NOT to apply here; see the exception), docs/LIBRARY.md (grep before building), stories/last-floor/PREFLIGHT.md ("REEL 2 VERDICT + DECISIONS"), stories/last-floor/{BRIEF.md, PICTURE_LOCK.md, CAST.md, script.txt}, review/last-floor/{reel-2-fixlist.md, dress-establish.png}.
LOCKED: the script, the stalk, giant V3D, the cast, the voice, the dressed places (&dress=1) from the WORLD DRESSING session, the giant hug.

QUICK DRESSING FIXES FIRST (PREFLIGHT "WORLD DRESSING VERDICT"; no extra proof sheet, they show in the reel):
- TIERS: dressed haze to about a third on wide views, so houses + the light rising by rank read.
- ROOTS: frame with a town copy filling the background (houses visible), the cart + photo wall toward the camera, warmer/greener grass.
- GOLD: tint the castle model 11882184982 warm sandstone/gold (OWNER EXCEPTION: material colour only, geometry untouched), warm the Gold deck top (never snow-white), make the roof tub visible.

STEP 0: stories/last-floor/voice.flac must exist (Mark's ElevenLabs read). If it doesn't, STOP and say so. Align it (v2:align / align.py) → cues.json; replace the SYNTHETIC cues; re-time everything.

CAMERA (Mark's EPISODE EXCEPTION: "the world is the star"; CAMERA.md's "big people" does NOT apply to this episode):
- Per scene: ESTABLISH (whole dressed place, a character visible; RULEBOOK establish) → WIDE / low wide (RULEBOOK Format 8 lowWide: subject 45–65 % with people/props behind) → CLOSE only for emotion beats.
- Mix ≈ 40 % wides / 35 % mediums / 25 % close-ups (report the actual mix).
- ~60–70 cuts in the voice length; wides 2–3 s; quick cuts (0.5–1 s) only in the crisis (rows 29–33). Cuts land on stressed words.
- NEVER two punch-ins in a row; consecutive cuts change size or angle; no setup used more than twice except the ladder-wide bookends (rows 1, 44, 50).
- Gentle push-ins on most cuts, push-out on reveal/sad beats. DUTCH only on rows 1–2 + 29–33. NO blurred fg leaves (a real near leaf/rope on ≤ 3 shots).
- Light: warm golden where it means rank (Gold warm; lower tiers cooler); never below luma 0.38.
- Height must be SEEN: tier scenes show the deck edge + the drop or the stalk rising past; climb shots show how far down the ground is.
- The real cast in every shot that names them; the giant in his world, hug front-side, never from behind.
Carry forward: the hook content (rows 1–3, now with your real timing); the missing beats with the closest pieces (tub sliding row 31, town climbing down row 44, the hand + hay row 21), listed if still stand-ins.
RENDER REEL 3: the whole episode, low-res, WITH the voice track, one farm run ≤ 20 shards, collect ALWAYS commits → review/last-floor/reel-3.mp4 + reel-3-sheet(s).png (one frame per cut, ≤ 1600 px) + reel.txt (per cut: size class, length, move, height, roll) + reel-3-fixlist.md.
Before reporting: pull, open the sheets yourself with Read + spot-check the reel; judge harshly per sequence: can you see WHERE everyone is and HOW HIGH? Any runs of near-identical cuts? Any grey walls/sand decks/empty places? Report the cut count, the size mix, done/partial items. Mark approves the reel or writes a story note.
Commit + push after each part. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP after the report.
```
