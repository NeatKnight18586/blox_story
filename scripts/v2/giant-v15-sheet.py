#!/usr/bin/env python3
"""scripts/v2/giant-v15-sheet.py — Sunset Giant V1.5 review sheet (review/sunset-giant/v15.png, 1600 wide, 4 columns of 390 px).
row 1 = V15a, V15b, V15c in frame C (grey, face F1) + their PURE BLACK silhouettes (column 4)
row 2 = F1, F2, F3 on V15b in frame C
row 3 = face close-ups (head + shoulders, 3/4 front, a little below eye level): one line per face, neutral · tired · kind
row 4 = the same 9 at 390 px with a 3 px Gaussian blur (the RECOGNIZABLE test; rings = the 4 measured zones), PASS/FAIL each
Every tile is labelled; guards are guards, the owner picks by eye.
  python3 scripts/v2/giant-v15-sheet.py [renders/sunset-giant/v15]"""
import json, sys
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/v15'
R, RD = json.load(open(f'{D}/v15.json')), json.load(open(f'{D}/v15read.json'))
BL = 'stories/sunset-game/blockout'
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
TW, G, X0, LH = 390, 13, 4, 62
GREEN, RED, BLACK = (0, 110, 0), (170, 0, 0), (0, 0, 0)
ok = lambda p: GREEN if p else RED
pf = lambda p: 'PASS' if p else 'FAIL'
BODIES, FACES, EXPRS = ['V15a', 'V15b', 'V15c'], ['F1', 'F2', 'F3'], ['neutral', 'tired', 'kind']
col = lambda i: X0 + i * (TW + G)


def arm_gaps(g):
    """the sky windows beside the torso (centroid off the Giant's centre column by > 15 % of its width), not the one between the legs"""
    x0, y0, x1, y1 = g['bbox']; cx = (x0 + x1) / 2
    return [q for q in g['gaps'] if abs(q['cx'] - cx) > .15 * (x1 - x0)]


def body_lines(k):
    b, r = R['bodies'][k], RD['bodies'][k]; v = json.load(open(f'{BL}/{k}.json')); ag = arm_gaps(r['gaps'])
    gp = len([q for q in ag if q['frac'] >= .03]) >= 2; hp = b['hump']['pass']; crop = b['screen']['edgePx'] == 0 and b['screen']['armEdgePx'] == 0
    return [('%s %s · S %d' % (k, v['name'].split(' ', 1)[1], v['S']), BLACK, True),
            ('arm sky gaps %s %s · hump highest %s (+%d px)' % ('/'.join('%.1f%%' % (q['frac'] * 100) for q in ag), pf(gp), pf(hp), b['hump']['marginPx']), ok(gp and hp), True),
            ('no cat ears %s · no crop 5%% %s · M2 eyes %s' % (pf(not r['catEars']), pf(crop), pf(r['M2']['pass'])), ok(not r['catEars'] and crop and r['M2']['pass']), True),
            ('ratio guards %s (sunk %.3f · brow %.3f · arm/thigh %.2f)' % (pf(b['data']['pass']), b['data']['guards']['headSunk'][0], b['data']['guards']['browOver'][0], b['data']['guards']['armThick'][0]), ok(b['data']['pass']), False)]


def label(d, x, y, lines, w=TW):
    d.rectangle([x, y, x + w, y + LH - 4], fill=(255, 255, 255))
    for i, (t, c, b) in enumerate(lines): d.text((x + 5, y + 2 + 14 * i), t, fill=c, font=F(11, b))


def tile(path, w=TW):
    t = Image.open(path).convert('RGB'); return t.resize((w, round(w * t.height / t.width)), Image.LANCZOS)


CH = 693
H = 40 + 2 * (LH + CH + G) + 2 * (30 + 3 * (LH + TW + G)) + 10
im = Image.new('RGB', (1600, H), (236, 238, 242)); d = ImageDraw.Draw(im)
d.text((X0, 8), 'SUNSET GIANT V1.5 — BODY + FACE BLOCKOUT (grey smooth sculpt, frame C unchanged) · guards are guards, the owner picks by eye', fill=BLACK, font=F(15, True))
y = 40
# ---- row 1
for i, k in enumerate(BODIES):
    label(d, col(i), y, body_lines(k)); im.paste(tile(f'{D}/{k}-C.png'), (col(i), y + LH))
label(d, col(3), y, [('ROW 1 · pure black silhouettes', BLACK, True), ('V15a · V15b · V15c (same camera C,', BLACK, False), ('the Giant black on the sky alone)', BLACK, False)])
sw = (TW - 8) // 3
for i, k in enumerate(BODIES):
    t = tile(f'{D}/{k}-K.png', sw); im.paste(t, (col(3) + i * (sw + 4), y + LH))
    d.text((col(3) + i * (sw + 4) + 4, y + LH + 4), k, fill=(255, 255, 255), font=F(12, True))
d.multiline_text((col(3) + 4, y + LH + 240), '\n'.join([
    'V15a: V1 mass, elbows bowed out + back,', '  hands on the two middle ridge peaks', 'V15b: a + hump 10 % taller, head 0.05 S lower',
    'V15c: b + chest 10 % narrower', '', 'all three: S 250 (V1 was 330): the bowed', '  elbows need the 5 % frame margin with', '  camera C unchanged; arms a little longer',
    '  + slimmer (arm/thigh 1.32 >= 1.3)', '', 'arm sky gaps = enclosed sky beside the', '  torso, % of the Giant bounding box (>= 3)',
    'hump highest = highest screen vertex is', '  the hump (+px above the head top, of 1920)']), fill=BLACK, font=F(11), spacing=3)
y += LH + CH + G
# ---- row 2
for i, f in enumerate(FACES):
    fj = json.load(open(f'{BL}/{f}.json')); r = RD['faces'][f]; h = R['faces'][f]['hump']
    label(d, col(i), y, [('%s %s on V15b · frame C' % (f, fj['name']), BLACK, True), ('M2 eyes brightest %s (%.2f vs p99 %.2f)' % (pf(r['M2']['pass']), r['M2']['eye'], r['M2']['p99']), ok(r['M2']['pass']), True),
                          ('hump highest %s · no cat ears %s' % (pf(h['pass']), pf(not r['catEars'])), ok(h['pass'] and not r['catEars']), True)])
    im.paste(tile(f'{D}/{f}-C.png'), (col(i), y + LH))
label(d, col(3), y, [('ROW 2 · the 3 faces in frame C', BLACK, True), ('one smooth form: head flows into neck + hump', BLACK, False)])
d.multiline_text((col(3) + 4, y + LH + 8), '\n'.join(sum([[f + ' ' + json.load(open(f'{BL}/{f}.json'))['name'] + ':'] + ['  ' + s for s in
    __import__('textwrap').wrap(json.load(open(f'{BL}/{f}.json'))['read'], 52)] + [''] for f in FACES], []) + [
    'made ONLY of smooth blobs (ellipsoids +', 'round cones, smooth union / subtraction,', 'MarchingCubes): no box, wedge or slab on', 'the head. Eyes: 2, small, glowing pale', 'blue, no white, no pupil.']), fill=BLACK, font=F(11), spacing=3)
y += LH + CH + G
# ---- rows 3 + 4
for row, (title, suf) in enumerate([('ROW 3 · close-ups: head + shoulders, 3/4 front (20°), a little below eye level', ''),
                                     ('ROW 4 · RECOGNIZABLE test: the same 9 at 390 px, Gaussian blur 3 px; rings = brow shadow (red) · eyes (yellow) · muzzle (green) · mouth (magenta)', '-blur')]):
    d.text((X0, y + 6), title, fill=BLACK, font=F(14, True)); y += 30
    for fi, f in enumerate(FACES):
        fj = json.load(open(f'{BL}/{f}.json'))
        for ei, e in enumerate(EXPRS):
            k = f'{f}-{e}'; r = RD['close'][k]; t = tile(f'{D}/{k}{suf}.png')
            if suf:
                dd = ImageDraw.Draw(t); cmap = {'browShadow': (255, 60, 60), 'eye': (255, 230, 0), 'muzzle': (60, 255, 60), 'mouth': (255, 0, 255)}
                for z, pts in R['close'][k]['marks'].items():
                    for px, py in pts: dd.ellipse([px - 5, py - 5, px + 5, py + 5], outline=cmap[z], width=1)
                L = r['luma']
                label(d, col(ei), y, [('%s %s · %s  RECOGNIZABLE %s' % (f, fj['name'], e, pf(r['pass'])), ok(r['pass']), True),
                                      ('luma: brow shadow %.2f · eyes %.2f' % (L['browShadow'], L['eye']), BLACK, False), ('muzzle %.2f · mouth %.2f' % (L['muzzle'], L['mouth']), BLACK, False)])
            else:
                label(d, col(ei), y, [('%s %s · %s' % (f, fj['name'], e), BLACK, True), ({'neutral': 'neutral', 'tired': 'tired: brow inner corners up, lids half down, corners down',
                       'kind': 'kind: brow soft, cheeks up, corners up, mouth a little open'}[e], BLACK, False)])
            im.paste(t, (col(ei), y + LH))
        if suf:
            allp = all(RD['close'][f'{f}-{e}']['pass'] for e in EXPRS)
            label(d, col(3), y, [('%s: %s' % (f, 'ALL 3 PASS' if allp else 'FAIL'), ok(allp), True), ('PASS = eyes - brow shadow >= .10,', BLACK, False), ('muzzle - brow shadow >= .05, muzzle - mouth >= .05,', BLACK, False), ('in order top to bottom', BLACK, False)])
        else:
            label(d, col(3), y, [('%s %s' % (f, fj['name']), BLACK, True)] + [(s, BLACK, False) for s in __import__('textwrap').wrap(fj['read'], 58)[:3]])
        y += LH + TW + G
im = im.crop((0, 0, 1600, y + 6)); im.save('review/sunset-giant/v15.png'); print(im.size)
