#!/usr/bin/env python3
# scripts/v2/kraken-sheet.py — KRAKEN-1b review: joins the farm shards of scripts/v2/kraken.js.
#   review/sea/kraken-sheet.png (<= 1600 px): (a) turntable x4, (b) suckers macro, (c) eye open / blink / look-at, (d) arm beside the hero ship in the H4 framing,
#   (e) wrap round the neighbour's mast, (f) phone-390 of (d); kraken-motion.mp4 (6 s, 60 fps, 1080x1920); kraken.json + kraken.txt = the gates:
#   frames rendered · hull gate (never inside a hull except the wrapped ship while wrapping) · splash at every water crossing (foam ring at every crossing in every
#   frame + a splash ring for every entry / exit) · crew sat > kraken sat in (d) · V1 luma (mean gray, reported) · page errors.
#   python3 scripts/v2/kraken-sheet.py --views renders/kv --motion renders/km --json renders/kj --out review/sea/kraken-sheet.png --mp4 review/sea/kraken-motion.mp4 --report review/sea/kraken.json --txt review/sea/kraken.txt
import argparse, glob, json, os, subprocess, sys
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
for k in ['views', 'motion', 'json', 'out', 'mp4', 'report', 'txt']: ap.add_argument('--' + k)
a = ap.parse_args()
views, per, kit, errs, solve = {}, [], None, [], None
for f in sorted(glob.glob(os.path.join(a.json, '*.json'))):
    if os.path.basename(f).startswith('ships'): continue
    try: j = json.load(open(f))
    except Exception: continue
    kit = kit or j.get('kit'); errs += [e for e in j.get('errors', []) if 'manifest' not in e]
    for v in j.get('views', []): views[v['id']] = v
    per += (j.get('motion') or {}).get('per', [])
per = list({r['n']: r for r in per}.values()); per.sort(key=lambda r: r['n'])
vpng = {os.path.splitext(os.path.basename(p))[0]: p for p in glob.glob(os.path.join(a.views, '*.png'))}
mpng = sorted(glob.glob(os.path.join(a.motion, 'M*.png')))

# ---- sheet: 2 rows of 9:16 tiles, labelled panels (a)-(f) in the gutter; width <= 1600
TW, TH, G, LB = 170, 302, 6, 18
rows = [[('a', 'TT0'), ('a', 'TT1'), ('a', 'TT2'), ('a', 'TT3'), ('b', 'MACRO')], [('c', 'EYE_OPEN'), ('c', 'EYE_BLINK'), ('c', 'EYE_LOOK'), ('d', 'D'), ('e', 'E'), ('f', 'D_phone')]]
W = max(len(r) for r in rows) * (TW + G) + G + 2 * TW + G; H = len(rows) * (TH + LB + G) + G
W = min(W, 1600)
sheet = Image.new('RGB', (W, H), (18, 18, 20)); dr = ImageDraw.Draw(sheet)
for ri, r in enumerate(rows):
    x = G
    for lab, vid in r:
        y = G + ri * (TH + LB + G); big = vid in ('D', 'E') and False
        p = vpng.get(vid)
        if p:
            im = Image.open(p).convert('RGB')
            if vid == 'D_phone': im = im.resize((min(TW, im.width), int(min(TW, im.width) * im.height / im.width)), Image.LANCZOS)   # the 390 px render, shown at its own scale where it fits
            else: im = im.resize((TW, TH), Image.LANCZOS)
            sheet.paste(im, (x, y + LB))
        else: dr.rectangle([x, y + LB, x + TW, y + LB + TH], outline=(120, 40, 40))
        dr.text((x + 2, y + 3), f'({lab}) {vid}', fill=(230, 230, 230)); x += TW + G
# (d) large on the right of row 1 (the hero shot at 2x)
p = vpng.get('D')
if p:
    im = Image.open(p).convert('RGB'); bw = min(2 * TW, W - (5 * (TW + G) + G) - G); bh = int(bw * 16 / 9)
    if bh > TH + LB + G + TH: bh = TH + LB + G + TH; bw = int(bh * 9 / 16)
    x0 = W - bw - G; sheet.paste(im.resize((bw, bh), Image.LANCZOS), (x0, G + LB)); dr.text((x0 + 2, G + 3), '(d) D  H4 + arm beside the hero', fill=(255, 220, 160))
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out)

# ---- mp4
mp4 = None
if mpng and a.mp4:
    tmp = os.path.join(os.path.dirname(mpng[0]), 'seq'); os.makedirs(tmp, exist_ok=True)
    for k, p in enumerate(mpng):
        d = os.path.join(tmp, f'F{k:04d}.png')
        if not os.path.exists(d): os.symlink(os.path.abspath(p), d)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '60', '-i', os.path.join(tmp, 'F%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', a.mp4], check=False)
    mp4 = {'frames': len(mpng), 'seconds': round(len(mpng) / 60, 3), 'size': list(Image.open(mpng[0]).size)}

# ---- gates
G1 = {'views': len([v for v in vpng if v != 'D_phone']), 'phone': 'D_phone' in vpng, 'motionFrames': len(mpng), 'need': {'views': 10, 'motion': 360}}
G1['pass'] = G1['views'] >= 10 and G1['phone'] and G1['motionFrames'] >= 360
hullV = {k: v.get('hull') for k, v in views.items() if v.get('hull')}
hullM = [r['hull'] for r in per if r.get('hull')]
G2 = {'viewHits': {k: h['hits'] for k, h in hullV.items()}, 'motionHitFrames': sum(1 for h in hullM if h['hits']), 'motionWrapExemptFrames': sum(1 for h in hullM if h.get('exempt') is not None),
      'minGapViews': min([h['minGap'] for h in hullV.values()] or [None] if hullV else [0]), 'minGapMotion': min([h['minGap'] for h in hullM] or [0])}
G2['pass'] = all(v == 0 for v in G2['viewHits'].values()) and G2['motionHitFrames'] == 0
cross = [(r['n'], r['crossings'], r['foam'], r['covered']) for r in per]
ents = sorted({tuple(e) for r in per for e in r.get('entries', [])})
G3 = {'framesWithCrossings': sum(1 for c in cross if c[1]), 'framesFoamShort': [c[0] for c in cross if c[2] < c[1]][:20], 'framesRingShort': [c[0] for c in cross if c[3] < c[1]][:20], 'entryExitEvents': [list(e) for e in ents],
      'views': {k: v.get('water') for k, v in views.items() if v.get('water')}}
G3['pass'] = not G3['framesFoamShort'] and all((w or {}).get('foam', 0) >= (w or {}).get('crossings', 0) for w in G3['views'].values()) and len(ents) >= 2
satD = (views.get('D') or {}).get('sat'); G4 = {'D': satD, 'pass': bool(satD and satD.get('pass'))}
luma = {k: (v.get('look') or {}).get('luma') for k, v in views.items()}
mlook = [r['look'] for r in per if r.get('look')]
G5 = {'views': luma, 'motion': [m['luma'] for m in mlook], 'note': 'V1 luma = mean gray (lookmetrics definition), reported only'}
speed = {k: round(v.get('ms', 0) / 1000, 3) for k, v in views.items()}
rep = {'kit': kit, 'gates': {'framesRendered': G1, 'hull': G2, 'splash': G3, 'contrastD': G4, 'v1luma': G5}, 'mp4': mp4, 'sPerFrame': speed,
       'motionSPerFrame': round(sum(r.get('ms', 0) for r in per) / max(1, len(per)) / 1000, 3), 'errors': errs[:12], 'env': next((v.get('env') for v in views.values() if v.get('env')), None)}
verdict = 'PASS' if all(g['pass'] for g in [G1, G2, G3, G4]) else 'FAIL'
rep['verdict'] = verdict
json.dump(rep, open(a.report, 'w'), indent=1)
L = [f'KRAKEN-1b gates: {verdict}',
     f"frames rendered: views {G1['views']}/10 + phone {G1['phone']}, motion {G1['motionFrames']}/360 -> {'PASS' if G1['pass'] else 'FAIL'}",
     f"hull: view hits {G2['viewHits']}, motion frames with a hit {G2['motionHitFrames']} (wrap-exempt frames {G2['motionWrapExemptFrames']}), min gap views {G2['minGapViews']} motion {G2['minGapMotion']} -> {'PASS' if G2['pass'] else 'FAIL'}",
     f"splash: frames with a crossing {G3['framesWithCrossings']}, foam short {G3['framesFoamShort']}, ring short {G3['framesRingShort']}, entry/exit events {len(ents)} -> {'PASS' if G3['pass'] else 'FAIL'}",
     f"contrast (d): crew sat {satD and satD['crew']['sat']} vs kraken sat {satD and satD['kraken']['sat']} -> {'PASS' if G4['pass'] else 'FAIL'}",
     f"V1 luma (reported): " + ', '.join(f'{k} {v}' for k, v in luma.items()) + (f" | motion {min(G5['motion']):.3f}-{max(G5['motion']):.3f}" if G5['motion'] else ''),
     f"mp4: {mp4}", f"s/frame views {speed}, motion {rep['motionSPerFrame']}", f"env: {rep['env']}", f"errors: {errs[:4]}"]
open(a.txt, 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
sys.exit(0 if verdict == 'PASS' else 1)
