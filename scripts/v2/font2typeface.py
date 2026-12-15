#!/usr/bin/env python3
"""scripts/v2/font2typeface.py — convert a repo TTF (never fetched from the web) into a three.js typeface JSON (FontLoader format),
once; the output is committed. Default: studio/fonts/Montserrat-ExtraBold.ttf (SIL OFL 1.1, studio/fonts/licenses/OFL-Montserrat.txt)
-> parts/fonts/montserrat-extrabold.typeface.json, glyphs A-Z 0-9 and a few marks.
Typeface 'o' commands: m x y · l x y · q x y cx cy (end point first, then the control point: FontLoader's order).
  python3 scripts/v2/font2typeface.py [--ttf <file>] [--out <file>]"""
import json, os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
TTF = arg('--ttf', 'studio/fonts/Montserrat-ExtraBold.ttf'); OUT = arg('--out', 'parts/fonts/montserrat-extrabold.typeface.json')
LIC = 'studio/fonts/licenses/OFL-Montserrat.txt'
if not os.path.exists(LIC) or 'SIL OPEN FONT LICENSE' not in open(LIC).read(): sys.exit('STOP: OFL licence file missing: ' + LIC)
CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.,\'- '
f = TTFont(TTF); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
r = lambda v: str(round(v))
glyphs = {}
for ch in CHARS:
    name = cmap[ord(ch)]; pen = RecordingPen(); gs[name].draw(pen); o = []
    for op, pts in pen.value:
        if op == 'moveTo': o += ['m', r(pts[0][0]), r(pts[0][1])]
        elif op == 'lineTo': o += ['l', r(pts[0][0]), r(pts[0][1])]
        elif op == 'qCurveTo':   # TrueType implied on-curve points between consecutive off-curve controls
            ctl, end = list(pts[:-1]), pts[-1]
            for k, c in enumerate(ctl):
                e = end if k == len(ctl) - 1 else ((c[0] + ctl[k + 1][0]) / 2, (c[1] + ctl[k + 1][1]) / 2)
                o += ['q', r(e[0]), r(e[1]), r(c[0]), r(c[1])]
        elif op == 'curveTo': raise SystemExit('cubic outline in a TTF: unsupported')
    glyphs[ch] = {'ha': gs[name].width, 'x_min': 0, 'x_max': gs[name].width, 'o': ' '.join(o)}
hh = f['hhea']; os2 = f['OS/2']
out = {'glyphs': glyphs, 'familyName': 'Montserrat ExtraBold', 'resolution': upm, 'ascender': hh.ascent, 'descender': hh.descent,
       'underlinePosition': f['post'].underlinePosition, 'underlineThickness': f['post'].underlineThickness,
       'boundingBox': {'xMin': f['head'].xMin, 'yMin': f['head'].yMin, 'xMax': f['head'].xMax, 'yMax': f['head'].yMax},
       'capHeight': getattr(os2, 'sCapHeight', 700), 'original_font_information': {'license': 'SIL Open Font License 1.1 (' + LIC + ')', 'source': TTF}}
os.makedirs(os.path.dirname(OUT), exist_ok=True); json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print(OUT, len(glyphs), 'glyphs, capHeight', out['capHeight'], 'upm', upm)
