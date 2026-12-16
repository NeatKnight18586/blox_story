#!/usr/bin/env python3
"""sunset-game FIX ROUND (owner verdict on reel 1, LESSONS 0 'one fix round'): stories/sunset-game/BRIEF.md from the CUT table below + cues.json.
EVERY script line (68) gets its own cut (the hook line 1 gets three); cuts reuse a fixed list of camera SETUPS (setup = location + camera + subject,
cutting back to one is free). Each cut starts 2 frames before its line's first word (SPEC FLAG cutLead: 2 at 60 fps); the row's SYNC word
(PICTURE_LOCK) is the `sync @ word` note and the subject's verb + face land on it. Cameras are authored world cameras (`cam:` + `fov:` + `noframe`)
solved here from the subject's mark (no auto-framing), or the Giant kit cameras (`gcam:`). Re-run after cues change:  python3 stories/sunset-game/brief.py"""
import json, math, re
CUES = json.load(open('stories/sunset-game/cues.json'))
LINES = CUES['lines']
FPS, LEAD = 60, 2
ALL = ['hero', 'milo', 'grandma', 'teacher', 'ka', 'kb', 'kc', 'kd', 'ke', 'kf', 'kg', 'kh', 'ki', 'kk', 'kl', 'dad', 'mom', 'mail']
PARK = {a: (60 + 3 * i, -60) for i, a in enumerate(ALL)}
ORG = {'sunsetPlaza': (5.196, 0, -3), 'sunsetPlazaSpring': (5.196, 0, -3), 'beastClass': (0, 0, 2), 'homeDining': (0, 0, 3)}
GIANT_YAW = -58.5    # the view yaw (deg) from the plaza toward the Giant's face (frame C axis)

def words_of(line):  # cue words of a 1-based line
    return LINES[line - 1]['words']
def norm(w): return re.sub(r"[^a-z0-9']", '', w.lower())
def word_t(line, w, nth=1):
    k = 0
    for x in words_of(line):
        if norm(x['w']) == norm(w):
            k += 1
            if k == nth: return x['start']
    raise KeyError((line, w))

# ---- staging + camera solver. Every camera is solved from its subject's ACTUAL mark and facing at the sync word (anchor-relative x, z,
# yaw in degrees: an actor with yaw Y faces (sin Y, cos Y), the cycle convention), so a close-up always sees the face it frames.
GY = -58.5                 # bearing from the plaza toward the Giant's face (frame C axis)
AWAY = GY + 180            # bearing away from the Giant (an actor facing a camera that looks at the Giant)
def nrm(a): return (a + 180) % 360 - 180
def dirv(b): b = math.radians(b); return (math.sin(b), math.cos(b))
def bear(dx, dz): return math.degrees(math.atan2(dx, dz))
F = dirv(GY); RT = (-F[1], F[0])            # forward toward the Giant, screen-right for a camera looking at the Giant
def pos(u, v, b=(4.0, -30.0)): return (round(b[0] + RT[0] * u + F[0] * v, 3), round(b[1] + RT[1] * u + F[1] * v, 3))
def add(p, d, k): return (round(p[0] + d[0] * k, 3), round(p[1] + d[1] * k, 3))
RUN = 5.0                  # brief2spec CYCLES.run speed (studs/s)
SPEED = {'run': 5.0, 'walk': 1.7, 'sneak': 1.1, 'sprint': 8.0}

P = 'sunsetPlaza'; S = 'sunsetPlazaSpring'; C = 'beastClass'; H = 'homeDining'
HERO = (1.0, -32.0)
S0 = (18.5, -37.0)         # spring: on the grass beside the plaza (CC0 grass), close to frame C's lens
def hw(x, z): return (x, z - 3.0)          # homeDining world (x, z) -> anchor-relative (street anchor at [0, 0, 3])

# SETUPS (≤ 45; setup = location + camera rule + subject). cam kinds:
#  gcam  — the Giant kit camera · rel — from the subject: `bear` (absolute bearing subject->camera) or `off` (relative to its facing), distance d,
#  camera height cy, target height ty, fov, `side` (camera sidestep, studs) · ots — over A's shoulder to B · look — from A's shoulder along (yaw, pitch)
#  abs — world camera (anchor-relative xz) · top — top-down over a point.
SET = {
 'HOOK':     dict(loc=P, gcam='frameC', giant='HOOK_POWER'),
 'EYES':     dict(loc=P, gcam='ecu', giant='EYE_ECU'),
 'RUNKID':   dict(loc=P, giant='HOOK_POWER', rel=dict(bear=AWAY, d=7.5, cy=1.7, ty=3.0, fov=50)),           # a runner toward the lens, the Giant behind
 'MILORUN':  dict(loc=P, giant='HOOK_POWER', rel=dict(bear=AWAY - 8, d=7.6, cy=1.8, ty=3.1, fov=50)),
 'HERORUN':  dict(loc=P, giant='HOOK_POWER', rel=dict(bear=AWAY + 6, d=10.5, cy=1.3, ty=3.4, fov=52)),
 'HEROCU':   dict(loc=P, giant='HOOK_POWER', rel=dict(off=15, d=5.0, cy=5.0, ty=4.7, fov=38)),                  # hero close, town lights behind
 'HEROUP':   dict(loc=P, giant='HOOK_POWER', rel=dict(off=-20, d=4.8, cy=3.2, ty=4.9, fov=42)),                 # hero shouting up, low
 'HEROLOW':  dict(loc=P, giant='HOOK_POWER', rel=dict(bear=AWAY + 4, d=12.0, cy=1.0, ty=4.9, fov=50)),          # behind the hero, low: hero vs the Giant
 'LEANLOW':  dict(loc=P, giant='LEAN_DOWN', rel=dict(bear=AWAY + 4, d=11.0, cy=1.0, ty=5.4, fov=52)),
 'OTS':      dict(loc=P, giant='HOOK_POWER', look=dict(back=5.0, side=1.3, cy=4.6, yaw=GY, pitch=10, fov=55)),   # over the hero's shoulder up at the Giant
 'LINEUP':   dict(loc=P, giant='HOOK_POWER', abs=(pos(0.6, -11.0), 3.0, pos(0.6, 1.0), 2.6, 50)),
 'TOWN':     dict(loc=P, giant='HOOK_POWER', abs=(pos(0.0, -14.0), 5.0, pos(0.0, 8.0), 6.9, 55)),
 'BLOCK':    dict(loc=P, giant='HOOK_POWER', rel=dict(bear=AWAY + 18, d=4.8, cy=2.4, ty=2.2, fov=44)),
 'BANNER':   dict(loc=P, giant='HOOK_POWER', banner=True),
 'CLASS':    dict(loc=C, abs=((1.0, 3.0), 9.0, (-1.0, -8.2), 3.4, 50)),
 'TEACHCU':  dict(loc=C, rel=dict(off=-15, d=4.6, cy=4.9, ty=4.6, fov=36)),
 'TEACHOTS': dict(loc=C, ots=dict(a='hero', b='teacher', back=1.8, side=3.0, cy=7.0, ty=4.2, fov=42)),
 'CAKE':     dict(loc=H, abs=(hw(-2.0, 5.83), 4.57, hw(-2.0, 2.5), 3.55, 40)),
 'TABLE':    dict(loc=H, abs=(hw(-5.0, 8.5), 7.0, hw(-2.6, 0.0), 3.6, 46)),
 'PICK':     dict(loc=P, giant='HOOK_POWER', rel=dict(who='milo', off=60, d=5.0, cy=3.4, ty=3.6, fov=44)),  # low over the hero to Milo
 'MILOCU':   dict(loc=P, giant='HOOK_POWER', rel=dict(off=10, d=4.5, cy=4.0, ty=3.8, fov=38)),
 'HEROCU2':  dict(loc=P, giant='HOOK_POWER', rel=dict(off=-12, d=5.0, cy=5.0, ty=4.7, fov=38)),
 'GROAN':    dict(loc=P, giant='HOOK_POWER', rel=dict(who='kd', off=0, d=8.0, cy=3.0, ty=2.6, fov=46)),
 'KNEEL':    dict(loc=P, giant='HOOK_POWER', rel=dict(off=-25, d=4.8, cy=1.9, ty=1.5, fov=44)),
 'ANGEL':    dict(loc=P, top=dict(h=7.5, fov=44)),
 'DOOR':     dict(loc=H, abs=(hw(7.9, 9.4), 4.6, hw(7.9, 0.7), 3.4, 44)),                                          # dollhouse two-shot at the barn door
 'GRANCU':   dict(loc=H, rel=dict(off=0, d=4.4, cy=4.9, ty=4.7, fov=38)),
 'DOOROUT':  dict(loc=H, ots=dict(a='hero', b='milo', back=2.6, side=-2.2, cy=6.3, ty=4.0, fov=40)),                # over the hero, out of the barn door to Milo
 'HEROIN':   dict(loc=H, rel=dict(off=25, d=4.6, cy=5.0, ty=4.8, fov=38)),                                         # hero at the door from the yard, warm room behind
 'MOUTH':    dict(loc=P, gcam='mouth', giant='HOOK_POWER'),
 'WHISPER':  dict(loc=P, giant='HOOK_POWER', rel=dict(bear=AWAY, d=7.4, cy=3.6, ty=3.3, fov=46)),
 'SUN':      dict(loc=P, sun=True),
 'HIT':      dict(loc=P, giant='HOOK_POWER', rel=dict(bear=AWAY - 30, d=9.0, cy=2.4, ty=2.6, fov=44)),                   # Milo from the side: the letters reach his back
 'WHISTLE':  dict(loc=P, giant='HOOK_POWER', rel=dict(off=15, d=3.4, cy=5.1, ty=4.9, fov=38)),
 'HAND':     dict(loc=P, giant='HOOK_POWER', rel=dict(off=55, d=4.8, cy=4.4, ty=3.6, fov=42)),
 'HUNCH':    dict(loc=P, gcam='plaza', giant='TIRED_HUNCH'),
 'ITMARK':   dict(loc=P, gcam='plaza', giant='IT_MARK'),
 'TOP':      dict(loc=P, top=dict(h=15.0, fov=44)),
 'NAME':     dict(loc=P, giant='HOOK_POWER', rel=dict(off=10, d=3.6, cy=6.2, ty=4.5, fov=42)),
 'THAW':     dict(loc=P, giant='HOOK_POWER', abs=(pos(0.0, -17.0), 11.0, pos(0.0, 5.0), 2.4, 56)),
 'KNEELG':   dict(loc=P, gcam='frameC', giant='KNEEL_SMILE'),
 'SPRWIDE':  dict(loc=S, gcam='frameC'),
 'SPRFALL':  dict(loc=S, rel=dict(off=25, d=7.0, cy=3.4, ty=0.8, fov=44)),
 'SPRTOP':   dict(loc=S, top=dict(h=7.0, fov=44)),
 'GRANDOOR': dict(loc=H, rel=dict(off=20, d=7.0, cy=4.4, ty=4.0, fov=42)),
 'GRANCU2':  dict(loc=H, rel=dict(off=20, d=4.2, cy=5.0, ty=4.8, fov=36)),
}

# ---- CUTS: (line, setup, mood, size, move, subject, sync word, ...). cast: who -> (x, z, yaw) | ('run', x, z, yaw[, 'stop']) | None (parked).
# A runner's (x, z) is its mark AT THE SYNC WORD (brief.py back-solves the start); 'stop' halts it on the sync word (a frost hit, a fall).
def R(line, setup, mood, size, move, subj, sync, verb='-', expr='-', effect='none', see=None, n=(), word=None, **kw):
    return dict(line=line, word=word, setup=setup, mood=mood, size=size, move=move, subj=subj, sync=sync, verb=verb, expr=expr, effect=effect, see=see or [subj], n=list(n), **kw)

HOOKCAST = {'hero': (0.83, -32.23, -90), 'milo': (4.2, -25.5, 125, 'run'), 'ka': (11.8, -26.19, 116.2), 'kb': (8.87, -30.59, 119.8), 'kc': (7.73, -20.97, 154)}
M_FREEZE = pos(-3.0, 6.0); M_FREEZE2 = pos(-4.6, 9.5); M_MILO = pos(-1.2, -0.6); M_HIT = pos(-7.0, 1.0)
KB = pos(-2.2, 3.0); MOMP = add(add(KB, F, 1.3), RT, 1.6)
LINE = {'ka': pos(-2.6, 1.0), 'kc': pos(-1.3, 1.0), 'kd': pos(0.0, 1.0), 'ke': pos(1.3, 1.0)}
CL = dict(hero=(2.5, -3.8), teacher=(-2.0, -8.2))      # classroom marks (anchor-relative; anchor [0, 0, 2])
GR = hw(7.0, 0.6); HD = hw(9.4, 0.5)                  # grandma / hero at the barn door (home)
PK_H = pos(1.4, -2.0); PK_M = pos(-0.4, 1.6)
TOPC = (M_HIT[0], round(M_HIT[1] - 4.2, 3))
def topgrid():
    g = {'hero': (TOPC[0], TOPC[1], AWAY)}; ks = ['ka', 'kb', 'kc', 'kd', 'ke', 'kf', 'kh', 'kk', 'kl', 'milo']
    slots = [(-2.4, -4.2), (2.4, -4.2), (-2.4, -1.4), (2.4, -1.4), (-2.4, 1.4), (2.4, 1.4), (-2.4, 4.2), (2.4, 4.2), (0.0, -4.2), (0.0, 4.2)]
    for k, (dx, dz) in zip(ks, slots): g[k] = (round(TOPC[0] + dx, 2), round(TOPC[1] + dz, 2), AWAY + 7 * dx)
    return g
TOPG = topgrid()
B_HAND = add(M_HIT, dirv(AWAY), 1.9)
def facing(a, b): return round(bear(b[0] - a[0], b[1] - a[1]), 1)

CUTS = [
 # HOOK 0-6 s
 R(1, 'HOOK', 'awe', 'wide', 'push', 'hero', 'world', see=['HOOK_POWER', 'hero'], cast=HOOKCAST,
   faces={'hero': 'neutral', 'milo': 'panic', 'ka': 'shock', 'kb': 'shock', 'kc': 'shock'}, n=['push: .9', 'ice: ka kb kc', 'gpulse @ world'], others={'hero': 'look_around @ world'}),
 R(1, 'EYES', 'awe', 'ecu', 'push', 'hero', 'Giant', word='the', see=['HOOK_POWER'], n=['gturn: 2 @ says']),
 R(1, 'RUNKID', 'tension', 'wide', 'push', 'ki', 'freeze', word='name', verb='reach_for @ freeze', expr='terrified @ you', see=['ki', 'HOOK_POWER'],
   cast={'ki': ('run', M_FREEZE[0], M_FREEZE[1], AWAY + 12, 'stop'), 'kd': ('run', *pos(-5.0, 7.5), AWAY - 10), 'hero': None, 'milo': None, 'ka': None, 'kb': None, 'kc': None},
   faces={'kd': 'panic', 'ki': 'panic'}, n=['frost: LULU ki hit @ freeze', 'hold: 2']),
 R(2, 'MILORUN', 'tension', 'wide', 'push', 'milo', 'spring', expr='panic @ spring', see=['milo', 'HOOK_POWER'], cast={'milo': ('run', M_MILO[0], M_MILO[1], AWAY - 14), 'kd': None}, others={'milo': 'look_around @ spring'}),
 R(3, 'HEROCU', 'emotion', 'close', 'push', 'hero', 'best', verb='look_around @ Tonight', expr='warm @ best', see=['hero'], cast={'hero': (HERO[0], HERO[1], GY), 'milo': None}, n=['push: .88']),
 # SETUP 6-37 s
 R(4, 'HEROCU', 'emotion', 'close', 'push', 'hero', 'Nobody', verb='shrug @ Nobody', expr='neutral @ Nobody', see=['hero'], n=['push: .9']),
 R(5, 'OTS', 'tension', 'medium', 'push', 'hero', "can't", verb='arms_cross @ only', expr="determined @ can't", see=['hero', 'HOOK_POWER'], n=['frost: NOBODY hero crumble @ only', 'gturn: -2 @ Giant', 'gpulse @ Giant']),
 R(6, 'LINEUP', 'comedy', 'wide', 'push', 'kk', 'picked', verb='point @ never', expr='smirk @ never', see=['hero', 'kk', 'ka', 'kc', 'kd', 'ke'],
   cast={**{k: (p[0], p[1], AWAY) for k, p in LINE.items()}, 'hero': (*pos(1.9, -3.6), AWAY - 15), 'kk': (*pos(-2.6, -2.4), GY + 25), 'kf': (*pos(-0.4, -1.2), GY - 30)}, n=['unice: ka kb kc'],
   faces={'hero': 'sad_soft', 'ka': 'grin', 'kc': 'smile', 'kd': 'smile', 'ke': 'smile', 'kf': 'smirk'}, others={'kf': 'point @ picked', 'ka': 'cheer @ picked', 'hero': 'shrug @ picked'}),
 R(7, 'TOWN', 'fun', 'wide', 'drone', 'kc', 'tag', see=['kc', 'ka', 'kb', 'milo', 'HOOK_POWER'],
   prim='all', cast={'milo': ('walk', *pos(-1.0, -3.0), GY + 10), 'ka': ('run', *pos(1.6, 2.0), GY - 20), 'kb': ('run', *pos(-1.8, 3.0), AWAY + 25), 'kc': ('walk', *pos(0.8, -4.5), AWAY - 20),
         'kd': ('run', *pos(2.4, 5.0), GY + 30), 'ke': ('run', *pos(-2.4, 6.0), AWAY), 'dad': (*pos(-3.6, -4.0), GY + 30), 'mom': (*pos(3.6, -3.0), GY - 30), 'mail': (*pos(4.2, 3.0), GY - 40),
         'hero': None, 'kf': None, 'kk': None},
   faces={'milo': 'grin', 'kb': 'laugh', 'kc': 'grin', 'ke': 'grin', 'dad': 'smile', 'mom': 'smile', 'mail': 'smile'}, others={'dad': 'cheer @ Giant', 'mom': 'point @ tag'}),
 R(8, 'BLOCK', 'tension', 'close', 'push', 'kb', 'sleep', see=['kb', 'mom'], cast={'kb': (KB[0], KB[1], AWAY), 'mom': (MOMP[0], MOMP[1], facing(MOMP, KB)), 'milo': None, 'ka': None, 'kc': None, 'kd': None, 'ke': None, 'dad': None, 'mail': None},
   faces={'kb': 'sleepy', 'mom': 'warm'}, others={'mom': 'reach_for @ sleep'}, n=['ice: kb']),
 R(9, 'BANNER', 'tension', 'insert', 'push', 'hero', 'left', see=['banner'], cast={'kb': None, 'mom': None}, n=['unice: kb']),
 # school
 R(10, 'CLASS', 'comedy', 'wide', 'push', 'teacher', 'roll', verb='look_around @ roll', see=['teacher', 'hero'],
   cast={'hero': (CL['hero'][0], CL['hero'][1], 180), 'teacher': (CL['teacher'][0], CL['teacher'][1], 10), 'ke': (-1.5, -3.8, 180), 'kf': (-4.5, -3.8, 180), 'kc': (5.5, -3.8, 180)},
   faces={'teacher': 'neutral', 'hero': 'neutral', 'ke': 'neutral', 'kf': 'neutral', 'kc': 'neutral'}),
 R(11, 'TEACHCU', 'comedy', 'close', 'push', 'teacher', 'Nobody', verb='look_around @ Nobody', expr='thinking @ Nobody', see=['teacher', 'glasses']),
 R(12, 'TEACHOTS', 'comedy', 'medium', 'push', 'teacher', 'here', verb='look_around @ here', expr='neutral @ here', see=['teacher', 'hero'], others={'hero': 'reach_for @ here'}, faces={'hero': 'determined'}, n=['hold: 1.2']),
 R(13, 'CLASS', 'comedy', 'wide', 'push', 'teacher', 'laughs', verb='cheer @ laughs', expr='laugh @ laughs', see=['teacher', 'hero'], faces={'ke': 'laugh', 'kf': 'laugh', 'kc': 'laugh', 'hero': 'embarrassed'}, others={'ke': 'facepalm @ laughs', 'kc': 'cheer @ laughs', 'hero': 'reach_for @ Even'}),
 # home: the cake
 R(14, 'CAKE', 'emotion', 'insert', 'push', 'hero', 'twelve', see=['cake'], cast={'hero': (-3.6, -4.0, 0), 'grandma': (-0.6, -3.8, -10)}, faces={'hero': 'neutral', 'grandma': 'warm'}, n=['push: .82']),
 R(15, 'TABLE', 'emotion', 'medium', 'push', 'hero', 'born', verb='shrug @ born', expr='sad_soft @ born', see=['hero', 'grandma', 'cake'], others={'grandma': 'reach_for @ winter'}),
 # team pick: Milo
 R(16, 'PICK', 'emotion', 'medium', 'push', 'milo', 'Milo', verb='point @ Milo', expr='grin @ Milo', see=['milo', 'hero'],
   cast={'hero': (PK_H[0], PK_H[1], facing(PK_H, PK_M)), 'milo': (PK_M[0], PK_M[1], facing(PK_M, PK_H)), 'kd': (*pos(-2.2, 3.6), AWAY), 'ke': (*pos(1.4, 4.0), AWAY), 'grandma': None}, faces={'hero': 'sad_soft', 'kd': 'neutral', 'ke': 'neutral'}, others={'kd': 'arms_cross @ Only'}),
 R(17, 'MILOCU', 'emotion', 'close', 'push', 'milo', 'pick', verb='point @ pick', expr='grin @ pick', see=['milo']),
 R(18, 'HEROCU2', 'emotion', 'close', 'push', 'hero', 'Milo', verb='point @ Milo', expr='smile @ Milo', see=['hero']),
 R(19, 'GROAN', 'comedy', 'wide', 'push', 'kd', 'nobody', verb='facepalm @ groans', expr='disgust @ groans', see=['kc', 'kd', 'ke'],
   cast={'kc': (*pos(-1.9, 3.2), AWAY + 12), 'kd': (*pos(0.0, 3.6), AWAY), 'ke': (*pos(1.9, 3.2), AWAY - 12), 'hero': None, 'milo': None},
   faces={'kc': 'sad_soft', 'ke': 'nervous_laugh'}, others={'kc': 'shrug @ nobody', 'ke': 'facepalm @ nobody'}),
 R(20, 'KNEEL', 'emotion', 'medium', 'push', 'milo', 'grass', verb='knees_collapse @ never', expr='thinking @ grass', see=['milo'], cast={'milo': (*pos(0.0, 1.0), AWAY + 25), 'kc': None, 'kd': None, 'ke': None}),
 R(21, 'ANGEL', 'emotion', 'medium', 'push', 'milo', 'once', expr='smile @ roll', see=['milo'], n=['lie: milo angel @ wants', 'push: .93']),
 # home: grandma pulls him in
 R(22, 'DOOR', 'emotion', 'medium', 'push', 'grandma', 'inside', verb='tug_pull @ pulls', expr='determined @ pulls', see=['grandma', 'hero'],
   cast={'grandma': (GR[0], GR[1], 60), 'hero': ('run', 8.7, hw(0, 0.9)[1], -90, 'stop'), 'milo': None}, faces={'hero': 'shock'}),
 R(23, 'GRANCU', 'emotion', 'close', 'push', 'grandma', 'here', verb='reach_for @ here', expr='warm @ Giant', see=['grandma'], cast={'grandma': (GR[0], GR[1], 20), 'hero': (8.4, hw(0, -1.4)[1], -110)}),
 R(24, 'DOOROUT', 'emotion', 'medium', 'push', 'milo', 'pick', verb='point @ pick', expr='grin @ waves', see=['milo', 'hero'],
   cast={'hero': (HD[0], HD[1], 90), 'milo': (17.0, hw(0, 2.4)[1], -100), 'grandma': (6.2, hw(0, 0.0)[1], 90)}, faces={'hero': 'sad_soft'}, others={'milo': 'cheer @ waves'}),
 R(25, 'HEROIN', 'emotion', 'close', 'push', 'hero', 'Milo', verb='reach_for @ Milo', expr='sad_soft @ Milo', see=['hero']),
 R(26, 'DOOR', 'tension', 'medium', 'push', 'hero', 'free', verb='tug_pull @ free', expr='determined @ free', see=['hero', 'grandma'],
   cast={'hero': (8.4, hw(0, 0.9)[1], 90), 'grandma': (GR[0], GR[1], 60), 'milo': None}, faces={'grandma': 'shock'}, others={'grandma': 'reach_for @ free'}),
 # the game at sunset: the Giant
 R(27, 'HERORUN', 'awe', 'wide', 'push', 'hero', 'sunset', expr='determined @ sunset', see=['hero', 'HOOK_POWER'], cast={'hero': ('run', *pos(0.4, -1.4), AWAY - 6), 'grandma': None}, others={'hero': 'look_around @ sunset'}, n=['gpulse @ sunset']),
 R(28, 'HOOK', 'awe', 'wide', 'push', 'hero', 'shakes', see=['HOOK_POWER', 'hero'], effect='impact',
   cast={**{k: (v[0], v[1], GY) for k, v in HOOKCAST.items()}}, faces={'milo': 'shock', 'ka': 'terrified', 'kb': 'shock', 'kc': 'shock', 'hero': 'shock'},
   others={'milo': 'gasp_step_back @ shakes', 'ka': 'gasp_step_back @ shakes', 'kc': 'flinch @ shakes', 'hero': 'flinch @ shakes'}, n=['fx: shake @ shakes', 'push: .94']),
 R(29, 'HEROLOW', 'awe', 'wide', 'crane', 'hero', 'mountain', verb='gasp_step_back @ walks', expr='awe_small @ Giant', see=['HOOK_POWER', 'hero'], cast={'hero': (HERO[0], HERO[1], GY), 'milo': None, 'ka': None, 'kb': None, 'kc': None}, n=['gturn: 3 @ walks', 'gpulse @ mountain']),
 R(30, 'EYES', 'awe', 'ecu', 'push', 'hero', 'ice', see=['HOOK_POWER'], n=['gpulse @ Glowing']),
 R(31, 'RUNKID', 'tension', 'wide', 'push', 'kg', 'Crack', verb='reach_for @ Crack', expr='terrified @ name', effect='impact', see=['kg', 'HOOK_POWER'],
   cast={'kg': ('run', M_FREEZE2[0], M_FREEZE2[1], AWAY + 12, 'stop'), 'kd': ('run', *pos(-7.0, 12.0), AWAY - 10), 'hero': None, 'milo': None, 'ka': None, 'kb': None, 'kc': None}, faces={'kd': 'panic', 'kg': 'panic'}, n=['frost: JUNI kg hit @ Crack', 'hold: 2']),
 R(32, 'HEROLOW', 'tension', 'wide', 'push', 'hero', 'roars', verb='gasp_step_back @ roars', expr='shock @ roars', see=['HOOK_POWER', 'hero'], cast={'hero': (HERO[0], HERO[1], GY), 'kd': None}, n=['gturn: -3 @ turns', 'gpulse @ roars']),
 R(33, 'MOUTH', 'tension', 'medium', 'crashZoom', 'hero', 'NOBODY', effect='crash', see=['HOOK_POWER'], n=['frost: NOBODY hero crumble @ NOBODY', 'gpulse @ NOBODY']),
 R(34, 'OTS', 'tension', 'medium', 'push', 'hero', 'apart', verb='flinch @ fly', expr='determined @ apart', see=['hero', 'HOOK_POWER']),
 R(35, 'WHISPER', 'tension', 'medium', 'push', 'hero', 'escapes', verb='shrug @ escapes', expr='thinking @ escapes', see=['hero', 'kc', 'ke'],
   cast={'hero': (HERO[0], HERO[1], AWAY), 'kc': (*add(add(HERO, RT, 1.5), F, 0.9), AWAY - 50), 'ke': (*add(add(HERO, RT, -1.5), F, 0.9), AWAY + 50)},
   faces={'kc': 'nervous_laugh', 'ke': 'thinking'}, others={'kc': 'shrug @ Everyone', 'ke': 'shrug @ nobody'}),
 R(36, 'SUN', 'tension', 'insert', 'push', 'hero', 'mountain', see=['sun'], cast={'kc': None, 'ke': None}),
 R(37, 'MILORUN', 'tension', 'wide', 'push', 'milo', 'last', expr='panic @ last', see=['milo', 'HOOK_POWER'],
   cast={'milo': ('run', M_MILO[0], M_MILO[1], AWAY - 14), 'ka': (*pos(3.2, 2.0), AWAY + 20), 'kb': (*pos(-3.4, 3.0), AWAY - 15), 'kc': (*pos(3.0, 6.0), AWAY), 'kd': (*pos(-3.6, 6.5), AWAY + 30), 'hero': (*pos(2.6, -6.0), GY)},
   n=['ice: ka kb kc kd'], others={'milo': 'look_around @ running'}),
 R(38, 'MOUTH', 'tension', 'medium', 'crashZoom', 'milo', 'MILO', effect='crash', see=['HOOK_POWER'], n=['gturn: 5 @ MILO', 'gpulse @ MILO']),
 R(39, 'HIT', 'tension', 'wide', 'push', 'milo', 'Crack', verb='reach_for @ Crack', expr='shock @ letters', effect='impact', see=['milo'],
   cast={'milo': ('run', M_HIT[0], M_HIT[1], AWAY, 'stop'), 'hero': None}, n=['frost: MILO milo hit @ Crack', 'hold: 3']),
 R(40, 'WHISTLE', 'emotion', 'close', 'push', 'dad', 'seconds', verb='point @ seconds', expr='determined @ whistle', see=['dad', 'whistle'], cast={'dad': (*pos(-3.4, -1.5), AWAY)}),
 R(41, 'HAND', 'emotion', 'close', 'push', 'hero', 'never', verb='reach_for @ spring', expr='sad_soft @ never', see=['hero', 'milo'], cast={'hero': (B_HAND[0], B_HAND[1], GY), 'dad': None, 'ka': None, 'kb': None, 'kc': None, 'kd': None}),
 R(42, 'EYES', 'tension', 'ecu', 'push', 'hero', 'again', see=['HOOK_POWER'], n=['gturn: -2 @ find', 'gpulse @ again']),
 R(43, 'LEANLOW', 'emotion', 'medium', 'push', 'hero', 'NOBODY', verb='flinch @ NOBODY', expr='shock @ NOBODY', see=['hero', 'LEAN_DOWN'], cast={'hero': (HERO[0], HERO[1], GY)}, n=['frost: NOBODY hero crumble @ NOBODY', 'gpulse @ NOBODY']),
 # the twist: slower
 R(44, 'HEROCU', 'emotion', 'close', 'push', 'hero', 'threat', verb="look_around @ isn't", expr='thinking @ threat', see=['hero'], n=['push: .85']),
 R(45, 'LEANLOW', 'emotion', 'medium', 'push', 'hero', 'me', verb='gasp_step_back @ me', expr='gasp @ me', see=['hero', 'LEAN_DOWN'], n=['gturn: 1.5 @ calling']),
 R(46, 'HEROIN', 'emotion', 'close', 'push', 'hero', 'twelve', verb='reach_for @ night', expr='sad_soft @ twelve', see=['hero'], cast={'hero': (HD[0], HD[1], 90)}, n=['push: .85']),
 R(47, 'HUNCH', 'emotion', 'wide', 'push', 'hero', 'hunting', see=['TIRED_HUNCH'], cast={'hero': (HERO[0], HERO[1], GY)}, n=['gturn: -1.5 @ hunting']),
 R(48, 'ITMARK', 'emotion', 'wide', 'push', 'hero', 'It', see=['IT_MARK'], n=['itmark @ It', 'gpulse @ It']),
 R(49, 'TOP', 'awe', 'wide', 'push', 'hero', 'freeze', verb='look_around @ end', see=['hero', 'ka', 'kb', 'kc', 'kd', 'ke', 'kf', 'kg', 'kh', 'ki', 'milo'], cast=TOPG,
   n=['ice: ka kb kc kd ke kf kh kk kl milo', 'push: .92']),
 R(50, 'HEROCU', 'emotion', 'close', 'push', 'hero', 'winter', verb='look_around @ winter', expr='sad_soft @ winter', see=['hero'], cast={'hero': (*add(TOPC, F, 8.0), GY)}, n=['fx: snow @ winter', 'push: .8']),
 R(51, 'HEROCU', 'emotion', 'close', 'push', 'hero', 'me', verb='gasp_step_back @ me', expr='shock @ me', see=['hero'], n=['push: .86']),
 R(52, 'NAME', 'emotion', 'close', 'push', 'hero', 'name', verb='shrug @ fault', expr='sad_soft @ name', see=['hero']),
 R(53, 'BANNER', 'emotion', 'insert', 'push', 'hero', 'left', see=['banner']),
 R(54, 'TOWN', 'awe', 'wide', 'push', 'hero', 'standing', verb='arms_cross @ standing', see=['hero', 'HOOK_POWER'],
   cast={'hero': (*pos(0.2, -5.6), AWAY + 10), 'ka': (*pos(-2.6, -1.5), AWAY), 'kb': (*pos(2.4, -1.0), AWAY + 20), 'kc': (*pos(-1.2, 2.5), AWAY - 10), 'kd': (*pos(1.6, 3.5), AWAY), 'ke': (*pos(-3.4, 4.5), AWAY + 15),
         'kf': None, 'kh': None, 'kk': None, 'kl': None}, n=['push: .92']),
 # climax
 R(55, 'HEROLOW', 'tension', 'wide', 'push', 'hero', 'stay', verb='arms_cross @ stay', expr='determined @ stay', see=['hero', 'HOOK_POWER'], cast={'hero': (HERO[0], HERO[1], GY), 'kd': None, 'ke': None}, n=['push: .85']),
 R(56, 'HEROUP', 'tension', 'close', 'push', 'hero', "Nobody's", verb="point @ Nobody's", expr="yell @ Nobody's", see=['hero']),
 R(57, 'WHISTLE', 'awe', 'close', 'push', 'dad', 'blows', verb='cheer @ blows', expr='smile @ blows', see=['dad', 'whistle'], cast={'dad': (*pos(-3.4, -1.5), AWAY)}, n=['fx: ring @ blows']),
 R(58, 'THAW', 'awe', 'wide', 'crane', 'hero', 'bursts', prim='all', see=['hero', 'milo', 'ka', 'kb', 'kc', 'kd', 'ke'],
   cast={'hero': (1.0, -32.0, GY), 'ka': (11.8, -26.19, 116.2), 'kb': (8.87, -30.59, 119.8), 'kc': (7.73, -20.97, 154), 'kd': (3.5, -28.0, 110), 'ke': (6.0, -34.0, 130), 'dad': None},
   n=['thaw @ Every', 'fx: shockwave @ bursts']),
 R(59, 'KNEELG', 'payoff', 'wide', 'push', 'hero', 'smiles', verb='cheer @ smiles', expr='smile @ kneels', see=['KNEEL_SMILE', 'hero'], faces={'milo': 'awe_small', 'ka': 'awe_small', 'kb': 'awe_small', 'kc': 'smile'}, others={'ka': 'cheer @ smiles'}, n=['unice: ka kb kc kd ke kf kg kh ki kk kl milo', 'gpulse @ smiles']),
 R(60, 'KNEELG', 'payoff', 'wide', 'crane', 'hero', 'snow', verb='look_around @ home', expr='awe_small @ snow', see=['KNEEL_SMILE'], n=['fx: snow @ snow', 'gturn: 2 @ blows']),
 # spring payoff (on the grass beside the plaza)
 R(61, 'SPRFALL', 'comedy', 'medium', 'push', 'milo', 'grass', verb='trip_fall @ grass', expr='laugh @ grass', see=['milo'], cast={'milo': ('walk', S0[0], S0[1], 150, 'stop'), 'hero': (S0[0] + 2.6, S0[1] + 1.4, -110), 'ka': None, 'kb': None, 'kc': None, 'kd': None, 'ke': None}, faces={'hero': 'grin'}, others={'hero': 'cheer @ grass'}, n=['hold: 2']),
 R(62, 'SPRTOP', 'comedy', 'medium', 'push', 'milo', 'laughing', expr='laugh @ lies', see=['milo'], cast={'milo': (S0[0], S0[1], 180)}, n=['lie: milo laugh @ lies', 'push: .93']),
 R(63, 'SPRTOP', 'payoff', 'close', 'push', 'milo', 'pick', verb='point @ pick', expr='grin @ pick', see=['milo'], cast={'hero': (S0[0] + 1.7, S0[1] + 1.2, -120)}, toph=7.0, n=['lie: milo back @ I', 'push: .94']),
 R(64, 'SPRTOP', 'payoff', 'medium', 'push', 'hero', 'back', expr='grin @ back', see=['hero', 'milo'], cast={'hero': (S0[0] + 2.0, S0[1], 180)}, topat=(S0[0] + 1.0, S0[1]), toph=11.0, n=['lie: milo back @ Nobody', 'lie: hero back @ back', 'push: .94']),
 R(65, 'GRANDOOR', 'emotion', 'medium', 'push', 'grandma', 'door', verb='reach_for @ door', expr='warm @ door', see=['grandma'], cast={'grandma': (9.3, hw(0, 0.5)[1], 90), 'hero': None, 'milo': None}, n=['fx: petals @ door']),
 R(66, 'GRANCU', 'emotion', 'close', 'push', 'grandma', 'surprised', verb='arms_cross @ surprised', expr='smirk @ surprised', see=['grandma']),
 R(67, 'SPRWIDE', 'awe', 'wide', 'push', 'hero', 'freeze', see=['hero', 'milo', 'ka', 'kb', 'kc'],
   cast={'hero': (S0[0] - 1.0, S0[1] + 1.0, 100), 'milo': ('run', S0[0] + 1.5, S0[1] + 3.5, 60), 'ka': ('run', S0[0] - 3.0, S0[1] + 5.0, 150), 'kb': ('run', S0[0] + 3.5, S0[1] - 0.5, -30), 'kc': ('run', S0[0] - 2.0, S0[1] - 2.5, 200), 'grandma': None},
   faces={'ka': 'laugh', 'kb': 'grin', 'kc': 'laugh', 'milo': 'laugh', 'hero': 'smile'}, others={'hero': 'cheer @ freeze'}, n=['fx: petals @ freeze', 'push: .97']),
 R(68, 'SPRTOP', 'payoff', 'medium', 'push', 'hero', 'world', expr='smile @ melted', see=['hero', 'milo'], cast={'hero': (S0[0] + 2.0, S0[1], 180), 'milo': (S0[0], S0[1], 180), 'ka': None, 'kb': None, 'kc': None},
   topat=(S0[0] + 1.0, S0[1]), toph=10.5, faces={'milo': 'laugh'}, n=['lie: hero back @ Mine', 'lie: milo laugh @ Mine', 'push: .95']),
]

# ---- props (engine/sunsetprops.js, opt-in WORLD `sunset props`): world positions are world coords; attachments ride the actor's pivots
def line_t(i): return LINES[i - 1]['start']
def line_end(i): return LINES[i] ['start'] if i < len(LINES) else CUES['duration'] + .85
POP = ORG[P]
BANNER_AT, BANNER_YAW = (-2.0, -24.0), -150
_hw = (HERO[0] + POP[0], HERO[1] + POP[2]); _sd = dirv(GY + 22)
SUN_AT = (round(_hw[0] + _sd[0] * 520, 1), round(_hw[1] + _sd[1] * 520, 1))   # beside the Giant, on the mountain's flank (bearing GY + 22)
SUN_SINK = [[0, 190.0], [line_t(36) - .2, 125.0], [line_t(36) + .9, 100.0], [line_t(36) + 1.6, 88.0]]
SUN_SYNC_Y = 100.0
PROPS = [
 {'id': 'banner', 'kind': 'banner', 'at': [BANNER_AT[0] + POP[0], 0, BANNER_AT[1] + POP[2]], 'yaw': BANNER_YAW, 'windows': [[line_t(9) - .1, line_end(9)], [line_t(53) - .1, line_end(53)]]},
 {'id': 'cake', 'kind': 'cake', 'at': [-2.0, 3.05, -0.5 + 3], 'scale': .85, 'lit': line_t(15) - .05, 'from': line_t(14) - .1, 'until': line_end(15)},
 {'id': 'clipboard', 'kind': 'clipboard', 'attach': {'actor': 'teacher', 'pivot': 'leftShoulder', 'offset': [0.15, -1.7, 0.55], 'rot': [-70, 0, 0]}, 'from': line_t(10) - .1, 'until': line_end(13)},
 {'id': 'glasses', 'kind': 'glasses', 'attach': {'actor': 'teacher', 'pivot': 'head', 'offset': [0, 0.66, 0.62], 'rot': [0, 0, 0]}, 'from': line_t(10) - .1, 'until': line_end(13)},
 {'id': 'whistle', 'kind': 'whistle', 'attach': {'actor': 'dad', 'pivot': 'head', 'offset': [0.05, 0.32, 0.72], 'rot': [0, -90, 0]}, 'windows': [[line_t(40) - .1, line_end(40)], [line_t(57) - .1, line_end(57)]], 'scale': 1.2},
 {'id': 'sun', 'kind': 'sun', 'at': [SUN_AT[0], 190.0, SUN_AT[1]], 'scale': 15, 'sink': SUN_SINK, 'until': line_end(36) + .2},
]
LIFE = {'breathe': {'amp': .004, 'period': 3.4}, 'pulseGain': 1.8}
FROST = {'cap': 3.0, 'apex': .06, 'crumbleNear': 4.0}
CC0 = {'cobble': {'set': 'cobblestone', 'tile': 3.0}, 'grass': {'set': 'city_grass', 'tile': 4.0, 'tint': '#a8e07a'}}

# ---- BRIEF.md
def esc(s): return s.replace('|', '\\|')
hdr = f'''# EPISODE BRIEF: sunset-game ("The Sunset Game") — FIX ROUND (reel 2). Every script line is its own cut ({{n}} cuts, {{ns}} setups), written by stories/sunset-game/brief.py

SPEC FLAGS (all opt-in, set on this episode): `format: 6`, `acting: 6`, `rig: 'r6'`, `twos: false`, `post: 'cine'`, `camera: 'cine'`, `grade: 'clear'`, `moodLight: 'neutral'`, `ruleProfile: 'reel'`, `fps: 60`, `cutLead: 2`.

## META
- slug: sunset-game
- title: In This World, If The Giant Says Your Name, You FREEZE 🥶 #shorts #roblox
- pinned comment: When did you realize the Giant was calling HIM? 👀 Did you find the loophole before me?
- comment question: When did you realize the Giant was calling HIM? 👀
- clear: close insert ecu
- length target: voice 110.78 s (owner recording 109.78 s + 1.0 s pre-twist silence) -> end 111.63 s (last word + 0.85)

## PREMISE
- feeling: the loneliest kid in the game is the reason it never ends
- rule line: "In this world, if the Giant says your *name*, you freeze." (the Brief keeps the script's own words)
- hero weakness: nobody can freeze him, so the game never ends (he is the winter)
- loved one: Milo · LEAD (the only kid who ever picks him)
- loophole: "Nobody's left." (his own name ends the game)
- clue plants: 39.5 s Grandma "The Giant can't see you in here." (the comforting lie) · 74 s "Every night. For twelve years."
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
- note: sunsetPlazaSpring is the same plaza page at look4 dawn (the village unsnowed, CC0 cobblestone + grass), no Giant, no ice
- locations: sunsetPlaza, beastClass, homeDining, sunsetPlazaSpring
- setting: a snowbound hillside town at the winter sunset; the ICE GIANT rises behind the mountain ridge; school (beastClass) and home (homeDining)
- palette: blue hour (frame C look: cold Giant, warm lanterns and windows), the low sun sinks behind the mountain (gone at "The sun touches the mountain"), spring dawn gold at the end
- COLOUR SCRIPT: act 1 (0-37 s) cold blue hour + the low sun · act 2 (37-62 s) the Giant, the sun touches the mountain · blue hour after · payoff (97-111 s) dawn gold: grass, petals, the brightest held frame
- cc0 ground: {json.dumps(CC0)}
- sunset props: {json.dumps(PROPS)}
- giant life: {json.dumps(LIFE)}
- frost style: {json.dumps(FROST)}

## PAYOFF SHOT
- shows: HERO + MILO two-shot lying in the spring grass, held
- hold length: ends 0.85 s after the last word
- light: dawn, the brightest of the episode

## CHECKS
- [x] hero on screen by 0:05 (frame 0)
- [x] loved one named and on screen by 0:40 (Milo running at 3.1 s, named at 26.5 s)
- [x] clue shown twice (second wider)
- [x] final shot not wide (two-shot, top-down medium)
- [x] last line ≠ first line

## BEATS
Every row is ONE cut. Cue = the first word onset of the cut and the last word end of its line (cues.json). Notes: `sync @ word` = the PICTURE_LOCK SYNC word, `see:` = the MUST-SEE subjects.

| # | cue start–end (s) | VO words | mood | size | move | subject | action verb | expression + word it lands on | effect | notes |
|---|---|---|---|---|---|---|---|---|---|---|
'''
cur_loc = None; placed = {}; poses = {}; faces_now = {}; rows = []; setups_used = []; mark = {}; restore = {}; cleared = []
def wxz(loc, p): o = ORG[loc]; return (p[0] + o[0], p[1] + o[2])
def camline(loc, P0, y0, T0, y1, fov):
    a, b = wxz(loc, P0), wxz(loc, T0); return f'cam: {a[0]:.2f} {y0:.2f} {a[1]:.2f} at {b[0]:.2f} {y1:.2f} {b[1]:.2f}; fov: {fov}; noframe'
for i, c in enumerate(CUTS):
    s = SET[c['setup']]; loc = s['loc']; line = c['line']; L = LINES[line - 1]
    if c['setup'] not in setups_used: setups_used.append(c['setup'])
    ws = L['words']; k0 = 0
    if c['word']: k0 = next(j for j, w in enumerate(ws) if norm(w['w']) == norm(c['word']))
    nxt = CUTS[i + 1] if i + 1 < len(CUTS) else None
    k1 = len(ws)
    if nxt and nxt['line'] == line: k1 = next(j for j, w in enumerate(ws) if norm(w['w']) == norm(nxt['word']))
    c0, c1 = ws[k0]['start'], ws[k1 - 1]['end']
    at = max(0.0, c0 - LEAD / FPS) if i else 0.0
    ts = word_t(line, c['sync'])
    text = L['text']; toks = text.split(); vo = ' '.join(toks[k0:k1]) if (c['word'] or k1 < len(ws)) else text
    notes = []
    if loc != cur_loc: notes.append(f'loc: {loc}'); cur_loc = loc
    cast = c.get('cast', {})
    for a, v in cast.items():
        if v is None:
            if placed.get(a) != 'park': x, z = PARK[a]; notes.append(f'place: {a} {x} {z} yaw 0'); placed[a] = 'park'; mark.pop(a, None)
            continue
        if v[0] in SPEED:
            cy_, x, z, yaw = v[:4]; stop = len(v) > 4; d = dirv(yaw); sw = c['sync'] if stop else ws[k1 - 1]['w']; tt = word_t(line, sw) - .05 - at   # the mark = where it stops (sync word, or the cut's last word)
            sx, sz = x - d[0] * SPEED[cy_] * tt, z - d[1] * SPEED[cy_] * tt
            notes.append(f'place: {a} {sx:.2f} {sz:.2f} yaw {nrm(yaw):.1f}')
            notes.append(f"cycle: {a} {cy_} {d[0]:.3f} {d[1]:.3f} @ {norm(sw)}")
            if poses.get(a, 'idle') != 'idle': notes.append(f'pose: {a} idle'); poses[a] = 'idle'
            mark[a] = (x, z, yaw); placed[a] = (x, z)
            continue
        x, z, yaw = v[:3]; loco = v[3] if len(v) > 3 else 'idle'
        notes.append(f'place: {a} {x:g} {z:g} yaw {nrm(yaw):.1f}'); placed[a] = (x, z); mark[a] = (x, z, yaw)
        if poses.get(a, 'idle') != loco: notes.append(f'pose: {a} {loco}'); poses[a] = loco
    if i == 0:
        for a in ALL:
            if a not in cast: x, z = PARK[a]; notes.append(f'place: {a} {x} {z} yaw 0'); placed[a] = 'park'
    for a, f in c.get('faces', {}).items():
        if faces_now.get(a) != f: notes.append(f'face: {a} {f}'); faces_now[a] = f
    g = c.get('giant', s.get('giant'))
    if g: notes.append(f'giant: {g}')
    subj = c['subj']; CAMP = None
    for a, m0 in list(restore.items()):   # actors cleared from the last cut's lens come back to their marks
        if a not in cast and placed.get(a) == 'clear': notes.append(f'place: {a} {m0[0]:g} {m0[1]:g} yaw {nrm(m0[2]):.1f}'); placed[a] = m0[:2]; mark[a] = m0
    restore = {}
    if s.get('gcam'): notes.append(f"gcam: {s['gcam']}")
    elif 'rel' in s:
        r = s['rel']; x, z, yaw = mark[r.get('who', subj)]; b = r['bear'] if 'bear' in r else yaw + r['off']; d = dirv(b)
        pc = (x + d[0] * r['d'] + d[1] * r.get('side', 0), z + d[1] * r['d'] - d[0] * r.get('side', 0))
        notes.append(camline(loc, pc, r['cy'], (x, z), r['ty'], r['fov'])); CAMP = (pc, (x, z))
    elif 'ots' in s:
        o = s['ots']; A, B = mark[o['a']], mark[o['b']]; dx, dz = A[0] - B[0], A[1] - B[1]; n = math.hypot(dx, dz); u = (dx / n, dz / n); pp = (-u[1], u[0])
        pc = (A[0] + u[0] * o['back'] + pp[0] * o['side'], A[1] + u[1] * o['back'] + pp[1] * o['side'])
        notes.append(camline(loc, pc, o['cy'], B[:2], o['ty'], o['fov'])); CAMP = (pc, B[:2], o['a'])
    elif 'look' in s:
        o = s['look']; A = mark[subj]; d = dirv(o['yaw']); pp = (-d[1], d[0])
        pc = (A[0] - d[0] * o['back'] + pp[0] * o['side'], A[1] - d[1] * o['back'] + pp[1] * o['side'])
        notes.append(camline(loc, pc, o['cy'], (pc[0] + d[0] * 9, pc[1] + d[1] * 9), o['cy'] + 9 * math.tan(math.radians(o['pitch'])), o['fov'])); CAMP = (pc, (pc[0] + d[0] * 9, pc[1] + d[1] * 9))
    elif 'abs' in s and s['loc'] == 'homeDining' and False: pass
    elif 'abs' in s:
        p0, y0, t0, y1, fov = s['abs']; notes.append(camline(loc, p0, y0, t0, y1, fov)); CAMP = (p0, t0)
    elif 'top' in s:
        o = s['top']; cx, cz = c.get('topat') or mark[subj][:2]; h = c.get('toph', o['h']); w = wxz(loc, (cx, cz))
        notes.append(f"cam: {w[0] + .01:.2f} {h:.2f} {w[1] - .35 + o.get('tilt', 0):.2f} at {w[0]:.2f} 0.4 {w[1]:.2f}; fov: {o['fov']}; noframe")
    elif s.get('banner'):
        bx, bz = BANNER_AT; yb = math.radians(BANNER_YAW); ax = (math.cos(yb), -math.sin(yb)); nv = dirv(BANNER_YAW)
        cl = (bx + ax[0] * 1.42, bz + ax[1] * 1.42); pc = (cl[0] + nv[0] * 5.4, cl[1] + nv[1] * 5.4)
        notes.append(camline(loc, pc, 4.4, cl, 6.6, 40))
    elif s.get('sun'):
        hw0 = wxz(loc, pos(0.0, -8.0)); notes.append(f'cam: {hw0[0]:.2f} 14.0 {hw0[1]:.2f} at {SUN_AT[0]:.2f} {SUN_SYNC_Y:.2f} {SUN_AT[1]:.2f}; fov: 10; noframe')
    if CAMP:   # FIX 8 revision: nobody who is not a MUST-SEE subject stands in the lens (within 1.5 studs of the sight line before the subject, or 3 studs of the camera)
        (px, pz), (tx, tz) = CAMP[0], CAMP[1]; keep = set(c['see']) | {subj} | ({CAMP[2]} if len(CAMP) > 2 else set()); vx, vz = tx - px, tz - pz; L2 = vx * vx + vz * vz or 1
        for a, m0 in list(mark.items()):
            if a in keep or line >= 28 and a != 'grandma' or placed.get(a) in ('park', 'clear') or a in cast and cast[a] and cast[a][0] in SPEED: continue
            u = ((m0[0] - px) * vx + (m0[1] - pz) * vz) / L2; dl = abs((m0[0] - px) * vz - (m0[1] - pz) * vx) / math.sqrt(L2); dc = math.hypot(m0[0] - px, m0[1] - pz)
            if dc < 3.0 or (0 < u < .92 and dl < 1.5):
                x, z = PARK[a]; notes.append(f'place: {a} {x} {z} yaw 0'); placed[a] = 'clear'; restore[a] = m0; cleared.append((i + 1, a))
    if c['see'][0][:1].isupper(): notes.append('dof: 0')   # FIX 8 revision: the Giant's face in focus
    notes.append(f"sync @ {c['sync']}")
    notes.append('see: ' + ' '.join(c['see']))
    notes += c['n']
    vl = [] if c['verb'] == '-' else [c['verb']]
    for a, v in c.get('others', {}).items(): vl.append(f'{a}:{v}')
    vcol = '; '.join(vl) if vl else '-'
    rows.append(f"| {i + 1} | {c0:.3f}–{max(c1, c0 + .3):.3f} | {esc(vo)} | {c['mood']} | {c['size']} | {c['move']} | {c['subj']} | {esc(vcol)} | {esc(c['expr'])} | {c['effect']} | {esc('; '.join(notes))} |")
assert len(setups_used) <= 45, len(setups_used)
open('stories/sunset-game/BRIEF.md', 'w').write(hdr.replace('{n}', str(len(CUTS))).replace('{ns}', str(len(setups_used))) + '\n'.join(rows) + '\n')
json.dump({'cuts': [{'n': i + 1, 'line': c['line'], 'setup': c['setup'], 'sync': c['sync'], 'see': c['see'], 'prim': c.get('prim', c['see'][0])} for i, c in enumerate(CUTS)], 'setups': setups_used},
          open('stories/sunset-game/cuts.json', 'w'), indent=1)
print(len(CUTS), 'cuts,', len(setups_used), 'setups;', len(cleared), 'lens clears:', cleared)
