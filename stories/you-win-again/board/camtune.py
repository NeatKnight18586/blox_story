# Camera tuning by INTENT: aim(target, span, az, elev, fov) -> exact pos/look.
# target = point to frame (studs); span = how many studs of the subject fill the frame HEIGHT;
# az = compass direction FROM the target TO the camera (0 north, 90 east, 180 south, 270 west); elev = degrees above (+) / below (-).
def aim(t, span, az, elev, fov, roll=0, lookdy=0.0):
    d = span / (2 * math.tan(math.radians(fov) / 2))
    a, e = math.radians(az), math.radians(elev)
    pos = (t[0] + d * math.sin(a) * math.cos(e), t[1] + d * math.sin(e), t[2] + d * math.cos(a) * math.cos(e))
    look = (t[0], t[1] + lookdy, t[2])
    return (tuple(round(v, 2) for v in pos), tuple(round(v, 2) for v in look), fov, roll)
SEAT = lambda p, dy: (p[0], p[1] + dy, p[2])
MFACE = (0, 18.8, 8)
AIM = {
 1: aim((0, 10.5, 4), 22, 248, 4, 62, -6),
 2: aim((0, 3.35, 0), 1.9, 315, 0, 34),
 3: aim(MFACE, 8, 200, -18, 34),
 4: aim((0, 21.2, 7.2), 4.0, 210, 4, 32),
 5: aim((-9, 2.0, 11.5), 3.4, 220, 6, 46),
 7: aim((0.6, 5.9, 27), 5.0, 200, -8, 42),
 8: aim((0, 3.4, 6), 6.6, 190, -8, 42),
 9: aim((9, 5.6, 8), 9.5, 205, -8, 44),
 10: aim((-14.0, 3.6, 6.6), 7.5, 120, 0, 46),
 11: aim((-15.8, 5.9, 4), 2.0, 70, 0, 32),
 12: aim((5.6, 2.6, -4.5), 7.5, 230, 3, 54),
 13: aim((-15.3, 0.8, 2.8), 2.4, 100, 2, 46),
 14: aim((-5, 3.4, -3.8), 4.2, 160, 8, 44),
 15: aim((1.8, 3.0, -3), 2.8, 300, 4, 38),
 16: aim((-0.7, 3.3, -3), 11.5, 0, 0, 40),
 17: aim((-1.3, 3.4, -2.8), 7.0, 340, 4, 40),
 18: aim((6.8, 2.8, 3.4), 7.5, 190, 24, 44),
 19: aim((4.2, 4.5, -0.2), 2.2, 15, 0, 34),
 20: ((-2.7, 5.1, 3.8), (2.4, 3.9, -4.4), 40, 0),
 21: aim((-1.5, 4.7, 2.5), 2.1, 150, 0, 32),
 22: aim((1.8, 2.0, -3), 5.4, 330, 10, 44),
 23: ((-4.0, -1.0, -11.0), (0, 6.5, -30), 58, 0),
 24: aim((0, 9.5, 4), 21, 245, 4, 60),
 25: aim((0, 4.33, 0), 0.9, 330, 0, 26),
 26: aim(SEAT(HERO_SEAT, 4.2), 6.4, 345, -4, 44),
 27: aim(SEAT(MOM_SEAT, 3.0), 4.4, 20, 0, 40),
 28: aim((0, 4.25, 0), 1.9, 215, -8, 34),
 29: aim((0, 11, 4), 26, 240, 4, 66),
 30: aim((0, 3.35, 0), 1.9, 315, 0, 34),
 31: aim(SEAT(MAEKID_SEAT, 1.8), 3.6, 345, 2, 40),
 32: aim((1.8, 3.2, -3), 2.0, 300, 2, 32),
 33: aim((0, 4.25, 0), 1.9, 215, 0, 32),
 34: aim(MFACE, 7.0, 205, -15, 34),
 35: aim((-9, 3.85, 11.5), 1.7, 200, 0, 30),
 36: aim(SEAT(HERO_SEAT, 4.2), 3.0, 15, 0, 36),
 37: aim((0, 8.5, 3.5), 23, 250, 5, 58),
 38: ((-1.3, 5.6, -1.8), (0, 18.4, 8), 52, 0),
 39: aim(MFACE, 6.0, 195, -5, 28),
 40: aim(MFACE, 6.0, 195, -5, 30),
 41: aim(SEAT((1.8, TIERS[4][1], TIERS[4][0] + 0.4), 3.0), 6.0, 200, 0, 44),
 42: aim(SEAT(MOM_SEAT, 4.6), 2.2, 240, 0, 30),
 43: aim((-9, 4.2, 1.5), 7.5, 165, -8, 40),
 44: aim((-0.7, 3.3, -3), 11.5, 0, 0, 40),
 45: aim((-0.6, 3.3, -3), 7.0, 0, 2, 40),
}
CAMOV.update({k: v for k, v in AIM.items()})
# blocking tweaks from the tuning pass
for p in PANELS:
    if p['n'] == 20: p['cast'] = [('mae', (2.3, 0, -4.2), 140, 0.92, 'stand', 'stare'), ('hero', (-1.5, 0, 2.5), 135, 1, 'stand', 'open')]
    if p['n'] == 42: p['cast'] = [('mom', MOM_SEAT, 260, 1, 'stand', 'tears'), ('hero', HERO_SEAT, 90, 1, 'stand', 'smile')]
CAMOV.update({
 1: ((-9.4, 1.5, -3.4), (0, 9.5, 5), 74, -6),
 5: aim((-10.5, 2.0, 11.5), 6.0, 188, 6, 46),
 10: ((-15.6, 4.3, 5.6), (-12.8, 4.4, 8.4), 44, 0),
 13: aim((-15.6, 1.3, 3.0), 3.6, 95, 0, 46),
})
for p in PANELS:
    if p['n'] == 1: p['cast'] = [c if c[0] != 'zeus' else ('zeus', (-6.5, 0, 6.5), 120, 1.0, 'armsOut', 'smile') for c in p['cast']]
    if p['n'] == 10: p['cast'] = [('teacher', (-12.8, 0, 8.4), 270, 1, 'stand', 'smile'), ('hero', (-15.8, 0.8, 6.8), 60, 1, 'handUp', 'open'), ('town', (-15.8, 0.8, 9.8), 90, 0.75, 'sit', 'open'), ('town', (-15.8, 0.8, 12.6), 90, 0.75, 'sit', 'open')]
CAMOV.update({
 1: ((-9.4, 1.5, -3.4), (0, 5.9, 3), 76, -5),
 5: ((-9.0, 2.8, 5.4), (-9.6, 2.0, 11.5), 46, 0),
 10: ((-16.9, 4.9, 4.3), (-12.8, 4.4, 8.4), 44, 0),
 13: aim((-14.8, 0.9, 2.6), 3.0, 95, 10, 46),
})
EXTRA['petBench'] = lambda: pet(-14.6, 0, 2.4, 90, 0.7)
# pass 3: CAMERA.md sizes for 9:16 — a close-up shows head + shoulders (face 25–40 % of frame WIDTH) => span ~5.5 studs for an R6 head; Medusa (4x) spans scale by 4
CAMOV.update({
 2: aim((0, 3.0, 0), 4.2, 315, 0, 34),
 3: aim(MFACE, 20, 200, -16, 36),
 11: aim((-15.8, 5.4, 4), 5.5, 70, 0, 32),
 15: aim((1.8, 2.8, -3), 6.5, 300, 4, 38),
 19: aim((4.2, 4.0, -0.2), 5.5, 15, 0, 34),
 20: ((-4.4, 5.9, 5.4), (2.3, 3.6, -4.2), 36, 0),
 21: aim((-1.5, 4.2, 2.5), 5.5, 150, 0, 32),
 25: aim((0, 4.33, 0), 1.7, 330, 0, 26),
 28: aim((0, 3.9, 0), 5.2, 215, -8, 34),
 30: aim((0, 3.0, 0), 4.2, 315, 0, 34),
 32: aim((1.8, 2.9, -3), 5.2, 300, 2, 32),
 33: aim((0, 3.9, 0), 5.2, 215, 0, 32),
 34: aim(MFACE, 19, 205, -15, 34),
 35: aim((-9, 3.5, 11.5), 3.6, 190, 0, 30),
 36: aim(SEAT(HERO_SEAT, 4.0), 6.0, 15, 0, 36),
 39: aim(MFACE, 18, 195, -5, 30),
 40: aim(MFACE, 18, 195, -5, 30),
 42: aim(SEAT(MOM_SEAT, 4.2), 5.5, 240, 0, 30),
 27: aim(SEAT(MOM_SEAT, 3.0), 6.0, 20, 0, 40),
})
# pass 4: vertical two-person shots = depth (OTS / 3/4 stacking), never a flat side-by-side profile
CAMOV.update({
 16: ((-5.0, 3.8, -1.5), (1.8, 3.1, -3), 34, 0),
 44: ((-5.0, 3.8, -1.5), (1.8, 3.1, -3), 34, 0),
 45: aim((-0.6, 3.1, -3), 6.5, 40, 2, 40),
 41: aim(SEAT((1.8, TIERS[4][1], TIERS[4][0] + 0.4), 3.0), 9.0, 200, 4, 44),
 31: aim(SEAT(MAEKID_SEAT, 1.8), 5.0, 350, 14, 40),
})
for p in PANELS:
    if p['n'] == 16: p['size'] = 'OTS'; p['note'] = 'Over his shoulder (his beanie soft, lower-left) onto Mae\'s face. Then reverse OTS onto his face. Vertical frames stack depth: never a flat side-by-side profile.'
    if p['n'] == 44: p['size'] = 'OTS'; p['note'] = 'Same OTS as 16 (rhyme), then ECU his eyes: he blinks on purpose.'
    if p['n'] == 45: p['note'] = 'Final close two-shot in depth: Mae nearer screen-right laughing, the hero just behind screen-left smiling. Ends 0.85 s after "again".'
CAMOV.update({16: ((-7.0, 4.4, -0.3), (1.8, 3.0, -3), 28, 0), 44: ((-7.0, 4.4, -0.3), (1.8, 3.0, -3), 28, 0)})
CAMOV.update({16: ((-6.5, 5.4, -1.0), (1.8, 3.1, -3), 34, 0), 44: ((-6.5, 5.4, -1.0), (1.8, 3.1, -3), 34, 0)})
CAMOV.update({16: ((-5.6, 3.3, 0.4), (1.8, 2.7, -3), 32, 0), 44: ((-5.6, 3.3, 0.4), (1.8, 2.7, -3), 32, 0)})
# pass 5 (owner 2026-12-16): Roblox faces are flat boxes -> act with poses = medium close-ups; true close-ups only on 8 key beats; ~90 cuts via punch-ins
KEY_CU = {2, 25, 27, 33, 39, 40, 42, 45}
import re as _re
def _post():
    for p in PANELS:
        c = p['cam']
        if p['size'] == 'CU' and p['n'] not in KEY_CU:
            pos, look = c['pos'], c['look']; k = 1.55
            p['cam'] = dict(pos=tuple(round(look[i] + (pos[i] - look[i]) * k, 2) for i in range(3)), look=look, fov=c['fov'])
            p['size'] = 'MCU'
        caps = [w for w in _re.findall(r"[A-Z][A-Z'!]{2,}", p['vo']) if w not in ('MAE!',)]
        if p['size'] not in ('WS',) and caps:
            have = p['cuts'] or ''
            new = [w for w in caps if w.strip("!") not in have]
            if new: p['cuts'] = (have + ('; ' if have else '') + '; '.join(f'punch 15% on "{w}"' for w in new[:2])).strip()
_orig_apply = apply_overrides
def apply_overrides():
    _orig_apply(); _post()
CAMOV.update({20: aim((2.0, 3.6, -3.4), 6.2, 115, 4, 50)})
for p in PANELS:
    if p['n'] == 20: p['note'] = 'From beside the mirror: Mae in the foreground staring into it (face to camera), the hero small in the doorway behind her, catching her. Depth stack, no backs.'
