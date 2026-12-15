#!/usr/bin/env python3
"""scripts/v2/giant-pose-sheet.py — Sunset Giant POSE review sheet (review/sunset-giant/pose.png, 1600 wide, 4 columns of 390 px).
row 1 = P1–P4 in frame C (grey) · row 2 = their PURE BLACK silhouettes · row 3 = F2 close-ups (head + shoulders, 3/4), P1 / P3 (horns) /
P2 / P4 (horns), neutral, the fixed eyes · row 4 = the acting arc A1 HOOK / A2 TWIST / A3 PAYOFF in frame C + notes.
Every tile carries its guards PASS / FAIL.
  python3 scripts/v2/giant-pose-sheet.py [renders/sunset-giant/pose]"""
import json, sys, textwrap
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1] if len(sys.argv) > 1 else 'renders/sunset-giant/pose'
R, RD = json.load(open(f'{D}/pose.json')), json.load(open(f'{D}/poseread.json'))
BL = 'stories/sunset-game/blockout'
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
TW, G, X0, LH = 390, 13, 4, 118
GREEN, RED, BLACK = (0, 110, 0), (170, 0, 0), (0, 0, 0)
ok = lambda p: GREEN if p else RED
pf = lambda p: 'PASS' if p else 'FAIL'
col = lambda i: X0 + i * (TW + G)
J = lambda k: json.load(open(f'{BL}/{k}.json'))


def label(d, x, y, lines, w=TW, h=LH):
    d.rectangle([x, y, x + w, y + h - 4], fill=(255, 255, 255))
    for i, (t, c, b) in enumerate(lines): d.text((x + 5, y + 2 + 14 * i), t, fill=c, font=F(11, b))


def tile(path, w=TW):
    t = Image.open(path).convert('RGB'); return t.resize((w, round(w * t.height / t.width)), Image.LANCZOS)


def frame_lines(k):
    f, r, v = RD[k]['frame'], R[k], J(k); p = r['data']['pose']; hz = r['data']['horns']
    allp = all(x[1] for x in f.values()) and p['pass'] and (hz is None or hz['pass']) and all(s <= .02 for s in r['data']['reach'])
    L = [('%s · S %d · %s' % (v['name'], v['S'], 'ALL PASS' if allp else 'SOME FAIL'), ok(allp), True),
         ('head top %.1f %% %s · eyes %.1f %% from top %s' % (f['headTop'][0] * 100, pf(f['headTop'][1]), f['eyesFromTop'][0] * 100, pf(f['eyesFromTop'][1] and f['eyesIn'][1])), ok(f['headTop'][1] and f['eyesFromTop'][1] and f['eyesIn'][1]), False),
         ('above ridge %.2f %s · M2 eyes %s · cat ears %s' % (f['aboveRidge'][0], pf(f['aboveRidge'][1]), pf(f['M2'][1]), 'no' if f['catEars'][1] else 'YES'), ok(f['aboveRidge'][1] and f['M2'][1] and f['catEars'][1]), False),
         ('sky gaps L %s R %s %s · hands reach %s' % (f['gaps'][0]['L'] or '—', f['gaps'][0]['R'] or '—', pf(f['gaps'][1]), pf(all(s <= .02 for s in r['data']['reach']))), ok(f['gaps'][1] and all(s <= .02 for s in r['data']['reach'])), False)]
    g = p['guards']
    if g: L.append((' · '.join('%s %s %s' % (n, x[0], pf(x[1])) for n, x in g.items() if n != 'chestForward'), ok(all(x[1] for x in g.values())), False))
    if hz:
        hg = hz['guards']; rest = [(n, x) for n, x in hg.items() if n != 'turns']
        L.append(('horns: turns %.2f — superseded by owner (0.8)' % hg['turns'][0], BLACK, False))
        for part in (rest[:4], rest[4:]): L.append(('  ' + ' · '.join('%s %s' % (n, pf(x[1])) for n, x in part), ok(all(x[1] for n, x in part)), False))
    return L


PV, ARC = ['P1', 'P2', 'P3', 'P4'], ['A1', 'A2', 'A3']
CH = round(TW * 1920 / 1080)
H = 40 + 2 * (LH + CH + G) + (30 + LH + TW + G) + (30 + LH + CH + G) + 10
im = Image.new('RGB', (1600, H), (236, 238, 242)); d = ImageDraw.Draw(im)
d.text((X0, 8), 'SUNSET GIANT — POSE + SCALE + HORNS (grey, frame C unchanged; only colour = the eyes) · guards are guards, the owner picks by eye', fill=BLACK, font=F(15, True))
y = 40
for i, k in enumerate(PV): label(d, col(i), y, frame_lines(k)); im.paste(tile(f'{D}/{k}-C.png'), (col(i), y + LH))
y += LH + CH + G
for i, k in enumerate(PV):
    label(d, col(i), y, [('%s · pure black silhouette (same camera C)' % k, BLACK, True)] + [(s, BLACK, False) for s in textwrap.wrap(J(k)['read'], 62)[:6]])
    im.paste(tile(f'{D}/{k}-K.png'), (col(i), y + LH))
y += LH + CH + G
d.text((X0, y + 6), 'ROW 3 · F2 OLD MAN WINTER close-ups: head + shoulders, 3/4 front (20°), a little below eye level, neutral — the FIXED EYES (same camera with or without horns)', fill=BLACK, font=F(14, True)); y += 30
for i, k in enumerate(['P1', 'P3', 'P2', 'P4']):
    c = RD[k]['close']; e = [x for x in c['eyes'] if x.get('core') is not None]
    label(d, col(i), y, [('%s close-up%s · EYES %s' % (k, ' + RAM HORNS' if J(k).get('horns') else '', pf(c['pass'])), ok(c['pass']), True),
                         ('drop %s %s (>= 30 %%)' % (' / '.join('%d %%' % round(x['drop'] * 100) for x in e), pf(c['drop'][1])), ok(c['drop'][1]), False),
                         ('core linear B-R %s %s (> .10)' % (' / '.join('%.2f' % x['bMinusR'] for x in e), pf(c['blue'][1])), ok(c['blue'][1]), False),
                         ('core luma %s · edge %s' % ('/'.join('%.2f' % x['core'] for x in e), '/'.join('%.2f' % x['edge'] for x in e)), BLACK, False),
                         ('rim top %s vs bottom %s (brow shadow on top)' % ('/'.join(str(x['topRim']) for x in e), '/'.join(str(x['bottomRim']) for x in e)), BLACK, False)])
    im.paste(tile(f'{D}/{k}-close.png'), (col(i), y + LH))
y += LH + TW + G
d.text((X0, y + 6), 'ROW 4 · ACTING ARC in frame C, same body + face: HOOK (power pose) · TWIST (V15b hunch, tired) · PAYOFF (one knee behind the ridge, kind, gold glow)', fill=BLACK, font=F(14, True)); y += 30
for i, k in enumerate(ARC): label(d, col(i), y, frame_lines(k)); im.paste(tile(f'{D}/{k}-C.png'), (col(i), y + LH))
label(d, col(3), y, [('ACTING ARC notes', BLACK, True)])
d.multiline_text((col(3) + 4, y + LH + 4), '\n'.join(sum([[J(k)['name'] + ':'] + ['  ' + s for s in textwrap.wrap(J(k)['read'], 54)] + [''] for k in ARC], [])), fill=BLACK, font=F(11), spacing=3)
y += LH + CH + G
im = im.crop((0, 0, 1600, y + 6)); im.save('review/sunset-giant/pose.png'); print(im.size)
