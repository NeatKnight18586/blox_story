#!/usr/bin/env python3
"""sunset-game: stories/sunset-game/BRIEF.md from the shot table below + cues.json (word times) + stage.json (the previs staging, MATCHED rows).
The table is the editorial decision (68 PICTURE_LOCK rows -> 45 shots: adjacent lines grouped where ONE picture carries them); BRIEF.md is the
artifact brief2spec reads. Re-run after cues change:  python3 stories/sunset-game/brief.py"""
import json, re
CUES = json.load(open('stories/sunset-game/cues.json'))
STAGE = json.load(open('stories/sunset-game/stage.json'))
PREV = json.load(open('stories/sunset-game/previs.json'))['rows']
LINES = CUES['lines']                       # 68 lines = PICTURE_LOCK rows 1..68
LOCO = ('idle', 'walk', 'run', 'look_react')
PLACE = {'plaza': 'sunsetPlaza', 'class': 'beastClass', 'home': 'homeDining'}
SPRING = {'plaza': 'sunsetPlazaSpring'}
ALL = ['hero', 'milo', 'grandma', 'teacher', 'ka', 'kb', 'kc', 'kd', 'ke', 'kf', 'kg', 'kh', 'ki', 'kk', 'kl', 'dad', 'mom', 'mail']
PARK = {a: [60 + 3 * i, -60] for i, a in enumerate(ALL)}   # out of frame, far behind the plaza
VERB = {'announce': None, 'arms_cross': 'arms_cross', 'cheer': 'cheer', 'comfort_kneel': 'comfort_kneel', 'facepalm': 'facepalm', 'flinch': 'flinch', 'gasp_step_back': 'gasp_step_back', 'knees_collapse': 'knees_collapse',
        'lookAtLens': None, 'look_around': 'look_around', 'open_palms': None, 'point': 'point', 'reach_for': 'reach_for', 'shrug': 'shrug', 'sip': None, 'trip_fall': 'trip_fall', 'tug_pull': 'tug_pull'}
FACE = {'determined': 'determined', 'disgust': 'disgust', 'embarrassed': 'embarrassed', 'gasp': 'gasp', 'grin': 'grin', 'laugh': 'laugh', 'nervous_laugh': 'nervous_laugh', 'panic': 'panic', 'sad_soft': 'sad_soft',
        'shock': 'shock', 'sleepy': 'sleepy', 'smile': 'smile', 'smirk': 'smirk', 'terrified': 'terrified', 'thinking': 'thinking', 'warm': 'warm', 'yell': 'yell', 'awe': 'awe_small', 'neutral': 'neutral'}

def S(rows, stage=None, **k):   # one shot: PICTURE_LOCK rows, the previs row whose staging it takes, columns
    return dict(rows=rows, stage=stage or rows[0], **k)
# mood fun|comedy|tension|emotion|awe|payoff · size wide|medium|close|insert|ecu · move (engine/camera.js MOVES)
SHOTS = [
 S([1], mood='awe', size='wide', move='push', subj='hero', giant='HOOK_POWER', gcam='frameC', cam='push: .92', note='HOOK frame 0 = HOOK_POWER (frame C, locked look)'),
 S([2, 3], 3, mood='tension', size='wide', move='static-drift', subj='milo', giant='HOOK_POWER', gcam='shoulder milo', note='Milo stops and looks back, the Giant behind the roofs'),
 S([4], mood='emotion', size='close', move='push', subj='hero', tpl='mcu hero', note='deadpan to camera, breath fog'),
 S([5], mood='tension', size='medium', move='static-drift', subj='hero', giant='HOOK_POWER', gcam='shoulder hero', frost=('NOBODY', 'hero', 'crumble', "can't"), note='letters fly past the hero and fall apart'),
 S([6], mood='comedy', size='wide', move='static-drift', subj='kc', tpl='establish kc', note='team pick line-up, hero last'),
 S([7], mood='fun', size='wide', move='drone', subj='kc', giant='HOOK_POWER', tpl='establish kc', note='whole town at sunset'),
 S([8, 9], 8, mood='tension', size='medium', move='static-drift', subj='kb', tpl='wide kb', ice=['kb'], note='kid in a block; banner pictogram missing (FIXLIST)'),
 S([10], mood='comedy', size='medium', move='static-drift', subj='teacher', tpl='ms teacher', note='roll call'),
 S([11, 12, 13], 12, mood='comedy', size='medium', move='push', subj='teacher', tpl='ots hero', subjective=('teacher',), note='teacher scans past the raised hand; the class laughs'),
 S([14, 15], 15, mood='emotion', size='wide', move='push', subj='hero', tpl='wide hero', note='cake + window missing props (FIXLIST)'),
 S([16, 17, 18], 16, mood='emotion', size='medium', move='push', subj='milo', tpl='two milo hero', note='Milo picks Nobody; Nobody picks Milo'),
 S([19], mood='comedy', size='wide', move='static-drift', subj='kd', tpl='wide kd', note='teammates groan'),
 S([20, 21], 20, mood='emotion', size='wide', move='static-drift', subj='milo', tpl='wide milo', note='no lie-on-back pose (FIXLIST)'),
 S([22, 23], 22, mood='emotion', size='medium', move='push', subj='grandma', tpl='two grandma hero', note='Grandma pulls him in'),
 S([24, 25], 25, mood='emotion', size='close', move='push', subj='hero', tpl='mcu hero', note='low window missing (FIXLIST)'),
 S([26], mood='tension', size='medium', move='static-drift', subj='hero', tpl='two hero grandma', note='slips out of her grip'),
 S([27], mood='awe', size='wide', move='push', subj='hero', tpl='wide hero', note='first time at sunset'),
 S([28, 29], 29, mood='awe', size='wide', move='push', subj='hero', giant='HOOK_POWER', gcam='frameC', cam='push: .94', note='the ground shakes; the Giant rises', fx=[('shake', 'shakes')]),
 S([30], mood='awe', size='ecu', move='static-drift', subj='hero', giant='EYE_ECU', gcam='ecu', note='EYE_ECU glowing eyes'),
 S([31], mood='tension', size='wide', move='static-drift', subj='kg', giant='HOOK_POWER', tpl='wide kg', frost=('JUNI', 'kg', 'hit', 'Crack'), effect='impact', note='frostCall hit'),
 S([32], mood='tension', size='medium', move='static-drift', subj='hero', giant='HOOK_POWER', gcam='shoulder hero', note='turns and roars'),
 S([33], mood='tension', size='medium', move='crashZoom', subj='hero', giant='HOOK_POWER', gcam='mouth', frost=('NOBODY', 'hero', 'crumble', 'NOBODY'), effect='crash', note='crash-zoom on the roar; letters leave the mouth'),
 S([34], mood='tension', size='medium', move='static-drift', subj='hero', giant='HOOK_POWER', gcam='shoulder hero', note='letters fall apart round the hero (the event of the previous row)'),
 S([35, 36], 35, mood='tension', size='wide', move='static-drift', subj='hero', tpl='wide hero', note='kids whisper; the sun touches the mountain (no sun in blue hour, FIXLIST)'),
 S([37], mood='tension', size='wide', move='track', subj='milo', giant='HOOK_POWER', tpl='wide milo', ice=['ka', 'kb', 'kc', 'kd'], note='Milo the last kid running'),
 S([38], mood='tension', size='medium', move='crashZoom', subj='hero', giant='HOOK_POWER', gcam='mouth', effect='crash', note='crash-zoom: MILO; the letters fly in the next shot'),
 S([39], mood='tension', size='wide', move='static-drift', subj='milo', giant='HOOK_POWER', tpl='wide milo', frost=('MILO', 'milo', 'hit', 'Crack'), effect='freeze', note='letters hit his back (the event of the previous row)'),
 S([40, 41], 41, mood='emotion', size='medium', move='push', subj='hero', tpl='ots milo', ice=['milo'], note='whistle prop missing; hand on Milo\'s block (FIXLIST)'),
 S([42], mood='tension', size='ecu', move='push', subj='hero', giant='EYE_ECU', gcam='ecu', note='the Giant\'s eyes find me again'),
 S([43, 44, 45], 45, mood='emotion', size='medium', move='push', subj='hero', giant='LEAN_DOWN', gcam='shoulder hero', frost=('NOBODY', 'hero', 'crumble', 'NOBODY'), note='LEAN_DOWN: a softer NOBODY; "it\'s calling me"'),
 S([46], mood='emotion', size='medium', move='static-drift', subj='hero', tpl='ms hero', note='flashback triptych needs three sizes (FIXLIST)'),
 S([47], mood='emotion', size='wide', move='static-drift', subj='hero', giant='TIRED_HUNCH', gcam='plaza', note='TIRED_HUNCH over the town'),
 S([48], mood='emotion', size='wide', move='push', subj='hero', giant='IT_MARK', gcam='plaza', itmark='It', note='IT_MARK: frost letters IT'),
 S([49], mood='awe', size='wide', move='topDown', subj='hero', cam='topDown', ice=['ka', 'kb', 'kc', 'kd', 'ke', 'kf', 'kg', 'kh', 'ki', 'kk', 'kl'], note='top-down: ice blocks, one standing figure'),
 S([50, 51], 50, mood='emotion', size='close', move='push', subj='hero', tpl='mcu hero', note='silence 1.0 s; "is me" — the face drops', fx=[('snow', 'winter')]),
 S([52, 53], 52, mood='emotion', size='close', move='static-drift', subj='hero', tpl='mcu hero', note='maypole banner rhyme missing (FIXLIST)'),
 S([54], mood='awe', size='wide', move='static-drift', subj='hero', giant='HOOK_POWER', tpl='wide hero', ice=['ka', 'kb', 'kc', 'kd', 'ke', 'milo'], note='everyone frozen, only the hero standing'),
 S([55, 56], 55, mood='tension', size='medium', move='push', subj='hero', giant='HOOK_POWER', gcam='shoulder hero', ice=['milo'], note='I stay; "Nobody\'s left"'),
 S([57, 58], 58, mood='awe', size='wide', move='crane', subj='hero', tpl='establish hero', ice=['ka', 'kb', 'kc', 'kd', 'ke', 'milo'], thaw='bursts', fx=[('ring', 'blows'), ('shockwave', 'bursts'), ('petals', 'bursts')], note='THAW WAVE: melt + petals + shockwave (B5 not built, FIXLIST)'),
 S([59, 60], 59, mood='payoff', size='wide', move='static-drift', subj='hero', giant='KNEEL_SMILE', gcam='frameC', fx=[('snow', 'snow')], note='KNEEL_SMILE; the Giant blows home as snow (particles)'),
 S([61, 62], 61, mood='comedy', size='wide', move='static-drift', subj='milo', tpl='wide milo', note='Milo falls face-first into the grass; rolls laughing (no lie-on-back pose, FIXLIST)'),
 S([63, 64], 64, mood='payoff', size='medium', move='push', subj='hero', tpl='two hero milo', note='"I pick Nobody." / "Nobody picks you back."'),
 S([65, 66], 65, mood='emotion', size='wide', move='push', subj='grandma', tpl='wide grandma', note='Grandma in the doorway, petals; she is not surprised', fx=[('petals', 'door')]),
 S([67], mood='awe', size='wide', move='push', subj='hero', gcam='frameC', cam='push: .94', note='visual rhyme of frame 0 in spring: same angle, no Giant', fx=[('petals', 'freeze')]),
 S([68], mood='payoff', size='medium', move='heroLow', subj='hero', tpl='two hero milo', note='FINAL: HERO + MILO two-shot in the grass, brightest, held'),
]
assert len(SHOTS) <= 45, len(SHOTS)

def esc(s): return s.replace('|', '\\|')
def cues_of(rows):
    ls = [LINES[r - 1] for r in rows]; return ls[0]['start'], ls[-1]['end']
def vo_of(rows): return ' '.join(LINES[r - 1]['text'] for r in rows)
def row_state(sh):
    st = STAGE['rows'][str(sh['stage'])]; return st
out = []
hdr = '''# EPISODE BRIEF: sunset-game ("The Sunset Game"). Reel from stories/sunset-game/PICTURE_LOCK.md (68 rows -> %d shots); staging from the previs (stage.json, MATCHED rows)

SPEC FLAGS (all opt-in, set on this episode): `format: 6`, `acting: 6`, `rig: 'r6'`, `twos: false`, `post: 'cine'`, `camera: 'cine'`, `grade: 'clear'`, `moodLight: 'neutral'`, `ruleProfile: 'reel'`.

## META
- slug: sunset-game
- title: In This World, If The Giant Says Your Name, You FREEZE 🥶 #shorts #roblox
- pinned comment: Who would you pick? 👇 Did you find the loophole before me?
- comment question: Who would you pick for your freeze tag team?
- clear: close insert ecu
- length target: voice 110.78 s (owner recording 109.78 s + 1.0 s pre-twist silence) -> end 111.63 s (last word + 0.85)

## PREMISE
- feeling: the loneliest kid in the game is the reason it never ends
- rule line: "In this world, if the Giant says your *name*, you freeze." (the Brief keeps the script's own words)
- hero weakness: nobody can freeze him, so the game never ends (he is the winter)
- loved one: Milo · LEAD (the only kid who ever picks him)
- loophole: "Nobody's left." (his own name ends the game)
- clue plants: 22.4 s Grandma "The Giant can't see you in here." (the comforting lie) · 76 s "Every night. For twelve years."
- twist line: "The winter… is me."
- last line: "Mine melted the whole world." (≠ first line)

## CAST
- HERO (fixed, `cast/hero.json`, HERO v2 with the propeller hat; owner decision for this episode)
- milo → LEAD · costume ROCCO (orange tee, goggles)
- grandma → ADULT_F · costume BUSLADY (elder)
- teacher → ADULT_F · costume TEACHER
- ka → LEAD
- kb → LITTLE
- kc → DUMMY · costume STUDENT_A
- kd → DUMMY · costume STUDENT_B
- ke → DUMMY · costume STUDENT_C
- kf → SECOND · costume KIRA
- kg → LITTLE · costume JUNI
- kh → SECOND · costume KID
- ki → LITTLE · costume LULU
- kk → RIVAL · costume DAX
- kl → SECOND · costume LILA
- dad → ELDER · costume DAD_FB
- mom → ADULT_F · costume MOM
- mail → ELDER · costume MAILMAN

## WORLD
- world module: stories/sunset-game/world.js
- village world: yes
- look4: blueHour
- variants: sunsetPlazaSpring = sunsetPlaza : dawn
- note: sunsetPlazaSpring is the same plaza page at look4 dawn (the village unsnowed, its own grass), no Giant, no ice
- locations: sunsetPlaza, beastClass, homeDining, sunsetPlazaSpring
- setting: a snowbound hillside town at the winter sunset; the ICE GIANT (parts/icegiant.js world + the named Giant poses of scripts/v2/giant-build.js) rises behind the mountain ridge; school (beastClass) and home (homeDining) are the village sets with winter dressing missing (FIXLIST)
- palette: blue hour (frame C look: cold Giant, warm lanterns and windows), spring dawn gold at the end
- COLOUR SCRIPT: act 1 (0-37 s) cold blue hour with warm windows · act 2 (37-83 s) the Giant, saturated ice blue + lantern amber · twist (83 s) silence, hero alone, snow · payoff (84-111 s) dawn gold: grass, petals, the brightest held frame

## PAYOFF SHOT
- shows: HERO + MILO two-shot in the spring grass, held
- hold length: ends 0.85 s after the last word
- light: dawn, the brightest of the episode

## CHECKS
- [x] hero on screen by 0:05 (frame 0)
- [x] loved one named and on screen by 0:40 (Milo in the hook, named at ~19 s)
- [x] clue shown twice (second wider)
- [x] final shot not wide (two-shot, medium)
- [x] last line ≠ first line

## BEATS
Cue times are the first word onset of the shot's first line and the last word end of its last line (cues.json, v2:align on the owner voice). The VO words are the script's own.

| # | cue start–end (s) | VO words | mood | size | move | subject | action verb | expression + word it lands on | effect | notes |
|---|---|---|---|---|---|---|---|---|---|---|
''' % len(SHOTS)
cur_loc = None; parked = set(); poses = {}; faces = {}; ice_on = set()
rows_md = []
for i, sh in enumerate(SHOTS, 1):
    st = row_state(sh); pv = PREV[str(sh['stage'])]
    loc = st['loc']; spring = st.get('look') == 'spring' or any(STAGE['rows'][str(r)].get('look') == 'spring' for r in sh['rows'])
    locname = SPRING['plaza'] if (spring and loc == 'plaza') else PLACE[loc]
    c0, c1 = cues_of(sh['rows']); c1 = max(c1, c0 + .5)
    notes = []
    if locname != cur_loc: notes.append(f'loc: {locname}')
    cur_loc = locname
    # blocking from the previs staging (street-anchor offsets); everyone else parked out of frame
    p = {k.lower(): v for k, v in st.get('p', {}).items()}; acts = {}; faces_n = []
    for a in ALL:
        key = a
        if key in p:
            x, z, yaw, pose, face = p[key][:5]
            notes.append(f'place: {a} {x:g} {z:g} yaw {yaw:g}'); parked.discard(a)
            want = pose if pose in LOCO else 'idle'
            if poses.get(a, 'idle') != want: notes.append(f'pose: {a} {want}'); poses[a] = want
            f = FACE.get(face, 'neutral')
            if faces.get(a) != f: faces_n.append(f'face: {a} {f}'); faces[a] = f
            if pose not in LOCO and VERB.get(pose): acts[a] = VERB[pose]
        elif a not in parked:
            x, z = PARK[a]; notes.append(f'place: {a} {x} {z} yaw 0'); parked.add(a)
            if poses.get(a, 'idle') != 'idle': notes.append(f'pose: {a} idle'); poses[a] = 'idle'
    notes += faces_n
    if sh.get('tpl'): notes.append(f"tpl: {sh['tpl']}")
    if sh.get('cam') == 'topDown': pass
    elif sh.get('cam'): notes.append(sh['cam'])
    if sh.get('giant'):
        notes.append(f"giant: {sh['giant']}"); notes.append(f"gcam: {sh.get('gcam', 'frameC')}")
    elif sh.get('gcam') == 'frameC': notes.append('gcam: frameC')
    if sh.get('frost'):
        w, to, mode, at = sh['frost']; notes.append(f'frost: {w} {to} {mode} @ {at}')
    if sh.get('itmark'): notes.append(f"itmark @ {sh['itmark']}")
    want_ice = set(sh.get('ice', [])) | {a for a in st.get('ice', [])}
    want_ice = {a.lower() for a in want_ice}
    if sh['rows'][0] != 0:
        add = sorted(want_ice - ice_on); rem = sorted(ice_on - want_ice - set(a for a in [sh.get('frost', (0, 0))[1]] if a))
        if add: notes.append('ice: ' + ' '.join(add)); ice_on |= set(add)
        if rem and not sh.get('thaw'): notes.append('unice: ' + ' '.join(rem)); ice_on -= set(rem)
    if sh.get('thaw'): notes.append(f"thaw @ {sh['thaw']}")
    for kind, word in sh.get('fx', []): notes.append(f'fx: {kind} @ {word}')
    if st.get('look') == 'spring' or spring: pass
    if sh.get('note'): notes.append(sh['note'].replace(';', ' -').replace(',', ' '))
    verbs = [sh.get('verb', '-')]
    # other actors' acting verbs (previs poses): subject first, then `actor:verb`
    vlist = []
    for a, v in acts.items():
        vlist.append(v if a == sh['subj'] else f'{a}:{v}')
    vcol = '; '.join(vlist) if vlist else '-'
    subj_face = faces.get(sh['subj'], 'neutral')
    ecol = '-'
    vo = vo_of(sh['rows'])
    rows_md.append(f"| {i} | {c0:.2f}–{c1:.2f} | {esc(vo)} | {sh['mood']} | {sh['size']} | {sh['move']} | {sh['subj']} | {esc(vcol)} | {ecol} | {sh.get('effect', 'none')} | {esc('; '.join(notes))} |")
open('stories/sunset-game/BRIEF.md', 'w').write(hdr + '\n'.join(rows_md) + '\n')
print(len(SHOTS), 'shots')
