#!/usr/bin/env python3
# scripts/v2/ywa-hook-build.py — writes stories/you-win-again/hook.json: PICTURE_LOCK rows 1-12 as DATA (shot type, subjects, location, staging, frame time = the SYNC word's time in cues.json).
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
def row(n, vo, word, must, short, shot, loc, subjects, stage, variants, gate, fair, line=None, beat='story'):
    line = line or n
    R.append({'row': n, 'vo': vo, 'sync': sync(line, word), 'must': must, 'mustShort': short, 'shot': shot, 'loc': loc, 'subjects': subjects, 'beat': beat, 'stage': stage, 'variants': variants, 'gate': gate, 'fair': fair})
V = lambda k, yaw, el, fov=None, fill=None, move=None, part=None, dur=3, anchor=None, beat=None, subjects=None, gate=None: {**({'gate': gate} if gate else {}), **({'anchor': anchor} if anchor else {}), **({'beat': beat} if beat else {}), **({'subjects': subjects} if subjects else {}), 'k': k, 'angle': {'yaw': yaw, 'el': el}, 'framing': {**({'fov': fov} if fov else {}), **({'fill': fill} if fill else {}), **({'part': part} if part else {})}, 'move': move or {'kind': 'static'}, 'dur': dur}
# ---- TH stage: Medusa 2.5x (8.7 x 12.5), the kid 0.7 (3.5 tall), Zeus 1.2 (6 tall), jar on a stand
M1 = {'id': 'medusa', 'at': [-0.5, TH_Y, -17.5], 'yaw': 62, 'face': 'neutral', 'looks': 'heroKid', 'role': 'MEDUSA'}
K1 = {'id': 'heroKid', 'at': [3.0, TH_Y, -15.0], 'yaw': -80, 'face': 'neutral', 'looks': 'medusa', 'role': 'HERO-KID'}
Z1 = {'id': 'zeus', 'at': [-5.6, TH_Y, -21.0], 'yaw': 25, 'face': 'smile', 'looks': 'crowd', 'role': 'ZEUS'}
JAR1 = {'id': 'jar', 'at': [-7.4, TH_Y, -18.6], 'stand': True}
row(1, 'In this world, lose to *Medusa*, and the whole town forgets you.', 'Medusa',
    'FRAME 0 = FLASHBACK BLINK DAY already happening: packed theatre, MEDUSA 2.5x on stage staring down HERO-KID (beanie readable), ZEUS with jar at side, statue row behind, crowd in the tiers; readable as bizarre in < 1 s on a phone',
    'giant Medusa stares down the tiny beanie kid; Zeus + jar; statues behind; packed tiers', 'DRONE_WIDE', 'TH', ['MEDUSA', 'HERO-KID', 'ZEUS'],
    {'set': 'TH', 'actors': [M1, K1, Z1], 'props': [JAR1]},
    [V('a', 6, 20, 22, .95, {'kind': 'push', 'k': .10}, subjects=['MEDUSA', 'HERO-KID'], gate={'unocc': ['medusa', 'kidpair']}), V('b', -72, 9, 34, .95, {'kind': 'push', 'k': .10}, subjects=['MEDUSA', 'HERO-KID'], gate={'unocc': ['medusa', 'kidpair']}), V('c', 0, 30, 50, .95, {'kind': 'push', 'k': .06}, subjects=['MEDUSA', 'HERO-KID', 'ZEUS', 'CROWD-FRONT'])],
    {'min': .08, 'unocc': ['medusa', 'kidpair', 'zeus'], 'need': ['crowd'], 'needPx': 1500, 'beat': 'story'},
    'the crowd faces the stage (Medusa), Zeus faces the crowd; only MEDUSA looks at the kid', line=1)
row(2, 'We say they *blinked out*.', 'blinked', 'HERO-KID blinks (eye-closed face, 1 frame hold) -> hard cut; beanie readable', 'kid, eyes closed, beanie', 'CLOSE', 'TH', ['HERO-KID'],
    {'set': 'TH', 'actors': [{**K1, 'yaw': 0, 'blink': True, 'looks': 'camera'}], 'hideCrowd': False}, [V('a', 14, 3, 26, .86, {'kind': 'static'})], {'min': .08, 'unocc': ['kidpair'], 'faces': ['heroKid']}, 'alone in frame; nobody looks at him')
row(3, 'Medusa never blinks.', 'blinks', "Medusa's open eyes, unblinking, snakes curl", 'Medusa face, open eyes, snakes', 'CLOSE', 'TH', ['MEDUSA'],
    {'set': 'TH', 'actors': [{**M1, 'yaw': 0, 'looks': 'camera'}]}, [V('a', 10, 2, 26, .86)], {'min': .08, 'unocc': ['medusa'], 'faces': ['medusa']}, 'Medusa looks into the lens: allowed (only MAE, MEDUSA, PET look at him)')
row(4, "Snakes don't have *eyelids*.", 'eyelids', 'Snake heads in her hair, lidless eyes (macro)', 'snake heads in her hair, macro', 'DETAIL', 'TH', ['MEDUSA-HAIR'],
    {'set': 'TH', 'actors': [{**M1, 'yaw': 0, 'looks': 'camera'}]}, [V('a', 12, 14, 30, .8)], {'min': .08, 'unocc': ['medusa']}, 'Medusa only')
row(5, 'Beat her, and she gives them all back.', 'back', 'The statue row (10 marble kids on plinths); slow drift along it; slot 6 beanie statue in frame (clue 1)', '10 marble kids, beanie statue (slot 6) in frame', 'DETAIL', 'TH', ['STATUES-R'],
    {'set': 'TH', 'actors': [], 'hideCrowd': True}, [V('a', -50, 11, 30, .86, {'kind': 'drift', 'k': .06})], {'min': .08, 'unocc': ['statuesR', 'beanie'], 'need': ['beanie'], 'needPx': 300}, 'statues only')
row(6, 'Nobody ever has.', 'Nobody', 'Empty stage, jar on its stand (dusk: see report)', 'empty stage, jar on its stand', 'GROUP', 'TH', ['JAR'],
    {'set': 'TH', 'actors': [], 'props': [{'id': 'jar', 'at': [0, TH_Y, -16.4], 'stand': True}], 'hideCrowd': True}, [V('a', 16, 12, 34, .6)], {'min': .04, 'unocc': ['jar']}, 'nobody on stage')
row(7, 'Friday is Blink Day.', 'Blink', 'Agora: Blink Day banner going up between columns, townsfolk busy', 'banner between columns, busy townsfolk', 'DRONE_WIDE', 'AG', ['BANNER', 'FOLK'],
    {'set': 'AG', 'actors': [{'id': 'folk0', 'at': [-11, 0, 5.2], 'yaw': 90, 'pose': 'walk', 'looks': 'away', 'role': 'TOWNSFOLK'}, {'id': 'folk1', 'at': [-5, 0, 3.4], 'yaw': -90, 'pose': 'walk', 'looks': 'away', 'role': 'TOWNSFOLK'}, {'id': 'folk2', 'at': [-8.4, 0, 1.6], 'yaw': 175, 'looks': 'banner', 'role': 'TOWNSFOLK'}, {'id': 'folk3', 'at': [-6.2, 0, -3.0], 'yaw': 200, 'pose': 'pointUp', 'looks': 'banner', 'role': 'TOWNSFOLK'}]},
    [V('a', 8, 20, 46, .9, {'kind': 'rise', 'k': .12})], {'min': .08, 'unocc': [], 'need': ['banner'], 'needPx': 600}, 'townsfolk look at the banner or walk on; no hero in frame', beat='story')
row(8, 'Zeus picks one kid from the jar.', 'jar', 'ZEUS shakes the name jar on the temple steps', 'Zeus shaking the jar', 'GROUP', 'AG', ['ZEUS', 'JAR'],
    {'set': 'AG', 'actors': [{'id': 'zeus', 'at': [-1, 0.5, 0.5], 'yaw': 10, 'pose': 'pointUp', 'face': 'smile', 'looks': 'crowd', 'role': 'ZEUS'}], 'props': [{'id': 'jar', 'at': [-3.2, 7.3, 0.9], 'tilt': 14}]},
    [V('a', 16, 5, 34, .8)], {'min': .08, 'unocc': ['zeus', 'jar']}, 'Zeus looks at the street, no hero')
row(9, '"Nobody loses on Blink Day!" he says.', 'Nobody', 'ZEUS beams, arms wide, crowd cheers', 'Zeus beaming, arms wide, cheering crowd', 'CLOSE', 'AG', ['ZEUS'],
    {'set': 'AG', 'actors': [{'id': 'zeus', 'at': [-1, 0.5, 0.5], 'yaw': 8, 'pose': 'heroPose', 'face': 'smile', 'looks': 'crowd', 'role': 'ZEUS'}, {'id': 'folk0', 'at': [-5.5, 0, 6], 'yaw': 160, 'pose': 'fistPump', 'looks': 'zeus', 'role': 'TOWNSFOLK'}, {'id': 'folk1', 'at': [3.5, 0, 7], 'yaw': 200, 'pose': 'fistPump', 'looks': 'zeus', 'role': 'TOWNSFOLK'}]},
    [V('a', 12, 2, 40, .82, {'kind': 'push', 'k': .08})], {'min': .08, 'unocc': ['zeus'], 'faces': ['zeus']}, 'the crowd looks at Zeus, no hero')
row(10, "I'm the best starer in town.", 'starer', 'HERO (adult-sized) strikes a stare pose in the street, hero on screen by ~0:13', 'hero in a stare pose, street', 'GROUP', 'AG', ['HERO'],
    {'set': 'AG', 'actors': [{'id': 'hero', 'at': [6, 0, 3.6], 'yaw': 0, 'pose': 'armsCrossed', 'face': 'neutral', 'looks': 'camera', 'role': 'HERO'}]}, [V('a', -12, 3, 34, .8)], {'min': .08, 'unocc': ['hero'], 'faces': ['hero']}, 'the hero looks into the street; nobody else in frame')
row(11, 'Nobody even *dares* look at me.', 'dares', 'Townsfolk walk past him, eyes elsewhere; he smirks (clue 2)', 'townsfolk walk past, eyes elsewhere; he smirks', 'GROUP', 'AG', ['HERO', 'FOLK'],
    {'set': 'AG', 'actors': [{'id': 'hero', 'at': [6, 0, 3.6], 'yaw': 20, 'pose': 'armsCrossed', 'face': 'smile', 'looks': 'camera', 'role': 'HERO'}, {'id': 'folk0', 'at': [3.6, 0, 5.6], 'yaw': -75, 'pose': 'walk', 'looks': 'away', 'role': 'TOWNSFOLK'}, {'id': 'folk1', 'at': [8.6, 0, 5.8], 'yaw': 75, 'pose': 'walk', 'looks': 'away', 'role': 'TOWNSFOLK'}]},
    [V('a', -6, 4, 36, .95)], {'min': .08, 'unocc': ['hero', 'crowd'], 'faces': ['hero']}, 'both townsfolk walk along the street (profile) looking ahead, never at him')
row(12, 'The Minotaur never finds the stage.', 'stage', 'MINO stands lost at a wrong street corner (scratching head), theatre sign pointing the other way', 'Minotaur lost at a corner; sign points away', 'DRONE_WIDE', 'AG', ['MINO', 'SIGN'],
    {'set': 'AG', 'actors': [], 'props': [{'id': 'mino', 'at': [-14, 0, 6.5], 'yaw': 20}]}, [V('a', 14, 24, 44, .9, {'kind': 'drift', 'k': .06})], {'min': .08, 'unocc': ['mino'], 'need': ['mino', 'sign'], 'needPx': 300}, 'MINO only; no townsperson')
json.dump({'story': 'you-win-again', 'doc': 'HOOK previs rows 1-12 (PICTURE_LOCK v1, 0:00-0:20). Built by scripts/v2/ywa-hook-build.py from cues.json; HERO-KID 0.7, MEDUSA = MED2 2.5x; FAIR-PLAY RULE on every row.', 'aspect': [9, 16], 'rows': R}, open('stories/you-win-again/hook.json', 'w'), indent=1)
print(len(R), 'rows;', [(r['row'], r['sync']['word'], r['sync']['t']) for r in R])
