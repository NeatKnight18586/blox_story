#!/usr/bin/env python3
"""KRAKEN-1d SKY TEST sheet: scores every frame of scripts/v2/skytest.js with scripts/v2/lookmetrics.py (the 6 V1 metrics, Volze bands; F3 night with the
D-OCEAN-NIGHT bands) and writes review/sea/sky-test.png (<= 1600 px): one column per preset (H4 over D1), F3 night last; under each frame its 6 metrics and the PASS count.
The winner = the day preset passing the most bands over H4 + D1 (tie: the highest mean colourfulness); written to --json / --txt (engine/fixtures/fleet/tod.json `use` is the one-line swap).
  python3 scripts/v2/skytest-sheet.py --dir renders/sky --out review/sea/sky-test.png --json review/sea/sky-test.json --txt review/sea/sky-test.txt
"""
import argparse, glob, json, os, sys
import cv2
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lookmetrics as LM

ap = argparse.ArgumentParser()
for k in ['dir', 'out', 'json', 'txt', 'tod']: ap.add_argument('--' + k)
a = ap.parse_args()
tod = json.load(open(a.tod or 'engine/fixtures/fleet/tod.json'))
day = [k for k, v in tod['presets'].items() if not v.get('night')]
SHORT = {'luma': 'luma', 'rms_contrast': 'rms', 'tonal_range': 'tonal', 'colourfulness': 'colour', 'saturation': 'sat', 'detail': 'detail'}
def score(path, night=False):
    im = cv2.imread(path); m = LM.metrics(im); B = LM.NIGHT_BANDS if night else LM.BANDS
    ok = {k: bool(B[k][0] <= v <= B[k][1]) for k, v in m.items()}; return {k: round(float(v), 3 if k != 'detail' else 0) for k, v in m.items()}, ok
rows, res = [], {}
for p in day:
    for tag in ['H4', 'D1']:
        f = os.path.join(a.dir, f'{p}_{tag}.png')
        if os.path.exists(f): m, ok = score(f); res.setdefault(p, {})[tag] = {'metrics': m, 'pass': ok, 'n': sum(ok.values())}
night = tod.get('night'); nf = os.path.join(a.dir, f'{night}_F3night.png') if night else None
nres = None
if nf and os.path.exists(nf): m, ok = score(nf, True); nres = {'metrics': m, 'pass': ok, 'n': sum(ok.values())}
tot = {p: (sum(r[t]['n'] for t in r), sum(r[t]['metrics']['colourfulness'] for t in r) / max(1, len(r))) for p, r in res.items()}
winner = max(tot, key=lambda p: tot[p]) if tot else None
# sheet
TW, TH, G, LB = 200, 356, 6, 64
cols = [p for p in day if p in res] + (['night'] if nres else [])
W = len(cols) * (TW + G) + G; H = 2 * (TH + LB + G) + G + 18
sh = Image.new('RGB', (W, H), (18, 18, 20)); d = ImageDraw.Draw(sh)
def tile(x, y, f, r, title, gold=False):
    if os.path.exists(f): sh.paste(Image.open(f).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y + 14))
    col = (255, 205, 90) if gold else (225, 225, 225); d.text((x + 2, y), title, fill=col)
    m, ok = r['metrics'], r['pass']; ys = y + 14 + TH + 2
    items = list(m.items())
    for i, (k, v) in enumerate(items):
        d.text((x + 2 + (i % 2) * 100, ys + (i // 2) * 13), f"{SHORT[k]} {v:g}", fill=(120, 220, 120) if ok[k] else (230, 110, 110))
    d.text((x + 2, ys + 40), f"PASS {r['n']}/6", fill=col)
for ci, p in enumerate(cols):
    x = G + ci * (TW + G)
    if p == 'night': tile(x, G, nf, nres, f'night: {night} F3'); continue
    for ri, tag in enumerate(['H4', 'D1']):
        r = res[p].get(tag)
        if r: tile(x, G + ri * (TH + LB + G), os.path.join(a.dir, f'{p}_{tag}.png'), r, f"{p} {tag}" + ('  WIN' if p == winner else ''), p == winner)
d.text((G, H - 16), f"V1 bands (Volze): luma .38-.62  rms .17-.26  tonal .58-.80  colourfulness 28-60  sat .18-.38  detail >= 400 (night: D-OCEAN-NIGHT)   winner: {winner}", fill=(200, 200, 200))
if sh.width > 1600: sh = sh.resize((1600, int(sh.height * 1600 / sh.width)), Image.LANCZOS)
os.makedirs(os.path.dirname(a.out), exist_ok=True); sh.save(a.out)
rep = {'presets': res, 'night': {'preset': night, **(nres or {})}, 'totals': {p: {'pass': t[0], 'colourfulness': round(t[1], 2)} for p, t in tot.items()}, 'winner': winner, 'bands': LM.BANDS}
if a.json: json.dump(rep, open(a.json, 'w'), indent=1)
L = ['KRAKEN-1d sky test (lookmetrics, V1 bands; PASS count of 6 per frame)', 'preset            | H4 luma rms tonal colour sat detail | pass | D1 luma rms tonal colour sat detail | pass | total']
for p, r in res.items():
    h, dd = r.get('H4'), r.get('D1'); f = lambda q: ' '.join(f"{v:g}" for v in q['metrics'].values()) if q else '-'
    L.append(f"{p:17} | {f(h)} | {h and h['n']} | {f(dd)} | {dd and dd['n']} | {tot[p][0]}" + ('  <- winner' if p == winner else ''))
if nres: L.append(f"night {night} F3: {' '.join(f'{v:g}' for v in nres['metrics'].values())} | {nres['n']}/6 (D-OCEAN-NIGHT bands)")
if a.txt: open(a.txt, 'w').write('\n'.join(L) + '\n')
print('\n'.join(L))
