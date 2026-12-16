# YOU WIN AGAIN — storyboard v3 (owner 2026-12-16): drawn on the REAL sets (geometry exported from parts/locations/*.js by
# export_sets.mjs -> sets.json) with the REAL marks, and WIDER framing (owner: "too close"): full shots by default,
# medium shots for dialogue, close shots only on the few key beats. No manga effects. No sound effects (voice only).
# Usage: node export_sets.mjs (once) ; python3 board3.py [shot numbers for a test strip]
import json, math, os, sys
import layout as L          # the projection / drawing core (layout.py)
from layout import box, r6, aim, add

HERE = os.path.dirname(os.path.abspath(__file__))
SJ = json.load(open(os.path.join(HERE, 'sets.json')))
MATCOL = {'stone': (0.91, 0.86, 0.75), 'terrain': (0.70, 0.68, 0.50), 'ring': (0.85, 0.82, 0.74), 'wood': (0.55, 0.38, 0.24), 'marble': (0.96, 0.95, 0.91),
          'wall': (0.86, 0.73, 0.55), 'floor': (0.62, 0.48, 0.36), 'ground': (0.80, 0.74, 0.62), '': (0.82, 0.76, 0.66)}
def kit(name, near=None, r=90, drop=None):
    Q = []
    for t in SJ['sets'][name]:
        if drop and all(drop(p) for p in t['tri']): continue
        if near is not None and all((p[0] - near[0]) ** 2 + (p[2] - near[2]) ** 2 > r * r for p in t['tri']): continue
        Q.append(([tuple(p) for p in t['tri']], MATCOL.get(t.get('mat', ''), MATCOL['']), 'kit'))
    return Q
CROWD = [c for c in SJ['marks']['crowd']]
def crowd(skip=(), cam=None):
    Q = []; cols = [(0.70, 0.66, 0.60), (0.55, 0.62, 0.70), (0.76, 0.68, 0.55), (0.62, 0.70, 0.60), (0.80, 0.78, 0.72)]
    for i, c in enumerate(CROWD):
        x, y, z = c['pos']; yaw = math.degrees(c['yaw'])
        if any((x - s[0]) ** 2 + (z - s[2]) ** 2 < 2.0 for s in skip): continue
        if cam and (x - cam[0]) ** 2 + (z - cam[2]) ** 2 < 6.0 and y + 3.6 > cam[1] - 0.8: continue
        Q += box((0, 1.0, 0), (1.8, 2.0, 1.0), cols[i % 5], yaw, (x, y, z)); Q += box((0, 2.6, 0), (1.2, 1.2, 1.2), (0.88, 0.76, 0.62), yaw, (x, y, z))
        Q += box((0, 3.3, -0.05), (1.3, 0.3, 1.3), [(0.3, 0.22, 0.15), (0.12, 0.1, 0.1), (0.7, 0.55, 0.3)][i % 3], yaw, (x, y, z))
    return Q
def seat(row, deg):   # a seat on the real cavea (rows() of theatre.js): r = inner + tread/2, y = row top
    r = 16 + 2.4 * row + 1.2; y = 1.0 + 1.2 * row; a = math.radians(deg); return (round(r * math.sin(a), 2), y, round(r * math.cos(a), 2))
HERO_SEAT, MOM_SEAT, MAE_SEAT, MAEKID_SEAT, PARENT_SEAT = seat(5, 12), seat(5, 16.5), seat(5, -6), seat(3, -8), seat(5, -15)
KIDBACK = (PARENT_SEAT[0] + 0.4, PARENT_SEAT[1], PARENT_SEAT[2] - 1.0)
SKIP = [HERO_SEAT, MOM_SEAT, MAE_SEAT, MAEKID_SEAT, PARENT_SEAT, KIDBACK]
# ---- real-stage blocking (stage top y = 3; the audience is +z; cameras stay on the audience side of the stare line => challenger screen-LEFT, Medusa screen-RIGHT)
MED = ('medusa', (3, 3, -19.5), 300, 4.0)          # Medusa 4x, upstage-right, facing the challenger, CHEATED OUT 30° to the audience (stage blocking)
KID = ('hero', (-7, 3, -16.5), 60, 0.7)            # the challenger mark (downstage-left), facing Medusa, cheated out 30°
ZEUS_TH = ('zeus', (-13, 3, -21.5), 60, 1.0)
MAE_M = ('mae', (-7, 3, -16.5), 60, 0.92)
HERO_M = ('hero', (-5, 3, -16.5), 65, 1.0)
MFACE = (3, 21.4, -19.5)
TH_LINE = ((-30, -9.6), (30, -27.6))   # through the challenger mark and Medusa
HO_LINE = ((-8, -0.9), (8, -0.9))
SLOT6 = SJ['marks']['theatreStatues'][5]['pos']

HOUSE_CUT = lambda p: p[2] > 4.4 or p[1] > 7.6   # three-wall set: the front (camera-side) wall and the ceiling are hidden, as in the engine
L.PANELS.clear()
def shot(n, vo, scene, cast, cam, size, move='push in', note='', cuts='', extra=(), roll=0, night=False, fx=''):
    line = TH_LINE if scene.startswith('TH') else (HO_LINE if scene.startswith('HO') else None)
    L.PANELS.append(dict(n=n, vo=vo, scene=scene, cast=cast, cam=dict(pos=cam[0], look=cam[1], fov=cam[2]), move=move, fov2=None, note=note,
                         extra=list(extra), cuts=cuts, roll=cam[3] if len(cam) > 3 else roll, night=night, fx=fx, size=size, line=line))
def statues():
    Q = []
    for k, s in enumerate(SJ['marks']['theatreStatues']):
        Q += r6('statue', tuple(s['pos']), 0, 0.55, ['stand', 'handUp', 'cross', 'stand', 'sit'][k % 5], 'closed')
        if k == 5: Q += box((0, 4.6 * 0.55 + 0.45, 0), (0.8, 0.3, 0.8), (0.94, 0.94, 0.92), 0, tuple(s['pos']))   # the beanie, in marble
    return Q
L.SCENE = {
  'TH': lambda p: kit('theatre', (0, 0, 0), 75) + crowd(SKIP, p['cam']['pos']) + statues(),
  'TH-past': lambda p: kit('theatre', (0, 0, 0), 75) + crowd(SKIP, p['cam']['pos']) + statues(),
  'AG': lambda p: kit('agora'), 'HO': lambda p: kit('house', drop=HOUSE_CUT), 'HO-night': lambda p: kit('house', drop=HOUSE_CUT)}
L.EXTRA.update({
  'jarZeus': lambda: L.jar(0.3, 3.2, 1.2, 0.5), 'jarStage': lambda: L.jar(-11.2, 3, -21, 0.6),
  'chariot': lambda: box((0, 1.6, 0), (3.6, 1.6, 2.6), L.WOOD, 0, (15.5, 0, 2.0)) + box((0, 1.2, -1.4), (2.6, 2.4, 0.3), L.DARK, 0, (15.5, 0, 2.0)) + box((0, 1.2, 1.4), (2.6, 2.4, 0.3), L.DARK, 0, (15.5, 0, 2.0)) + box((-4.4, 2.2, 0), (4, 3, 1.6), (0.55, 0.40, 0.30), 0, (15.5, 0, 2.0)), 'petBench': lambda: L.pet(-17.2, 0, -3.4, 0, 0.7), 'petPillow': lambda: L.pet(6.0, 2.1, -3.6, 0, 0.8),
  'petHand': lambda: L.pet(HERO_SEAT[0] - 0.6, HERO_SEAT[1] + 3.6, HERO_SEAT[2] - 0.9, 180, 0.5),
  'sundial': lambda: box((-9, 0.21, -8.2), (5, 0.42, 5), (0.95, 0.94, 0.90)) + box((-9, 0.85, -8.2), (0.28, 0.9, 0.9), (0.85, 0.85, 0.82)),
})

# ===== CAMERA v2 (docs/CAMERA.md, owner 2026-12-16): the Gneef lens = wide vFOV 66–76°, camera 4–8 studs from a person, LOW (1–2.5 studs
# above the floor), full figure 60–80 % of frame height, a dense place behind. Scale ladder per scene: establish -> Gneef full figure -> close only
# on the key beats (2/30, 25, 33, 39, 42, 45 + the 27 insert). G() = Gneef full figure, CU() = close-up (face ~30 % of frame width), both by intent.
def G(feet, h, az, fill=0.7, fov=72, camh=1.8, look=0.5, roll=0):
    d = h / (fill * 2 * math.tan(math.radians(fov) / 2)); a = math.radians(az)
    return ((round(feet[0] + d * math.sin(a), 2), round(feet[1] + camh, 2), round(feet[2] + d * math.cos(a), 2)), (feet[0], round(feet[1] + h * look, 2), feet[2]), fov, roll)
def CU(head, sc, az, fov=50, dy=0.0, roll=0):
    d = 4.0 * sc / (2 * math.tan(math.radians(fov) / 2) * 9 / 16); a = math.radians(az)
    return ((round(head[0] + d * math.sin(a), 2), round(head[1] + dy, 2), round(head[2] + d * math.cos(a), 2)), head, fov, roll)
def head(m, sc, sit=False): return (m[0], m[1] + (3.6 if sit else 4.5) * sc, m[2])
KIDF, MAEF, HEROF = (-7, 3, -16.5), (-7, 3, -16.5), (-5, 3, -16.5)
# ===== 1–5 FLASHBACK BLINK DAY =====
shot(1, 'In this world, lose to MEDUSA, and the whole town forgets you.', 'TH-past', [KID + ('stand', 'scared'), MED + ('stand', 'stare'), ZEUS_TH + ('armsOut', 'smile')],
  ((-4, 9.2, 25.6), (-2, 10, -18), 70, -8), 'EST', note='FRAME 0 (hook, dutch 8°): from the tiers, crowd heads in the bottom band; the giant Medusa (right) stares down the tiny beanie kid (left); Zeus + the jar upstage-left; the whole town watching.', extra=['jarStage'], cuts='push in 10% to "forgets you"')
shot(2, 'We say they BLINKED out.', 'TH-past', [KID + ('stand', 'closed'), MED + ('stand', 'stare')], CU(head(KIDF, 0.7), 0.7, 35, roll=6), 'CU', note='Key beat: the kid\'s face 3/4 from the audience side, the skene behind; eyes close ON "blinked".')
shot(3, 'Medusa never BLINKS.', 'TH-past', [MED + ('stand', 'stare'), KID + ('stand', 'scared')], ((-5.4, 5.4, -15.4), (3, 19, -19.5), 72), 'LOW', note='From beside the kid, way up at her (low = threat): Medusa from the waist up towering over the stage, open unblinking eyes.')
shot(4, "Snakes don't have EYELIDS.", 'TH-past', [MED + ('stand', 'stare')], aim((3, 23.2, -19.5), 9, 320, 8, 50), 'INSERT', note='Insert: the snakes of her hair, lidless eyes.')
shot(5, 'Beat her, and she gives them all BACK. Nobody ever has.', 'TH-past', [('statue', tuple(SLOT6), 0, 0.55, 'stand', 'closed')], ((13.6, 4.6, -16.0), (21, 5.6, -22.5), 70), 'WIDE',
  note='The statue wing: marble kid statues receding on their plinths, the beanie statue nearest. Clue C3.', cuts='cut on "Nobody": the empty jar on its stand')
# ===== 6–13 AGORA =====
TOWN6 = [('town', (-5, 0, -2), 200, 1, 'stand', 'smile'), ('town', (-10, 0, 1.5), 140, 1, 'stand', 'smile'), ('town', (-7, 0, -4), 250, 1, 'stand', 'smile')]
shot(6, 'Friday is BLINK DAY.', 'AG', TOWN6, ((4, 2.0, 7), (-12, 6.5, -8), 72), 'EST', note='Establish the agora, low: the Blink Day banner on the stoa, townsfolk bustling, temples behind.')
shot(7, 'Zeus picks one kid from the jar. "NOBODY loses on Blink Day!"', 'AG', [('zeus', (-1, 0, 0.5), 0, 1, 'armsOut', 'smile')] + TOWN6[:1], G((-1, 0, 0.5), 5.2, 15),
  'FULL', extra=['jarZeus'], note='Gneef lens, low: Zeus head-to-toe, arms wide, jar in hand; stalls and temples behind.', cuts='punch 20% on "NOBODY loses"')
shot(8, "I'm the best STARER in town. Nobody even DARES look at me.", 'AG', [('hero', (10, 0, 3.6), 0, 1, 'cross', 'smug'), ('town', (6.2, 0, -0.5), 90, 1, 'stand', 'open'), ('town', (13.5, 0, -1.5), 270, 1, 'stand', 'open')],
  G((10, 0, 3.6), 5, 345), 'FULL', note='Hero full figure, arms crossed, smug; townsfolk pass in profile, not looking.', cuts='punch 20% on "DARES"')
shot(9, 'The Minotaur never finds the STAGE.', 'AG', [('mino', (-26, 0, 3), 270, 1.6, 'stand', 'open')], G((-26, 0, 3), 8, 290, fill=0.6), 'FULL', note='The Minotaur at the far west end, facing the wrong way; the street recedes behind him toward the theatre.')
STU = [('town', (-13.2, 1.5, -4.6), 180, 0.75, 'sit', 'open'), ('town', (-22, 1.5, -4.6), 180, 0.75, 'sit', 'open'), ('town', (-22, 1.5, -2.0), 180, 0.75, 'sit', 'open')]
HERO_STOA = ('hero', (-17.6, 1.5, -4.6), 180, 1)
shot(10, 'At roll call, the teacher skips my NAME. "EVERYONE\'S here," she says.', 'AG', [('teacher', (-17.5, 0, -6.6), 0, 1, 'stand', 'smile'), HERO_STOA + ('handUp', 'open')] + STU,
  ((-12.5, 6.5, 4.0), (-17.5, 2.6, -5.0), 70), 'WIDE', note='From the street into the stoa: the class on the benches from behind, the hero\'s hand up, the teacher facing them, smiling past him.', cuts='punch 15% on "EVERYONE\'S"')
shot(11, 'Teachers hate CHAMPIONS.', 'AG', [('hero', (-17.6, 1.5, -4.6), 10, 1, 'stand', 'deadpan')] + STU, ((-17.2, 5.4, 1.6), (-17.6, 3.8, -4.6), 66), 'MED', note='He turns round to us: the one look into the lens, deadpan, knees up; the class and the stoa behind.')
shot(12, "Even the bus won't STOP for me.", 'AG', [('hero', (17, 0, 4.6), 180, 1, 'stand', 'open')], G((17, 0, 4.6), 5, 200, fill=0.45, fov=74), 'WIDE', move='pan', extra=['chariot'],
  note='From across the street: the chariot-bus rushes through the foreground, the hero at the stop behind it.')
shot(13, "And Medusa's little snake follows me EVERYWHERE.", 'AG', [HERO_STOA + ('sit', 'open')] + STU, ((-17.6, 0.8, -1.0), (-17.2, 0.6, -3.4), 62), 'INSERT', extra=['petBench'],
  note='Insert, floor level: the pet peeks out under the bench, the hero\'s legs above. He does not see it.')
# ===== 14–22 HOUSE (three-wall set, cameras on the open +z side; hero on the bed screen-RIGHT, Mae screen-LEFT for the whole house)
HB = ('hero', (5.9, 1.8, -1.4), 270, 1); MF = ('mae', (2.6, 0, -0.4), 90, 0.92)
shot(14, 'On my PILLOW. She\'s WATCHING me.', 'HO-night', [('hero', (5.9, 1.8, -1.4), 180, 1, 'sit', 'scared')], ((4.2, 4.0, -1.6), (6.0, 2.5, -3.6), 58), 'INSERT', night=True, extra=['petPillow'],
  note='Insert from beside him: the pet coiled on HIS pillow, staring back.', cuts='on "WATCHING": high angle down on the hero sitting up in bed, scared (MED)')
shot(15, 'Only my big sister, MAE, trains me.', 'HO', [HB + ('sit', 'open'), MF + ('sit', 'smile')], ((0.8, 3.4, 4.2), (4.4, 2.4, -2.0), 74), 'EST', note='Establish the bedroom, low: Mae on the floor smiling up at him on the bed edge; mirror, candle, bed.')
shot(16, 'Every night, we stare, and Mae blinks FIRST. "You win AGAIN."', 'HO', [HB + ('sit', 'stare'), MF + ('sit', 'stare')], ((7.6, 6.6, 3.8), (2.6, 2.0, -0.6), 66), 'OTS',
  note='Over his shoulder (right foreground) onto Mae.', cuts='reverse OTS onto his face; Mae smiling on "AGAIN"')
shot(17, '"One day, I\'ll WIN," she jokes.', 'HO', [HB + ('sit', 'grin'), ('mae', (3.4, 0, -0.6), 90, 0.92, 'reach', 'smile')], ((0.6, 5.4, 3.0), (5.4, 3.8, -1.4), 62), 'OTS', note='Reverse OTS over Mae onto his face: she pokes his beanie; he grins.')
MAE18 = ('mae', (-2.4, 0, -2.6), 300, 0.92); MOM18 = ('mom', (-6.0, 0, 0.4), 90, 1)
shot(18, 'At dinner, Mom sets three plates. Mae quietly sets a FOURTH.', 'HO', [MOM18 + ('reach', 'open'), MAE18 + ('reach', 'open')], ((-4.0, 6.6, 4.3), (-4.2, 1.6, -1.0), 76), 'WIDE',
  note='The dining room from the open side: Mom sets plates without looking; Mae, behind the table, slips in a fourth. Clue C2.', cuts='insert, high angle down: Mae\'s hand and the 4th plate on "FOURTH"')
shot(19, "So why does a champion's sister always LOSE?", 'HO', [('hero', (-4, 0, -2.8), 0, 1, 'sit', 'puzzled')], ((-4.0, 4.6, 2.6), (-4, 2.4, -2.8), 70), 'MED', note='Hero at the table facing us, puzzled; the dining room behind.')
shot(20, 'Tuesday, I catch Mae at the MIRROR. Not ONE blink.', 'HO', [('mae', (1.4, 0, -1.2), 165, 0.92, 'stand', 'stare'), ('hero', (-0.8, 0, 0.2), 90, 1, 'stand', 'open')],
  ((2.4, 3.9, -4.1), (0.4, 3.1, 0.2), 76), 'MED', note='The mirror\'s point of view: Mae staring straight into it, the hero behind her in the doorway, catching her.', cuts='punch 20% on "ONE"')
shot(21, "She's been losing on PURPOSE. So I QUIT training.", 'HO', [('hero', (-0.8, 0, 0.2), 90, 1, 'stand', 'hurt')], G((-0.8, 0, 0.2), 5, 75, fill=0.8, camh=2.4, look=0.6), 'MED', move='push out', note='In the doorway his face falls; he turns away on "QUIT".')
shot(22, 'That night, nobody says "You win AGAIN."', 'HO-night', [MF + ('sit', 'sad')], G((2.6, 0, -0.4), 3.6, 300, fill=0.4, camh=1.4), 'WIDE', move='push out', night=True, note='Behind Mae, alone on the floor, facing the empty bed.')
# ===== 23–28 BLINK DAY, PRESENT =====
ZEUS23 = ('zeus', (-4.5, 3, -15.6), 0, 1)
shot(23, 'Friday, the whole town fills the THEATER. "MAE!"', 'TH', [ZEUS23 + ('armsOut', 'smile')], ((-7.0, 7.2, -20.0), (0, 9, 20), 74), 'EST',
  note='Establish from the stage, over Zeus\'s shoulder: the packed tiers, the whole town.', cuts='cut on "MAE!": Mae stands up in the tiers (FULL)')
shot(24, 'My sister walks down to Medusa. The sun creeps toward the LAST step.', 'TH', [MAE_M + ('stand', 'scared'), MED + ('stand', 'stare')], ((-6.5, 2.0, -3.5), (-2, 9.5, -18), 72, -6), 'WIDE',
  extra=['sundial'], note='Low from the orchestra, the sundial in the foreground: Mae small on the challenger mark (left), the giant (right). Frame 0 again, now her.', cuts='insert high angle down on the sundial: the shadow near the last line')
shot(25, "Mae's eyes start to WATER.", 'TH', [MAE_M + ('stand', 'scared'), MED + ('stand', 'stare')], CU(head(MAEF, 0.92), 0.92, 35), 'CU', note='Key beat: Mae\'s face, eyes wet.', cuts='reverse: Medusa low (MED)')
shot(26, 'I yell for HELP. Nobody TURNS.', 'TH', [('hero', HERO_SEAT, 180, 1, 'reach', 'yell'), ('mom', MOM_SEAT, 180, 1, 'sit', 'blank')], G(HERO_SEAT, 5, 190, fill=0.5, camh=0.8, fov=74), 'WIDE',
  note='Low from the row below: the hero on his feet shouting; the whole crowd around him seated, facing the stage. Nobody turns.')
shot(27, "I grab Mom's SLEEVE. She looks right THROUGH me.", 'TH', [('hero', HERO_SEAT, 110, 1, 'reach', 'yell'), ('mom', MOM_SEAT, 180, 1, 'sit', 'blank')], aim(add(MOM_SEAT, (-0.9, 2.6, 0)), 5.5, 180, 0, 50), 'INSERT',
  note='His hand on her sleeve; her face looking straight past him to the stage.')
shot(28, 'Mae looks UP. Only at ME.', 'TH', [MAE_M[:2] + (0, 0.92) + ('stand', 'sad')], G(MAEF, 4.6, 20, camh=1.0, look=0.55), 'FULL', note='Low on stage: Mae turns and looks up toward the tiers.', cuts='cut: the hero in the crowd, the only one looking back (FULL)')
# ===== 29–31 FLASHBACK =====
shot(29, 'Years ago, a little kid stood on this stage. He wore a red BEANIE.', 'TH-past', [KID + ('stand', 'scared'), MED + ('stand', 'stare'), ZEUS_TH + ('armsOut', 'smile')], ((-3, 11, 29.5), (-2, 10, -18), 72), 'EST',
  fx='flashback grade (desaturated)', extra=['jarStage'], note='0.7 s silence before. Frame 0, wider and grey.', cuts='punch 30% toward the kid on "BEANIE"')
shot(30, 'He BLINKED. The whole town FORGOT him.', 'TH-past', [KID + ('stand', 'closed'), MED + ('stand', 'stare')], CU(head(KIDF, 0.7), 0.7, 35, roll=6), 'CU', move='push out', fx='flashback grade',
  note='Same as 2, now explained.', cuts='on "FORGOT": push out to the kid alone on the stage (WIDE)')
shot(31, 'Except one girl, with her hands over her EYES. "You WON," she told him.', 'TH-past', [('mae', MAEKID_SEAT, 180, 0.65, 'cover', 'closed')], G(MAEKID_SEAT, 3.0, 185, fill=0.45, camh=0.9), 'FULL', fx='flashback grade',
  note='In the crowd, one little girl with both hands over her eyes. Clue C1 paid.', cuts='on "WON": little Mae hugs the kid at the stage edge (FULL)')
# ===== 32–36 =====
shot(32, 'Training was the only time she could LOOK at me.', 'HO-night', [MF + ('sit', 'smile'), HB + ('sit', 'open')], ((6.6, 4.0, 2.6), (2.6, 1.8, -0.4), 66), 'MED', night=True, note='Call-back: Mae on the bedroom floor, warm lamp.')
shot(33, 'Now Mae closes her eyes on PURPOSE. "Then you won\'t be ALONE."', 'TH', [MAE_M + ('stand', 'closed')], CU(head(MAEF, 0.92), 0.92, 45), 'CU', move='push out', note='Key beat: on stage she closes her eyes ON PURPOSE.', cuts='on "ALONE": eyes open, sad smile up at him')
shot(34, 'But Medusa is looking at ME. She can SEE me.', 'TH', [('medusa', (3, 3, -19.5), 5, 4.0, 'stand', 'stare'), ('hero', HERO_SEAT, 180, 1, 'stand', 'open')], ((4.5, 1.2, -8.0), (3, 18, -19.5), 70), 'LOW',
  note='Low from the orchestra: Medusa\'s head has turned from Mae to the tiers, to him.', cuts='cut on "SEE": the hero in the tiers realising (MED)')
shot(35, 'Her statues aren\'t stone kids. She CARVED every kid she beat. She\'s the only one who REMEMBERS us.', 'TH', [('statue', tuple(SLOT6), 0, 0.55, 'stand', 'closed')], G((SLOT6[0], SLOT6[1], SLOT6[2]), 3.4, 350, fill=0.55, camh=0.6, fov=66), 'FULL',
  note='The beanie statue: it\'s HIM. Clue C3 paid.', cuts='on "REMEMBERS": Medusa beside her statue wing (WIDE)')
shot(36, 'Her little snake was never SPYING. It was keeping me COMPANY.', 'TH', [('hero', HERO_SEAT, 180, 1, 'reach', 'smile')], G(HERO_SEAT, 5, 185, fill=0.75, camh=2.6, look=0.6), 'MED', extra=['petHand'], note='He lifts the pet to his face; it blinks on "COMPANY".')
# ===== 37–40 THE STANDOFF (wide -> OTS -> close -> the turn)
shot(37, 'So I walk onto the STAGE. You can\'t forget nobody TWICE.', 'TH', [HERO_M + ('stand', 'determined'), ('mae', (-9, 3, -17.4), 70, 0.92, 'stand', 'scared'), MED + ('stand', 'stare')], ((-3, 2.2, -3), (-1.5, 10, -18), 74), 'WIDE',
  note='Wide from the orchestra: the hero takes the challenger mark, Mae behind him, the giant opposite.', cuts='on "TWICE": FULL, he steps in front of Mae')
shot(38, 'I look at MEDUSA. Not SCARED.', 'TH', [HERO_M + ('stand', 'determined'), MED + ('stand', 'stare')], ((-7.3, 7.6, -14.7), (2.5, 18.0, -19.5), 72, 6), 'OTS', note='Low over his shoulder, way up at her face: the scale.', cuts='on "SCARED": his calm face, eye level (MED)')
shot(39, 'Nobody has looked at her like that in CENTURIES.', 'TH', [MED + ('stand', 'moved')], aim(MFACE, 12, 330, 0, 50), 'CU', note='Key beat, eye level (honesty): her eyes soften.')
shot(40, 'And Medusa looks AWAY. That COUNTS.', 'TH', [('medusa', (3, 3, -19.5), 60, 4.0, 'stand', 'calm'), HERO_M + ('stand', 'determined')], ((-3.5, 3.6, -2.5), (0.5, 12, -19.5), 70), 'WIDE',
  note='TWIST IMAGE: she turns her whole body away from him; the hero small in the foreground left.', cuts='on "COUNTS": high angle down on the sundial, the shadow stops short of the last line', extra=['sundial'])
# ===== 41–45 PAYOFF =====
shot(41, 'One by one, the town REMEMBERS.', 'TH', [('town', PARENT_SEAT, 180, 1, 'hug', 'smile'), ('hero', KIDBACK, 0, 0.7, 'stand', 'smile')], G(PARENT_SEAT, 4.6, 195, fill=0.55, camh=1.2), 'FULL',
  note='A parent turns and hugs a kid who just reappeared; the crowd around.')
shot(42, 'Mom turns AROUND. She SEES me.', 'TH', [('mom', MOM_SEAT, 284, 1, 'stand', 'tears'), ('hero', HERO_SEAT, 104, 1, 'stand', 'smile')], CU(head(MOM_SEAT, 1), 1, 255), 'CU',
  note='PAYOFF (key beat): Mom looking straight at him, hand to mouth; the crowd behind. Brightest held frame.', cuts='hold on "SEES"')
shot(43, 'Zeus says nobody LOSES on Blink Day. For once, he\'s RIGHT.', 'TH', [ZEUS_TH + ('armsOut', 'smile')], G((-13, 3, -21.5), 5, 40, camh=1.0), 'FULL', note='Low (triumph): Zeus head-to-toe, arms wide, the skene behind.', cuts='on "RIGHT": Medusa, a tiny smile, the pet back in her hair (MED)')
shot(44, 'That night, Mae stares at ME. For the first time, I blink FIRST.', 'HO-night', [HB + ('sit', 'stare'), MF + ('sit', 'stare')], ((7.6, 6.6, 3.8), (2.6, 2.0, -0.6), 66), 'OTS', night=True,
  note='Same OTS as 16 (rhyme).', cuts='reverse OTS: he blinks on purpose')
shot(45, '"You win AGAIN," I tell her.', 'HO-night', [('hero', (5.9, 1.8, -1.4), 300, 1, 'sit', 'smile'), ('mae', (2.6, 0, -0.4), 60, 0.92, 'sit', 'laugh')], aim((4.1, 3.9, -1.0), 6.4, 350, 6, 54), 'CU 2-SHOT', move='slow push in', night=True,
  note='Final two-shot (key beat): both faces 3/4 to us, warm lamp, Mae\'s surprised laugh. Ends 0.85 s after "again".')
L.CAMOV.clear()
L.apply_overrides = lambda: None
def main():
    if len(sys.argv) > 1:
        L.test([int(a) for a in sys.argv[1:]]); return
    L.main()
    D = json.load(open(os.path.join(HERE, 'layout.json')))
    D['version'] = 'v3: REAL sets (sets.json from parts/locations via export_sets.mjs), REAL kit coordinates, no transforms; camera standard v2 (Gneef lens, scale ladder)'
    D['units'] = 'studs, kit world coordinates exactly as buildTheatre/buildAgora/buildHouse place them (x east, y up, z north/+z = theatre audience side); yaw 0 = facing +z, 90 = facing +x'
    D['anchors'] = {'TH': 'theatre kit origin, NO transform (stage top y=3; challenger mark (-7,3,-16.5); Medusa mark (3,3,-19.5) at 4x; tiers at +z)', 'AG': 'agora kit origin, no transform', 'HO': 'house kit origin, no transform (bedroom x>0; camera-side front wall z>4.4 and ceiling hidden)'}
    D['sfx'] = 'none (owner 2026-12-16): voice only'
    for sh, p in zip(D['shots'], L.PANELS):
        cam = L.Cam(p['cam']['pos'], p['cam']['look'], p['cam']['fov'], p['roll']); ex = []
        for k, c in enumerate(p['cast']):
            pts = [q for quad in L.r6(c[0], c[1], c[2], c[3], c[4], c[5]) for q in quad[0]]
            pr = [cam.proj(q) for q in pts]; pr = [v for v in pr if v]
            if not pr: continue
            x0, x1 = max(0, min(v[0] for v in pr) / L.FW), min(1, max(v[0] for v in pr) / L.FW); y0, y1 = max(0, min(v[1] for v in pr) / L.FH), min(1, max(v[1] for v in pr) / L.FH)
            if x1 - x0 < 0.02 or y1 - y0 < 0.02: continue
            ex.append(dict(id=c[0], box=[round(x0, 3), round(y0, 3), round(x1 - x0, 3), round(y1 - y0, 3)], minVisible=0.6 if k == 0 else 0.35))
        sh['expect'] = ex
    json.dump(D, open(os.path.join(HERE, 'board3.json'), 'w'), indent=1); os.remove(os.path.join(HERE, 'layout.json'))
    for i in range(1, 5):
        src = os.path.join(HERE, f'layout-p{i}.png')
        if os.path.exists(src): os.replace(src, os.path.join(HERE, f'board3-p{i}.png'))
if __name__ == '__main__':
    main()
