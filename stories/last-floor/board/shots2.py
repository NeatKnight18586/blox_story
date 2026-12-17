# THE LAST FLOOR — board v2 setups (exec'd by layout2.py). Drawn on world.json. 45 setups, beats = extra cuts on spoken words.
# cast: (who, pos, yaw, scale, pose, face); yaw 0 = facing +z (three Ry), 180 = facing -z.  Deck tops (scene-local y): mist 1.6, rain 1.2, white 1.0, gold 1.3, LF cloud 0.
# Gneef lens (CAMERA.md): story shots vfov 66-76, camera 4-8 studs from the person, 1.5-3 studs high, looking slightly up; a dense place behind.
# 180° lines: RT square = hero screen-left of anyone he faces; Gold standoff (41) hero screen-left; LF: the camera stays SOUTH of the giant (z < 0).
G = lambda t, d, az, el=6, fov=70, roll=0, dy=0.0: aim(t, d, az, el, fov, roll, dy)
T = lambda who, pos, yaw, pose='stand', face='open', sc=1: (who, pos, yaw, sc, pose, face)
B = lambda word, do, **k: dict(word=word, do=do, **k)
GOLD, MIST, RAIN, WHITE = 1.3, 1.6, 1.2, 1.0
HERO = (0, 0, -200)                                        # hero's square mark (mud, between the stalk foot and the photo wall); bark at az 180 is z -131
FL = (90, 17.2, -158)                                      # the first leaf (world.json RT leaf (98, 13, -163), top y 17.2)

# ---------- HOOK (approved R1a / R2b / R3b: COPY from hook-shots.json) ----------
shot(1, '1', 'In this town, how high you climb is who you are.', 'RT', [T('hero', (245.75, 0, -172.07), 250, 'stand', 'wide')],
     C((249.31, 1.1, -189.24), (170.19, 41.77, -143.56), 60, -8), 'WS', beats=[B('climb', 'punch 15 %', punch=0.15)], note='COPY R1a (approved hook).')
shot(2, '2', "I've never made it past the first leaf.", 'SK', [T('hero', (243.2, 7.2, -140.4), 215, 'cling', 'scared')],
     C((245.95, 12.13, -147.97), (243.2, 11.0, -140.4), 38, -8), 'CU', note='COPY R2b (approved hook). KEY CU 1.')
shot(3, '3', 'Our beanstalk goes up through five clouds.', 'SK', [], C((196.96, 980, 34.73), (85.0, 900, 147.22), 62), 'WS',
     beats=[B('clouds', 'punch 15 %', punch=0.15)], note='COPY R3b (approved hook).', key=[])

# ---------- THE TOWN RULE ----------
NEW13 = (2, 0, -146)
shot(4, '4+5', "On your thirteenth birthday, you climb it. Once. In front of everyone. Wherever you stop, that's you. For life.", 'RT',
     [T('new13', NEW13, 'cam', 'stand', 'scared'), T('town', (-9, 0, -168), 20, 'wave', 'smile'), T('town', (13, 0, -170), 340, 'stand', 'smile'),
      T('town', (-12, 0, -176), 20, 'armsUp', 'smile'), T('town', (15, 0, -179), 340, 'stand', 'smile')],
     C((3, 3.0, -178), (2, 9, -140), 72), 'WS', 'push in',
     beats=[B('once', 'punch 15 %', punch=0.15), B('front', 'punch 25 %', punch=0.25), B('everyone', 'punch 35 % on the kid + balloons', punch=0.35),
            B('wherever', 'LOW up the stalk from the square: the five clouds stacked above (rank = height)', camera=C((2, 2.2, -176), (0, 90, -128), 74), key=[]),
            B('life', 'punch 20 %', punch=0.2, key=[])],
     props=[{'kind': 'balloons', 'pos': [3.4, 0, -146]}],
     note='ESTABLISH the square: low behind the crowd, the birthday kid (balloons) at the stalk foot, the stalk rising out of frame. Crowd backs in front, town behind.')
shot(5, '6', 'Mist kids live in shacks on the leaves.', 'TI-mist',
     [T('town', (-40, MIST, -156), 'cam+20', 'stand', 'sad'), T('town', (-46, MIST, -160), 'cam-15', 'stand', 'open')],
     C((-39.5, 2.6, -162), (-42, 5.5, -148), 72), 'WS', 'tilt up', beats=[B('leaves', 'punch 15 %', punch=0.15)], key=['town'],
     note='MIST ESTABLISH: two mist kids in front, both shacks up on their leaves behind them, grey mist, the stalk. clear 40.')
shot(6, '7', 'Rain kids have wet socks forever.', 'TI-rain',
     [T('town', (-6, RAIN, -142), 'cam', 'stand', 'sad')],
     C((-8, 2.2, -148.5), (-4, 5, -128), 70), 'MWS', 'push in',
     beats=[B('socks', 'punch 20 %', punch=0.2)], key=['town'],
     note='Gneef lens: a rain kid full figure, a rain house + the rain crowd packed behind, grey light. Rain + puddles (stand-in: wet grade).')
shot(7, '8', 'White cloud gets real houses.', 'TI-white',
     [T('town', (2, WHITE, -110), 'cam', 'stand', 'smile')],
     C((3, 2.6, -115.5), (1, 5.5, -100), 70), 'WS', 'push in', key=['town'],
     note='WHITE ESTABLISH: low on the white deck, the ring of real houses round the stalk, a white kid in front smiling.')
shot(8, '9', 'Gold cloud gets the sun.', 'TI-gold',
     [T('goldkid', (4, GOLD, -178), 'cam+15', 'stand', 'smile'), T('town', (-6, GOLD, -172), 'cam-20', 'stand', 'smile')],
     C((6, 3.4, -198), (0, 26, -120), 72), 'WS', 'tilt up', beats=[B('sun', 'punch 15 %', punch=0.15)],
     note='GOLD ESTABLISH: the gold kid in front at the rope line, the crowd, the golden castle, warm sun. Low = this is the top of the town.')
shot(9, '10+11', "Root kids get the mud. That's me.", 'RT',
     [T('hero', HERO, 'cam', 'stand', 'open'), T('town', (-9, 0, -212), 160, 'stand', 'open'), T('town', (8, 0, -214), 200, 'stand', 'open')],
     G((0, 2.6, -200), 8, 10, 22, 72, 0, -1.0), 'WS', 'push in',
     beats=[B('me', 'KEY CU 2: the hero looks up, a small smile (eye level)', camera=G((0, 4.6, -200), 3.9, 10, 2, 62, 0, 0), cast={'hero': {'face': 'smile', 'pose': 'wave'}})],
     note='HIGH angle on the mud (a root kid, looked down on), stalk roots + mud behind him; then the CU on ME.')

# ---------- THE FIRST LEAF ----------
shot(10, '12', 'On my birthday, I climbed one leaf. Then I looked down.', 'RT',
     [T('hero', FL, 'cam+20', 'stand', 'smile')],
     G((FL[0], FL[1] + 2.4, FL[2]), 7.5, 205, 14, 72, 0, -0.6), 'MWS', 'push in',
     beats=[B('down', 'HIGH ANGLE over his shoulder straight down to the square (vertigo)', camera=G((FL[0], FL[1] + 2, FL[2]), 7, 205, 48, 74, 8, -4), cast={'hero': {'face': 'scared'}})],
     note='Younger birthday: he crouches on the first leaf, proud; the town + square below behind him. DOWN = the drop.')
shot(11, '13', 'My mom had to come get me. With a ladder.', 'RT',
     [T('hero', FL, 200, 'crouch', 'scared'), T('mom', (84, 9, -156), 60, 'reach', 'worried'),
      T('town', (70, 0, -176), 60, 'point', 'smile'), T('town', (74, 0, -181), 40, 'stand', 'smile')],
     G((84, 9, -158), 22, 235, -6, 72, 0, 2), 'WS', 'push in', props=[{'kind': 'ladder', 'pos': [84, 0, -156], 'yaw': 60}],
     beats=[B('ladder', 'punch 20 %', punch=0.2)],
     note='LOW angle from the square: mom up the ladder to the leaf, kids pointing and laughing in front.')

# ---------- WHAT ROOT KIDS NOTICE ----------
shot(12, '14', 'But down here, you notice things.', 'RT',
     [T('hero', (0, 0, -140), 'cam+30', 'crouch', 'determined'), T('town', (14, 0, -150), 160, 'stand', 'open'), T('town', (18, 0, -156), 170, 'stand', 'open')],
     G((0, 2.0, -140), 7, 255, 4, 72, 0, 0), 'MWS', 'push in', beats=[B('notice', 'punch 20 %', punch=0.2)],
     note='He crouches at the stalk foot, eyes sharp; kids walk past behind him to the square (backs ok).')
shot(13, '15', 'The stalk hums when you touch it.', 'RT',
     [T('hero', (0, 0, -136), 25, 'reach', 'closed')],
     G((0.6, 4.2, -134.5), 3.4, 55, 2, 72, 0, 0), 'INSERT', 'push in', beats=[B('hums', 'punch 15 %', punch=0.15)],
     note='INSERT: his palm flat on the bark, eyes closed, listening; the roots and mud below.')
shot(14, '16', 'The puddles shake every time someone climbs.', 'RT',
     [T('town', bark('RT', 6, 185), 5, 'climb', 'open'), T('town', bark('RT', 14, 176), 355, 'climb', 'open'), T('hero', (6, 0, -160), 200, 'crouch', 'open')],
     G((3, 6, -140), 24, 185, -10, 72, 0, 4), 'WS', 'push in', key=['hero'],
     note='LOW at the mud (puddle stand-in): climbers on the bark above, the hero crouched by the puddle watching it ripple.')
shot(15, '17', 'And in every birthday photo on the town wall, the stalk leans a little more.', 'RT',
     [T('hero', (12, 0, -238), 0, 'stand', 'determined')],
     G((12, 3.4, -237), 6.5, 205, 6, 70, 0, 0.6), 'OTS', 'push in',
     beats=[B('leans', 'push 30 % into the photo frames', punch=0.3)],
     note='Over his shoulder at the photo wall (5 frames, no text), the market behind; LEANS = the punch into the frames.')

# ---------- THE GOLD RULE + THE GIANT ----------
shot(16, '18', 'Nobody climbs past Gold.', 'TI-gold',
     [T('goldkid', (-4, GOLD, -176), 180, 'stand', 'smug'), T('town', (4, GOLD, -177), 180, 'stand', 'open')],
     G((0, 6, -176), 14, 175, -12, 72, 0, 8), 'WS', 'push in',
     note='LOW at the rope line: Gold kids at the rim, the drop below them, the Last Floor cloud above.')
shot(17, '19', 'Above Gold is the Last Floor. And above that, the giant.', 'TI-gold',
     [T('goldkid', (-4, GOLD, -176), 'cam+25', 'stand', 'scared')],
     G((-4, 4.2, -176), 5.5, 190, -16, 72, 0, 2), 'MCU', 'tilt up',
     beats=[B('giant', 'TILT up past her to the cloud: the stalk vanishes into it', camera=G((-4, 40, -150), 60, 190, -40, 74, 0, 80))],
     note='LOW angle on the gold kid looking up (fear); GIANT = the tilt into the cloud.')
shot(18, '20', 'Climb too high, and a hand the size of a barn reaches out of the clouds.', 'LF',
     [],
     G((0, 12, -30), 70, 200, -14, 70, 0, 6), 'WS', 'push in', giant='hug', key=['giant'],
     beats=[B('barn', 'punch 20 % on the hand', punch=0.2)],
     note='The giant\'s barn-sized hand comes round the stalk out of the cloud (no climber: the stand-in could not reach the bark). Camera low, south side.')
shot(19, '21+22', 'It plucks you off and sets you down in the hay. With me. They call it getting thrown down. Nothing is worse.', 'RT',
     [T('town', (30, 2, -219), 180, 'crouch', 'scared'), T('hero', (24, 0, -222), 150, 'stand', 'smile'),
      T('town', (20, 0, -226), 60, 'point', 'smile'), T('town', (35, 0, -227), 300, 'point', 'smile')],
     G((27, 3, -221), 9, 200, 6, 72, 0, 0), 'WS', 'push in',
     beats=[B('me', 'the hero waves, sheepish', cast={'hero': {'pose': 'wave', 'face': 'smile'}}),
            B('down', 'punch 20 % on the pointing kids', punch=0.2), B('worse', 'the hero\'s face drops', cast={'hero': {'face': 'sad'}})],
     note='The thrown-down kid in the hay, the hero beside him (two root kids), kids pointing; the market behind.')

# ---------- CREST ----------
CREST = (6, GOLD, -166)
shot(20, '23', "Then there's Crest.", 'TI-gold',
     [T('crest', CREST, 'cam+20', 'stand', 'smug'), T('town', (-2, GOLD, -174), 40, 'stand', 'smile'), T('town', (14, GOLD, -175), 320, 'stand', 'smile')],
     G((6, 4.4, -166), 7, 190, -6, 70, 0, 0.6), 'MS', 'push in', beats=[B('crest', 'punch 15 %', punch=0.15)], key=['crest'],
     note='LOW angle (power): Crest, arms crossed, the golden castle behind him, fans at the frame edges.')
shot(21, '24', 'Crest reached Gold. Highest climb in a hundred years.', 'TI-gold',
     [T('crest', (20, GOLD, -182), 'cam+20', 'armsUp', 'smile'), T('town', (12, GOLD, -170), 180, 'armsUp', 'smile'), T('town', (28, GOLD, -170), 190, 'armsUp', 'smile')],
     G((20, 4.6, -182), 8, 170, 2, 70, 0, 0), 'MWS', 'push in', beats=[B('hundred', 'punch 15 %', punch=0.15)], key=['crest'],
     note='Crest at the rim, arms up, the cheering crowd and the castle behind (camera just over the drop).')
shot(22, '25', 'He built a palace up there. Then a pool.', 'TI-gold',
     [T('town', (0, GOLD, -170), 0, 'stand', 'open')],
     G((20, 22, -100), 115, 170, 4, 66, 0, 2), 'WS', 'push in', key=[],
     beats=[B('pool', 'the roof tub, floaties, towel (high, close)', camera=C((60, 47, -128), (66, 39, -106), 66))],
     note='The whole golden castle from the rope line, then the roof tub.')
shot(23, '26', 'Next, he says, the Last Floor. Then the sky.', 'TI-gold',
     [T('crest', CREST, 'cam-20', 'point', 'smug')],
     G((6, 4.6, -166), 6.5, 200, -6, 70, 0, 1.0), 'MS', 'push in', beats=[B('sky', 'punch 20 %', punch=0.2)], key=['crest'],
     note='LOW: Crest points up past the camera, the castle and the Last Floor cloud above.')

# ---------- THE GIANT'S SON? ----------
shot(24, '27', "Kids say the giant always looks at me. Maybe I'm its son.", 'RT',
     [T('hero', (-8, 0, -232), 'cam+60', 'stand', 'worried'), T('town', (-15, 0, -232), 90, 'point', 'smile'), T('town', (-17, 0, -228), 110, 'stand', 'smile')],
     G((-10, 3, -231), 9, 190, 4, 70, 0, 0), 'MWS', 'push in', beats=[B('son', 'punch 15 %; the kids laugh', punch=0.15)], key=['hero'],
     note='At the market stalls: two kids tease him (hero screen-left), stalls + crowd behind.')
shot(25, '28', "I'm not. My dad sells turnips.", 'RT',
     [T('dad', (-5, 0, -260), 'cam', 'openHand', 'smile'), T('hero', (1, 0, -262), 'cam+40', 'stand', 'smile')],
     C((2, 2.8, -272), (-6, 4.2, -254), 70), 'MWS', 'push in', beats=[B('turnips', 'punch 20 % on the cart', punch=0.2)],
     note='Dad at his turnip cart, offering one; the hero beside him; the stalk huge behind them.')

# ---------- CREST'S BIG DAY ----------
CL = [T('town', bark('RT', y, a), 0, 'climb', 'smile') for y, a in ((10, 175), (18, 186), (26, 170), (34, 192), (44, 180), (56, 174))]
shot(26, '29', "On Crest's big day, everyone climbed up to watch.", 'RT', CL,
     C((-3, 2.2, -176), (0, 44, -128), 74), 'WS', 'tilt up', key=[],
     beats=[B('everyone', 'punch 15 %', punch=0.15)],
     note='LOW from the empty square: the whole town climbing the bark above, up into the mist.')
shot(27, '30', 'I stayed at the roots. And the roots were groaning.', 'RT',
     [T('hero', HERO, 'cam+35', 'stand', 'worried')], G((0, 3, -200), 9, 60, 4, 70, 0, 1), 'WS', 'push out', props=['empty'],
     beats=[B('groaning', 'DUTCH low on the roots, him small behind', camera=C((6, 1.2, -146), (0, 4, -200), 74, 12), cast={'hero': {'face': 'scared'}})],
     note='Alone in the empty square, looking at the stalk; GROANING = low dutch on the roots.')
shot(28, '31', "The stalk bent. The clouds tilted. Crest's pool slid off.", 'TI-gold',
     [T('crest', (14, GOLD, -170), 'cam+40', 'stand', 'wide'), T('town', (2, GOLD, -174), 0, 'armsUp', 'scared')],
     C((44, 8, -180), (60, 34, -112), 66, 10), 'WS', 'push in', state={'tubSlide': [0, 1]},
     beats=[B('tilted', 'roll 18°, punch 15 %', punch=0.15), B('off', 'the tub tips off the roof edge', camera=C((76, 30, -140), (66, 38, -110), 70, 12))],
     note='DUTCH: the castle tilts, the roof tub slides (state tubSlide 0 -> 1), Crest stares.')
shot(29, '32', 'Everybody panicked and climbed higher.', 'TI-gold',
     [T('town', bark('TI-gold', y, a), 0, 'climb', 'scared') for y, a in ((6, 176), (11, 186), (16, 170), (22, 190))] +
     [T('town', (-8, GOLD, -150), 0, 'armsUp', 'scared'), T('town', (6, GOLD, -152), 350, 'armsUp', 'scared')],
     C((2, 2.6, -168), bark('TI-gold', 22, 180, 0), 74), 'WS', 'tilt up', key=[],
     note='Gold panics: kids run for the bark and climb HIGHER, past the castle corner; low from the Gold deck.')
shot(30, '33', 'So for the first time in my life, I climbed.', 'RT',
     [T('hero', bark('RT', 0, 180, 2.0), 'cam+35', 'reach', 'determined')],
     G(add(bark('RT', 0, 180, 2.0), (0, 4.4, 0)), 4.4, 250, 2, 62, 0, 0), 'CU', 'push in',
     beats=[B('climbed', 'LOW from the roots: he starts up the bark, the whole stalk above', camera=G(add(bark('RT', 0, 180, 2.0), (0, 4, 0)), 9, 195, -22, 74, 0, 5), cast={'hero': {'pose': 'climb'}})],
     note='KEY CU 3: his face set at the foot of the stalk; CLIMBED = the low angle up the stalk as he starts.')
shot(31, '34', "Past Mist. Past Rain. I didn't look down once.", 'SK',
     [T('hero', bark('SK', 250, 182), 0, 'climb', 'determined')],
     G(add(bark('SK', 250, 182), (0, 2.5, 0)), 11, 120, -10, 74, 0, 6), 'WS', 'tilt up',
     beats=[B('rain', 'punch 20 %', punch=0.2)],
     note='He climbs past the Mist deck rim (shack legs, mist kids looking up) — the deck edge + the drop in frame.')
shot(32, '35', 'Okay, twice.', 'RT',
     [T('hero', bark('RT', 22, 182), 0, 'climb', 'scared')],
     C(add(bark('RT', 22, 192, 5.0), (0, 8, 0)), bark('RT', 0, 180, 60), 76, 6), 'TOP', 'push in',
     note='HIGH ANGLE over him, low on the stalk (below the leaves): the drop to the square under his feet (vertigo).')

# ---------- THE LAST FLOOR ----------
HL = (-4, 0, -44)
shot(33, '36', 'At the Last Floor, I finally saw him.', 'LF',
     [T('hero', HL, 0, 'stand', 'wide')],
     C((-7, 2.6, -52), (0, 70, 16), 72), 'OTS', 'push in', giant='hug', key=['hero', 'giant'],
     note='Over his shoulder, LOW: he steps onto the Last Floor; the giant\'s face looms above the stalk.')
shot(34, '37', 'An old giant. Both arms around the stalk. Shaking.', 'LF',
     [T('hero', HL, 0, 'stand', 'scared')],
     G((0, 45, 0), 150, 192, 6, 68, 0, 0), 'WS', 'push in', giant='hug', key=['giant'],
     beats=[B('shaking', 'punch 15 %, roll 4° (shake)', punch=0.15)],
     note='The whole giant hugging the stalk, the hero tiny at his feet: scale.')
shot(35, '38', "He wasn't throwing kids down.", 'LF', [],
     C((-12, 80, -110), (0, 80, 16), 54), 'CU', 'push in', giant='hug', key=['giant'],
     note='KEY CU 4: the giant\'s face at HIS eye level (honesty): tired, gentle, not a monster.')
shot(36, '39+40', 'He was holding us up. And every climber made it heavier.', 'LF', [],
     C((-16, 14, -62), (0, 20, -20), 70), 'INSERT', 'push in', giant='hug', key=[],
     beats=[B('heavier', 'punch 25 % on the hands', punch=0.25)],
     note='INSERT: his huge hands locked round the stalk, the bark creaking.')
shot(37, '41', 'So I did what root kids do best. I listened. Then I yelled.', 'LF',
     [T('hero', (-6, 0, -36), 'cam+60', 'reach', 'closed')],
     G((-6, 4.6, -36), 4.2, 110, 2, 62, 0, 0), 'CU', 'push in',
     beats=[B('yelled', 'LOW angle (he is the leader now): he turns and yells down, the giant behind', camera=G((-6, 3, -36), 7, 175, -24, 74, 0, 3), cast={'hero': {'pose': 'armsUp', 'face': 'yell', 'yaw': 175}})],
     note='KEY CU 5: hand on the bark, eyes closed, listening; YELLED = the low angle.')
shot(38, '42+43', 'Everybody, down! A root kid at the top? They believed me.', 'TI-gold',
     [T('goldkid', (-4, GOLD, -172), 'cam+25', 'stand', 'wide'), T('town', (4, GOLD, -184), 10, 'stand', 'wide'), T('town', (-12, GOLD, -186), 350, 'stand', 'wide')],
     G((-4, 4.4, -172), 6, 330, -16, 72, 0, 1), 'MS', 'push in',
     beats=[B('believed', 'the gold kid smiles and nods; the crowd turns to go down', punch=0.2, cast={'goldkid': {'face': 'smile'}})],
     note='The Gold crowd looks UP at the voice (low angle), the gold kid in front; BELIEVED = her smile.')
shot(39, '44a', 'The whole town climbed down.', 'RT',
     [T('town', bark('RT', y, a), 0, 'climb', 'smile') for y, a in ((10, 175), (18, 186), (26, 170), (34, 192), (44, 180))],
     C((2, 2.2, -176), (0, 46, -128), 74), 'WS', 'tilt up', key=[],
     note='From the square: the whole town coming DOWN the bark, the bent stalk easing.')
shot(40, '44b', 'Everyone but Crest.', 'TI-gold',
     [T('crest', (6, GOLD, -168), 180, 'stand', 'sad')], G((6, 6, -168), 30, 185, 12, 68, 0, 0), 'WS', 'push out', props=['empty'], key=['crest'],
     note='Crest alone on the empty Gold deck, the castle behind, small in frame (high angle: the bully is small now).')
shot(41, '45+46', 'I held out my hand. You can be first on the way down. He took it.', 'TI-gold',
     [T('hero', (1.7, GOLD, -160), 285, 'reach', 'smile'), T('crest', (-1.7, GOLD, -160), 75, 'stand', 'sad')],
     C((1, 4.2, -171), (0, 4.4, -158), 62), 'OTS', 'push in', props=['empty'],
     beats=[B('first', 'reverse over the hero\'s shoulder onto Crest', camera=C((5.6, 4.6, -164.5), (-3, 4.4, -159), 62), key=['crest']),
            B('took', 'back to the two-shot, punch 25 %: Crest reaches back and takes the hand', camera=C((1, 4.2, -171), (0, 4.4, -158), 62), punch=0.25, cast={'crest': {'pose': 'reach', 'face': 'smile'}})],
     note='The standoff on the empty Gold deck: hero screen-left, the castle behind Crest. FIRST = reverse; TOOK = the hands.')

# ---------- THE ENDING ----------
shot(42, '47', 'The stalk straightened.', 'SK', [],
     C((0, 30, -900), (0, 600, 0), 70), 'WS', 'tilt up', key=[],
     note='The whole stalk from far out over the town, standing straight up through all five clouds.')
shot(43, '48', 'The giant let go with one hand. And waved.', 'LF',
     [T('hero', (-8, 0, -40), 20, 'wave', 'smile')],
     C((-12, 2.6, -48), (20, 80, 20), 72), 'OTS', 'push in', giant='wave', key=['hero', 'giant'],
     beats=[B('waved', 'KEY CU 6: the giant\'s smile (v2 giant smile)', camera=C((-8, 88, -90), (0, 98, 40), 52))],
     note='Over the hero\'s shoulder LOW: the giant lets go with one hand and waves; the hero waves back.')
shot(44, '49', 'Now every kid starts at the roots.', 'RT',
     [T('hero', (0, 0, -146), 'cam', 'stand', 'smile'), T('new13', (-6, 0, -149), 'cam+40', 'stand', 'smile'), T('town', (6, 0, -150), 330, 'stand', 'smile'),
      T('town', (-11, 0, -156), 30, 'stand', 'smile'), T('town', (11, 0, -157), 330, 'stand', 'smile')],
     G((0, 3, -150), 16, 185, 14, 70, 0, 0), 'MWS', 'push in', beats=[B('roots', 'punch 15 %', punch=0.15)], key=['hero', 'new13'],
     note='The kids gathered at the stalk foot round the hero, hands on the bark; the square behind.')
shot(45, '50', "Someone has to listen to what's holding us up.", 'RT', [T('hero', (245.75, 0, -172.07), 250, 'stand', 'smile')],
     C((249.31, 1.1, -189.24), (179.0, 57.02, -145.31), 60), 'WS', 'rise', note='BOOKEND of R1a: the rise up the straight stalk into the clouds (the giant\'s wave is already 43).')
