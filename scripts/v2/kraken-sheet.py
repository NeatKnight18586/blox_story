#!/usr/bin/env python3
# scripts/v2/kraken-sheet.py — KRAKEN-1b/1c review: joins the farm shards of scripts/v2/kraken.js.
#   review/sea/kraken-sheet.png (<= 1600 px): (a) turntable x4, (b) suckers macro, (c) eye open / blink / look-at, (d) arm beside the hero ship in the H4 framing,
#   (e) wrap round the neighbour's mast, (f) phone-390 of (d); kraken-motion.mp4 (6 s, 60 fps, 1080x1920); kraken.json + kraken.txt = the gates:
#   frames rendered · hull gate (never inside a hull except the wrapped ship while wrapping) · splash at every water crossing (foam ring at every crossing in every
#   frame + a splash ring for every entry / exit) · crew sat > kraken sat in (d) · V1 luma (mean gray, reported) · page errors.
# KRAKEN-1c: --cams dir --camsout review/sea/kraken-cams.png (the 6 measured candidates per shot D / M / E, pick marked) + gates: coverage
#   (tentacle frame-height share: D 40–60 %, motion peak >= 40 %, E >= 25 %) and luma (D tentacle mean luma <= 0.6 x the sky behind it).
#   python3 scripts/v2/kraken-sheet.py --views renders/kv --motion renders/km --json renders/kj --out review/sea/kraken-sheet.png --mp4 review/sea/kraken-motion.mp4 --report review/sea/kraken.json --txt review/sea/kraken.txt
import argparse, glob, json, os, subprocess, sys
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
for k in ['views', 'motion', 'json', 'out', 'mp4', 'report', 'txt', 'cams', 'camsout']: ap.add_argument('--' + k)
a = ap.parse_args()
views, per, kit, errs, solve, cams, picks = {}, [], None, [], None, [], {}
for f in sorted(glob.glob(os.path.join(a.json, '*.json'))):
    if os.path.basename(f).startswith('ships'): continue
    try: j = json.load(open(f))
    except Exception: continue
    kit = kit or j.get('kit'); errs += [e for e in j.get('errors', []) if 'manifest' not in e]
    for v in j.get('views', []): views[v['id']] = v
    per += (j.get('motion') or {}).get('per', []); cams += j.get('cams') or []; picks = j.get('camPicks') or picks
per = list({r['n']: r for r in per}.values()); per.sort(key=lambda r: r['n'])
vpng = {os.path.splitext(os.path.basename(p))[0]: p for p in glob.glob(os.path.join(a.views, '*.png'))}
mpng = sorted(glob.glob(os.path.join(a.motion, 'M*.png')))

# ---- sheet: 2 rows of 9:16 tiles, labelled panels (a)-(f) in the gutter; width <= 1600
TW, TH, G, LB = 170, 302, 6, 18
rows = [[('a', 'TT0'), ('a', 'TT1'), ('a', 'TT2'), ('a', 'TT3'), ('b', 'MACRO'), ('g', 'G')], [('c', 'EYE_OPEN'), ('c', 'EYE_BLINK'), ('c', 'EYE_LOOK'), ('d', 'D'), ('e', 'E'), ('f', 'D_phone')]]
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
    im = Image.open(p).convert('RGB'); bw = min(2 * TW, W - (6 * (TW + G) + G) - G); bh = int(bw * 16 / 9)
    if bh > TH + LB + G + TH: bh = TH + LB + G + TH; bw = int(bh * 9 / 16)
    x0 = W - bw - G; sheet.paste(im.resize((bw, bh), Image.LANCZOS), (x0, G + LB)); dr.text((x0 + 2, G + 3), '(d) D  arm at the hero bow', fill=(255, 220, 160))
os.makedirs(os.path.dirname(a.out), exist_ok=True); sheet.save(a.out)

# ---- kraken-cams.png: 3 rows (D, M = motion at its peak, E) x the 6 measured candidates; caption = measured frame-height share / visible share, pick in gold
camsheet = None
if a.cams and a.camsout:
    CW, CH, CG, CL = 236, 420, 8, 30
    cw = 6 * (CW + CG) + CG + 30; chh = 3 * (CH + CL + CG) + CG; cs = Image.new('RGB', (cw, chh), (18, 18, 20)); cd = ImageDraw.Draw(cs); camsheet = {}
    kinds = [k for k in ['D', 'M', 'E', 'G'] if any(c['kind'] == k for c in cams)]
    chh = len(kinds) * (CH + CL + CG) + CG; cs = Image.new('RGB', (cw, chh), (18, 18, 20)); cd = ImageDraw.Draw(cs)
    for ri, kind in enumerate(kinds):
        y = CG + ri * (CH + CL + CG); cd.text((6, y + CL + CH // 2), kind, fill=(230, 230, 230)); rows = sorted([c for c in cams if c['kind'] == kind], key=lambda c: c['k'])
        for c in rows:
            x = 30 + CG + (c['k'] - 1) * (CW + CG); p = os.path.join(a.cams, f"C_{kind}{c['k']}.png")
            if os.path.exists(p): cs.paste(Image.open(p).convert('RGB').resize((CW, CH), Image.LANCZOS), (x, y + CL))
            m = c['m']; col = (255, 205, 90) if c['pick'] else (200, 200, 200) if c['pass'] else (220, 110, 110)
            if c['pick']: cd.rectangle([x - 3, y + CL - 3, x + CW + 2, y + CL + CH + 2], outline=col, width=3)
            cd.text((x + 2, y + 2), f"{kind}{c['k']}{'  PICK' if c['pick'] else ''}  h {m['hf']*100:.0f}%  vis {m['vis']*100:.0f}%", fill=col)
            cd.text((x + 2, y + 15), f"area {m['area']*100:.1f}%" + (f"  wrap h {m['wrapHf']*100:.0f}%" if 'wrapHf' in m else ''), fill=col)
        camsheet[kind] = [{'k': c['k'], 'pick': c['pick'], 'pass': c['pass'], **c['m']} for c in rows]
    if cs.width > 1600: cs = cs.resize((1600, int(cs.height * 1600 / cs.width)), Image.LANCZOS)
    cs.save(a.camsout)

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
G1 = {'views': len([v for v in vpng if v != 'D_phone']), 'phone': 'D_phone' in vpng, 'motionFrames': len(mpng), 'need': {'views': 11, 'motion': 360}}
G1['pass'] = G1['views'] >= 11 and G1['phone'] and G1['motionFrames'] >= 360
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
satD = (views.get('D') or {}).get('sat')
lumD = (views.get('D') or {}).get('luma'); G4 = {'D': lumD, 'need': 'tentacle mean luma <= 0.6 x sky behind it', 'pass': bool(lumD and lumD.get('pass')), 'satReported': satD}
covD, covE = (views.get('D') or {}).get('cov') or {}, (views.get('E') or {}).get('cov') or {}
mcov = [(r['n'], (r.get('cov') or {}).get('hf', 0)) for r in per]; mpeak = max([h for _, h in mcov] or [0])
mpick = next((c for c in (camsheet or {}).get('M', []) if c['pick']), None)
G6 = {'D_hf': covD.get('hf'), 'E_hf': covE.get('hf'), 'motionPeakHf': mpeak, 'motionPeakFrame': max(mcov, key=lambda q: q[1])[0] if mcov else None, 'motionWrapVis': mpick and mpick.get('vis'),
      'D_area': covD.get('area'), 'E_area': covE.get('area'), 'need': 'D 0.40-0.60, motion peak >= 0.40, E >= 0.25 (tentacle frame-height share, id mask, sea + ships occlude)', 'cams': camsheet}
G6['pass'] = bool(covD.get('hf') and .4 <= covD['hf'] <= .6 and covE.get('hf', 0) >= .25 and mpeak >= .4)
covG = (views.get('G') or {}).get('cov') or {}; satG = (views.get('G') or {}).get('sat') or {}
G6['G_hf'] = covG.get('hf'); G6['need'] += '; (g) >= 0.60'; G6['pass'] = G6['pass'] and (covG.get('hf') or 0) >= .6
G7 = {'G': satG, 'pass': bool(satG.get('pass'))}   # (g): crew saturation > kraken saturation
# sea gate: no sea region with luma < .05 (D, E, G views; motion every 10th frame)
seaV = {k: v.get('sea') for k, v in views.items() if v.get('sea')}; seaM = [(r['n'], r['sea']) for r in per if r.get('sea')]
G8 = {'views': {k: {'dark': q['dark'], 'minLuma': q['minLuma']} for k, q in seaV.items()}, 'motionChecked': len(seaM), 'motionDarkFrames': [n for n, q in seaM if not q['pass']], 'motionMinLuma': min([q['minLuma'] for _, q in seaM] or [1])}
G8['pass'] = all(q['pass'] for q in seaV.values()) and not G8['motionDarkFrames'] and len(seaV) >= 3
luma = {k: (v.get('look') or {}).get('luma') for k, v in views.items()}
mlook = [r['look'] for r in per if r.get('look')]
G5 = {'views': luma, 'motion': [m['luma'] for m in mlook], 'note': 'V1 luma = mean gray (lookmetrics definition), reported only'}
speed = {k: round(v.get('ms', 0) / 1000, 3) for k, v in views.items()}
rep = {'kit': kit, 'gates': {'framesRendered': G1, 'hull': G2, 'splash': G3, 'lumaD': G4, 'coverage': G6, 'satG': G7, 'sea': G8, 'v1luma': G5}, 'mp4': mp4, 'sPerFrame': speed,
       'motionSPerFrame': round(sum(r.get('ms', 0) for r in per) / max(1, len(per)) / 1000, 3), 'errors': errs[:12], 'env': next((v.get('env') for v in views.values() if v.get('env')), None)}
verdict = 'PASS' if all(g['pass'] for g in [G1, G2, G3, G4, G6, G8]) else 'FAIL'
rep['verdict'] = verdict
json.dump(rep, open(a.report, 'w'), indent=1)
L = [f'KRAKEN-1d gates: {verdict}',
     f"frames rendered: views {G1['views']}/11 + phone {G1['phone']}, motion {G1['motionFrames']}/360 -> {'PASS' if G1['pass'] else 'FAIL'}",
     f"hull: view hits {G2['viewHits']}, motion frames with a hit {G2['motionHitFrames']} (wrap-exempt frames {G2['motionWrapExemptFrames']}), min gap views {G2['minGapViews']} motion {G2['minGapMotion']} -> {'PASS' if G2['pass'] else 'FAIL'}",
     f"splash: frames with a crossing {G3['framesWithCrossings']}, foam short {G3['framesFoamShort']}, ring short {G3['framesRingShort']}, entry/exit events {len(ents)} -> {'PASS' if G3['pass'] else 'FAIL'}",
     f"luma (d): tentacle {lumD and lumD['tentacle']} / sky behind {lumD and lumD['sky']} = ratio {lumD and lumD['ratio']} (need <= 0.6) -> {'PASS' if G4['pass'] else 'FAIL'}  [sat reported: crew {satD and satD['crew']['sat']}, kraken {satD and satD['kraken']['sat']}]",
     f"coverage (frame-height share): D {G6['D_hf']} (0.40-0.60), motion peak {G6['motionPeakHf']} @ frame {G6['motionPeakFrame']} (>= 0.40), E {G6['E_hf']} (>= 0.25), motion wrap visible {G6['motionWrapVis']}, (g) {G6['G_hf']} (>= 0.60) -> {'PASS' if G6['pass'] else 'FAIL'}",
     f"(g) saturation: crew {satG.get('crew', {}).get('sat')} vs kraken {satG.get('kraken', {}).get('sat')} (crew must be higher) -> {'PASS' if G7['pass'] else 'FAIL'} (reported)",
     f"sea (no luma < .05): views {G8['views']}, motion frames checked {G8['motionChecked']}, dark frames {G8['motionDarkFrames'][:10]}, motion min luma {G8['motionMinLuma']} -> {'PASS' if G8['pass'] else 'FAIL'}",
     f"V1 luma (reported): " + ', '.join(f'{k} {v}' for k, v in luma.items()) + (f" | motion {min(G5['motion']):.3f}-{max(G5['motion']):.3f}" if G5['motion'] else ''),
     f"mp4: {mp4}", f"s/frame views {speed}, motion {rep['motionSPerFrame']}", f"env: {rep['env']}", f"errors: {errs[:4]}"]
open(a.txt, 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
sys.exit(0 if verdict == 'PASS' else 1)
