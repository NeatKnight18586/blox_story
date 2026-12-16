# THE LAST FLOOR — the 44 setups (exec'd by layout.py). Words in CAPS = a 15 % punch-in on that word (cue time from cues.json, the owner's voice).
# Episode camera (owner 2026-12-16: "the world is the star" + STORYBOARD.md house rules): every place opens WIDE with a character in it; medium /
# medium-close by default (Roblox faces are flat: acting in poses); true close-ups on 6 key beats (2, 9, 30, 35, 37, 42); dutch only on 1–2 + 27–29.
# 180° lines: RT x-axis line z -215 through the square (cameras SOUTH, looking north at the stalk); TI-gold standoff line z -150 (cameras SOUTH:
# hero screen-LEFT facing east, Crest screen-RIGHT facing west); LF line x-axis through the stalk (cameras SOUTH = in front of the giant).
# Rows 1–3 = the APPROVED HOOK: Claude Code copies R1a / R2b / R3b from stories/last-floor/hook-shots.json; their panels here are illustrative.
H = HERO_RT
GY = TIER_Y['gold']; LY = TIER_Y['last']
GIANT_LF = ('giant', (0, -110, 55), 180, 40)           # LF: waist-deep in the top cloud, NORTH of the stalk, facing south, arms round it
HK = polar(300, 125)                                    # the hook mark (hook side, board az 125, r 300): illustrative (R1a recipe rules)
HKCAM = polar(313, 127.2, 1.1)                          # R1a lens: ~20 studs behind the hero, low at the grass
FL = (20.9, 7.2, -148.5)                                # the first leaf near the stepladder (az 172, y 7)
def on(y, az=180, off=1.0): t = math.radians(az); r = R(y) + off; return (round(r*math.sin(t), 2), y, round(r*math.cos(t), 2))   # a mark on the stalk's skin

# ---- S1 HOOK (rows 1–3)
shot(1, 'In this town, how high you CLIMB is who you are.', 'RT', [('hero', HK, 250, 1, 'stand', 'wide')],
  P(HKCAM, 300, 24, 60, -8), 'WS', rows='1',
  note='COPY R1a (hook-shots.json) + dutch -8: worm\'s-eye from the grass; the hero big lower-left, 3/4, looking UP; the tangle climbs out of the top of frame through the decks.',
  cuts='punch 15% on "CLIMB"')
shot(2, "I've never made it past the first LEAF.", 'SK', [('hero', (243.2, 7.2, -140.4), 215, 1, 'cling', 'scared')],
  aim((243.2, 11.0, -140.4), 5.6, 160, 8, 38, -8), 'CU', rows='2',
  note='COPY R2b (hook-shots.json insert on stem2-big) + dutch -8: KEY CU 1: pressed to the bark on the first leaf, looking back over his shoulder, scared; the ground just below.')
shot(3, 'Our beanstalk goes up through five CLOUDS.', 'SK', [],
  C(polar(200, 80, 980), polar(170, 30, 900), 62), 'WS', move='drift', rows='3',
  note='COPY R3b (hook-shots.json): 90 studs over the Gold deck, looking out AWAY from the village; the stalk at frame left; a gap in the decks to green land far below.',
  cuts='punch 15% on "CLOUDS"')
# ---- S2 THE RULE (rows 4–13)
shot(4, 'On your thirteenth birthday, you climb it. ONCE. In front of everyone. Wherever you STOP, that\'s you. For life.', 'RT',
  [('town', (12, 0, -168), 0, 0.9, 'climb', 'scared'), ('dad', (-8, 0, -214), 20, 1, 'stand', 'smile'), ('mom', (-12, 0, -216), 25, 1, 'stand', 'smile')],
  P((-16, 7, -292), 12, 12, 58), 'WS', props=['birthday'], rows='4+5',
  note='ESTABLISH ROOTS: the village square on the mud at the stalk foot, the town round it, a birthday kid with balloons starting the climb by the stepladder.',
  cuts='insert on "STOP": a kid\'s hand stops on a leaf, a cloud-colour scarf round the wrist')
shot(5, 'Mist kids live in SHACKS on the leaves.', 'TI-mist', [('town', (-33, 0, -236), 200, 1, 'stand', 'open')],
  P((-40, 7, -252), 18, 2, 60), 'WS', rows='6',
  note='ESTABLISH MIST: dim, cool, foggy; wooden shacks on the big leaves + a rope bridge between them; a Mist kid (grey scarf) in the foreground.')
shot(6, 'Rain kids have wet SOCKS forever.', 'TI-rain', [('town', (-6, 0, -118), 200, 1, 'wring', 'sad')],
  aim((-6, 4.4, -118), 9.0, 205, 4, 40), 'MS', rows='7',
  note='A Rain kid (blue-grey scarf) wringing a sock in front of the brick houses, puddles, drips; grey light.')
shot(7, 'White cloud gets real HOUSES. Gold cloud gets the SUN.', 'SK', [],
  aim(polar(200, 60, 700), 170, 60, 6, 55), 'WS', move='tilt up', rows='8+9',
  note='From outside on the sunlit side (the White + Gold sets\' azimuth): white cottages built into the stems, then TILT UP to the Gold deck and the golden castle in full sun.',
  cuts='on "SUN": the tilt lands on Gold')
shot(8, 'Root kids get the MUD.', 'SK', [],
  C(polar(360, 172, 940), (0, 0, -235), 52), 'TOP', rows='10',
  note='TOP-DOWN from the Gold edge straight down past the decks to the brown mud and the square at the roots.')
shot(9, "That's ME.", 'RT', [('hero', H, 200, 1, 'wave', 'smile')],
  aim((0, 4.4, -200), 4.6, 205, -10, 40), 'CU', rows='11', note='KEY CU 2: the hero in the mud, red beanie, a small wave, low camera.')
shot(10, 'On my birthday, I climbed one LEAF. Then I looked DOWN.', 'RT',
  [('hero', FL, 185, 1, 'cling', 'scared')] + [('town', (x, 0, z), 0, 1, 'stand', 'open') for x, z in ((14, -165), (26, -167), (19, -171))],
  aim((20.9, 9, -151), 16, 190, -14, 48), 'MS', props=['firstleaf'], rows='12',
  note='Low from behind the crowd: the hero on the first leaf above them, looking DOWN at us.')
shot(11, 'My mom had to come get me. With a LADDER.', 'RT',
  [('hero', FL, 185, 1, 'cling', 'scared'), ('mom', (17.4, 2.6, -164), 350, 1, 'reach', 'open')] + [('town', (x, 0, z), 10, 1, 'stand', 'smile') for x, z in ((6, -180), (30, -182))],
  aim((18, 22, -160), 55, 205, 8, 52), 'WS', props=['firstleaf'], rows='13',
  note='Comedy wide: Mom up the short stepladder reaching the hero a few studs up; the colossal stalk towers over them; neighbours grinning.',
  cuts='punch 15% on "LADDER"')
# ---- S3 CLUES (rows 14–17)
shot(12, 'But down here, you NOTICE things.', 'RT', [('hero', (6, 0, -172), 335, 1, 'stand', 'open')],
  aim((6, 4.4, -172), 6.5, 210, -10, 40), 'MCU', move='push out', rows='14', note='Alone at the roots, looking up the stalk, thoughtful.')
shot(13, 'The stalk HUMS when you touch it.', 'RT', [('hero', (0, 0, -167.5), 0, 1, 'reach', 'closed')],
  aim((0.7, 4.0, -166.2), 4.0, 265, 2, 35), 'INSERT', rows='15', note='C3: his palm flat on the bark, eyes closed.')
shot(14, 'The puddles SHAKE every time someone climbs.', 'RT',
  [('hero', (-6, 0, -196), 160, 1, 'crouch', 'open'), ('town', on(34, 178, 1.5), 0, 1, 'climb', 'open')],
  aim((-4, 7, -190), 28, 200, -4, 46), 'MS', props=['puddle'], rows='16', note='C3: crouched by a puddle with rings; a climber small on the stalk behind.')
shot(15, 'And in every birthday photo on the town wall, the stalk LEANS a little more.', 'RT', [],
  aim((12, 4.4, -231.5), 9, 180, 0, 40), 'MS', move='pan', rows='17', note='C1: slow push along the five framed photos (no text); in each the stalk leans a little more.')
# ---- S4 THE GIANT (rows 18–22)
shot(16, 'Nobody climbs past GOLD.', 'TI-gold', [('goldkid', (-17, 0, -197), 200, 1, 'stand', 'open'), ('town', (-9, 0, -192), 220, 1, 'stand', 'open')],
  C((-24, 4.5, -212), (4, 22, -150), 60), 'WS', rows='18',
  note='ESTABLISH GOLD EDGE: kids at the rope line, the golden castle behind, the Last Floor deck as a ceiling far above.')
shot(17, 'Above Gold is the Last Floor. And above that, the GIANT.', 'TI-gold', [('goldkid', (-6, 0, -196), 200, 1, 'stand', 'wide')],
  aim((-6, 4.6, -196), 4.8, 205, -12, 38), 'MCU', rows='19', note='The Gold kid looks up; a huge shadow sweeps across her face (lighting cue).')
shot(18, 'Climb too high, and a hand the size of a BARN reaches out of the clouds.', 'LF',
  [('town', (0, -192, -50), 0, 1, 'cling', 'scared'), GIANT_LF + ('hug', 'open')],
  aim((10, -165, -40), 240, 150, -6, 56), 'WS', props=['bighand'], rows='20',
  note='C2 + C4: below the Last Floor cloud, a kid just above Gold; the colossal open hand comes down out of the cloud; the other hand still grips the stalk above.')
shot(19, 'It plucks you off and sets you down in the HAY. With me. They call it getting thrown DOWN.', 'RT',
  [('town', (30, 4.6, -219), 200, 0.9, 'crouch', 'sad'), ('hero', (21, 0, -224), 60, 1, 'stand', 'open')],
  aim((24, 6, -224), 36, 205, 10, 50), 'WS', rows='21+22',
  note='The kid set gently in the hay, leaves in hair; the hero beside; the town gathering and pointing.', cuts='punch 15% on "DOWN"')
# ---- S5 CREST + DECOY (rows 23–28)
shot(20, "Then there's CREST.", 'TI-gold', [('crest', (0, 32.2, -105.5), 180, 1, 'cross', 'smug')],
  aim((0, 36.4, -105.5), 6.5, 185, -6, 40), 'MCU', rows='23', note='Crest on his palace balcony in the sun: top hat, gold scarf, arms crossed, smug; low camera.')
shot(21, 'Crest reached Gold. Highest climb in a HUNDRED years.', 'SK', [],
  P((0, 3.0, -172), 0, 38, 32), 'INSERT', props=['notches'], rows='24', note='Straight up the bark: climbing notches (no numbers); his notch far above every other.')
shot(22, 'He built a palace up there. Then a POOL.', 'TI-gold', [('town', (-20, 0, -150), 200, 1, 'stand', 'open')],
  aim((0, 30, -90), 230, 200, 6, 50), 'WS', rows='25', note='Crest\'s golden palace built into the stem column, the roof TUB glinting; a servant kid in the foreground.')
shot(23, 'Next, he says, the Last Floor. Then the SKY.', 'TI-gold', [('crest', (-30, 0, -140), 175, 1, 'point', 'smug')],
  aim((-30, 6.0, -140), 10, 195, -20, 46), 'MS', rows='26', note='Low angle: Crest pointing straight up at the Last Floor ceiling.')
shot(24, "Kids say the giant always looks at me. Maybe I'm its SON.", 'RT',
  [('hero', (-10, 0, -212), 200, 1, 'stand', 'open'), ('town', (-13.5, 0, -208.5), 150, 0.9, 'stand', 'smile'), ('town', (-6.8, 0, -208), 215, 0.9, 'stand', 'smile')],
  aim((-10, 4.2, -210), 11, 205, -5, 42), 'MS', rows='27', note='Decoy: two kids whispering behind the hero (stacked in depth); a soft shadow over him from above.')
shot(25, "I'm not. My dad sells TURNIPS.", 'RT', [('dad', (-12, 0, -252.5), 185, 1, 'handUp', 'smile')],
  aim((-12, 5.2, -252.5), 6.4, 190, -8, 40), 'MCU', rows='28', note='Dad at his turnip cart proudly holding up a turnip.', cuts='punch 15% on "TURNIPS"')
# ---- S6 CRISIS (rows 29–32)
shot(26, "On Crest's big day, EVERYONE climbed up to watch.", 'SK',
  [('town', on(y, a, 1.2), (a + 180) % 360, 1, 'climb', 'open') for y, a in ((60, 170), (120, 200), (180, 160), (300, 190), (340, 150), (520, 200), (600, 170), (760, 185))],
  aim((0, 430, -110), 900, 205, 8, 58), 'WS', rows='29', note='The whole town on the stalk and every tier, crowded; the stalk visibly loaded.')
shot(27, 'I stayed at the roots. And the roots were GROANING.', 'RT', [('hero', (0, 0, -167.5), 0, 1, 'reach', 'scared')],
  aim((0, 4.6, -168), 9, 240, -6, 42, 10), 'MS', props=['empty'], rows='30', note='The hero alone in the EMPTY square, hand on the bark; dutch.')
shot(28, "The stalk BENT. The clouds TILTED. Crest's pool slid OFF.", 'TI-gold', [('crest', (20, 0, -140), 200, 1, 'armsUp', 'scared')],
  aim((14, 34, -100), 120, 210, 8, 55, -14), 'WS', props=['tub'], rows='31',
  note='The stalk bends, the Gold deck tilts (dutch -14), the roof tub tips and slides off the palace whole, floaties + a towel flying.', cuts='punch on "TILTED" and "OFF"')
shot(29, 'Everybody panicked and climbed HIGHER.', 'SK',
  [('town', on(y, a, 1.2), 0, 1, 'climb', 'scared') for y, a in ((296, 185), (303, 172), (310, 194))],
  C(on(286, 168, 9), on(312, 184, 0), 56, 10), 'MS', rows='32', note='Climbers scrambling UP past a low camera; dutch.')
# ---- S7 THE CLIMB + REVEAL (rows 33–43)
shot(30, 'So for the first time in my life, I CLIMBED.', 'SK', [('hero', on(0, 180, 2.0), 300, 1, 'reach', 'scared')],
  aim(add(on(0, 180, 2.0), (0, 4.5, 0)), 4.4, 245, 4, 36), 'CU', rows='33', note='KEY CU 3: at the foot of the stalk, his face set, determined; the hand reaches for the bark (out of frame right) as he starts up.')
shot(31, "Past MIST. Past RAIN. I didn't look down once.", 'SK', [('hero', on(252, 180, 1.0), 0, 1, 'climb', 'open')],
  aim(add(on(252, 180, 1.0), (0, 3, 0)), 30, 205, 2, 46), 'WS', move='rise', rows='34', note='Rise WITH the hero past the Mist deck, then Rain.')
shot(32, 'Okay, TWICE.', 'SK', [('hero', on(470, 180, 1.0), 0, 1, 'climb', 'scared')],
  C((0, 478, -86), (0, 0, -190), 52), 'TOP', rows='35', note='Straight down past his sneakers: the decks below, the village tiny far below.')
shot(33, 'At the Last Floor, I finally SAW him.', 'LF', [('hero', (0, -3, -40), 20, 1, 'stand', 'wide')],
  aim((0, 1.6, -40), 4.6, 330, 6, 38), 'MCU', rows='36', note='The hero\'s head rising out of the top cloud, eyes widening.')
shot(34, 'An old giant. Both arms around the stalk. SHAKING.', 'LF', [GIANT_LF + ('hug', 'open'), ('hero', (4, 0, -52), 0, 1, 'stand', 'wide')],
  aim((0, 40, 0), 280, 205, 2, 56), 'WS', move='push out', rows='37',
  note='THE REVEAL: the giant waist-deep in the top cloud, arms clearly round the stalk (seen front-side), the hero tiny in front. Never from behind.')
shot(35, "He wasn't THROWING kids down.", 'LF', [GIANT_LF + ('hug', 'calm')],
  aim((0, 85, 50), 115, 200, 4, 36), 'CU', rows='38', note='KEY CU 4 = THE ONE FACE REVEAL: tired, patient eyes, the grey beard.')
shot(36, 'He was HOLDING us up. And every climber made it HEAVIER.', 'LF', [GIANT_LF + ('hug', 'calm')],
  aim((0, 40, 20), 120, 228, 0, 42), 'INSERT', rows='39+40', note='His fingers trembling round the bark.', cuts='on "HEAVIER": TOP-DOWN down the bent stalk, crowds packed on every tier')
shot(37, 'So I did what root kids do best. I LISTENED. Then I YELLED.', 'LF', [('hero', (0, 0, -36.5), 20, 1, 'reach', 'closed')],
  aim((0, 4.6, -36.5), 4.0, 330, 4, 36), 'CU', rows='41', note='KEY CU 5: palm on the stalk, eyes closed ... then open, mouth open on "YELLED".')
shot(38, 'Everybody, DOWN! A root kid at the top? They BELIEVED me.', 'LF',
  [('hero', (0, 0, -150), 180, 1, 'armsUp', 'yell'), ('goldkid', (-10, -216, -190), 0, 1, 'stand', 'wide')],
  C((2, 6.5, -146), (-6, -216, -260), 64), 'OTS', rows='42+43', note='Over his shoulder at the Last Floor edge, down to the Gold crowd far below, faces turning UP.',
  cuts='on "BELIEVED": the Gold kid looks up at him, nods, starts down')
shot(39, 'The whole town climbed DOWN. Everyone but CREST.', 'RT',
  [('hero', HK, 250, 1, 'stand', 'open')] + [('town', on(y, a, 1.2), 180, 1, 'climb', 'open') for y, a in ((40, 120), (90, 135), (150, 112), (230, 128))],
  P(polar(326, 128, 1.2), 303, 28, 64), 'WS', rows='44', note='THE LADDER WIDE reversed (R1a framing, no dutch): the town streaming DOWN the stalk.',
  cuts='on "CREST": Crest alone on his balcony at Gold (MS)')
shot(40, 'I held out my HAND. You can be first on the way down. He TOOK it.', 'TI-gold',
  [('hero', (-4, 0, -150), 90, 1, 'reach', 'smile'), ('crest', (4, 0, -150), 270, 1, 'stand', 'sad')],
  aim((1.5, 4.6, -150), 9.5, 230, -3, 40), 'OTS', rows='45+46',
  note='Standoff line z -150, cameras SOUTH: hero screen-LEFT facing east (over his shoulder), Crest screen-RIGHT facing west.', cuts='insert on "TOOK": the two hands clasping')
# ---- S8 PAYOFF (rows 47–50)
shot(41, 'The stalk STRAIGHTENED.', 'SK', [],
  aim((0, 650, 0), 720, 60, 4, 56), 'WS', move='push out', rows='47', note='From the sunlit side: the stalk straightening, the tiers levelling, people cheering on the decks.')
shot(42, 'The giant let go with one hand. And WAVED.', 'LF', [GIANT_LF + ('wave', 'smile')],
  aim((0, 82, 55), 110, 160, -4, 40), 'CU', rows='48', note='KEY CU 6: the giant\'s face, a small smile; one huge hand lifts and waves slowly.')
shot(43, 'Now every kid starts at the ROOTS.', 'RT',
  [('new13', (3, 0, -167.5), 20, 1, 'reach', 'happy'), ('hero', (-3, 0, -171), 30, 1, 'stand', 'smile'), ('town', (7, 0, -173), 340, 0.9, 'stand', 'smile')],
  aim((0, 4.2, -169), 12, 255, -2, 42), 'MS', rows='49', note='The new 13-year-old with her palm on the bark at the roots, the hero beside her, other kids around.')
shot(44, "Someone has to listen to what's HOLDING us up.", 'RT', [('hero', HK, 250, 1, 'stand', 'smile')],
  P(HKCAM, 302, 34, 60), 'WS', move='rise', rows='50',
  note='BOOKEND = frame 0, no dutch: the camera rises up the straight stalk to the giant\'s calm silhouette holding it (giant from the LF page); the hero in the foreground.')
