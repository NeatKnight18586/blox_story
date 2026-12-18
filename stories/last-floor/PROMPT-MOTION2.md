# Paste-only prompt — MOTION KIT 2 (fix the proof; no episode). One phase, one session. Model: Opus.

```
You are the MOTION KIT 2 session in NeatKnight18586/blox_story (house kit engine/acts.js, for every episode).
Work ONLY on branch claude/noobified-last-floor (git pull first).
READ FIRST, nothing else unless named: docs/MOTION.md, engine/acts.js, engine/fixtures/lastfloor/eplayout.js (setupActs / stepActs / gateActs), stories/last-floor/board/motion-test.json, review/last-floor/motion-test/ (check + logs).
CHAT VERDICT on motion-test.mp4 (the chat opened every 4th frame): captions PASS (bold, readable, off the face). The rest is not proven yet:
1. CLIMB (B): she floats ~2 studs off the bark and mostly flails in place; the rise barely reads. Fix: hands and feet ON the bark (gap ≤ 0.3 stud), hands alternate reaching above the head, a visible rise (≥ 1 stud/s), body leaning into the bark. Re-frame B from the 3/4 SIDE so the rise and the contact read.
2. GROUND FLICKER (A, F): the Roots ground alternates between the gravel texture and flat brown from frame to frame. Find the cause (LOD / texture pop / z-fight with the mud) and fix it as an opt-in that becomes default for v3; add a soft gate (ground region colour jump between consecutive frames).
3. HANDSHAKE (C): the camera sees the hero's back; the clasp can't be judged. Re-frame C at 3/4 front so BOTH faces and the hands read; prove hand distance ≤ 0.3 stud on the clasp frames (log it).
4. CROWD ALIVE (D): an extra's back blocks the lens and the gold kid's cheer barely shows. Re-frame; prove 4+ idle variants visibly differ: a sheet of 6 extras x 4 times (0, 1, 2, 3 s).
5. LIGHT (E): the leaf edge cuts across the face. Re-frame so the face is clear under the leaf and show fill 0 vs 0.6 side by side.
6. WAVE (A): the raised arm reads as a detached block at an angle; check the shoulder pivot (the arm stays on the shoulder through the arc).
7. ALIVE on faces: at 270x480 blinks / eye darts can't be judged: add a 2x face-crop strip of the hero over 3 s (every 0.25 s).
Re-render the motion test (same farm job `lfmotion`) → review/last-floor/motion-test2.mp4 + motion-test2-sheet.png (first/middle/last per shot, ≤ 1600 px) + the extra strips (crowd 6x4, light on/off, face crops). Open them all yourself and judge harshly. Do NOT render the episode. npm test + golden:check stay green. Commit + push. Report ≤ 15 lines. Keep the Co-Authored-By trailer; end with `git log -1 --format='%an <%ae>'`. STOP.
```
