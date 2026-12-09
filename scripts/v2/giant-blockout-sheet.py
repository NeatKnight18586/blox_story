#!/usr/bin/env python3
"""scripts/v2/giant-blockout-sheet.py — Sunset Giant blockout sheet (review/sunset-giant/blockout.png, 1600 wide).
row 1 = V1..V4 in frame C (grey) · row 2 = the same, PURE BLACK on the sky (read test) · row 3 = front model sheet + S ruler (0.25 S ticks)
· row 4 = Quaternius candidates in frame C, or the reason there are none. Every tile carries its guard PASS/FAIL.
  python3 scripts/v2/giant-blockout-sheet.py [renders/sunset-giant/blockout] [--quaternius 'host blocked: ...']"""
import json, sys, os
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'renders/sunset-giant/blockout'
QN = sys.argv[sys.argv.index('--quaternius') + 1] if '--quaternius' in sys.argv else None
B = json.load(open(f'{D}/blockout.json')); IDS = ['V1', 'V2', 'V3', 'V4']
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
TW, G, X0 = 390, 12, 6
def guards(k):
    r, rd = B[k], json.load(open(f'{D}/{k}.read.json')); s = r['screen']
    return [('above-ridge %.2f' % s['aboveRidge'], s['aboveRidge'] >= .20), ('M2 eyes', rd['M2']['pass']), ('M5 no cat ears', not rd['M5']['catEars']),
            ('no crop' + ('' if s['armEdgePx'] == 0 and s['armOffFrameVerts'] == 0 else ' (%d px)' % s['armEdgePx']), s['armEdgePx'] == 0 and s['armOffFrameVerts'] == 0),
            ('foreground %.2f' % s['foreground'], s['foreground'] >= .9)]
def label(d, x, y, lines, w=TW):
    d.rectangle([x, y, x + w, y + 60], fill=(255, 255, 255))
    for i, (t, c, b) in enumerate(lines): d.text((x + 6, y + 2 + 15 * i), t, fill=c, font=F(12, b))
rows = [('C', 693), ('K', 693), ('F', 520)]   # label block 64 px above each tile
H = 40 + sum(h + 64 + G for _, h in rows) + 300
im = Image.new('RGB', (1600, H), (236, 238, 242)); d = ImageDraw.Draw(im)
d.text((X0, 8), 'SUNSET GIANT — SILHOUETTE BLOCKOUT (grey primitives, frame C unchanged) · guards are guards, the owner picks by eye', fill=(20, 20, 20), font=F(16, True))
y = 40
for row, (kind, h) in enumerate(rows):
    for i, k in enumerate(IDS):
        x = X0 + i * (TW + 7); v = json.load(open(f'stories/sunset-game/blockout/{k}.json'))
        t = Image.open(f'{D}/{k}-{kind}.png').convert('RGB'); t = t.resize((TW, round(TW * t.height / t.width)), Image.LANCZOS)
        if kind == 'F':   # ruler: 0.25 S ticks up the left side, the S bar across the shoulder-mass top
            R, sc = B[k]['ruler'], TW / B[k]['ruler']['size'][0]; dd = ImageDraw.Draw(t); rx = 16
            ys = [(s, py * sc) for s, py in R['y'] if 10 <= py * sc <= t.height]
            dd.line([rx, ys[0][1], rx, ys[-1][1]], fill=(30, 30, 30), width=2)
            for s, py in ys:
                major = abs(s - round(s)) < 1e-6; dd.line([rx - (8 if major else 4), py, rx + (8 if major else 4), py], fill=(30, 30, 30), width=2)
                dd.text((rx + 10, py - 7), ('%g S' % s), fill=(30, 30, 30), font=F(11, major))
            ty = R['top'] * sc; x1, x2 = [px * sc for px in R['x']]
            dd.line([x1, ty, x2, ty], fill=(200, 40, 40), width=2); dd.line([x1, ty - 6, x1, ty + 6], fill=(200, 40, 40), width=2); dd.line([x2, ty - 6, x2, ty + 6], fill=(200, 40, 40), width=2)
            dd.text(((x1 + x2) / 2 - 8, ty - 18), 'S', fill=(200, 40, 40), font=F(13, True))
        im.paste(t, (x, y + 64))
        g = guards(k); dg = B[k]['data']
        if kind == 'C': lines = [('%s %s · S %d studs (ratios: row 3)' % (k, v['name'], v['S']), (0, 0, 0), True), (' · '.join(n + (' PASS' if p else ' FAIL') for n, p in g[:2]), (0, 110, 0) if all(p for n, p in g[:2]) else (170, 0, 0), True),
                                 (' · '.join(n + (' PASS' if p else ' FAIL') for n, p in g[2:4]), (0, 110, 0) if all(p for n, p in g[2:4]) else (170, 0, 0), True), (g[4][0] + (' PASS' if g[4][1] else ' FAIL'), (0, 110, 0) if g[4][1] else (170, 0, 0), True)]
        elif kind == 'K': lines = [('%s pure black on the sky (read test)' % k, (0, 0, 0), True), ('screen guards: %s' % ('ALL PASS' if all(p for n, p in g) else 'FAIL: ' + ', '.join(n for n, p in g if not p)), (0, 110, 0) if all(p for n, p in g) else (170, 0, 0), True),
                                   ('ratio guards: %s' % ('ALL PASS' if dg['pass'] else 'FAIL'), (0, 110, 0) if dg['pass'] else (170, 0, 0), True)]
        else:
            gg = dg['guards']; lines = [('%s front · ratio guards %s' % (k, 'PASS' if dg['pass'] else 'FAIL'), (0, 110, 0) if dg['pass'] else (170, 0, 0), True),
                ('head %.2f S · sunk %.2f · brow %.2f · hand %.2f' % (gg['headWidth'][0], gg['headSunk'][0], gg['browOver'][0], gg['handWidth'][0]), (0, 0, 0), False),
                ('arm/torso %.2f · fore/upper %.2f · arm/thigh %.2f' % (gg['armVsTorso'][0], gg['foreVsUpper'][0], gg['armThick'][0]), (0, 0, 0), False)]
        label(d, x, y, lines)  # 3-4 lines
    y += h + 64 + G
d.rectangle([X0, y, 1600 - X0, y + 80], fill=(255, 255, 255))
d.text((X0 + 10, y + 10), 'ROW 4 — QUATERNIUS "Ultimate Monsters" (CC0) scout', fill=(0, 0, 0), font=F(15, True))
d.text((X0 + 10, y + 40), QN or 'no candidates', fill=(170, 0, 0), font=F(15, True))
im = im.crop((0, 0, 1600, y + 90)); im.save('review/sunset-giant/blockout.png'); print(im.size)
