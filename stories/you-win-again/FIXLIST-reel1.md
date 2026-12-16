# YOU WIN AGAIN — reel v1 FIX LIST (the ONE list; owner-approved 2026-12-16). Shot numbers = BRIEF.md / reel-v1-sheet.png.
Director verdict on reel v1: a moving storyboard, not a film. Frames inside almost every shot are identical (2 fps strip): no acting, near-static camera, frame 0 frozen 3.5 s, the bedroom on one angle for ~15 s. Fix LIFE first, then the story beats.

## A. Life (the whole reel)
D1. NOTHING MOVES. Every shot: a visible camera move (push / drift / orbit / rise; never static > 1.5 s) AND living characters: idle sway on everyone + at least one action landing on the shot's sync word, from the existing animation/acting libraries (grep docs/LIBRARY.md; the sea-rope branch's ANIM-1 Roblox animation library data/animlib.json + engine/animlib.js may be copied). Walks for townsfolk passing (8, 26), wave/point/cheer/shrug/cross-arms/sit/stand-up/hug where the line says it.
D2. HIT THE WORDS. Every *stressed* word in script.txt = a punch-in (brief2spec `punch @ word`) or a face change on that word (faces6: surprise, smirk, sad, determined, blink).
D3. GAGS MUST LAND. 9 Minotaur: medium shot, he turns his head left-right lost, the wrong-way sign readable. 10 roll call: TEACHER's face reading + HERO's raised hand in one frame. 12 bus: the chariot drives THROUGH frame past the hero (motion + dust puff), hero's head follows it.
D4. NO REPEATED ANGLES. Bedroom 15–17 and 44–45: profile two-shot (both faces) → CLOSE on Mae → CLOSE on hero; never the same set-up twice in a row.
D5. A LIVING CROWD. Theatre crowd: idle loops, all faces toward the stage; on "Mae!" (23) heads turn to Mae; payoff (41–42) families hug/stand.
D6. SOUND (existing spec.sfxCues): snake hiss under shot 1, a soft "tick" on every blink (2, 16, 30, 44), crowd murmur in the theatre, 0.7 s silence before "Years ago" (29), cheer on 43.
D7. CLIMAX ENERGY. 90–100 s has 2 cuts: shots 37–38 get a cut + punch each ("So I walk onto the stage", "You can't forget nobody twice", "I look at Medusa").

## B. Story beats
1. FRAME 0 (shot 1): reverse angle past MEDUSA's giant snake hair (soft foreground, never covering the kid) down at the tiny beanie HERO-KID, the packed tiers rising behind him, crowd alive, slow push-in from frame 0. MEDUSA = 4x on every stage shot (2.5x reads as "tall lady").
2. MAE'S FACE: shots 15–17, 24, 25, 28, 33, 44–45 show her face to camera (owner rule: no backs). She is lit (fixes the dark 25–28).
3. TWIST IMAGE (40): MEDUSA turns her head away (head yaw ~70° over 0.6 s, eyes off the hero) — must differ clearly from 39.
4. PAYOFF (42): CLOSE on MOM's face looking straight at the hero, hand to mouth, brightest held frame. 27: MOM's face in frame, eyes on the stage past him.
5. CLUES: 18 = DETAIL on Mae's hands setting the 4th plate (MOM visible, not looking). 31 = MAE-KID in the crowd with both hands over her eyes (closest pose: facepalm both hands). 35 = CLOSE on the beanie statue, then MEDUSA beside her statues.
6. NO EMPTY FRAMES: 5 (statue row with statues readable), 23 (crowd filling the theatre, Zeus at the jar), 41 (kids reappearing among families, medium, not a far landscape). Every shot shows its line's subject.
7. BROKEN FRAME 32 (upside-down head): restage as CLOSE on MAE in the bedroom (call-back shot).
8. SET EDGE: no water plane in any AG frame (6, 9, 10, 11, 12): raise/re-aim or extend the ground.
9. ZEUS (43): front, arms wide, triumphant; never his back.

## Keep (closest shot accepted, no build)
Minotaur scratch, cross-legged sit, slither, stepping over feet, plinths emptying, flashback grade, snake-eye decals.
