#!/usr/bin/env python3
"""scripts/v2/railmap.py — top-down map of a flight-rail report (scripts/v2/railreport.js): the camera path per shot (blurred stretches thick), every
stop (numbered, type initial), the hard cut, and the staged actors at each arrival.   python3 scripts/v2/railmap.py <rail.json> <rail-path.png>"""
import json, sys
from PIL import Image, ImageDraw
r = json.load(open(sys.argv[1])); out = sys.argv[2]
COL = [(230, 90, 40), (40, 120, 230), (40, 170, 90), (170, 60, 190)]
W, H, PAD = 1500, 760, 40
panels = r['shots']; pw = (W - PAD * (len(panels) + 1)) // len(panels)
img = Image.new('RGB', (W, H), (246, 244, 238)); d = ImageDraw.Draw(img)
d.text((PAD, 10), f"{r['spec']} - top-down rail (x right, z down). thick = motion-blurred frames; numbers = stops; dots = actors at each arrival; || = hard cut", fill=(30, 30, 30))
for k, s in enumerate(panels):
    pts = [(p[0], p[2]) for p in s['path']]; acts = [(m[0], m[2]) for a in s['marks'] for m in a['marks'].values()]
    xs = [p[0] for p in pts + acts]; zs = [p[1] for p in pts + acts]; x0, x1, z0, z1 = min(xs) - 4, max(xs) + 4, min(zs) - 4, max(zs) + 4
    sc = min(pw / (x1 - x0), (H - 120) / (z1 - z0)); ox = PAD + k * (pw + PAD); oy = 60
    P = lambda x, z: (ox + (x - x0) * sc, oy + (z - z0) * sc)
    d.rectangle([ox - 6, oy - 6, ox + pw + 6, H - 30], outline=(180, 180, 180))
    d.text((ox, oy - 22), f"{s['id']}: {s['frames']} frames, {len(s['blur'])} blurred, {len(s['report']['stops'])} stops", fill=(30, 30, 30))
    bl = set(n - s['start'] for n in s['blur'])
    for i in range(1, len(pts)):
        d.line([P(*pts[i - 1]), P(*pts[i])], fill=(200, 40, 40) if i in bl else (60, 60, 60), width=5 if i in bl else 2)
    seen = {}
    for a in s['marks']:
        for n, m in a['marks'].items():
            q = P(m[0], m[2]); key = (round(m[0], 1), round(m[2], 1))
            if key in seen: continue
            seen[key] = n; c = COL[sorted(a['marks']).index(n) % len(COL)]; d.ellipse([q[0] - 7, q[1] - 7, q[0] + 7, q[1] + 7], fill=c); d.text((q[0] + 9, q[1] - 6), n, fill=c)
    for st in s['report']['stops']:
        i = min(len(pts) - 1, round(st['arrive'] * r['fps'])); q = P(*pts[i])
        d.ellipse([q[0] - 9, q[1] - 9, q[0] + 9, q[1] + 9], outline=(0, 0, 0), width=2, fill=(255, 225, 70)); d.text((q[0] - 4, q[1] - 6), str(st['i']), fill=(0, 0, 0))
        d.text((q[0] + 11, q[1] + 2), f"{st['type'][0].upper()} {st.get('word') or ''} {st['arrive']:.2f}s y{st['camY']}", fill=(20, 20, 20))
    q = P(*pts[0]); d.text((q[0] - 8, q[1] - 22), 'start' if k == 0 else '|| CUT in', fill=(200, 0, 0))
    if k < len(panels) - 1: q = P(*pts[-1]); d.text((q[0] - 8, q[1] + 10), '|| CUT', fill=(200, 0, 0))
img.save(out); print(out, img.size)
