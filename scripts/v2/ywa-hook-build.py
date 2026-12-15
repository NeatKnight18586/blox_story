#!/usr/bin/env python3
# scripts/v2/ywa-hook-build.py (v1.1 rows) — writes stories/you-win-again/hook.json: PICTURE_LOCK rows 1-12 as DATA (shot type, subjects, location, staging, frame time = the SYNC word's time in cues.json).
# Never edits script.txt / cues.json / voice.flac / PICTURE_LOCK.md. Staging coordinates are in the SET frame (parts/locations/theatre.js: stage y 3, z -25..-14, audience +z; agora.js: street along x, camera side +z).
# Actor ids: medusa (MED2 2.5x) · zeus · heroKid (0.7) · hero · folk0-3 (townsfolk) · props: jar (amphora on a stand) · mino (Minotaur prop, axe removed). looks = where the actor's eyes go (FAIR-PLAY check, tests/v2/ywa-hook.test.js).
import json
cues = json.load(open('stories/you-win-again/cues.json'))
def sync(line, word):
    L = cues['lines'][line - 1]
    w = next(x for x in L['words'] if x['w'].lower().strip('.,"!?*') == word.lower())
    return {'line': line, 'word': w['w'], 't': w['start']}
TH_Y = 3
R = []
def row(n, vo, word, must, short, shot, loc, subjects, stage, variants, gate, fair, line=None, beat='story', dt=0.0):
    line = line or n
    sy = sync(line, word)
    R.append({'row': n, 'vo': vo, 'sync': sy, 'frame_t': round(sy['t'] + dt, 3), 'must': must, 'mustShort': short, 'shot': shot, 'loc': loc, 'subjects': subjects, 'beat': beat, 'stage': stage, 'variants': variants, 'gate': gate, 'fair': fair})
def V(k, yaw, el, fov=None, fill=None, move=None, part=None, dur=3, anchor=None, beat=None, subjects=None, gate=None, stage=None, cam=None):
    v = {'k': k, 'angle': {'yaw': yaw, 'el': el}, 'framing': {**({'fov': fov} if fov else {}), **({'fill': fill} if fill else {}), **({'part': part} if part else {})}, 'move': move or {'kind': 'static'}, 'dur': dur}
    for key, val in (('anchor', anchor), ('beat', beat), ('subjects', subjects), ('gate', gate), ('stage', stage), ('cam', cam)):
        if val: v[key] = val
    return v
STARE = 'determined'   # MEDUSA's pack face on rows 1 and 3: the intense unblinking stare (not the calm 'neutral'); one word to swap
# ---- TH: PROFILE stare-off. The camera stands on the stage behind them (yaw 180, stage height, wide lens) looking toward the audience: the stare line runs left-right across the frame (camera right = -x), so MEDUSA (x +) fills the left,
#      the kid (x -) is bottom-right facing her, the packed tiers curve up behind them; Zeus + jar small at the stage edge. MED 2.5x (a) and 4x (b: mult 1.6, feet on the stage).
def th1(mult, mx, kx, kz, zx, sz=-15.2):
    return {'set': 'TH', 'actors': [
        {'id': 'medusa', 'at': [mx, TH_Y, sz], 'yaw': -90, 'mult': mult, 'face': STARE, 'looks': 'heroKid', 'role': 'MEDUSA'},
        {'id': 'heroKid', 'at': [kx, TH_Y, kz], 'yaw': 90, 'face': 'neutral', 'looks': 'medusa', 'role': 'HERO-KID'},
        {'id': 'zeus', 'at': [zx, TH_Y, sz + .4], 'yaw': 180, 'face': 'happy', 'looks': 'crowd', 'role': 'ZEUS'}],
        'props': [{'id': 'jar', 'at': [zx - 1.3, TH_Y, sz + .4], 'stand': True}]}
G1 = {'min': .08, 'unocc': ['medusa', 'kidpair'], 'need': ['crowd'], 'needPx': 1200, 'minH': {'heroKid': 1 / 6}, 'whole': ['zeus', 'heroKid']}
row(1, 'In this world, lose to *Medusa*, and the whole town forgets you.', 'Medusa',
    'FRAME 0 = FLASHBACK BLINK DAY already happening. PROFILE stare-off, camera perpendicular to the stare line at stage height: MEDUSA fills the left side top to bottom (unblinking wide stare face), HERO-KID bottom-right facing her (beanie readable, >= 1/6 frame height), packed tiers curving up behind them, ZEUS + jar small but whole at the stage edge. Slow push-in from "Medusa"',
    'profile stare-off: Medusa left, tiny beanie kid bottom-right, tiers behind, Zeus + jar whole', 'DRONE_WIDE', 'TH', ['MEDUSA', 'HERO-KID', 'ZEUS'], th1(1, 3.1, -0.9, -15.2, -2.6),
    [V('a', 180, 14, 70, .9, stage=th1(1, 3.1, -0.9, -15.2, -2.6), cam={'pos': [0, 5.6, -22.8], 'target': [0, 7.6, -15.2], 'fov': 114}), V('b', 180, 16, 84, .9, stage=th1(1.6, 3.4, -1.0, -15.2, -2.7), cam={'pos': [0, 5.2, -23.2], 'target': [0, 9.6, -15.2], 'fov': 120})],
    G1, 'the crowd faces the stage; Zeus faces the audience; only MEDUSA looks at the kid', line=1)
row(2, 'We say they *blinked out*.', 'blinked', 'HERO-KID blinks: the eyes-closed face lands ON "blinked" (frame time = the word start + 0.05 s), beanie readable', 'kid, eyes closed (on "blinked"), beanie', 'CLOSE', 'TH', ['HERO-KID'],
    {'set': 'TH', 'actors': [{'id': 'heroKid', 'at': [3.0, TH_Y, -15.0], 'yaw': 0, 'face': 'warm', 'blink': True, 'looks': 'camera', 'role': 'HERO-KID'}]}, [V('a', 14, 3, 26, .86)], {'min': .08, 'unocc': ['kidpair'], 'faces': ['heroKid']}, 'alone in frame; nobody looks at him', dt=0.05)
M3 = {'id': 'medusa', 'at': [0, TH_Y, -17.5], 'yaw': 0, 'face': STARE, 'looks': 'camera', 'role': 'MEDUSA'}
row(3, 'Medusa never blinks.', 'blinks', "LOW ANGLE from the kid's eye height up at MEDUSA (waist up), her open unblinking eyes, snakes curling; the kid's beanie edge in the lower corner for scale", 'low angle up at Medusa (waist up), stare, beanie edge in the corner', 'GROUP', 'TH', ['MEDUSA'],
    {'set': 'TH', 'actors': [M3, {'id': 'heroKid', 'at': [0, TH_Y, -10], 'yaw': 0, 'face': 'neutral', 'looks': 'medusa', 'role': 'HERO-KID'}], 'kidCorner': {'ndc': [-.74, -.93], 'dist': 2.4, 'yaw': 200}},
    [V('a', 8, -18, 34, .85, part='waist')], {'min': .08, 'unocc': ['medusa'], 'faces': ['medusa'], 'need': ['kidpair'], 'needPx': 60}, 'Medusa looks into the lens: allowed (only MAE, MEDUSA, PET look at him)')
row(4, "Snakes don't have *eyelids*.", 'eyelids', 'MACRO: 2-3 snake heads from her hair fill the frame, lidless eyes staring at the lens', 'macro: 2-3 snake heads, lidless eyes', 'DETAIL', 'TH', ['MEDUSA-HAIR'],
    {'set': 'TH', 'actors': [{**M3, 'yaw': 0}]}, [V('a', 8, 8, 24, .9)], {'min': .08, 'unocc': ['medusa']}, 'Medusa only')
row(5, 'Beat her, and she gives them all back.', 'back', 'WIDE on the statue row behind the stage: 10 marble kids on plinths in natural kid poses (never T-pose), slow drift; the beanie statue in frame (clue 1)', '10 marble kids in natural poses, beanie statue in frame', 'DRONE_WIDE', 'TH', ['STATUES-R'],
    {'set': 'TH', 'actors': [], 'hideCrowd': True}, [V('a', -48, 12, 34, .9, {'kind': 'drift', 'k': .06})], {'min': .04, 'unocc': ['statuesR', 'beanie'], 'need': ['beanie'], 'needPx': 250}, 'statues only')
row(6, 'Nobody ever has.', 'Nobody', 'Empty stage, the jar on its stand, long late-afternoon shadows', 'empty stage, jar on its stand', 'GROUP', 'TH', ['JAR'],
    {'set': 'TH', 'actors': [], 'props': [{'id': 'jar', 'at': [0, TH_Y, -16.4], 'stand': True}], 'hideCrowd': True}, [V('a', 16, 12, 34, .6)], {'min': .04, 'unocc': ['jar']}, 'nobody on stage')
row(7, 'Friday is Blink Day.', 'Blink', 'Agora: Blink Day banner going up between columns, townsfolk busy', 'banner between columns, busy townsfolk', 'DRONE_WIDE', 'AG', ['BANNER', 'FOLK'],
    {'set': 'AG', 'actors': [{'id': 'folk0', 'at': [-11, 0, 5.2], 'yaw': 90, 'pose': 'walk', 't': .3, 'looks': 'away', 'role': 'TOWNSFOLK'}, {'id': 'folk1', 'at': [-5, 0, 3.4], 'yaw': -90, 'pose': 'walk', 't': .3, 'looks': 'away', 'role': 'TOWNSFOLK'}, {'id': 'folk2', 'at': [-8.4, 0, 1.6], 'yaw': 175, 'looks': 'banner', 'role': 'TOWNSFOLK'}, {'id': 'folk3', 'at': [-6.2, 0, -3.0], 'yaw': 200, 'pose': 'pointUp', 'looks': 'banner', 'role': 'TOWNSFOLK'}]},
    [V('a', 10, 30, 50, .9, {'kind': 'rise', 'k': .08})], {'min': .08, 'unocc': [], 'need': ['banner'], 'needPx': 600}, 'townsfolk look at the banner or walk on; no hero in frame')
row(8, 'Zeus picks one kid from the jar.', 'jar', 'ZEUS on the temple steps holding the jar in both hands (jar attached to his hands), shaking it; chariot out of frame', 'Zeus on the temple steps, jar in both hands', 'GROUP', 'AG', ['ZEUS', 'JAR'],
    {'set': 'AG', 'actors': [{'id': 'zeus', 'at': [-14, 1.05, -21.2], 'yaw': 62, 'pose': 'eggHold', 'face': 'happy', 'looks': 'crowd', 'role': 'ZEUS'}], 'props': [{'id': 'jar', 'hold': 'zeus', 'tilt': 10}], 'hideChariot': True},
    [V('a', 12, 6, 34, .8, cam={'pos': [3, 5.8, -15.6], 'target': [-14, 4.4, -21.2], 'fov': 40})], {'min': .08, 'unocc': [], 'faces': ['zeus']}, 'Zeus looks at the street, no hero')
row(9, '"Nobody loses on Blink Day!" he says.', 'Nobody', 'ZEUS beams, arms wide; a crowd soft in the background; the camera >= 2 studs clear', 'Zeus beaming, arms wide, soft crowd behind', 'CLOSE', 'AG', ['ZEUS'],
    {'set': 'AG', 'actors': [{'id': 'zeus', 'at': [-1, 0.5, 0.5], 'yaw': 8, 'pose': 'heroPose', 'face': 'happy', 'looks': 'crowd', 'role': 'ZEUS'}, {'id': 'folk0', 'at': [-2.3, 0, -3.8], 'yaw': 0, 'pose': 'fistPump', 'looks': 'zeus', 'role': 'TOWNSFOLK'}, {'id': 'folk1', 'at': [2.3, 0, -4.6], 'yaw': 10, 'pose': 'fistPump', 'looks': 'zeus', 'role': 'TOWNSFOLK'}, {'id': 'folk2', 'at': [-1.6, 0, -6.6], 'yaw': 0, 'pose': 'cheer', 'looks': 'zeus', 'role': 'TOWNSFOLK'}, {'id': 'folk3', 'at': [1.6, 0, -8.2], 'yaw': -10, 'pose': 'cheer', 'looks': 'zeus', 'role': 'TOWNSFOLK'}], 'hideChariot': True},
    [V('a', 8, 2, 40, .82, cam={'pos': [-1.3, 4.8, 8.6], 'target': [-1, 4.8, 0.5], 'fov': 44})], {'min': .08, 'unocc': ['zeus'], 'faces': ['zeus'], 'need': ['crowd'], 'needPx': 400}, 'the crowd looks at Zeus, no hero')
row(10, "I'm the best starer in town.", 'starer', 'HERO (adult-sized) strikes a stare pose in the street, hero on screen by ~0:13', 'hero in a stare pose, street', 'GROUP', 'AG', ['HERO'],
    {'set': 'AG', 'actors': [{'id': 'hero', 'at': [6, 0, 3.6], 'yaw': 0, 'pose': 'armsCrossed', 'face': 'neutral', 'looks': 'camera', 'role': 'HERO'}], 'hideChariot': True}, [V('a', -12, 3, 34, .8)], {'min': .08, 'unocc': ['hero'], 'faces': ['hero']}, 'the hero looks into the street; nobody else in frame')
row(11, 'Nobody even *dares* look at me.', 'dares', "CLOSE on HERO's smug smirk; townsfolk walk past behind him mid-stride (walk pose at 0.25 of the cycle), eyes elsewhere (clue 2)", 'close on the hero smirk; townsfolk mid-stride behind him', 'CLOSE', 'AG', ['HERO'],
    {'set': 'AG', 'actors': [{'id': 'hero', 'at': [6, 0, 3.6], 'yaw': 0, 'pose': 'armsCrossed', 'face': 'smirk', 'looks': 'camera', 'role': 'HERO'}, {'id': 'folk0', 'at': [4.7, 0, 0.6], 'yaw': -90, 'pose': 'walk', 't': .3, 'looks': 'away', 'role': 'TOWNSFOLK'}, {'id': 'folk1', 'at': [7.6, 0, -0.6], 'yaw': 90, 'pose': 'walk', 't': .3, 'looks': 'away', 'role': 'TOWNSFOLK'}, {'id': 'folk2', 'at': [9.4, 0, -2.2], 'yaw': -90, 'pose': 'walk', 't': .3, 'looks': 'away', 'role': 'TOWNSFOLK'}], 'hideChariot': True},
    [V('a', -8, 4, 28, .86, subjects=['HERO'], cam={'pos': [6, 5.2, 11.6], 'target': [6, 5.0, 3.6], 'fov': 36})], {'min': .08, 'unocc': ['hero'], 'faces': ['hero'], 'need': ['crowd'], 'needPx': 300}, 'townsfolk walk along the street behind him, eyes ahead, never at him')
row(12, 'The Minotaur never finds the stage.', 'stage', 'MINO stands lost at a wrong street corner (scratching his head), the wrong-way signpost readable next to him; no set edge or water in frame', 'Minotaur lost beside the wrong-way signpost', 'DRONE_WIDE', 'AG', ['MINO', 'SIGN'],
    {'set': 'AG', 'actors': [], 'props': [{'id': 'mino', 'at': [1.2, 0, 8.4], 'yaw': 20}], 'hideChariot': True}, [V('a', 26, 12, 44, .9, cam={'pos': [13, 9, 12.4], 'target': [2.9, 3.8, 6.9], 'fov': 54})], {'min': .08, 'unocc': ['mino'], 'need': ['mino', 'sign'], 'needPx': 300, 'noEdge': True}, 'MINO only; no townsperson')
json.dump({'story': 'you-win-again', 'doc': 'HOOK previs rows 1-12 (PICTURE_LOCK v1.1, 0:00-0:20). Built by scripts/v2/ywa-hook-build.py from cues.json; HERO-KID 0.7, MEDUSA = MED2 2.5x (row 1b: 4x); FAIR-PLAY RULE on every row.', 'aspect': [9, 16], 'rows': R}, open('stories/you-win-again/hook.json', 'w'), indent=1)
print(len(R), 'rows;', [(r['row'], r['sync']['word'], r['frame_t']) for r in R])
