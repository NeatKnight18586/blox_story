# CAMERA.md — house camera standard v2 (owner decision 2026-12-16; every episode, every session; replaces v1 "big people")
Why v2: The Last Floor board reel (2026-12-16) was judged "too close, faulty, lacking": long lenses on empty backgrounds (bare bark, sky, fog) meant no place was ever shown, and the story (height, rank) never read. v2 keeps the Gneef PACE and MOVES (measured from two Gneef Shorts; grammar only, never his characters, sets or frames) and replaces the framing with a director's scale ladder built for the 9:16 Shorts frame.
Companion: docs/STORYBOARD.md (how the board is made and how the render is forced to copy it).

## Pace (cuts on the stressed word, mixed by beat)
- MEASURED (Gneef, 2026-12-16): 14–17 cuts per 20–25 s = a cut every ~1.0 s in story parts, ~1.6 s in calm parts. Nothing holds longer than 3 s (an establish 2–3 s at most). Action bursts: 0.3–0.9 s.
- CUT COUNT = about 0.6–0.8 × the voice length in seconds (a 115 s episode ≈ 70–90 cuts). Cut on each new phrase / stressed word.
- SETUPS vs CUTS: ≤ 45 setups. One setup carries 2–6 cuts: each phrase changes pose, face or a 10–20 % punch-in; a NEW setup at least every 2–3 cuts or on any change of subject or place.

## Every cut moves (never static)
- Default PUSH-IN (dolly along the view ray, subject +2 to +10 %), ease-in-out. PUSH-OUT on sad, lonely or reveal beats.
- In 9:16 movement is VERTICAL or DEPTH: crane/tilt UP for climbing, rising and reveals; push in/out on the Z axis; sideways pans are rare (≤ 1 per 4 cuts).

## The Gneef lens (study of 2 Gneef Shorts, owner screen recordings 2026-12-16; grammar only, frames never in the repo)
Gneef is CLOSE and still shows the world. How: (1) a WIDE lens close to the subject: vertical FOV ≈ 65–80° in 9:16, camera 4–8 studs from a person, so the person is big AND the place fills the rest of the frame with strong perspective; never a long lens from far (flat, empty). (2) The camera LOW (knee to waist height, ~1.5–3 studs), tilted slightly up; the bottom band is ground/grass/floor (it also sits under the Shorts UI). (3) Full figures large: head to feet ≈ 60–80 % of frame height on most story shots; chest-up only on emotion. (4) The background is DENSE and specific in every shot: shelves, pots, kiln, houses, fence, garage; an empty wall, sky or fog behind a person is a failed shot. (5) Depth: groups recede along a diagonal (path, fence, shelf), OTS from behind, near/far stacking. (6) Literal inserts on the noun (hands, tools, hair, the object), often a high angle down at the hands. (7) One setup carries several cuts (pose / face / punch-in change per phrase) = cheap pace. (8) Dutch 5–15° on the hook and on tension. (9) Warm practical light (fire, sun shafts through haze, rim light). (10) Backs to camera are fine for walking/journeys/groups; faces to camera on the line beats.
Measured pace: 14–17 cuts in 20–25 s (≈ 1.0 s story, ≈ 1.6 s calm).

## How the WHOLE scene is shown (while staying close)
- The first 1–2 cuts in a new place show the place (an establish, or a Gneef-lens shot whose background IS the place); re-establish on every change of place.
- Every later shot keeps the place readable behind the person (dense, specific set dressing in the lens's view) instead of cutting wider.
- Wide lens + low camera: the place curves around the subject and rises behind; diagonals (path, fence, shelf, rim, stalk) lead into depth.
- Geography stays consistent: same 180° side, same landmarks behind the same characters, so the viewer always knows where everyone is.

## Framing: the SCALE LADDER (orient first, then get close)
- Every scene opens on an ESTABLISH (whole place, people 5–12 % of frame height) and steps in: WIDE (whole body + place, 20–40 %) → MEDIUM (knees/waist up, 45–65 %, place readable behind) → CLOSE only on key beats. Re-establish after every change of place.
- "Too close" means an EMPTY or WRONG background or a long lens, not a big person. Default story shot = the Gneef lens above (full figure large, wide lens, dense place behind). Establish/wide shots stay low with a foreground and the place rising behind (not drone-far) except where height must be measured (a drop, a tower).
- Mix target per episode: ≈ 25 % establish/wide · 50 % full-figure medium-wide (Gneef lens) · 25 % close + inserts. Never two close-ups in a row.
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
