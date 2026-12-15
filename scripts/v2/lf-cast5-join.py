#!/usr/bin/env python3
"""scripts/v2/lf-cast5-join.py — THE LAST FLOOR CAST 5 sheet: review/last-floor/cast-sheet-5.png (<= 1600 px) + cast5-sheet.json + cast5.txt. Farm word `lfcast5`.
A DAD strip (hat candidates, each numbered, id under it: the hero beside Dad a + the face CU) and a MOM strip (hair candidates, same), then the HOOK regression (approved | now, match 0).
Per candidate gates (a FAIL is drawn red and named): build (strict, nothing missing), visible (every listed hair / hat draws pixels in its region with its maps loaded), face (brow + eye samples
not hidden by more than the auditCast limit), red (Dad's hat: its own pixels' strong-red share <= .002). NOTHING is pinned: Mark picks by number (LESSONS 19).
  python3 scripts/v2/lf-cast5-join.py --dir art-c --raw art-c/raw-cast5.json --hook renders/lfhookreg/hook-previs-cast2.json --noscripts <noscripts.json> --out review/last-floor
"""
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--dir', default='art-c'); ap.add_argument('--raw', default=None); ap.add_argument('--hook', default=None); ap.add_argument('--noscripts', default=None)
ap.add_argument('--out', default='review/last-floor'); ap.add_argument('--run', default=''); ap.add_argument('--sheet', default='cast-sheet-5.png'); ap.add_argument('--stem', default='cast5')
ap.add_argument('--approved', default='R1a=review/last-floor/hookprevis4-tiles/R1a.png,R2b=review/last-floor/hookprevis4-tiles/R2b.png,R3b=review/last-floor/hookprevis4-tiles/R3b.png')
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)
def load(p):
    try: return json.load(open(p))
    except Exception: return None
RAW = (load(A.raw) if A.raw else None) or {'cands': {}}; HOOK = load(A.hook) if A.hook else None; NS = load(A.noscripts) if A.noscripts else None
CAND = load('docs/archive/last-floor-cast5-candidates.json') or {}
STRIPS = [('DAD', "DAD a - HAT candidates (hero beside Dad a | face close-up). Pick by number."), ('MOM', "MOM a - HAIR candidates (hero beside Mom a | face close-up). Pick by number.")]
lines = ['THE LAST FLOOR - CAST 5 candidates (run %s). NOTHING pinned: Mark picks by number.' % A.run]; res = {}
for role, _ in STRIPS:
    for it in CAND.get(role, {}).get('items', []):
        k = f"{role}_{it['n']}"; c = RAW['cands'].get(k) or {'rendered': False, 'fail': 'not rendered (no shard report)'}; g = {}
        if not c.get('rendered'): g['build'] = {'pass': False, 'why': c.get('fail')}
        else:
            miss = (c.get('build') or {}).get('missing') or []; g['build'] = {'pass': not miss, 'missing': miss}
            V = c.get('visibility') or {}; g['visible'] = {'pass': bool(V.get('pass')), 'fails': V.get('fails'), 'items': [{x: y.get(x) for x in ('role', 'id', 'regionShare', 'mapsLoaded', 'pass')} for y in V.get('items', [])]}
            f = (c.get('audit') or {}).get('face') or {}; g['face'] = {'pass': f.get('note') == 'no head parts' or bool(f.get('pieces_ok')), 'brow': f.get('withPieces', f).get('brow'), 'eye': f.get('withPieces', f).get('eye')}
            if role == 'DAD': r = (c.get('item') or {}).get('redShare'); g['red'] = {'pass': r is not None and r <= .002, 'share': r}
        fails = [x for x, y in g.items() if not y['pass']]
        res[k] = {'id': it['id'], 'n': it['n'], 'pass': not fails, 'fails': fails, 'gates': g, 'item': (c or {}).get('item'), 'note': it.get('note')}
        lines.append('%-6s #%d %-20s %s  item %s' % (role, it['n'], it['id'], 'PASS' if not fails else 'FAIL ' + ', '.join('%s %s' % (x, json.dumps({a: b for a, b in g[x].items() if a != 'pass'})[:170]) for x in fails), json.dumps(c.get('item'))))
APP = dict(x.split('=', 1) for x in A.approved.split(',')); hook = {}
for k, ap_ in APP.items():
    vr = ((HOOK or {}).get('variants') or {}).get(k) or {}; mt = vr.get('match') or {}
    hook[k] = {'maxDiff': mt.get('maxDiff'), 'pass': bool(mt.get('pass')) and mt.get('maxDiff') == 0, 'approved': ap_}; lines.append('hook %s match %s %s' % (k, mt.get('maxDiff', 'not rendered'), 'PASS' if hook[k]['pass'] else 'FAIL'))
lines.append('no_scripts_imported: ' + ('PASS' if NS and NS.get('pass') else 'FAIL'))
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 13); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12)
except Exception: F = FB = FS = ImageFont.load_default()
CW, TH, HD, SH, HK = 296, 296, 30, 30, 232; ncol = max(len(CAND.get(r, {}).get('items', [])) for r, _ in STRIPS) or 1
W = 10 + ncol * (CW + 6); strip_h = HD + TH + TH + SH + 30; H = 34 + len(STRIPS) * strip_h + HK
S = Image.new('RGB', (W, H), (22, 22, 26)); d = ImageDraw.Draw(S)
d.text((8, 8), 'THE LAST FLOOR - CAST 5: Dad hat + Mom hair candidates (nothing pinned; Mark picks by number).  run %s' % A.run, fill=(255, 255, 255), font=FB)
def put(f, x, y, w, h):
    if f and os.path.exists(f): im = Image.open(f).convert('RGB'); im.thumbnail((w, h)); S.paste(im, (x + (w - im.width) // 2, y + (h - im.height) // 2)); return True
    d.rectangle([x, y, x + w, y + h], fill=(50, 50, 56)); d.text((x + 6, y + h // 2 - 6), 'NOT RENDERED', fill=(255, 90, 90), font=FS); return False
def dot(x, y, ok): d.ellipse([x, y, x + 14, y + 14], fill=(60, 200, 90) if ok else (230, 60, 60))
for si, (role, title) in enumerate(STRIPS):
    y0 = 34 + si * strip_h; d.text((8, y0 + 2), title, fill=(255, 220, 120), font=FB)
    for i, it in enumerate(CAND.get(role, {}).get('items', [])):
        x = 8 + i * (CW + 6); k = f"{role}_{it['n']}"; r = res[k]
        d.rectangle([x - 2, y0 + HD - 2, x + CW + 2, y0 + HD + 2 * TH + SH + 26], fill=(30, 30, 36))
        put(os.path.join(A.dir, k + '_pair.png'), x, y0 + HD, CW, TH); put(os.path.join(A.dir, k + '_face.png'), x, y0 + HD + TH, CW, TH)
        d.rectangle([x, y0 + HD, x + 44, y0 + HD + 36], fill=(0, 0, 0)); d.text((x + 8, y0 + HD + 4), '#%d' % it['n'], fill=(255, 255, 255), font=F); dot(x + CW - 20, y0 + HD + 6, r['pass'])
        yy = y0 + HD + 2 * TH + 4; d.text((x + 2, yy), 'id %s' % it['id'], fill=(255, 255, 255), font=FB)
        itc = r.get('item') or {}; extra = ('red %s  mean %s' % (itc.get('redShare'), itc.get('mean'))) if itc.get('built') else ''
        d.text((x + 2, yy + 16), (extra + ('  ' + it['note'] if it.get('note') else ''))[:46], fill=(200, 200, 200), font=FS)
        for j, f_ in enumerate(r['fails'][:2]): d.text((x + 2, yy + 30 + j * 14), ('FAIL ' + f_ + (' ' + ','.join((r['gates'][f_].get('fails') or [])) if f_ == 'visible' else ''))[:46], fill=(255, 90, 90), font=FB)
by = 34 + len(STRIPS) * strip_h; d.rectangle([0, by, W, H], fill=(26, 26, 32)); d.text((8, by + 4), 'HOOK regression (approved | now), match must be 0', fill=(255, 220, 120), font=FB); tw, th = 100, 186
for i, (k, h) in enumerate(hook.items()):
    x = 10 + i * (2 * tw + 40); dot(x, by + 22, h['pass']); d.text((x + 20, by + 22), '%s match %s %s' % (k, h['maxDiff'] if h['maxDiff'] is not None else 'n/a', 'PASS' if h['pass'] else 'FAIL'), fill=(255, 255, 255), font=FB)
    put(h['approved'], x, by + 40, tw, th); put(os.path.join(A.dir, k + '.png'), x + tw + 4, by + 40, tw, th)
d.text((10 + 3 * (2 * tw + 40) + 10, by + 40), 'no scripts imported: %s' % ('PASS' if NS and NS.get('pass') else 'FAIL'), fill=(230, 230, 230), font=FB)
if max(S.size) > 1600: S.thumbnail((1600, 1600))
S.save(os.path.join(A.out, A.sheet))
OUT = {'run': A.run, 'cands': res, 'hook': hook, 'noscripts': NS, 'pass': all(r['pass'] for r in res.values()) and all(h['pass'] for h in hook.values()) and bool(NS and NS.get('pass'))}
json.dump(OUT, open(os.path.join(A.out, A.stem + '-sheet.json'), 'w'), indent=1); open(os.path.join(A.out, A.stem + '.txt'), 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines)); print('sheet', S.size, 'ALL PASS' if OUT['pass'] else 'SOME FAIL')
