#!/usr/bin/env python3
"""scripts/v2/frost-sheet.py — B3 FROST LETTERS review sheet review/frost-letters/lookdev.png (1600 wide) + motion.mp4 + guards.json.
row 1 = L1 / L2 / L3 close (MILO mid-flight, 3/4 view, blue hour) + OCR · row 2 = the chosen variant in frame C at 390 px (shown at 260):
spill · arc 1 · arc 2 · approach · hit · ice block closed · row 3 = the ice-block snap (3 frames) + impact frame + blink (close-up) ·
row 4 = NOBODY crumble at the hero, 5 frames (frame C, 390 px). Guards (owner picks by eye): READABLE (tesseract on the word's crop at
390 px, cap height px), BRIGHTNESS (letters vs Giant eyes vs the brightest other thing, 1080 frame), TIMING, NO HARM.
  python3 scripts/v2/frost-sheet.py [renders/frost]"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont, ImageOps
import numpy as np
D = sys.argv[1] if len(sys.argv) > 1 else 'renders/frost'
R = json.load(open(f'{D}/frost.json')); KIT = json.load(open('parts/frostletters.json'))
OUT = 'review/frost-letters'; os.makedirs(OUT, exist_ok=True)
F = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
GREEN, RED, BLACK, GREY = (0, 110, 0), (170, 0, 0), (0, 0, 0), (90, 90, 90)
ok = lambda p: GREEN if p else RED

def ocr(png, letters, margin=.05):
    """fixed recipe (not tuned per tile): the word's crop (letter boxes + 5 %), deskewed by the line through the first and last letter
    centres, grey, autocontrast, inverted (dark on light), ~300 px tall, tesseract psm 7 (one line), capitals A-Z"""
    import math
    im = Image.open(png).convert('L'); bx = [l['box'] for l in letters]; box = [min(b[0] for b in bx), min(b[1] for b in bx), max(b[2] for b in bx), max(b[3] for b in bx)]
    c0, c1 = [((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) for b in (bx[0], bx[-1])]; ang = math.degrees(math.atan2(c1[1] - c0[1], c1[0] - c0[0]))
    w, h = box[2] - box[0], box[3] - box[1]
    im = im.crop((int(max(0, box[0] - w * margin)), int(max(0, box[1] - h * margin)), int(min(im.width, box[2] + w * margin)), int(min(im.height, box[3] + h * margin))))
    im = ImageOps.invert(ImageOps.autocontrast(im)); s = max(1, round(300 / im.height)); im = im.resize((im.width * s, im.height * s), Image.LANCZOS)
    im = ImageOps.expand(im.rotate(ang, resample=Image.BICUBIC, expand=True, fillcolor=255), 40, 255)
    with tempfile.NamedTemporaryFile(suffix='.png') as f:
        im.save(f.name); r = subprocess.run(['tesseract', f.name, '-', '--psm', '7', '-c', 'tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ'], capture_output=True, text=True).stdout
    return ''.join(c for c in r.strip() if c.isalnum())

luma = lambda a: .2126 * a[..., 0] + .7152 * a[..., 1] + .0722 * a[..., 2]
def bright(png, lm, em, word_box):
    """p95 luma (0-255) inside the letter mask, inside the eye mask, and p99.9 of everything else (word box + 15 % excluded)"""
    a = luma(np.asarray(Image.open(png).convert('RGB')).astype(float)); L = np.asarray(Image.open(lm).convert('L')) > 127; E = np.asarray(Image.open(em).convert('L')) > 127
    rest = ~(L | E); x0, y0, x1, y1 = word_box; w, h = x1 - x0, y1 - y0
    rest[max(0, int(y0 - .15 * h)):int(y1 + .15 * h), max(0, int(x0 - .15 * w)):int(x1 + .15 * w)] = False
    q = lambda m, p: float(np.percentile(a[m], p)) if m.any() else None
    return {'letters_p95': q(L, 95), 'eyes_p95': q(E, 95), 'rest_p999': q(rest, 99.9), 'rest_max': float(a[rest].max()), 'letterPx': int(L.sum()), 'eyePx': int(E.sum())}

G = {}
# ---- READABLE
for st in ['L1', 'L2', 'L3']:
    c = R['close' + st]; G['ocrClose' + st] = ocr(f'{D}/close-{st}.png', [l for l in c['letters'] if l['word'] == 'MILO'])
for k, word in [('miloMid', 'MILO'), ('nobodyMid', 'NOBODY')]:
    g = R['guards'][k]; txt = ocr(f'{D}/guard-{word.lower()}-390.png', g['letters']); caps = [l['capPx'] for l in g['letters']]
    G[k] = {'ocr': txt, 'pass': txt == word, 'capMin': min(caps), 'capOk': min(caps) >= 14, 'faceMax': max(l['faceDeg'] for l in g['letters'])}
# ---- BRIGHTNESS
for k, word in [('miloBright', 'MILO'), ('nobodyBright', 'NOBODY')]:
    g = R['guards'][k]; box = [min(l['box'][0] for l in g['letters']), min(l['box'][1] for l in g['letters']), max(l['box'][2] for l in g['letters']), max(l['box'][3] for l in g['letters'])]
    b = bright(f'{D}/guard-{word.lower()}-1080.png', f"{D}/{g['letterMask']}", f"{D}/{g['eyeMask']}", box)
    rank = sorted([('eyes', b['eyes_p95']), ('letters', b['letters_p95']), ('rest', b['rest_p999'])], key=lambda x: -(x[1] or 0)); b['rank'] = [r[0] for r in rank]
    b['pass'] = b['rank'][:2] == ['eyes', 'letters']; G[k] = b
# ---- TIMING
tm = R['guards']['timing']; ev = tm['ev']; seen = [f for f, on in tm['flashSeen'] if on]
G['timing'] = {'spillFlightHit': round(ev['total'], 3), 'ok': ev['total'] <= 1.3, 'impactPlanned': ev['impactFrame'], 'impactSeen': seen, 'impactOk': len(seen) == 1 and abs(seen[0] - ev['impactFrame']) <= 1,
               'strike': [round(x, 3) for x in ev['strike']], 'blockFrames': ev['blockFrames'], 'blink': [round(x, 3) for x in ev['blink']]}
# ---- NO HARM: red pixels in the hit frames (row 3) vs the same frames' kid-less baseline is not available: count strongly red pixels
def red_px(p): a = np.asarray(Image.open(p).convert('RGB')).astype(int); return int(((a[..., 0] > a[..., 1] + 60) & (a[..., 0] > a[..., 2] + 60)).sum())
G['noHarm'] = {'redPx': {k: red_px(f'{D}/row3-{k}.png') for k in ['impact', 'snap1', 'snap2', 'snap3', 'blink']},
               'heroMinAxisDist': {k: R['row4'][k].get('hero', {}).get('minAxisDist') for k in ['crack', 'split', 'fall1', 'fall2', 'settled']}}
json.dump(G, open(f'{OUT}/guards.json', 'w'), indent=1)

# ---- sheet
W = 1600; rows = []
def text(d, x, y, lines, sz=12):
    for i, (t, c, b) in enumerate(lines): d.text((x, y + (sz + 3) * i), t, fill=c, font=F(sz, b))
def tile(p, w): t = Image.open(p).convert('RGB'); return t.resize((w, round(w * t.height / t.width)), Image.LANCZOS)
def row(title, tiles, labels, w, gap=8, sub=None):
    ims = [tile(p, w) for p in tiles]; h = max(i.height for i in ims); H = 26 + h + 20 * max(len(l) for l in labels) + 6
    c = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(c); d.text((10, 4), title, fill=BLACK, font=F(15, True))
    x = (W - (len(ims) * w + (len(ims) - 1) * gap)) // 2
    for im, lab in zip(ims, labels): c.paste(im, (x, 26)); text(d, x + 4, 26 + h + 3, lab, 12); x += w + gap
    return c
chosen = KIT['chosen']; S = KIT['styles']
rows.append(row('1  LOOK VARIANTS — "MILO" mid-flight, close 3/4 (20° off the letters\' facing), blue hour  ·  owner picks',
    [f'{D}/close-{s}.png' for s in ['L1', 'L2', 'L3']],
    [[(f'{s}  {S[s]["name"]}' + ('   (motion below)' if s == chosen else ''), BLACK, True), (f'OCR: "{G["ocrClose" + s]}"', ok(G['ocrClose' + s] == 'MILO'), False)] for s in ['L1', 'L2', 'L3']], 520))
r2 = R['row2']; k2 = ['spill', 'arc1', 'arc2', 'approach', 'hit', 'closed']
lab2 = [[(k + f'  t {r2[k]["t"]:.2f}s', BLACK, True), ((f'cap {max([l["capPx"] for l in r2[k]["letters"]] or [0]):.0f}px' if r2[k]['letters'] else 'letters gone'), GREY, False)] for k in k2]
lab2[2].append((f'OCR "{G["miloMid"]["ocr"]}" cap≥{G["miloMid"]["capMin"]:.0f}px', ok(G['miloMid']['pass'] and G['miloMid']['capOk']), False))
rows.append(row(f'2  {chosen} in FRAME C (rendered 390 px, shown 260): spill · arc 1 · arc 2 (mid-flight) · approach · hit · ice block closed', [f'{D}/row2-{k}.png' for k in k2], lab2, 255))
r3 = R['row3']; k3 = ['snap1', 'snap2', 'snap3', 'impact', 'blink']
rows.append(row('3  ICE-BLOCK SNAP (close-up on the kid): 3 snap frames · impact frame (1 frame white) · the blink (they are OK)', [f'{D}/row3-{k}.png' for k in k3],
    [[(f'{k}  frame {r3[k]["frame"]} @60', BLACK, True), (('block .42 / 1.07 / 1.0' if k.startswith('snap') else 'flash' if k == 'impact' else f'blink {G["timing"]["blink"][0]:.2f}s'), GREY, False)] for k in k3], 300))
r4 = R['row4']; k4 = ['crack', 'split', 'fall1', 'fall2', 'settled']
rows.append(row('4  "NOBODY" at the hero: crack at 65 % of the path → snow chunks + flakes drift down around him (frame C, 390 px, shown 300)', [f'{D}/row4-{k}.png' for k in k4],
    [[(f'{k}  t {r4[k]["t"]:.2f}s', BLACK, True), (f'debris ≥ {r4[k]["hero"]["minAxisDist"]} studs from hero axis' if r4[k]['hero']['minAxisDist'] is not None else 'no debris near hero', GREY, False)] for k in k4], 300))
mb, nb, T = G['miloBright'], G['nobodyBright'], G['timing']
head = Image.new('RGB', (W, 92), 'white'); d = ImageDraw.Draw(head)
d.text((10, 6), 'B3 FROST LETTERS — look-dev (no episode render). Montserrat ExtraBold (OFL). Guards are guards, not targets: the owner picks by eye.', fill=BLACK, font=F(15, True))
text(d, 10, 28, [
  (f'READABLE @390: MILO OCR "{G["miloMid"]["ocr"]}" cap min {G["miloMid"]["capMin"]:.0f}px · NOBODY OCR "{G["nobodyMid"]["ocr"]}" cap min {G["nobodyMid"]["capMin"]:.0f}px (≥ 14) · letters face camera C within {max(G["miloMid"]["faceMax"], G["nobodyMid"]["faceMax"]):.0f}° (≤ 25)', ok(G['miloMid']['pass'] and G['nobodyMid']['pass'] and G['miloMid']['capOk'] and G['nobodyMid']['capOk']), False),
  (f'BRIGHTNESS (p95 luma, 1080): MILO letters {mb["letters_p95"]:.0f} / eyes {mb["eyes_p95"]:.0f} / brightest other {mb["rest_p999"]:.0f} → {" > ".join(mb["rank"])} · NOBODY letters {nb["letters_p95"]:.0f} / eyes {nb["eyes_p95"]:.0f} / other {nb["rest_p999"]:.0f} → {" > ".join(nb["rank"])}', ok(mb['pass'] and nb['pass']), False),
  (f'TIMING: spill+flight+hit {T["spillFlightHit"]:.2f}s (≤ 1.3) · strike {T["strike"][0]:.2f}–{T["strike"][1]:.2f}s · impact frame planned {T["impactPlanned"]}, seen {T["impactSeen"]} · block frames {T["blockFrames"]} · blink {T["blink"][0]:.2f}s', ok(T['ok'] and T['impactOk']), False),
  (f'NO HARM: strongly red px in hit frames {sum(G["noHarm"]["redPx"].values())} (kids\' own clothes included) · NOBODY debris min distance to hero axis {min(v for v in G["noHarm"]["heroMinAxisDist"].values() if v is not None):.1f} studs', BLACK, False)], 12)
rows.insert(0, head)
H = sum(r.height for r in rows) + 6 * len(rows); sheet = Image.new('RGB', (W, H), 'white'); y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height + 6
sheet.save(f'{OUT}/lookdev.png'); print(f'{OUT}/lookdev.png', sheet.size)
# ---- motion.mp4 (540 x 960, 60 fps, 4 s: MILO hit then NOBODY crumble)
if os.path.isdir(f'{D}/mp4') and os.listdir(f'{D}/mp4'):
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-framerate', '60', '-i', f'{D}/mp4/f%04d.png', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', f'{OUT}/motion.mp4'], check=True)
    print(f'{OUT}/motion.mp4', os.path.getsize(f'{OUT}/motion.mp4'))
print(json.dumps(G, indent=1))
