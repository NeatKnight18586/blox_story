# CAMERA.md — the Gneef camera standard v1 (owner decision 2026-12-16; every episode, every session)
Measured from two Gneef Shorts ("The Potter", "Tangled"): cut detection + optical flow per shot. We copy his camera GRAMMAR (sizes, moves, pace), never his characters, sets, stories or frames. Reference frames stay out of this public repo.

## Pace (cuts on the stressed word, mixed by beat)
- Calm / emotion / payoff: avg 1.7 s per cut (0.7–3.0). Story: avg 1.0 s. Action bursts: 0.3–0.9 s.
- SETUPS vs CUTS: an episode has ≤ 45 setups (camera positions), but ~80–110 cuts. A new cut can reuse its setup with a punch-in of 10–20 % (same angle, tighter) — the cheap way to keep the pace.

## Every cut moves (never static)
- Default PUSH-IN: the subject grows +2 to +10 % over the cut (dolly in), ease-in-out.
- PUSH-OUT (pull back) only on a sad, lonely or reveal beat.
- TILT / PAN to follow action or reveal a second subject; ≤ 1 per 4 cuts.
- Each cut = start pose + end pose solved from its subjects (the Moon Animator way: keyed camera per shot), as a brief2spec camera recipe.

## Framing
- BIG PEOPLE: mostly medium and medium-close; a face fills 25–40 % of frame width on close-ups. Wides are rare (place openers, spectacle) and still tight; a spectacle wide keeps a character in the foreground.
- LOW CAMERA: knee/grass height looking up outdoors; chest height looking slightly up indoors / on decks. Never high and distant except a top-down that the story needs (≤ 3 per episode).
- FOREGROUND LAYER on most cuts: an over-the-shoulder shoulder/head, or blurred grass, rope, rail or prop in front of the lens.
- DUTCH TILT 8–15° on the hook and on tension beats only.
- FACE + OBJECT in one frame (the face and the thing the line is about), plus hand inserts (knots, tools).
- LITERAL PICTURE: the stressed word's noun is on screen at that word; the face expression changes on its word.
- Never the same setup + size twice in a row unless it is a deliberate punch-in.

## Light (on top of look5; owner-approved style-lock change)
- Warm golden key light (sun low, beside/behind camera), bloom on highlights, sun rays when the sun is in frame.
- Shallow depth of field: the subject sharp, the background softly blurred, the foreground layer blurred.
- Night: warm practical lanterns as key lights; never murky (no cut below luma 0.38).

## How it is checked (reel stage = report only; LESSONS 2)
- reel.txt per cut: length, move (push-in/out/tilt/pan + amount), camera height, roll, subject size %, foreground yes/no.
- Owner-approved cuts become golden tests (tests/v2/golden-shots.test.js).
