#!/usr/bin/env python3
"""scripts/v2/searope-walk-sheets.py — SEA-ROPE clay 7 join (farm keyword `clay`, after searope-clay-join.py).
Inputs  (--frames renders/clayj): walk-raw.json (shard 0), S01..S16.png + clay-<i>.json (scout frames + per-setup numbers), C01..C45.png (kraken / night proofs).
Outputs (--out review/sea-rope, every image <= 1600 px):
  walk.json        per ship a 1-stud BOARD grid: floor y, open sky (nothing within 7 studs above), rail edges; + the 16 scout spots
  walk-sheet.png   top-down per ship coloured by floor height, open-sky areas outlined, ship ids, scout spot numbers
  scout.png        16 engine frames 270x480 (scaled to fit 1600 px): the hero on 16 different open-sky floor spots, labelled ship + board coords + floor height
  proof-kraken.png #1 #23 #24 #25 from their board cameras (real engine) + the kraken diagnostics
  proof-night.png  #16 #20 #34 #39 (lanterns x1.5, rig x1.5) + luma + white-burn per face
  walk.txt         the numbers for the report
"""
import argparse, glob, json, os
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('--frames', required=True); ap.add_argument('--out', required=True); a = ap.parse_args()
def font(n, bold=False):
    p = '/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if bold else '')
    return ImageFont.truetype(p, n) if os.path.exists(p) else ImageFont.load_default()
F9, F10, F11, F13 = font(9), font(10, True), font(11), font(13, True)
S = {}
for f in sorted(glob.glob(os.path.join(a.frames, 'clay-*.json'))):
    for k, v in json.load(open(f)).get('setups', {}).items(): S[int(k)] = v
txt = []
def say(s=''): txt.append(s); print(s)

# ------------------------------------------------------------------ walk map
wp = os.path.join(a.frames, 'walk-raw.json')
walk = json.load(open(wp)) if os.path.exists(wp) else None
if walk:
    ships, spots = walk['ships'], walk['spots']
    # scout details (camera, clearance) from the shard results
    for k, sp in enumerate(spots):
        R = S.get(101 + k)
        if R and 'scout' in R: sp['camBoard'] = R['scout'].get('camBoard'); sp['camClear'] = R['scout'].get('camClear')
        sp['rendered'] = bool(R and 'luma' in R)
    json.dump({'_doc': 'SEA-ROPE WALK MAP (clay 7): the engine\'s own walk raster (fixture walk(): flat floor, 6 studs of headroom) per ship on a 1-stud grid in BOARD coordinates. floor[j][i] = board y of the top-most walkable floor at board x = x0+i+.5, z = z0+j+.5 (null = none); '
               'sky rows: o = open sky (nothing above the floor within 7 studs), x = walkable but covered, . = no floor; edge rows: e = rail / floor edge (walkable next to not walkable). Board frame: x along the keel toward the bow, z across the gap toward Minnow, y up from the hero deck top.',
               **walk}, open(os.path.join(a.out, 'walk.json'), 'w'), separators=(',', ':'))
    say('WALK MAP: %d ships, 1-stud board grid' % len(ships))
    for sh in ships: say('  %-7s #%-3s %-22s floor %5d studs2, OPEN SKY %5d studs2 (%2d%%), rail edge %4d cells, deck y %5.2f, bbox %dx%d' % (sh['role'], sh['i'], str(sh['model'])[:22], sh['walkable'], sh['openSky'], 100 * sh['openSky'] / max(1, sh['walkable']), sh['edges'], sh['deckBoardY'], sh['w'], sh['h']))
    # ---- sheet: shelf-pack the 6 tops at a common scale
    lo = min((min((v for r in sh['floor'] for v in r if v is not None), default=0) for sh in ships)); hi = min(16.0, max((max((v for r in sh['floor'] for v in r if v is not None), default=1) for sh in ships)))   # masts / yards (up to 66) would wash the colour scale: clamp at 16
    def cmap(y):
        t = 0 if hi == lo else min(1, max(0, (y - lo) / (hi - lo)))
        stops = [(0.0, (40, 70, 200)), (0.35, (40, 190, 210)), (0.6, (120, 200, 70)), (0.8, (240, 200, 40)), (1.0, (220, 50, 40))]
        for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
            if t <= t1: u = (t - t0) / (t1 - t0); return tuple(int(c0[i] + (c1[i] - c0[i]) * u) for i in range(3))
        return stops[-1][1]
    for sc in (4.0, 3.5, 3.0, 2.6, 2.2, 1.8):
        x = 6; y = 40; rowh = 0; pos = []
        for sh in ships:
            w, h = int(sh['w'] * sc) + 8, int(sh['h'] * sc) + 34
            if x + w > 1590: x = 6; y += rowh + 6; rowh = 0
            pos.append((x, y)); x += w + 6; rowh = max(rowh, h)
        if y + rowh + 70 <= 1590: break
    W, H = 1600, min(1600, y + rowh + 70); img = Image.new('RGB', (W, H), (24, 26, 32)); d = ImageDraw.Draw(img)
    d.text((8, 6), 'THE SEA TAKES ONE ROPE - WALK MAP: floor height (board y), open sky outlined (white) - 1 stud = %.1f px; x -> bow (right), z -> Minnow (up); numbered dots = the 16 scout spots' % sc, fill=(255, 255, 255), font=F11)
    d.text((8, 22), 'colour = floor y from %.1f (blue) to %.1f (red); dimmed = walkable but covered within 7 studs; yellow ticks = rail / floor edge' % (lo, hi), fill=(200, 200, 200), font=F9)
    for si, (sh, (ox, oy)) in enumerate(zip(ships, pos)):
        w, h = sh['w'], sh['h']; oy2 = oy + 18; d.rectangle((ox, oy, ox + int(w * sc) + 7, oy2 + int(h * sc) + 14), outline=(90, 90, 100))
        d.text((ox + 3, oy + 2), '%s  #%s %s' % (sh['role'], sh['i'], str(sh['model'])[:20]), fill=(255, 255, 255), font=F10)
        d.text((ox + 3, oy2 + int(h * sc) + 2), 'floor %d  OPEN SKY %d studs2 (%d%%)  deck y %.1f' % (sh['walkable'], sh['openSky'], 100 * sh['openSky'] / max(1, sh['walkable']), sh['deckBoardY']), fill=(210, 210, 210), font=F9)
        def cell(i, j): return sh['floor'][j][i] if 0 <= i < w and 0 <= j < h else None
        for j in range(h):
            for i in range(w):
                yv = sh['floor'][j][i]
                if yv is None: continue
                o = sh['sky'][j][i] == 'o'; c = cmap(yv); c = c if o else tuple(int(v * .45) for v in c)
                px, py = ox + 4 + i * sc, oy2 + (h - 1 - j) * sc; d.rectangle((px, py, px + sc - .01, py + sc - .01), fill=c)
        for j in range(h):                                    # outline of the open-sky areas + rail edges
            for i in range(w):
                if sh['sky'][j][i] == 'o':
                    px, py = ox + 4 + i * sc, oy2 + (h - 1 - j) * sc
                    for di, dj, ln in ((1, 0, (px + sc, py, px + sc, py + sc)), (-1, 0, (px, py, px, py + sc)), (0, 1, (px, py - 0, px + sc, py)), (0, -1, (px, py + sc, px + sc, py + sc))):
                        if not (0 <= i + di < w and 0 <= j + dj < h) or sh['sky'][j + dj][i + di] != 'o': d.line(ln, fill=(255, 255, 255), width=1)
                elif sh['edge'][j][i] == 'e' and sh['floor'][j][i] is not None and sc >= 2.6:
                    px, py = ox + 4 + i * sc, oy2 + (h - 1 - j) * sc; d.point((px + sc / 2, py + sc / 2), fill=(255, 230, 0))
        for k, sp in enumerate(spots):                          # the scout spots
            if sp.get('missing') or sp['role'] != sh['role']: continue
            ci, cj = sp['x'] - sh['x0'], sp['z'] - sh['z0']; px, py = ox + 4 + ci * sc, oy2 + (h - cj) * sc
            d.ellipse((px - 6, py - 6, px + 6, py + 6), fill=(255, 0, 140), outline=(255, 255, 255)); d.text((px - 3 if k < 9 else px - 6, py - 5), str(k + 1), fill=(255, 255, 255), font=F9)
    img = img.crop((0, 0, W, H)); img.save(os.path.join(a.out, 'walk-sheet.png'))
    say(); say('SCOUT SPOTS (board x, z, floor y; rel = above the ship\'s own deck):')
    for k, sp in enumerate(spots):
        if sp.get('missing'): say('  %2d %-7s %-16s MISSING: %s' % (k + 1, sp['role'], sp['kind'], sp['missing'])); continue
        say('  %2d %-7s #%-3s %-14s x %7.1f z %6.1f floor y %6.2f (rel %+5.2f) clr %s%s%s' % (k + 1, sp['role'], sp['ship'], sp['kind'], sp['x'], sp['z'], sp['y'], sp['rel'], sp['clr'], ('  [' + sp['fallback'] + ']') if sp.get('fallback') else '', '' if sp.get('rendered') else '  (NOT RENDERED)'))
else:
    say('WALK MAP: walk-raw.json missing (the --walk shard 0 did not run)')

# ------------------------------------------------------------------ scout sheet
def tile(path, lab, scale, size=(270, 480)):
    im = Image.open(path).convert('RGB') if os.path.exists(path) else Image.new('RGB', size, (70, 0, 0))
    return im.resize((int(size[0] * scale), int(size[1] * scale)), Image.LANCZOS)
spots = walk['spots'] if walk else []
if spots or glob.glob(os.path.join(a.frames, 'S*.png')):
    sc = .7; fw, fh = int(270 * sc), int(480 * sc); cap = 48; cols, rows = 4, 4; img = Image.new('RGB', (cols * (fw + 4) + 4, rows * (fh + cap) + 30), (245, 245, 245)); d = ImageDraw.Draw(img)
    d.text((6, 6), 'LOCATION SCOUT - the hero on 16 open-sky floor spots, low wide (vFOV 72, camera 6 studs away, 2 up), dusk, real engine 270x480', fill=(0, 0, 0), font=F11)
    for k in range(16):
        x0 = 4 + (k % cols) * (fw + 4); y0 = 28 + (k // cols) * (fh + cap); p = os.path.join(a.frames, 'S%02d.png' % (k + 1)); img.paste(tile(p, '', sc), (x0, y0))
        d.rectangle((x0, y0, x0 + 18, y0 + 13), fill=(0, 0, 0)); d.text((x0 + 3, y0 + 1), str(k + 1), fill=(255, 255, 255), font=F10)
        sp = spots[k] if k < len(spots) else None; R = S.get(101 + k) or {}
        if sp and not sp.get('missing'):
            d.text((x0 + 2, y0 + fh + 2), '%s #%s - %s' % (sp['role'], sp['ship'], sp['kind']), fill=(0, 0, 0), font=F10)
            d.text((x0 + 2, y0 + fh + 14), 'board x %.1f z %.1f  floor y %.2f (%+.1f)' % (sp['x'], sp['z'], sp['y'], sp['rel']), fill=(40, 40, 40), font=F9)
            d.text((x0 + 2, y0 + fh + 25), ('luma %.2f  cam clr %s' % (R['luma'], sp.get('camClear'))) if 'luma' in R else 'NOT RENDERED', fill=(40, 40, 40), font=F9)
            if R.get('flags') and any('NOT RENDERED' in f for f in R['flags']): d.text((x0 + 2, y0 + fh + 36), R['flags'][0][:48], fill=(200, 0, 0), font=F9)
    img.save(os.path.join(a.out, 'scout.png')); say(); say('scout.png: %dx%d' % img.size)

# ------------------------------------------------------------------ proofs
def proof(nums, name, title, lines):
    sc = 1.0; fw, fh = 270, 480; cap = 96; img = Image.new('RGB', (len(nums) * (fw + 4) + 4, fh + cap + 26), (245, 245, 245)); d = ImageDraw.Draw(img); d.text((6, 6), title, fill=(0, 0, 0), font=F11)
    for k, n in enumerate(nums):
        x0 = 4 + k * (fw + 4); y0 = 24; p = os.path.join(a.frames, 'C%02d.png' % n); img.paste(tile(p, '', sc), (x0, y0)); d.rectangle((x0, y0, x0 + 22, y0 + 13), fill=(0, 0, 0)); d.text((x0 + 3, y0 + 1), '#%d' % n, fill=(255, 255, 255), font=F10)
        for q, ln in enumerate(lines(n, S.get(n) or {})): d.text((x0 + 2, y0 + fh + 3 + q * 11), ln[:46], fill=(0, 0, 0), font=F9)
    img.save(os.path.join(a.out, name)); return img.size
def klines(n, R):
    K = R.get('kdiag') or {}; out = ['%s' % ('KRAKEN VISIBLE' if K.get('visible') else 'KRAKEN NOT VISIBLE') + (' (%s)' % K['fixedBy'] if K.get('fixedBy') else '')]
    if K.get('diff'): out.append('pixels changed by the kraken: %.2f%%' % (K['diff']['frac'] * 100))
    for o in (K.get('probe') or {}).get('objs', [])[:4]: out.append('%s vis=%s inFrustum=%s d=%s' % (o.get('name'), o.get('visible'), o.get('inFrustum'), o.get('dist')))
    return out
say(); say('KRAKEN PROOFS (real engine, board cameras):'); ksz = proof([1, 23, 24, 25], 'proof-kraken.png', 'KRAKEN: #1 hook arm, #23 eye in the gap, #24 eye + arms under the hulls, #25 slim tentacle on the rope', klines)
for n in (1, 23, 24, 25):
    R = S.get(n) or {}; K = R.get('kdiag') or {}; say('  #%-2d visible=%s diff=%s markers=%s tries=%s' % (n, K.get('visible'), (K.get('diff') or {}).get('frac'), K.get('markers'), [(t['try'], t['diff']) for t in K.get('tries', [])]))
    for m in K.get('marks') or []: say('       placed %-12s world %s' % (m['n'], [round(v, 1) for v in m['p']]))
    pr = K.get('probe') or {}
    if pr: say('       camera world %s dir %s fov %s; kraken in scene=%s' % (pr['cam']['pos'], pr['cam']['dir'], pr['cam']['fov'], pr.get('inScene')))
    for o in pr.get('objs', []): say('       %-22s visible=%s inFrustum=%s dist %s ndc %s box %s' % (o.get('name'), o.get('visible'), o.get('inFrustum'), o.get('dist'), o.get('ndc'), o.get('box')))
def nlines(n, R):
    out = ['luma %.3f (floor .38)  lamps x%s rig x%s' % (R.get('luma', -1), R.get('lampK'), R.get('rigK'))]
    for who, f in (R.get('faces') or {}).items(): out.append('%s body luma %.2f burn %.0f%% | head luma %.2f burn %.0f%%' % (who, f['luma'], 100 * f['burn'], f['head']['luma'] if f.get('head') else -1, 100 * f['head']['burn'] if f.get('head') else -1))
    return out
say(); say('NIGHT PROOFS (lanterns x1.5 + rig x1.5, no luma chase):'); proof([16, 20, 34, 39], 'proof-night.png', 'NIGHT: #16, #20, #34, #39 - lanterns x1.5, character rig x1.5', nlines)
for n in (16, 20, 34, 39):
    R = S.get(n) or {}; say('  #%-2d luma %s  faces %s' % (n, R.get('luma'), {w: {'luma': f['luma'], 'burn%': round(100 * f['burn'], 2), 'head burn%': round(100 * f['head']['burn'], 2) if f.get('head') else None} for w, f in (R.get('faces') or {}).items()}))
open(os.path.join(a.out, 'walk.txt'), 'w').write('\n'.join(txt) + '\n')
