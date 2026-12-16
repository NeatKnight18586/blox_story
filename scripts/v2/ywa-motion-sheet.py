#!/usr/bin/env python3
# scripts/v2/ywa-motion-sheet.py — the MOTION sheet of the YWA reel: every shot as 3 frames side by side (start / sync word / end), shot # under each group, <= 1600 px both ways, so motion is visible on one page.
#   python3 scripts/v2/ywa-motion-sheet.py --frames renders/ywa-join --out review/you-win-again/reel-v2-motion.png [--spec stories/you-win-again/episode.json]
import json, glob, os, sys, math
from PIL import Image, ImageDraw, ImageFont
A = sys.argv[1:]
arg = lambda k, d=None: A[A.index('--' + k) + 1] if '--' + k in A else d
FR, OUT, SPEC = arg('frames', 'renders/ywa-join'), arg('out', 'review/you-win-again/reel-v2-motion.png'), arg('spec', 'stories/you-win-again/episode.json')
R = json.load(open(SPEC))['ywaReel']; FPS, END = R['fps'], R['end']; TOTAL = round(END * FPS)
have = {int(os.path.basename(p)[1:6]): p for p in glob.glob(os.path.join(FR, 'F*.png'))}
def near(n):
    for d in range(0, 8):
        for m in (n - d, n + d):
            if m in have: return have[m]
    return None
S = R['shots']; COLS = 6; ROWS = math.ceil(len(S) / COLS); TW, TH, GAP, CAP = 84, 149, 8, 14
W = COLS * (3 * TW + GAP); H = ROWS * (TH + CAP)
sheet = Image.new('RGB', (W, H), (24, 24, 28)); d = ImageDraw.Draw(sheet)
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 12)
except Exception: F = ImageFont.load_default()
for k, s in enumerate(S):
    x0, y0 = (k % COLS) * (3 * TW + GAP), (k // COLS) * (TH + CAP)
    for j, n in enumerate((round(s['t0'] * FPS), round((s['t0'] + s['sync']['local']) * FPS), min(TOTAL - 1, round((s['t0'] + s['dur']) * FPS) - 1))):
        p = near(n)
        if p: sheet.paste(Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS), (x0 + j * TW, y0))
        else: d.rectangle([x0 + j * TW, y0, x0 + (j + 1) * TW, y0 + TH], fill=(90, 0, 0))
    d.text((x0 + 3, y0 + TH + 1), f"{s['n']} {s['loc']} {s['size'][:3]}", fill=(235, 235, 235), font=F)
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True); sheet.save(OUT); print(OUT, sheet.size)
