#!/usr/bin/env python3
"""SEA-ROPE join: scripts/v2/searope-sheet.py --dir renders/srj --out review/sea-rope/props-sheet-b.png --match review/sea-rope/match.png --gates review/sea-rope/gates.json
(<= 1600 px each; frames from scripts/v2/searope-sheet.js + scripts/v2/searope-match.js).
props-sheet-b: knot states ECU (reef perfect / reef lumpy / picked-open / slip x3 / cut / figure-8), rope twitch x3, each prop IN CONTEXT ON THE REAL HERO DECK (Poly Haven ship, CC0 wood / canvas / iron props),
blindfold on an R6 head, a wide of the deck, the clue; right: the phone-390 pair (perfect above, lumpy below).
match.png: top row = the FLEET FIXTURE, bottom row = engine/episode.html (spec.fleet / kraken / under / whirl), same view + camera; mean abs pixel diff per pair (gate <= 2/255).
gates.json: match (5 views), knot size (perfect bbox <= 0.6 x lumpy on the phone pair), frames rendered, stateless duplicates."""
import argparse, glob, json, os, sys
from PIL import Image, ImageDraw, ImageChops
ap = argparse.ArgumentParser(); ap.add_argument('--dir', default='renders/srj'); ap.add_argument('--out', default='review/sea-rope/props-sheet-b.png'); ap.add_argument('--match', default='review/sea-rope/match.png'); ap.add_argument('--gates', default='review/sea-rope/gates.json'); a = ap.parse_args()
order = ['k_perfect', 'k_lumpy', 'k_open', 'k_slip0', 'k_slip1', 'k_slip2', 'k_cut', 'k_fig8', 'tw0', 'tw1', 'tw2', 'p_pot', 'p_plank', 'p_hammock', 'p_net', 'p_line', 'p_blind', 'p_wide', 's_clue']
lab = {'k_perfect': 'reef perfect', 'k_lumpy': 'reef lumpy', 'k_open': 'picked-open', 'k_slip0': 'slip 0.0s', 'k_slip1': 'slip 0.4s', 'k_slip2': 'slip 0.8s', 'k_cut': 'cut + frayed', 'k_fig8': 'figure-8', 'tw0': 'twitch 1', 'tw1': 'twitch 2', 'tw2': 'twitch 3',
       'p_pot': 'soup pot on line', 'p_plank': 'gangplank', 'p_hammock': 'hammock', 'p_net': 'net + baby', 'p_line': 'washing line', 'p_blind': 'blindfold R6', 'p_wide': 'hero deck', 's_clue': 'clue #1'}
TW, TH, COLS = 150, 267, 8
rows = (len(order) + COLS - 1) // COLS; W = TW * COLS + 390 - 140; Hh = max(rows * (TH + 12), 693 + 14)
sheet = Image.new('RGB', (W, Hh), (14, 14, 18)); d = ImageDraw.Draw(sheet); miss = []
for i, k in enumerate(order):
    f = os.path.join(a.dir, k + '.png')
    if not os.path.exists(f): miss.append(k); continue
    x, y = (i % COLS) * TW, (i // COLS) * (TH + 12); sheet.paste(Image.open(f).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y + 12)); d.text((x + 3, y + 1), lab[k], fill=(235, 235, 235))
pf = os.path.join(a.dir, 'pair.png')
if os.path.exists(pf): im = Image.open(pf).convert('RGB'); im = im.resize((250, round(im.height * 250 / im.width)), Image.LANCZOS); sheet.paste(im, (TW * COLS, 14)); d.text((TW * COLS + 3, 1), 'phone-390 pair: perfect / lumpy', fill=(235, 235, 235))
else: miss.append('pair')
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out); print(a.out, sheet.size, 'missing:', miss)
# match.png
ids = ['H4', 'D5', 'D1', 'B2', 'F11']; M = {}
for f in glob.glob(os.path.join(a.dir, '*match_*.json')) + glob.glob(os.path.join(a.dir, 'match_*.json')): M.update(json.load(open(f)))
mw, mh = 300, 533; ms = Image.new('RGB', (mw * len(ids), (mh + 14) * 2 + 14), (14, 14, 18)); md = ImageDraw.Draw(ms); mmiss = []
for c, i in enumerate(ids):
    for r, (suf, name) in enumerate([('fix', 'fixture'), ('epi', 'episode.html')]):
        f = os.path.join(a.dir, f'{i}_{suf}.png')
        if not os.path.exists(f): mmiss.append(f'{i}_{suf}'); continue
        ms.paste(Image.open(f).convert('RGB').resize((mw, mh), Image.LANCZOS), (c * mw, r * (mh + 14) + 14))
    md.text((c * mw + 3, 1), f"{i}  mean |diff| {M.get(i, {}).get('mean', '?')}/255 {'PASS' if M.get(i, {}).get('pass') else 'FAIL'}", fill=(235, 235, 235)); md.text((c * mw + 3, mh + 15), 'episode.html (below) vs fixture (above)', fill=(150, 150, 150))
ms.save(a.match); print(a.match, ms.size, 'missing:', mmiss)
# gates
G = {'frames': len(glob.glob(os.path.join(a.dir, '*.png'))), 'missing': miss + mmiss, 'match': M}
pair = None
for f in glob.glob(os.path.join(a.dir, '*.json')):
    try: j = json.load(open(f))
    except Exception: continue
    if isinstance(j, dict) and 'pair' in j and isinstance(j['pair'], dict): pair = j['pair']
G['knotSize'] = {'ratio': pair.get('ratio') if pair else None, 'pass': bool(pair and pair.get('pass')), 'rule': 'perfect bbox <= 0.6 x lumpy (width, height, area) on the phone-390 pair'}
dup = []
for f in glob.glob(os.path.join(a.dir, 'DUP_*.png')):
    o = os.path.join(a.dir, os.path.basename(f)[4:]); mx = 99
    if os.path.exists(o): mx = max(ImageChops.difference(Image.open(f).convert('RGB'), Image.open(o).convert('RGB')).getextrema(), key=lambda e: e[1])[1]
    dup.append({'frame': os.path.basename(f), 'maxDiff': mx, 'pass': mx <= 2})
G['stateless'] = dup
ok = not G['missing'] and all(M.get(i, {}).get('pass') for i in ids) and G['knotSize']['pass'] and all(x['pass'] for x in dup)
G['pass'] = ok; os.makedirs(os.path.dirname(a.gates), exist_ok=True); json.dump(G, open(a.gates, 'w'), indent=1); print(json.dumps(G)[:900]); sys.exit(0 if ok else 1)
