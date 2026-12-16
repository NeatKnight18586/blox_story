#!/usr/bin/env python3
"""scripts/v2/reel-collect.py — REEL 1 collect helper (farm): after render.js --link-only.
  python3 scripts/v2/reel-collect.py --frames <dir> --spec <episode.json> --every 2 --sheet <sheet.png> --report <gaps.json> [--long 1600] [--cols 9]
1. every frame index k the shards did not deliver is filled with a flat mid-grey card (so ffmpeg sees one unbroken sequence) and LISTED
   (per shot) in the report: a grey stretch in the reel = a shard / page failure, never hidden;
2. the contact sheet: ONE frame per shot (the shot's middle frame), in shot order, long side <= --long px, no labels.
   --split N (opt-in, REEL 2): the shots spread over N sheets in order (<sheet>.png, <sheet>-2.png, ...), each <= --long px."""
import argparse, json, math, os, shutil
from PIL import Image

def layout(spec, fps):
    sh = spec['shots']; end = spec['end']; out = []
    for i, s in enumerate(sh):
        a = round(s['at'] * fps); b = round((sh[i + 1]['at'] if i + 1 < len(sh) else end) * fps); out.append((s['id'], a, b - a))
    return out

if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--frames', required=True); p.add_argument('--spec', required=True); p.add_argument('--every', type=int, default=1)
    p.add_argument('--sheet', required=True); p.add_argument('--report', required=True); p.add_argument('--long', type=int, default=1600); p.add_argument('--cols', type=int, default=9); p.add_argument('--split', type=int, default=1); o = p.parse_args()
    spec = json.load(open(o.spec)); fps = spec.get('fps', 30); shots = layout(spec, fps); total = shots[-1][1] + shots[-1][2]
    n = math.ceil(total / o.every); name = lambda k: os.path.join(o.frames, f'frame-{k:05d}.png')
    have = [k for k in range(n) if os.path.exists(name(k))]
    if not have: raise SystemExit('no frames at all')
    W, H = Image.open(name(have[0])).size; grey = os.path.join(o.frames, '..', 'grey.png'); Image.new('RGB', (W, H), (96, 96, 96)).save(grey)
    missing = {}
    for k in range(n):
        if not os.path.exists(name(k)):
            f = k * o.every; sid = next(s for s, a, d in shots if a <= f < a + d) if f < total else shots[-1][0]
            missing.setdefault(sid, []).append(f); shutil.copyfile(grey, name(k))
    cols = o.cols; per = math.ceil(len(shots) / o.split); rows = math.ceil(per / cols); cw = o.long // cols; ch = round(cw * H / W)
    if ch * rows > o.long: ch = o.long // rows; cw = round(ch * W / H)
    cells = []; sheets = []
    for j in range(o.split):
        part = list(enumerate(shots))[j * per:(j + 1) * per]
        if not part: break
        sheet = Image.new('RGB', (cw * cols, ch * math.ceil(len(part) / cols)), (20, 20, 20)); fn = o.sheet if j == 0 else o.sheet[:-4] + f'-{j + 1}.png'
        for q, (i, (sid, a, d)) in enumerate(part):
            k = (a + d // 2) // o.every; im = Image.open(name(k)).convert('RGB').resize((cw, ch), Image.LANCZOS)
            sheet.paste(im, ((q % cols) * cw, (q // cols) * ch)); cells.append({'shot': sid, 'frame': k * o.every, 'grey': sid in missing, 'sheet': j + 1})
        sheet.save(fn); sheets.append({'file': fn, 'size': sheet.size})
    rep = {'frames': n, 'delivered': len(have), 'filledGrey': n - len(have), 'missingByShot': {s: {'frames': len(v), 'first': v[0], 'last': v[-1]} for s, v in missing.items()},
           'sheet': {'file': o.sheet, 'size': sheets[0]['size'], 'cells': cells, 'sheets': sheets}}
    json.dump(rep, open(o.report, 'w'), indent=1); print(json.dumps({k: rep[k] for k in ('frames', 'delivered', 'filledGrey')}), 'grey shots:', ' '.join(missing) or 'none')
