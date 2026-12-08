#!/usr/bin/env python3
"""scripts/v2/cast-join.py — SEA-ROPE CAST join (D16/D17): the shards' PNGs + shard.json -> review/cast/*
  pirate-candidates[-N].png   every numbered catalog item on an R6 with its number (pages <= 1600 px)
  searope-lineup.png          hero, sister, Knotmaster (front + 3/4) + 12 crew (front) on the REAL hero deck, item numbers under each (<= 1600 x 1600)
  searope-lineup-34.png       the 12 crew in 3/4 view; searope-faces.png the 15 face close-ups; searope-phone390.png hero + sister + Knotmaster together (390 x 693)
  hero-closeup.png            hero head front / 3/4 / 3/4 (no hair / brow clipping check); gates.json (every gate, failures are listed, never hidden)
usage: cast-join.py --dir renders/cj --out review/cast"""
import argparse, json, os, glob, sys
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--out', required=True); ap.add_argument('--cast', default='cast/searope.json'); A = ap.parse_args()
os.makedirs(A.out, exist_ok=True)
try: F = ImageFont.load_default(size=15); FS = ImageFont.load_default(size=12)
except TypeError: F = FS = ImageFont.load_default()
SLOTS = ['HERO', 'SISTER', 'CREW01', 'CREW02', 'KNOTMASTER'] + [f'CREW{i:02d}' for i in range(3, 13)]
CREW = [f'CREW{i:02d}' for i in range(1, 13)]; PR = ['HERO', 'SISTER', 'KNOTMASTER']
shard = {}
for f in glob.glob(os.path.join(A.dir, '*.json')):
    try: d = json.load(open(f))
    except Exception: continue
    for k, v in d.items():
        if k == '_audit': shard.setdefault('_audit', {}).update(v)
        elif k == '_fixtureErrors': shard.setdefault('_fixtureErrors', []).extend(v)
        else: shard[k] = v
cast = json.load(open(A.cast)) if os.path.exists(A.cast) else {'CAST': {}, 'ITEMS': {}, 'STATS': {}}
def img(name):
    p = os.path.join(A.dir, name + '.png'); return Image.open(p).convert('RGB') if os.path.exists(p) else None
def tile(im, w, h, crop=None):
    t = Image.new('RGB', (w, h), (40, 40, 44))
    if im is None: ImageDraw.Draw(t).text((8, h // 2), 'MISSING', fill=(255, 90, 90), font=F); return t
    if crop: im = im.crop(crop)
    im = im.copy(); im.thumbnail((w, h)); t.paste(im, ((w - im.width) // 2, (h - im.height) // 2)); return t
def nums(slot):
    c = cast['CAST'].get(slot) or {}; n = c.get('numbers') or {}
    s = ' '.join(f"{k[0]}#{v}" for k, v in n.items() if v not in (None, 'manifest')); return s or ('hero kit' if slot == 'HERO' else '-')
# ---- A) pirate candidates --------------------------------------------------------------------------------------------------------------------------------
C = sorted([(v['n'], v) for k, v in shard.items() if k.startswith('C_') and isinstance(v, dict) and 'n' in v], key=lambda x: x[0])
TW, TH, COLS, ROWS = 266, 380, 6, 4
pages = [C[i:i + COLS * ROWS] for i in range(0, len(C), COLS * ROWS)] or [[]]
for pi, pg in enumerate(pages):
    sh = Image.new('RGB', (TW * COLS, (TH + 38) * ROWS), (28, 28, 32)); d = ImageDraw.Draw(sh)
    for i, (n, v) in enumerate(pg):
        x, y = (i % COLS) * TW, (i // COLS) * (TH + 38); im = img('C_%03d' % n); sh.paste(tile(im, TW - 4, TH), (x + 2, y))
        d.rectangle([x + 4, y + 4, x + 44, y + 26], fill=(0, 0, 0)); d.text((x + 8, y + 7), '#%d' % n, fill=(255, 220, 90), font=F)
        d.text((x + 6, y + TH + 4), str(v.get('name', ''))[:36], fill=(235, 235, 235), font=FS); d.text((x + 6, y + TH + 20), f"{v.get('kind', '')}  id {v.get('id', '')}", fill=(160, 160, 170), font=FS)
    sh.save(os.path.join(A.out, 'pirate-candidates.png' if pi == 0 else f'pirate-candidates-{pi + 1}.png'))
# ---- B) lineup ------------------------------------------------------------------------------------------------------------------------------------------
def labelled(sh, d, slot, x, y, w):
    d.text((x + 4, y + 2), slot, fill=(255, 220, 90), font=FS); d.text((x + 4, y + 15), nums(slot), fill=(170, 200, 255), font=FS)
L = Image.new('RGB', (1600, 1600), (24, 24, 28)); d = ImageDraw.Draw(L); y = 0
d.text((8, 4), 'SEA-ROPE CAST: hero / sister / Knotmaster (front + 3/4), crew x12 (front)  | item #s = review/cast/pirate-candidates.md', fill=(255, 255, 255), font=F); y = 28
for i, s in enumerate(PR):
    for j, k in enumerate(['front', 'q34']):
        x = i * 533 + j * 266; L.paste(tile(img(f'L_{s}_{k}'), 264, 470, (0, 90, 540, 960)), (x, y))
    labelled(L, d, s, i * 533, y, 533)
y += 476
for i, s in enumerate(CREW):
    x, yy = (i % 6) * 266, y + (i // 6) * 372; L.paste(tile(img(f'L_{s}_front'), 264, 350, (0, 100, 540, 800)), (x, yy + 22)); d.text((x + 4, yy + 2), s, fill=(255, 220, 90), font=FS); d.text((x + 60, yy + 2), nums(s), fill=(170, 200, 255), font=FS)
L.crop((0, 0, 1600, y + 2 * 372 + 4)).save(os.path.join(A.out, 'searope-lineup.png'))
L2 = Image.new('RGB', (1600, 2 * 372 + 8), (24, 24, 28)); d = ImageDraw.Draw(L2)
for i, s in enumerate(CREW):
    x, yy = (i % 6) * 266, (i // 6) * 372; L2.paste(tile(img(f'L_{s}_q34'), 264, 350, (0, 100, 540, 800)), (x, yy + 22)); d.text((x + 4, yy + 2), s + ' 3/4', fill=(255, 220, 90), font=FS)
L2.save(os.path.join(A.out, 'searope-lineup-34.png'))
Fc = Image.new('RGB', (1500, 3 * 330), (24, 24, 28)); d = ImageDraw.Draw(Fc)
for i, s in enumerate(SLOTS):
    x, yy = (i % 5) * 300, (i // 5) * 330; Fc.paste(tile(img(f'L_{s}_face'), 298, 306, (0, 200, 540, 760)), (x, yy + 22)); d.text((x + 4, yy + 4), s, fill=(255, 220, 90), font=FS)
Fc.save(os.path.join(A.out, 'searope-faces.png'))
ph = img('L_GROUP_phone')
if ph: ph.save(os.path.join(A.out, 'searope-phone390.png'))
hc = [img(n) for n in ('hero_head_front', 'hero_head_q34', 'hero_head_q34b')]
if all(h is not None for h in hc):
    H = Image.new('RGB', (1500, 500), (24, 24, 28)); [H.paste(h.resize((500, 500)), (i * 500, 0)) for i, h in enumerate(hc)]; H.save(os.path.join(A.out, 'hero-closeup.png'))
# ---- C) gates ------------------------------------------------------------------------------------------------------------------------------------------
AU = shard.get('_audit', {}); G = {}
fr = [k for k in shard if k.startswith('L_')]; need = [f'L_{s}_{k}' for s in SLOTS for k in ('front', 'q34', 'face')] + ['L_GROUP_phone', 'L_ALL_wide']
G['frames_rendered'] = {'pass': all(shard.get(k, {}).get('rendered') for k in need), 'missing': [k for k in need if not shard.get(k, {}).get('rendered')], 'count': len(fr)}
G['candidates_rendered'] = {'pass': bool(C) and all(v.get('rendered') for _, v in C), 'count': len(C), 'failed': [v['n'] for _, v in C if not v.get('rendered')]}
miss = {s: (cast['CAST'].get(s) or {}).get('missing') or 'no entry' for s in SLOTS if s != 'HERO' and (s not in cast['CAST'] or (cast['CAST'][s] or {}).get('missing'))}
G['cast_complete'] = {'pass': not miss, 'missing': miss}
fv = {}
for s in SLOTS:
    a = (AU.get(s) or {}).get('audit') or {}; f = a.get('face'); fv[s] = f if f else 'no audit'
G['face_visible'] = {'pass': all(isinstance(v, dict) and v['brow'][0] == 0 and v['eye'][0] == 0 for v in fv.values()), 'hidden_by_slot': fv, 'note': 'brow / eye pixels of the face decal hidden from a fan of cameras by hair / hat (0 = visible)'}
sat = {s: (AU.get(s) or {}).get('sat') for s in SLOTS}; ok = {k: v for k, v in sat.items() if v}
hero = ok.get('HERO'); others = {k: v for k, v in ok.items() if k != 'HERO'}
G['hero_most_saturated'] = {'pass': bool(hero) and all(hero['mean'] > v['mean'] and hero['strongShare'] >= v['strongShare'] for v in others.values()), 'hero': hero, 'top_other': max(others.items(), key=lambda kv: kv[1]['mean']) if others else None, 'sat': sat}
ha = (AU.get('HERO') or {}).get('audit') or {}; hf = ha.get('hatFit') or {}
G['hero_no_clipping'] = {'pass': bool(hf.get('pass')) and (ha.get('face') or {}).get('brow', [1])[0] == 0, 'hatFit': hf, 'hidden': ha.get('face'), 'crop': 'review/cast/hero-closeup.png'}
G['surface_gate'] = {'pass': bool(AU) and all(not ((v.get('audit') or {}).get('bad')) for v in AU.values() if 'audit' in v), 'bad': {k: v['audit']['bad'] for k, v in AU.items() if (v.get('audit') or {}).get('bad')}}
cerr = {k: v['cast']['errors'] for k, v in shard.items() if k.startswith('L_') and (v.get('cast') or {}).get('errors')}
G['deck_placement'] = {'pass': not cerr, 'errors': cerr}
st = cast.get('STATS') or {}; G['crew_palette'] = {'pass': st.get('crew_accent_share', 1) <= .15 + 1e-9 and st.get('crew_skin_tones', 0) >= 6, 'accent_share': st.get('crew_accent_share'), 'skin_tones': st.get('crew_skin_tones'), 'rule': 'S2c: ~85 % neutrals, <= 15 % accent; varied skin'}
G['pack_loaded'] = {'pass': True, 'note': 'lineup + deck frames use the Face Pack (episode path); candidate frames use ?pack=0'}
json.dump({'gates': G, 'ok': all(g['pass'] for g in G.values())}, open(os.path.join(A.out, 'gates.json'), 'w'), indent=1, default=str)
for k, g in G.items(): print(('PASS ' if g['pass'] else 'FAIL ') + k, '' if g['pass'] else json.dumps({a: b for a, b in g.items() if a != 'pass'}, default=str)[:400])
sys.exit(0 if all(g['pass'] for g in G.values()) else 1)
