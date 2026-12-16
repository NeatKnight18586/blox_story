# CAMERA.md — house camera standard v2 (owner decision 2026-12-16; every episode, every session; replaces v1 "big people")
Why v2: The Last Floor board reel (2026-12-16) was judged "too close, faulty, lacking": medium/medium-close by default meant no place was ever shown, and the story (height, rank) never read. v2 keeps the Gneef PACE and MOVES (measured from two Gneef Shorts; grammar only, never his characters, sets or frames) and replaces the framing with a director's scale ladder built for the 9:16 Shorts frame.
Companion: docs/STORYBOARD.md (how the board is made and how the render is forced to copy it).

## Pace (cuts on the stressed word, mixed by beat)
- Calm / emotion / payoff: avg 1.7 s per cut (0.7–3.0); establishing/wide: 2–3 s. Story: avg 1.0 s. Action bursts: 0.3–0.9 s.
- SETUPS vs CUTS: ≤ 45 setups, ~60–110 cuts. A cut can reuse its setup with a 10–20 % punch-in (same angle, tighter).

## Every cut moves (never static)
- Default PUSH-IN (dolly along the view ray, subject +2 to +10 %), ease-in-out. PUSH-OUT on sad, lonely or reveal beats.
- In 9:16 movement is VERTICAL or DEPTH: crane/tilt UP for climbing, rising and reveals; push in/out on the Z axis; sideways pans are rare (≤ 1 per 4 cuts).

## Framing: the SCALE LADDER (orient first, then get close)
- Every scene opens on an ESTABLISH (whole place, people 5–12 % of frame height) and steps in: WIDE (whole body + place, 20–40 %) → MEDIUM (knees/waist up, 45–65 %, place readable behind) → CLOSE only on key beats. Re-establish after every change of place.
- Mix target per episode: ≈ 45 % establish/wide · 35 % medium · 20 % close. Never two close-ups in a row.
- CLOSE-UP = head + shoulders, face 25–35 % of frame WIDTH; only on ≤ 8 key beats (the ones the story hinges on). Never a face filling the frame; ECU only for one shock beat.
- LITERAL PICTURE: the noun of the stressed word is on screen at that word; the face expression changes on its word.
- Never the same setup + size twice in a row unless it is a deliberate punch-in.

## The vertical 9:16 frame (YouTube Shorts)
- Three bands: top 0–30 % = what is ABOVE (sky, higher places, the threat), middle 30–70 % = the subject, bottom 70–100 % = what is BELOW (ground, edge, drop). Stack the picture in height and depth, not width.
- SAFE ZONE: Shorts UI covers the bottom ~20 % and the right ~15 %: faces and key action stay in the middle band, clear of the right edge.
- Two people = stacked in depth (over-the-shoulder, 3/4), never flat side by side.
- Height and place must READ: if a scene is about height, the edge + the drop or the thing rising past is in frame.

## Angles carry meaning (chosen per beat, never a fixed default)
- LOW angle = power, awe, threat (the strong character, the giant, the tower). HIGH angle = small, weak, scared, or the fear of falling (looking over an edge).
- Angles TURN when the story turns: the hero is looked down on while he is small, at eye level when he decides, looked up to once he wins; the bully the reverse.
- Eye level is a choice too: use it for honesty and intimacy (a reveal, a confession).
- DUTCH 8–15° only on the hook and on tension beats.

## Foreground and light
- A foreground layer is OPTIONAL: a real, sharp object (rope, rail, shoulder) on a few cuts; never blurred leaves/grass covering the frame, never touching a face.
- Warm golden key light (sun beside/behind camera), bloom on highlights; light may rise with the story (cool → warm). Depth of field by size: wides crisp, close-ups shallow. Night: warm practicals; never below luma 0.38.
- Clouds, fog or haze never fill a frame: a camera inside or near a cloud layer clears it locally.

## How it is checked
- reel.txt per cut: length, size class, move + amount, camera height, angle (high/eye/low), roll.
- The storyboard's MATCH GATE (docs/STORYBOARD.md) checks every cut against its board panel. Owner-approved cuts become golden tests (tests/v2/golden-shots.test.js).
