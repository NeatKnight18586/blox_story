# THE LAST FLOOR: how board v2 is drawn (director + DP rules, vertical 9:16 Shorts)

The story is about HEIGHT and RANK, and the 9:16 frame is tall. Use it: up the frame = up the stalk = up in rank.

## 1. Every scene climbs a scale ladder (orient first, then get close)
- ESTABLISH (ELS): the whole place: deck edge + drop below + stalk rising out of the top of frame; people tiny (5–12 % of frame height). Re-establish after EVERY change of place.
- WIDE (LS/WS): the whole body with the place around it; subject 20–40 % of frame height; people/props behind.
- MEDIUM (MS, knees/waist up): subject 45–65 %; the place still readable behind.
- CLOSE (CU, head + shoulders, head ≈ 25–35 % of frame width): ONLY the 6 key beats (2, 9, 30, 35, 37, 42). Never a face filling the frame.
- Mix target: ≈ 25 % ELS/WS, 50 % full-figure MWS with the Gneef lens (vFOV 65–80°, camera 4–8 studs away, 1.5–3 studs high, slight tilt up), 25 % CU + inserts. Never two CUs in a row.
- DENSE BACKGROUNDS: behind every person a specific place (stalls, houses, shacks, castle, crowd, leaves); never bare bark, sky or fog. Ground/deck planks fill the bottom band (under the Shorts UI).
- One setup → several cuts (pose/face/punch-in per phrase); literal inserts on the noun (hands on bark, the tub, the photos).

## 2. Angles tell rank (and turn when the story turns)
- Root kid: HIGH angles early (looked down on, bottom of the world) → eye level when he decides → LOW angles once he climbs past Gold.
- Crest: LOW angle on his balcony (power) → HIGH angle when the giant shows the truth.
- The giant: extreme low from the kids' POV (fear) until the face reveal (35), which is at HIS eye level: the twist is intimacy, not threat.
- High angles over the edge whenever the line is about falling or being thrown down (vertigo).

## 3. Vertical composition
- Three bands: top 0–30 % = what is ABOVE (higher tiers, Last Floor, giant), middle 30–70 % = the subject, bottom 70–100 % = what is BELOW (deck edge, drop, lower tiers).
- YouTube Shorts UI covers the bottom ~20 % and the right ~15 %: faces and key action stay in the middle band, left of the right edge.
- Depth instead of width: two people stacked in depth (OTS, 3/4), never flat side by side.
- Height must be SEEN in every tier shot: deck edge + drop, or the stalk rising past.
- Moves: crane/tilt UP for climbing and reveals; slow push-in (Z axis) for emotion; push-out for sad/reveal beats.

## 4. Continuity
- 180° line per scene, hero screen-left in confrontations.
- Cut = ≥ 20 % size change or ≥ 30° angle change.
- Light rises with rank: cool grey-blue at the Roots/Mist → warm gold at Gold → clear sun at the Last Floor.

## 5. The board is drawn ON the real world
Every panel is drawn over stories/last-floor/board/world.json (exported from the engine). Each shot carries `expect`: the screen box (x, y, w, h in 0–1, 9:16 frame) of every key subject + its minimum visible fraction. The reel must hit these (see README "MATCH GATE").
