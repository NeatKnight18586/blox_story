# 45 setups = the 45 BRIEF rows (VO timings from cues.json). 180° LINE = the rope from HERO (south) to MINNOW (north), x = 0:
# every camera on the WEST (x < 0) -> the hero screen-LEFT, Minnow screen-RIGHT. Hero faces north (yaw 0), Minnow south (180).
# aim(target, span, az, elev, fov, roll): span = studs of subject filling the frame height; az = compass direction target -> camera.
# ---------------- HOOK (dusk) ----------------
shot(1, 'Every night, the sea takes one ROPE.', 'DK', [HERO('stand', 'open', 60, (-1, 0, -1.5))],
  ((9.0, 3.5, -1.5), (-39.69, 5.24, -12.74), 74, -6), 'WS', line=False, cuts='punch 15% on "ROPE" (toward the arm)', extra=['hookArm'],
  note='FRAME 0 / SHOWCASE: low wide across the whole fleet at golden dusk. The hero big in the lower left, face to camera, NOT seeing it; behind him a kraken arm rises out of the open water between the arms and lifts ONE taut rope high. Ships fill the frame to the horizon.')
shot(2, "Whoever's on the other end is GONE.", 'DK', [CAST('mom', (-34, 0, -28), 30, 1.0, 'hold', 'sad')],
  aim((-34, 3.2, -28), 9, 30, 0, 50), 'MS', extra=['loose', 'drifter'],
  note='On the next ship: a mother holds a loose rope end, facing camera; far behind her a lit ship drifts away into the haze.', cuts='punch 15% on "GONE"')
shot(3, "Tonight, it's my little SISTER'S rope.", 'DK', [HERO('stand', 'open'), SIS('hold', 'smile')],
  ((-1.6, 5.0, -5.5), (0, 3.6, 7.5), 28, 0), 'MCU', cuts='punch 15% on "SISTER\'S"',
  note='OTS from behind the hero\'s left shoulder (soft, screen-left) across the gap: Minnow on HER ship, rope in both hands, smiling at him. The rope runs from his cleat to hers.')
shot(4, 'Our whole town is SHIPS, roped together in a SPIRAL.', 'DK', [HERO('stand', 'open', 300), SIS('stand', 'open', 240)],
  aim((-120, 0, -10), 230, 300, 32, 62), 'WS', cuts='punch 15% on "SPIRAL"', opts=dict(lit=True), line=False,
  note='High 3/4 drone over the hero ship (foreground lower edge) toward the spiral centre: the petal town, ships beam to beam, ropes across every gap. Not top-down.')
# ---------------- LIFE UNDER THE RULE (dusk) ----------------
shot(5, 'Babies sleep in NETS. Their first word is "TIGHT."', 'DK', [CAST('kid', (-7.2, 0, -7.6), 200, 0.6, 'stand', 'smile')],
  aim((-8.3, 2.4, -6.2), 5.0, 195, -4, 40), 'MCU', extra=['net', 'baby'], line=False,
  cuts='punch 15% on "NETS"; cut on "TIGHT": CU the toddler grinning, both fists on the net rope',
  note='A baby asleep in a rope net between two posts; the toddler beside it, faces to camera, low camera.')
shot(6, 'A wedding is two families tying their ships TOGETHER.', 'DK', [CAST('crew', (-14, 0, -18.5), 180, 1, 'tie', 'smile'), CAST('mom', (-14, 0, -27.5), 0, 1, 'tie', 'smile'), CAST('kid', (-12, 0, -16.5), 200, 0.7, 'cheer', 'smile')],
  aim((-14, 3.0, -22), 10, 200, 6, 50), 'MS', extra=['wedding'], line=False, cuts='punch 15% on "TOGETHER" (the knot between their hands)',
  note='South gap between the hero ship and the next: two families at their rails, two of them tying one white rope across the gap; kids cheering. Stacked 3/4, not flat profile.')
shot(7, 'Dinner comes ship to ship on the washing LINE.', 'DK', [HERO('reach', 'smile', 290, (5, 0, -2.5))],
  aim((5.5, 5.6, -0.5), 8, 290, -14, 46), 'MS', extra=['washline'], cuts='punch 15% on "LINE"',
  note='Low under the washing line across the gap: a soup pot rides the line from Minnow\'s ship; the hero reaches up for it, face up to camera.')
shot(8, 'School is knot CLASS. Every kid ties perfect knots BLINDFOLDED.', 'DK', [CAST('kid', (17, 0, -7), 250, 0.7, 'kneel', 'blind'), CAST('kid2', (17.5, 0, -9.5), 250, 0.7, 'kneel', 'blind'), CAST('kid', (18, 0, -12), 250, 0.7, 'kneel', 'blind'), KNOT('stand', 'open', 250, (21, 0, -9.5))],
  aim((18, 2.6, -9.5), 9.5, 250, -6, 44), 'MS', line=False, cuts='cut on "perfect": insert small hands tying a perfect knot; punch 15% on "BLINDFOLDED"',
  note='Knot class on the deck: three kids kneeling in a row with cloth bands over their eyes, tying knots in their laps; the Knotmaster behind them. Camera low at their height, faces to camera.')
shot(9, 'I tie the WORST knot on the whole sea. Mine always SLIPS.', 'DK', [HERO('hold', 'open', 330)],
  aim((0, 4.3, -1.5), 3.2, 320, 0, 34), 'CU', extra=['knotHand'], cuts='cut on "SLIPS": insert the lumpy knot sliding apart in his hands',
  note='KEY BEAT CU (1/8): his face + a lumpy, ugly knot held up at chin height; proud, oblivious.')
shot(10, 'My little sister ties the BEST one. We call her MINNOW.', 'DK', [SIS('hold', 'smile', 210)],
  aim((0, 3.3, 7.5), 4.0, 230, -6, 38), 'MCU', extra=['bestKnot'], cuts='punch 15% on "MINNOW"',
  note='Minnow on her deck with a perfect knot, smug little smile, face + knot, low camera.')
shot(11, 'Every night, she tugs our rope TWICE.', 'DKN', [HERO('stand', 'smile'), SIS('pull', 'smile')],
  aim((0, 2.6, 3.0), 10, 250, -2, 46), 'MS', opts=dict(sag=0.1), cuts='punch 15% on "TWICE" (the rope jumps twice)',
  note='Night, lanterns: the two of them across the gap, the rope between them taut; she tugs it twice. 3/4 from the west, both faces, the rope the middle of the frame.')
shot(12, '"Still HERE?" I tug back twice. "Still TIED."', 'DKN', [HERO('pull', 'smile'), SIS('stand', 'smile')],
  aim(HH, 6.0, 335, -4, 38), 'MCU', cuts='punch 15% on "HERE"; on "TIED": reverse CU Minnow smiling (from setup 3\'s angle)',
  note='Reverse: over Minnow\'s shoulder (soft, screen-right) onto the hero tugging back twice, face lit by the rail lantern.')
shot(13, 'Minnow has one WISH.', 'DK', [SIS('stand', 'open', 200, (0, 0, 24))],
  aim((0, 3.7, 24), 3.8, 230, -4, 34), 'CU', line=False,
  note='KEY BEAT CU (2/8): Minnow at the far rail of her ship, looking out past camera-right at the horizon, dusk light on her face.')
shot(14, "To see what's past the FOG.", 'DK', [SIS('stand', 'open', 0, (0, 0, 24))],
  aim((0, 8, 60), 60, 190, 6, 54), 'WS', extra=['fogwall'], line=False, cuts='punch 15% on "FOG"',
  note='Over her shoulder (back allowed as OTS): beyond the outer ships a wall of fog on the horizon, golden light in it.')
# ---------------- THE RULES OF THE NIGHT ----------------
shot(15, 'Every dusk, the Knotmaster checks every KNOT. "Tight knots, SAFE ships," he says.', 'DK', [KNOT('tie', 'open', 290, (1.5, 0, -1.6)), HERO('stand', 'open', 300, (-3.5, 0, -4.8))],
  aim((1.2, 3.6, -1.2), 7.5, 300, -8, 42), 'MS', cuts='cut on "SAFE": CU the Knotmaster, finger raised',
  note='The Knotmaster at our rail tugging the hero-Minnow knot, the hero watching beside him; low 3/4, both faces.')
shot(16, 'Nobody looks over the SIDE at night.', 'DKN', [CAST('crew', (-5, 0, -1.6), 190, 1, 'cross', 'open'), CAST('kid', (-3, 0, -2.8), 185, 0.7, 'stand', 'scared'), HERO('stand', 'open', 175, (-1, 0, -1.8)), CAST('crew2', (1.5, 0, -3.2), 175, 1, 'stand', 'open')],
  aim((-1.75, 3.0, -2.4), 15, 188, 2, 66), 'MS', cuts='punch 15% on "SIDE"', line=False,
  note='Night: everyone stands with their BACKS to the rail, faces to camera, lanterns along the rail; the black sea behind them.')
shot(17, 'Some mornings, one rope hangs LOOSE.', 'DKM', [],
  aim((-34.5, -2.0, -24), 9, 330, 14, 46), 'INSERT', extra=['loose'], line=False, cuts='',
  note='Morning insert: a rope end hanging loose from a cleat down into the water. No people (insert).')
shot(18, 'A ship is GONE. We say it sailed ON.', 'DKM', [CAST('mom', (-30, 0, -2), 250, 1, 'stand', 'sad'), KNOT('handUp', 'smile', 230, (-27, 0, -4.5))],
  aim((-28.5, 3.6, -3.2), 9, 250, -4, 46), 'MS', opts=dict(sisterGone=False), line=False, cuts='punch 15% on "ON" (the Knotmaster\'s wave)',
  note='Morning: a mother at the rail looks at an empty gap in the spiral; the Knotmaster beside her waves cheerfully at the horizon. Both faces.')
shot(19, 'On clear nights, a new star BLINKS on the horizon. Nobody COUNTS them.', 'DKN', [HERO('sit', 'open', 300, (-4, 0, -4))],
  aim((-4, 3.2, -4), 6.5, 300, -16, 50), 'MS', opts=dict(starsLit=40), line=False, cuts='cut on "BLINKS": insert a new star switching on low on the horizon',
  note='Night: the hero sits on the deck, face up and lit by a lantern, stars low above the outer ships behind camera-right.')
shot(20, 'I DO. One star for every SHIP.', 'DKN', [HERO('point', 'smile', 300, (-4, 0, -4))],
  aim((-4, 3.7, -4), 3.4, 300, -14, 36), 'CU', line=False,
  note='KEY BEAT CU (3/8): his finger counting the stars, a small proud smile.')
shot(21, "This morning, Minnow's knot was picked half OPEN. The Knotmaster tied it TIGHTER.", 'DKM', [KNOT('tie', 'open', 250, (1.5, 0, -1.6)), SIS('stand', 'scared', 210)],
  aim((1.0, 2.6, 1.5), 7.5, 285, -6, 42), 'MS', cuts='open on an insert: the knot half picked open (fibres frayed); punch 15% on "TIGHTER"',
  note='Morning: the Knotmaster re-tying the knot at our cleat, hard; Minnow watching from her rail, worried. Both faces.')
# ---------------- THE EYE ----------------
shot(22, 'So tonight, I do the one thing NOBODY does. I look over the SIDE.', 'DKN', [HERO('lean', 'scared', 0, (0, 0, -0.8))],
  ((-2.6, -4.0, 2.4), (0, 3.4, -0.6), 52, 0), 'MS', move='push in', cuts='punch 15% on "SIDE"',
  note='From the water below the rail looking UP: the hero leans over the rail, face lit by the lantern, looking straight down at us (camera). The hull wall frames him.')
shot(23, 'An EYE looks back.', 'UW', [], ((10, -28, 12), (10, -70, 10), 40, 0), 'ECU', line=False,
  note='KEY BEAT ECU (4/8): straight down into the dark water: a giant golden eye opens and looks up at us. No effects.')
shot(24, "It's bigger than our whole TOWN.", 'UW', [], ((70, -140, 70), (0, -20, 0), 70, 0), 'WS', move='push out', line=False,
  note='Deep below looking up: the town\'s hulls are small dark slivers on the bright surface; the creature\'s eye and arms below them dwarf them. Push out.')
shot(25, "A tentacle curls around Minnow's ROPE. It isn't PULLING. It's UNTYING.", 'DKN', [SIS('stand', 'scared', 200), HERO('stand', 'scared', 20)],
  aim((1, 2.0, 3.2), 6.5, 260, -2, 44), 'MS', extra=['tentRope'], opts=dict(sag=0.5),
  cuts='punch 15% on "ROPE"; on "UNTYING": insert the tentacle tip picking the knot at her cleat',
  note='Over the gap: a slim tentacle rises out of the black water and curls around the rope; Minnow at her rail and the hero at ours both see it.')
shot(26, 'Under us, the water is TURNING. At midnight, the middle of our spiral starts to SINK.', 'DKN', [],
  aim((-170, -7, -10), 260, 300, 40, 60), 'WS', opts=dict(whirl=40, innerTilt=6), line=False, cuts='punch 15% on "SINK"',
  note='High 3/4 over the lit spiral at night: the water in the middle starts to turn, the innermost ships tilt in.')
shot(27, 'A whirlpool OPENS under the oldest ships. We circle down, ROPE by ROPE.', 'DKN', [],
  ((-150, 230, 20), (-170, -7, -10), 64, 0), 'WS (top-down 1/3)', opts=dict(whirl=60, innerTilt=14), line=False, cuts='punch 15% on "OPENS"',
  note='Top-down: the whirlpool opens in the centre, the inner ships tip toward it, ropes stretching across the arms.')
shot(28, '"TIGHTER!" the Knotmaster shouts.', 'DKN', [KNOT('pull', 'yell', 300, (-1, 0, -2.5))],
  aim((-0.2, 4.5, -3.2), 4.2, 290, -10, 38), 'CU', cuts='',
  note='KEY BEAT CU (5/8): the Knotmaster yelling, hauling a rope, crew straining behind; dutch 10°.')
PANELS[-1]['roll'] = 10
shot(29, "The tentacle TUGS at Minnow's knot. It won't OPEN.", 'DKN', [SIS('hold', 'scared', 200)],
  aim((0.8, 1.6, 5.4), 5.5, 250, -2, 42), 'MS', extra=['tentPull'], opts=dict(sag=0.0), cuts='punch 15% on "OPEN" (the knot holding)',
  note='The tentacle yanks the rope at HER cleat; her best knot holds; Minnow clings to her rail behind it. Dutch 10°.')
PANELS[-1]['roll'] = -10
shot(30, 'She ties the BEST knot on the sea.', 'DKN', [SIS('hold', 'scared', 200)],
  aim((0, 3.6, 7.5), 3.0, 225, -4, 34), 'MCU', opts=dict(sag=0.0),
  note='Minnow\'s face, scared, the taut rope across the lower frame: her own skill is what traps her.')
shot(31, 'Her ship tips toward the MIDDLE.', 'DKN', [SIS('hold', 'scared', 200), HERO('reach', 'yell', 0)],
  aim((-6, 3, 8), 22, 235, 4, 56), 'WS', opts=dict(sisterTilt=-12, sag=0.0), cuts='',
  note='Wide from our deck (hero screen-left, reaching): her whole ship heels over toward the whirlpool, the rope bar-taut between the ships.')
# ---------------- THE TWIST ----------------
shot(32, 'I count the STARS one more time.', 'DKN', [HERO('point', 'open', 300)],
  aim((0, 4.4, -1.5), 4.5, 290, -14, 40), 'MCU', cuts='punch 15% on "STARS"',
  note='The hero looks up, counting fast, finger moving; stars behind camera.')
shot(33, 'FORTY-ONE. Forty-one ships. All LIT.', 'DKN', [HERO('stand', 'open', 280)],
  ((1.5, 5.5, -5.5), (-120, -2, 40), 60, 0), 'WS', opts=dict(whirl=60, innerTilt=14), line=False, cuts='punch 15% on "LIT"',
  note='Over the hero\'s shoulder (screen-left foreground): the whole spiral, every ship\'s lanterns lit, the stars above match them.')
shot(34, 'The sea never took a SHIP. It only ever took the ROPE.', 'DKN', [HERO('stand', 'open', 300)],
  aim((0, 4.6, -1.5), 2.4, 300, -6, 32), 'CU', cuts='cut on "ROPE": insert the tentacle wrapped around the rope',
  note='KEY BEAT CU (6/8): realisation on his face. Push in slowly.')
shot(35, "I CUT Minnow's knot. I tie MINE instead. The WORST knot on the whole sea.", 'DKN', [HERO('tie', 'determined', 320)],
  aim((0.2, 3.6, -1.0), 4.6, 320, 6, 40), 'MCU', extra=['knife'], cuts='open on insert: hands cut her knot at our cleat; on "MINE": MCU face + his lumpy knot',
  note='Hands + face: he cuts the good knot and ties his bad one, fast, tongue out.')
shot(36, '"PULL!"', 'DKN', [HERO('reach', 'yell'), SIS('hold', 'scared')],
  aim(HH, 6.5, 335, -2, 38), 'MCU', cuts='',
  note='Over Minnow\'s shoulder: the hero yelling to her across the gap (same angle family as 12, tighter).')
shot(37, 'She PULLS. It SLIPS.', 'DKN', [SIS('pull', 'determined'), HERO('stand', 'open')],
  aim(SH, 4.5, 215, -4, 36), 'MCU', cuts='cut on "SLIPS": insert his lumpy knot sliding open at the cleat',
  note='OTS onto Minnow hauling the rope with all her weight.')
shot(38, 'Her ship spins FREE, past the whirlpool, into the FOG.', 'DKN', [HERO('reach', 'open', 10)],
  ((-6, 6.5, -9), (10, 6, 70), 56, 0), 'WS', opts=dict(sisterGone=True), extra=['fogwall', 'sisterAway'], line=False, cuts='punch 15% on "FOG"',
  note='Over the hero\'s shoulder: her ship turns away beyond the outer ships, lanterns lit, into the fog wall.')
shot(39, 'Two TUGS. Then the rope goes SLACK.', 'DKN', [HERO('hold', 'sad', 330)],
  aim((0, 3.6, -1.3), 3.2, 320, 4, 34), 'CU', opts=dict(sisterGone=True), extra=['knotHand'], cuts='on "SLACK": the rope end drops from taut to limp in his hands',
  note='KEY BEAT CU (7/8): face + the rope in his hands: two tugs... then slack. Hold.')
shot(40, 'I run ship to ship, tying my knot on every ROPE.', 'DKN', [HERO('tie', 'determined', 250, (-30, 0.3, -22))],
  aim((-30, 3.0, -22), 8, 250, -6, 52), 'MS', extra=['plank'], line=False, cuts='3 fast cuts (0.5 s): plank run → knot → next rail',
  note='The hero running across a plank between ships, tying lumpy knots as he goes. Action pace.')
shot(41, '"PULL!" The whole town lets GO.', 'DKN', [CAST('crew', (-19, 0, -1.6), 300, 1, 'pull', 'yell'), CAST('crew2', (-22.5, 0, -2.6), 300, 1, 'pull', 'yell'), CAST('kid', (-21, 0, -4.5), 300, 0.7, 'pull', 'smile'), CAST('mom', (-26, 0, -3.6), 300, 1, 'pull', 'yell')],
  aim((-23, 3.2, -2), 9, 300, -6, 50), 'MS', line=False, cuts='on "GO": wide, ropes splash free all along the arm',
  note='A whole rail of crew and kids hauling and letting go together, faces to camera.')
shot(42, 'EXCEPT the Knotmaster. His knot is too GOOD. I tie him a BAD one.', 'DKN', [KNOT('cross', 'open', 300, (-3, 0, -2.5)), HERO('tie', 'smile', 330, (0.5, 0, -1.2))],
  aim((-1.2, 3.8, -1.8), 7, 290, -6, 42), 'MS', cuts='on "BAD": CU the Knotmaster\'s offended face',
  note='Comedy two-shot stacked in depth: the Knotmaster arms crossed by his perfect knot; the hero in front cheerfully tying him a terrible one.')
# ---------------- PAYOFF (dawn) ----------------
shot(43, 'Our spiral opens like a FLOWER.', 'DKD', [], ((-150, 300, 30), (-170, -7, -10), 70, 0), 'WS (top-down 2/3)', opts=dict(whirl=20, nofleet=False, sisterGone=True), line=False,
  note='Top-down at first light: the ships drift apart from the centre like petals, the whirlpool shrinking.')
shot(44, 'The whirlpool CLOSES behind us.', 'DKD', [HERO('stand', 'smile', 100, (-41, 4.5, -6)), KNOT('stand', 'open', 80, (-41, 4.5, -9.5))],
  aim((-41, 7.6, -7.75), 9, 90, -4, 48), 'MS', opts=dict(sisterGone=True, whirl=12), line=False,
  note='At the stern rail: the hero and the Knotmaster face camera; behind them the last swirl closes over calm water.')
shot(45, 'Every night, the sea took one ROPE. Tonight, we gave it all of THEM.', 'DKD', [HERO('hold', 'smile', 330)],
  aim((0, 4.2, -1.5), 3.0, 320, 2, 34), 'CU', opts=dict(sisterGone=True), extra=['knotHand'], move='slow push in',
  cuts='',
  note='KEY BEAT CU (8/8), PAYOFF: the rope end in his hand + his face, golden dawn, brightest frame. Ends 0.85 s after "them".')
