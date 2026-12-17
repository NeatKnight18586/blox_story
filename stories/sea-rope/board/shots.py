# BOARD v2 — 45 setups on the REAL world (world.json), camera standard v2 (docs/CAMERA.md: Gneef lens, scale ladder, 9:16 bands).
# PLAYING AREAS: our FORECASTLE (y 4.98, x 26-47) faces Minnow's FORE DECK (y 0, x 22-33) across the 8-stud gap -> the rope spot;
# the WAIST (y -5.27) between the high bulwarks -> town life; the AFT CASTLE (y 12.49) -> the whirlpool closing.
# 180° LINE (rope scenes) = HERO (30, 4.98, -3.5) -> MINNOW (29, 0, 10): cameras on the AFT side (x < 29.5) -> hero screen-LEFT, Minnow screen-RIGHT.
# He stands 5 studs ABOVE her: shots onto her look DOWN (she is small), shots onto him from her side look UP (he protects her).
# opts['nc'] = cuts in this setup (punch-ins on the CAPS words / inserts listed in cuts). Total target 70-90.
import math as _mm
def G(F, ht, az, d=6.0, h=2.2, fov=72, frac=0.55, roll=0):
    """Gneef lens: wide vFOV, camera d studs from the subject's feet F, h studs above them, looking at frac of the height."""
    a = _mm.radians(az)
    return ((round(F[0] + d*_mm.sin(a), 2), round(F[1] + h, 2), round(F[2] + d*_mm.cos(a), 2)), (F[0], round(F[1] + ht*frac, 2), F[2]), fov, roll)
def N(n): return dict(nc=n)
HT, ST, KT = 6.0, 4.9, 6.3
# ================= HOOK (dusk) =================
shot(1, 'Every night, the sea takes one ROPE.', 'DK', [HERO('stand', 'open', 230, (42, FC, -5))],
  ((36.6, 6.0, -9.5), (63.45, 26.34, 27.45), 80, -8), 'ESTABLISH', extra=['hookArm'], opts=N(2), line=False, cuts='punch 15% on "ROPE" toward the arm',
  note='FRAME 0 / SHOWCASE (owner): low on our forecastle at the bow, golden dusk. The hero big in the lower left, face to camera, NOT seeing it; past the bow and Minnow\'s ship the kraken arm rises out of the sea and lifts ONE taut rope; the fleet fills the horizon. Dutch -8°.')
shot(2, "Whoever's on the other end is GONE.", 'DK', [CAST('mom', (24, -3.5, 14), 200, 1.0, 'hold', 'sad')],
  G((24, -3.5, 14), HT, 200, 6.5, 2.4, 70), 'WIDE', extra=['drifter'], opts=N(2), line=False, cuts='punch 15% on "GONE"',
  note='On the next deck a mother holds a loose rope end, face to camera; behind her, past the outer ships, a lit ship drifts away.')
shot(3, "Tonight, it's my little SISTER'S rope.", 'DK', [HERO('stand', 'open'), SIS('hold', 'smile', 190)],
  aim(SH, 8, 200, 30, 66), 'MEDIUM', opts=N(2), cuts='punch 15% on "SISTER\'S"',
  note='High angle over the hero\'s shoulder (screen-left, sharp) down across the gap: Minnow on HER fore deck holding the rope to ours, smiling up. She is small below him.')
shot(4, 'Our whole town is SHIPS, roped together in a SPIRAL.', 'DK', [HERO('stand', 'open', 250), SIS('stand', 'open', 250)],
  ((44, FC + 3.0, -9), (-200, 30, -160), 74, 0), 'ESTABLISH', opts=dict(nc=2, lit=True), line=False, cuts='punch 15% on "SPIRAL"',
  note='Low from our bow looking back along the arm of the spiral: ships beam to beam curving away, ropes across every gap; the two of them at the rail in the foreground.')
# ================= LIFE UNDER THE RULE (dusk) =================
shot(5, 'Babies sleep in NETS. Their first word is "TIGHT."', 'DK', [CAST('kid', (26.5, -3.5, 20.5), 230, 0.6, 'stand', 'smile')],
  aim((26.0, -1.3, 21.2), 5.8, 225, -6, 70), 'MEDIUM', extra=['net', 'baby'], opts=N(2), line=False,
  cuts='punch 15% on "NETS"; on "TIGHT" punch to the toddler grinning, fists on the net rope',
  note='On Minnow\'s fore deck: a baby asleep in a rope net slung between two posts, the toddler beside it, low camera, her ship\'s rigging and our hull behind.')
shot(6, 'A wedding is two families tying their ships TOGETHER.', 'DK', [CAST('crew', (25, FC, -4), 20, 1, 'tie', 'smile'), CAST('mom', (24.5, -3.5, 9.6), 200, 1, 'tie', 'smile'), CAST('kid2', (27.5, -3.5, 12), 210, 0.7, 'cheer', 'smile')],
  aim((25, 3.0, 3), 10, 215, 14, 70), 'MEDIUM', extra=['wedding'], opts=N(2), line=False, cuts='punch 15% on "TOGETHER" (the knot between their hands)',
  note='At the rails: a groom on our forecastle and a bride on the deck below reach across the gap and tie one white rope; her family cheers. Stacked in depth.')
shot(7, 'Dinner comes ship to ship on the washing LINE.', 'DK', [HERO('reach', 'smile', 200, (32, FC, -4.5))],
  G((32, FC, -4.5), HT, 225, 5.5, 1.4, 74, 0.75), 'MEDIUM', extra=['washline'], opts=N(2), cuts='punch 15% on "LINE"',
  note='Low angle up: the washing line runs from our foremast to Minnow\'s ship; a soup pot rides it over the gap; the hero reaches up for it, laughing.')
shot(8, 'School is knot CLASS. Every kid ties perfect knots BLINDFOLDED.', 'DK', [CAST('kid', (-52.5, AC, -13.2), 75, 0.7, 'kneel', 'blind'), CAST('kid2', (-51, AC, -14.5), 75, 0.7, 'kneel', 'blind'), CAST('kid', (-49.5, AC, -15.8), 75, 0.7, 'kneel', 'blind'), KNOT('stand', 'open', 75, (-55, AC, -15.5))],
  aim((-51.2, AC + 2.4, -14.6), 9.5, 60, 4, 74), 'MEDIUM', extra=['classKnots'], opts=N(3), line=False,
  cuts='on "perfect": insert, high angle down at small hands tying a perfect knot; punch 15% on "BLINDFOLDED"',
  note='Knot class on our aft castle: three kids kneeling on a diagonal, cloth bands over their eyes, knots in their laps; the Knotmaster behind them; the mizzen rigging and the fleet behind.')
shot(9, 'I tie the WORST knot on the whole sea. Mine always SLIPS.', 'DK', [HERO('hold', 'open', 330)],
  aim((30, FC + 4.1, -3.5), 4.6, 315, 0, 54), 'CLOSE', extra=['knotHand'], opts=dict(nc=2, noRope=True), cuts='on "SLIPS": insert, the lumpy knot sliding apart in his hands',
  note='KEY CU 1/8: head + shoulders + the lumpy knot held up proudly; foremast and sails behind.')
shot(10, 'My little sister ties the BEST one. We call her MINNOW.', 'DK', [SIS('hold', 'smile', 210)],
  G(S, ST, 225, 4.8, 1.0, 72, 0.6), 'MEDIUM', extra=['bestKnot'], opts=N(2), cuts='punch 15% on "MINNOW"',
  note='Low angle up at Minnow on her deck (she is the best): her perfect knot held up, smug; her ship\'s rigging and our hull rising behind.')
# ================= THE NIGHT RULES =================
shot(11, 'Every night, she tugs our rope TWICE.', 'DKN', [HERO('stand', 'smile'), SIS('pull', 'smile')],
  ((9, 6.5, 3.2), (29.5, 5.8, 3.2), 74, 0), 'WIDE', extra=['lanternsFC'], opts=dict(nc=2, sag=0.15), cuts='punch 15% on "TWICE" (the rope jumps twice)',
  note='GAP CANYON: low between the two hulls looking along the gap, night, lanterns on both rails: him above-left on the forecastle, her below-right on her deck, the rope across the gap between them; she tugs twice.')
shot(12, '"Still HERE?" I tug back twice. "Still TIED."', 'DKN', [HERO('pull', 'smile'), SIS('stand', 'smile')],
  aim(HH, 7, 330, -12, 62), 'MEDIUM', extra=['lanternsFC'], opts=N(2), cuts='punch 15% on "HERE"; on "TIED" reverse to Minnow smiling (setup 3 angle)',
  note='Low angle up from behind Minnow\'s shoulder (screen-right): the hero at our rail tugs back twice, lantern-lit.')
shot(13, 'Minnow has one WISH.', 'DK', [SIS('stand', 'open', 200, (27, -3.5, 26.5))],
  aim((27, 0.4, 26.5), 4.0, 220, -2, 50), 'CLOSE', opts=N(1), line=False,
  note='KEY CU 2/8: Minnow at her far rail, looking out to the horizon past camera-right, dusk on her face.')
shot(14, "To see what's past the FOG.", 'DK', [SIS('stand', 'open', 0, (27, -3.5, 27.5))],
  ((27.6, -0.9, 22.5), (40, 14, 420), 72, 0), 'WIDE', extra=['fogwall'], opts=N(2), line=False, cuts='punch 15% on "FOG"',
  note='Behind her (back allowed: a look out) at her far rail: past the outer ships a wall of fog on the horizon, golden light in it.')
shot(15, 'Every dusk, the Knotmaster checks every KNOT. "Tight knots, SAFE ships," he says.', 'DK', [KNOT('tie', 'open', 300, (31.5, FC, -3.0)), HERO('stand', 'open', 300, (27.0, FC, -5.5))],
  G((31.5, FC, -3.0), KT, 290, 6.5, 2.2, 72), 'MEDIUM', opts=N(3), cuts='punch 15% on "KNOT"; on "SAFE" punch to the Knotmaster, finger raised',
  note='The Knotmaster at our rail tugging the hero-Minnow knot, the hero watching behind him; low, both faces, foremast behind.')
shot(16, 'Nobody looks over the SIDE at night.', 'DKN', [CAST('crew', (28.5, FC, -2.7), 150, 1, 'cross', 'open'), CAST('kid', (30.5, FC, -3.9), 150, 0.7, 'stand', 'scared'), HERO('stand', 'open', 150, (32.5, FC, -5.1))],
  aim((31, FC + 3.0, -3.2), 10, 185, 2, 74), 'MEDIUM', extra=['lanternsFC'], opts=N(2), line=False, cuts='punch 15% on "SIDE"',
  note='Night: everyone on the forecastle stands with their BACKS to the rail, faces to camera; lanterns on the rail, Minnow\'s lit ship and the black gap behind them.')
shot(17, 'Some mornings, one rope hangs LOOSE.', 'DKM', [],
  aim((44.5, 0, -0.5), 9, 260, 28, 60), 'INSERT', extra=['loose'], opts=N(1), line=False,
  note='Insert, high angle down over our bow rail: a rope end hangs loose down the hull into the water.')
shot(18, 'A ship is GONE. We say it sailed ON.', 'DKM', [CAST('mom', (43, FC, -3.2), 200, 1, 'stand', 'sad'), KNOT('handUp', 'smile', 230, (40, FC, -5.5))],
  G((41.5, FC, -4.3), HT, 215, 7.5, 2.0, 72), 'MEDIUM', opts=N(2), line=False, cuts='punch 15% on "ON" (the Knotmaster\'s wave)',
  note='Morning at the bow rail: a mother looks at an empty gap in the spiral; the Knotmaster beside her waves cheerfully at the horizon.')
shot(19, 'On clear nights, a new star BLINKS on the horizon. Nobody COUNTS them.', 'DKN', [HERO('sit', 'open', 50, (38, FC, -8))],
  ((42.5, FC + 1.4, -3.5), (36, FC + 6, -12), 74, 0), 'WIDE', extra=['lanternsFC'], opts=dict(nc=2, starsLit=40), line=False, cuts='on "BLINKS": insert, a new star switches on low over the fleet',
  note='Night: the hero sits on the forecastle under the foremast, face up and lantern-lit, the lit fleet and stars behind.')
shot(20, 'I DO. One star for every SHIP.', 'DKN', [HERO('point', 'smile', 300, (38, FC, -8))],
  aim((38, FC + 3.6, -8), 4.4, 290, -10, 50), 'CLOSE', opts=dict(nc=1, noRope=True), line=False, note='KEY CU 3/8: his finger counting the stars, a small proud smile.')
shot(21, "This morning, Minnow's knot was picked half OPEN. The Knotmaster tied it TIGHTER.", 'DKM', [KNOT('tie', 'open', 250, (31, FC, -3.0)), SIS('stand', 'scared', 200)],
  aim((30, 3.5, 3.5), 13, 240, 16, 70), 'MEDIUM', opts=N(3), cuts='open on an insert: the knot half picked open (fibres frayed); punch 15% on "TIGHTER"',
  note='Morning: the Knotmaster re-ties the knot at our rail, hard; Minnow watches worried from her deck below.')
# ================= THE EYE =================
shot(22, 'So tonight, I do the one thing NOBODY does. I look over the SIDE.', 'DKN', [HERO('lean', 'scared', 0, (29.5, FC, -2.9))],
  ((28.0, FC + 7.5, -7.5), (30, WATER, 2.5), 70, 0), 'MEDIUM', opts=N(2), cuts='punch 15% on "SIDE" (down into the gap)',
  note='High angle over his shoulder (fear of falling): he leans over our rail; below him the 22-stud drop down the hulls to the black water in the gap.')
shot(23, 'An EYE looks back.', 'DKN', [], ((29.5, FC + 4.0, 1.0), (29.5, WATER - 3, 2.7), 46, 0), 'CLOSE', extra=['eyeGap'], opts=dict(nc=1, noRope=True), line=False,
  note='KEY ECU 4/8 (the one shock beat): his POV straight down the gap: a giant golden eye opens in the water.')
shot(24, "It's bigger than our whole TOWN.", 'UW', [], ((70, -140, 70), (0, -20, 0), 70, 0), 'ESTABLISH', move='push out', opts=N(1), line=False,
  note='Deep below looking up: our hulls are small dark slivers on the bright surface; the creature\'s eye and arms dwarf them.')
shot(25, "A tentacle curls around Minnow's ROPE. It isn't PULLING. It's UNTYING.", 'DKN', [SIS('stand', 'scared', 200), HERO('stand', 'scared', 20)],
  ((8, 5.5, 3.0), (29.5, 5.0, 3.0), 74, 0), 'MEDIUM', extra=['tentRope', 'lanternsFC'], opts=dict(nc=3, sag=0.9),
  cuts='punch 15% on "ROPE"; on "UNTYING" insert, the tentacle tip picking the knot at her cleat',
  note='GAP CANYON, closer: a slim tentacle rises out of the water between the hulls and curls around the rope; Minnow below-right and the hero above-left both see it.')
shot(26, 'Under us, the water is TURNING. At midnight, the middle of our spiral starts to SINK.', 'DKN', [],
  ((-78, AC + 6.0, -15), (-237, -40, -15), 70, 0), 'ESTABLISH', opts=dict(nc=2, whirl=120, innerTilt=6), line=False, cuts='punch 15% on "SINK"',
  note='From our aft castle toward the spiral centre at night: the lit ships of the inner arm lean in; the water in the middle turns.')
shot(27, 'A whirlpool OPENS under the oldest ships. We circle down, ROPE by ROPE.', 'DKN', [],
  ((-220, 420, 40), (-237, -15, -15), 64, 0), 'ESTABLISH', opts=dict(nc=2, whirl=200, innerTilt=14), line=False, cuts='punch 15% on "OPENS"',
  note='Top-down 1/2: the whirlpool opens in the middle, the inner ships tip toward it, ropes stretching across the arms.')
shot(28, '"TIGHTER!" the Knotmaster shouts.', 'DKN', [KNOT('pull', 'yell', 300, (33, FC, -5))],
  aim((33, FC + 5.0, -5), 4.8, 290, -10, 50), 'CLOSE', opts=N(1), line=False, note='KEY CU 5/8: the Knotmaster yelling, hauling a rope; dutch 10°.')
PANELS[-1]['roll'] = 10
shot(29, "The tentacle TUGS at Minnow's knot. It won't OPEN.", 'DKN', [SIS('hold', 'scared', 200)],
  G(S, ST, 235, 6.0, 4.0, 72, 0.45), 'MEDIUM', extra=['tentPull', 'lanternsFC'], opts=dict(nc=2, sag=0.0), cuts='punch 15% on "OPEN" (her knot holds)',
  note='High angle down at her: the tentacle yanks the rope at HER cleat; her best knot holds; Minnow clings to her rail. Dutch -10°.')
PANELS[-1]['roll'] = -10
shot(30, 'She ties the BEST knot on the sea.', 'DKN', [SIS('hold', 'scared', 200)],
  G(S, ST, 215, 5.0, 1.2, 70, 0.6), 'MEDIUM', extra=['lanternsFC'], opts=dict(nc=2, sag=0.0),
  note='Full figure, low: Minnow scared, both hands on the bar-taut rope: her own skill is what traps her.')
shot(31, 'Her ship tips toward the MIDDLE.', 'DKN', [SIS('hold', 'scared', 200), HERO('reach', 'yell', 0)],
  ((4, 9.0, 3.5), (29.5, 4.0, 3.5), 74, 0), 'WIDE', extra=['lanternsFC'], opts=dict(nc=2, sag=0.0),
  note='Wide from our aft side: her whole ship heels toward the whirlpool (engine: her roll), the rope bar-taut, the hero reaching from above. ROUGH: the box board cannot heel her ship.')
# ================= THE TWIST =================
shot(32, 'I count the STARS one more time.', 'DKN', [HERO('point', 'open', 300)],
  G(H, HT, 300, 5.0, 1.0, 72, 0.7), 'MEDIUM', extra=['lanternsFC'], opts=N(2), cuts='punch 15% on "STARS"',
  note='Low angle up: the hero counting fast against the stars, finger moving.')
shot(33, 'FORTY-ONE. Forty-one ships. All LIT.', 'DKN', [HERO('stand', 'open', 250)],
  ((34.85, FC + 7.0, -4.7), (-237, -15, -15), 66, 0), 'ESTABLISH', opts=dict(nc=2, whirl=200, innerTilt=14), line=False, cuts='punch 15% on "LIT"',
  note='Over the hero\'s shoulder (screen-left foreground): the whole spiral, every ship\'s lanterns lit; the stars above match them.')
shot(34, 'The sea never took a SHIP. It only ever took the ROPE.', 'DKN', [HERO('stand', 'open', 300)],
  aim((30, FC + 4.4, -3.5), 4.2, 300, -6, 46), 'CLOSE', opts=dict(nc=2, noRope=True), cuts='on "ROPE": insert, the tentacle wrapped around the rope',
  note='KEY CU 6/8: realisation on his face; slow push in.')
shot(35, "I CUT Minnow's knot. I tie MINE instead. The WORST knot on the whole sea.", 'DKN', [HERO('tie', 'determined', 330)],
  aim((30.2, FC + 1.8, -2.8), 5.5, 300, 40, 66), 'INSERT', extra=['knife'], opts=N(3), cuts='high angle down at his hands: cut her knot -> tie his lumpy knot; on "WORST" punch to his face (tongue out)',
  note='Insert (Gneef: high angle down at the hands): he cuts the good knot and ties his bad one, fast.')
shot(36, '"PULL!"', 'DKN', [HERO('reach', 'yell'), SIS('hold', 'scared')],
  aim(HH, 8, 335, -14, 60), 'MEDIUM', extra=['lanternsFC'], opts=N(1),
  note='Low angle up from behind Minnow\'s shoulder: the hero yells down to her across the gap (12\'s angle family: now he commands).')
shot(37, 'She PULLS. It SLIPS.', 'DKN', [SIS('pull', 'determined'), HERO('stand', 'open')],
  aim(SH, 7, 205, 24, 64), 'MEDIUM', extra=['lanternsFC'], opts=N(2), cuts='on "SLIPS": insert, his lumpy knot sliding open at the rail',
  note='High angle over his shoulder down onto Minnow hauling the rope with all her weight.')
shot(38, 'Her ship spins FREE, past the whirlpool, into the FOG.', 'DKN', [HERO('reach', 'open', 10)],
  ((24.5, FC + 8.5, -15.5), (60, 10, 260), 66, 0), 'WIDE', extra=['fogwall', 'sisterAway'], opts=dict(nc=2, noRope=True), line=False, cuts='punch 15% on "FOG"',
  note='Over the hero\'s shoulder: her ship turns away beyond the outer ships, lanterns lit, into the fog wall. ROUGH: her real ship must sail out in the engine.')
shot(39, 'Two TUGS. Then the rope goes SLACK.', 'DKN', [HERO('hold', 'sad', 330)],
  aim((30, FC + 4.0, -3.2), 4.6, 320, 4, 52), 'CLOSE', extra=['knotHand'], opts=dict(nc=2, noRope=True), cuts='on "SLACK": the rope end drops from taut to limp in his hands',
  note='KEY CU 7/8: face + the rope in his hands: two tugs... then slack. Hold.')
shot(40, 'I run ship to ship, tying my knot on every ROPE.', 'DKN', [HERO('tie', 'determined', 250, (40, FC, -14))],
  G((40, FC, -14), HT, 250, 6.0, 1.8, 74), 'MEDIUM', opts=dict(nc=3, noRope=True), line=False, cuts='3 fast cuts (0.5 s): running down the waist -> tying at the rail -> the next rope',
  note='Action: the hero runs across the forecastle toward camera, rope coils in his arms, tying lumpy knots at every rail he passes.')
shot(41, '"PULL!" The whole town lets GO.', 'DKN', [CAST('crew', (29, FC, -5), 230, 1, 'pull', 'yell'), CAST('crew2', (33, FC, -8), 230, 1, 'pull', 'yell'), CAST('kid', (37, FC, -11), 230, 0.7, 'pull', 'smile'), CAST('mom', (41, FC, -14), 230, 1, 'pull', 'yell')],
  aim((0, WA + 3.0, -4.5), 10, 235, 6, 74), 'WIDE', opts=dict(nc=3, noRope=True), line=False, cuts='on "GO": the ropes splash free all along the arm',
  note='Along our forecastle on a diagonal: crew and kids haul and let go together, faces to camera; the lit fleet behind.')
shot(42, 'EXCEPT the Knotmaster. His knot is too GOOD. I tie him a BAD one.', 'DKN', [KNOT('cross', 'open', 300, (31, FC, -2.8)), HERO('tie', 'smile', 300, (33.5, FC, -5.0))],
  G((32, FC, -3.4), KT, 300, 7.0, 2.0, 70), 'MEDIUM', opts=dict(nc=2, noRope=True), cuts='on "BAD": punch to the Knotmaster\'s offended face',
  note='Comedy, stacked in depth: the Knotmaster, arms crossed, by his perfect knot; the hero in front cheerfully tying him a terrible one.')
# ================= PAYOFF (dawn) =================
shot(43, 'Our spiral opens like a FLOWER.', 'DKD', [], ((-220, 520, 40), (-237, -15, -15), 70, 0), 'ESTABLISH', opts=dict(nc=1, whirl=60, noRope=True), line=False,
  note='Top-down 2/2 at first light: the ships drift apart from the centre like petals, the whirlpool shrinking.')
shot(44, 'The whirlpool CLOSES behind us.', 'DKD', [HERO('stand', 'smile', 90, (-50, AC, -12)), KNOT('stand', 'open', 90, (-51.5, AC, -16.5))],
  G((-50.5, AC, -14), HT, 90, 8.0, 2.4, 72), 'MEDIUM', opts=dict(nc=2, whirl=40, noRope=True), line=False,
  note='Our aft castle: the hero and the Knotmaster face camera; behind them, beyond the stern, the last swirl closes over calm water.')
shot(45, 'Every night, the sea took one ROPE. Tonight, we gave it all of THEM.', 'DKD', [HERO('hold', 'smile', 330)],
  aim((30, FC + 4.1, -3.5), 4.6, 320, 2, 52), 'CLOSE', extra=['knotHand'], move='slow push in', opts=dict(nc=2, noRope=True), cuts='punch 15% on "THEM"',
  note='KEY CU 8/8, PAYOFF: the rope end in his hand + his face, golden dawn, the brightest frame. Ends 0.85 s after "them".')
