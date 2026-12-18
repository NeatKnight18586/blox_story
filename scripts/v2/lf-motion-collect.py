#!/usr/bin/env python3
"""scripts/v2/lf-motion-collect.py — THE LAST FLOOR MOTION TEST collect (the MOTION KIT proof; docs/MOTION.md).
MOTION TEST 2 (MOTION WIRE): --tag motion-test2 (default) writes review/last-floor/motion-test2.mp4 + motion-test2-sheet.png (first / middle / last per shot, the move
fixture's own move-test frames as a reference column beside A), review/last-floor/motion-test2/crowd-strip.png (shot D, 6 x 4 frames) and face-strip.png (every
blink of the hints file, the face crops at 2x, frames -3..+3). Every image <= 1600 px.
Burns the captions plan (scripts/v2/acts-captions.js: big bold white words with a dark outline, the stressed word bigger) into the rendered frames,
then writes review/last-floor/motion-test-sheet.png (6 shots x first / middle / last frame, <= 1600 px) and review/last-floor/motion-test.mp4
(9:16, the frames as rendered, the voice spliced from stories/last-floor/voice.flac by motion-test-voice.json).
  python3 scripts/v2/lf-motion-collect.py --frames <dir of frame-%05d.png> --spec stories/last-floor/board/motion-test.episode.json
         --captions <captions.json> [--voice stories/last-floor/board/motion-test-voice.json] [--out review/last-floor]
"""
import argparse, json, os, shutil, subprocess
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
LETTER = {101: 'A walk', 102: 'B climb', 103: 'C handshake', 104: 'D crowd + cheer', 105: 'E0 fill 0', 106: 'E fill .6', 107: 'F captions'}
REF_MP4 = 'review/move/move-test.mp4'   # the proven reference (engine/fixtures/move): its walk, beside A


def burn(im, L, style):
    W, H = im.size
    d = ImageDraw.Draw(im)
    words = L['words']
    fonts = [ImageFont.truetype(FONT, max(8, round(L['em'] * H * w['scale']))) for w in words]
    space = fonts[0].getlength(' ')
    widths = [f.getlength(w['w']) for f, w in zip(fonts, words)]
    total = sum(widths) + space * (len(words) - 1)
    x = W * L['x'] - total / 2
    base = H * L['y'] + L['em'] * H * .36   # the baseline under the band centre
    for f, w, wd in zip(fonts, words, widths):
        sw = max(2, round(f.size * style.get('outline', .14)))
        d.text((x, base), w['w'], font=f, fill=(255, 255, 255), stroke_width=sw, stroke_fill=(16, 16, 22), anchor='ls')
        x += wd + space
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--frames', required=True); ap.add_argument('--spec', required=True); ap.add_argument('--captions', required=True)
    ap.add_argument('--voice', default='stories/last-floor/board/motion-test-voice.json'); ap.add_argument('--out', default='review/last-floor')
    ap.add_argument('--tag', default='motion-test2'); ap.add_argument('--hints', default='stories/last-floor/board/motion-test-hints.json')
    a = ap.parse_args()
    spec = json.load(open(a.spec)); cap = json.load(open(a.captions)); fps = spec.get('fps', 30)
    frames = sorted(f for f in os.listdir(a.frames) if f.startswith('frame-') and f.endswith('.png'))
    if not frames: raise SystemExit('no frames in ' + a.frames)
    burned = os.path.join(os.path.dirname(a.frames.rstrip('/')), 'frames-cap'); shutil.rmtree(burned, ignore_errors=True); os.makedirs(burned)
    n = 0
    for f in frames:
        k = str(int(f[6:11])); im = Image.open(os.path.join(a.frames, f)).convert('RGB')
        if k in cap.get('frames', {}): burn(im, cap['frames'][k], cap.get('style', {})); n += 1
        im.save(os.path.join(burned, f))
    print(f'captions burned into {n} frame(s)')
    # ---- the sheet: per shot (cut) its first / middle / last frame ----
    total = round(spec['end'] * fps); shots = spec['shots']; starts = [round(s['at'] * fps) for s in shots]
    have = {int(f[6:11]) for f in frames}
    def pick(want):
        if want in have: return want
        return min(have, key=lambda x: abs(x - want))
    ref = []
    if os.path.exists(REF_MP4):   # the move fixture's walk: three frames from its first seconds (the walk + stop), same tile size
        rd = os.path.join(os.path.dirname(a.frames.rstrip('/')), 'ref'); shutil.rmtree(rd, ignore_errors=True); os.makedirs(rd)
        for i, ts in enumerate([1.0, 2.0, 3.2]):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ts), '-i', REF_MP4, '-frames:v', '1', os.path.join(rd, f'r{i}.png')], check=False)
        ref = [os.path.join(rd, f'r{i}.png') for i in range(3) if os.path.exists(os.path.join(rd, f'r{i}.png'))]
    cols = len(shots) + (1 if ref else 0); tw = min(266, 1600 // cols); W0, H0 = Image.open(os.path.join(burned, frames[0])).size; th = round(tw * H0 / W0); head = 22
    sheet = Image.new('RGB', (tw * cols, head + th * 3), (24, 24, 28)); d = ImageDraw.Draw(sheet); fnt = ImageFont.truetype(FONT, 12)
    col = 0
    for c, s in enumerate(shots):
        a0 = starts[c]; a1 = (starts[c + 1] if c + 1 < len(shots) else total) - 1
        d.text((col * tw + 4, 4), LETTER.get(s['lay']['n'], s['id']), font=fnt, fill=(235, 235, 235))
        for r, fr in enumerate([a0, (a0 + a1) // 2, a1]):
            im = Image.open(os.path.join(burned, f'frame-{pick(fr):05d}.png')).convert('RGB').resize((tw, th), Image.LANCZOS)
            sheet.paste(im, (col * tw, head + r * th))
        col += 1
        if c == 0 and ref:
            d.text((col * tw + 4, 4), 'ref: move fixture', font=fnt, fill=(255, 214, 120))
            for r, rp in enumerate(ref):
                im = Image.open(rp).convert('RGB'); sc = min(tw / im.width, th / im.height); im = im.resize((max(1, round(im.width * sc)), max(1, round(im.height * sc))), Image.LANCZOS)
                sheet.paste(im, (col * tw + (tw - im.width) // 2, head + r * th + (th - im.height) // 2))
            col += 1
    os.makedirs(a.out, exist_ok=True); sheet.save(os.path.join(a.out, f'{a.tag}-sheet.png')); print('sheet', sheet.size)
    sub = os.path.join(a.out, a.tag); os.makedirs(sub, exist_ok=True)
    H = json.load(open(a.hints)) if os.path.exists(a.hints) else None
    if H and H.get('crowd'):   # ---- the crowd strip: shot D, 24 frames evenly, 6 x 4 ----
        c0, c1 = H['crowd']; cw = 220; chh = round(cw * H0 / W0); strip = Image.new('RGB', (cw * 6, chh * 4), (24, 24, 28))
        for i in range(24):
            fr = c0 + round((c1 - c0) * i / 23); im = Image.open(os.path.join(burned, f'frame-{pick(fr):05d}.png')).convert('RGB').resize((cw, chh), Image.LANCZOS)
            strip.paste(im, ((i % 6) * cw, (i // 6) * chh))
        strip.save(os.path.join(sub, 'crowd-strip.png')); print('crowd strip', strip.size)
    if H and H.get('blinks'):   # ---- the face strip: every blink, frames -3..+3, the head box padded, at 2x (a tile <= 160 px) ----
        rows = []
        for bl in H['blinks']:
            tiles = []
            for df in range(-3, 4):
                fr = bl['frame'] + df; box = dict(H['faces'].get(str(fr), [])).get(bl['who']) if str(fr) in H['faces'] else None
                if not box or fr not in have: continue
                im = Image.open(os.path.join(burned, f'frame-{fr:05d}.png')).convert('RGB'); W, Hh = im.size
                x, y, w, h = box[0] * W, box[1] * Hh, box[2] * W, box[3] * Hh; pad = .25 * max(w, h)
                cr = im.crop((max(0, round(x - pad)), max(0, round(y - pad)), min(W, round(x + w + pad)), min(Hh, round(y + h + pad))))
                if cr.width < 4 or cr.height < 4: continue
                cr = cr.resize((cr.width * 2, cr.height * 2), Image.LANCZOS); sc = min(1, 160 / max(cr.size)); cr = cr.resize((max(1, round(cr.width * sc)), max(1, round(cr.height * sc))), Image.LANCZOS)
                tiles.append((df, cr))
            if tiles: rows.append((bl, tiles))
        rows = rows[:9]
        if rows:
            lab = 150; fw = lab + 7 * 164; fh = sum(max(t.height for _, t in tl) + 6 for _, tl in rows)
            fs = Image.new('RGB', (min(1600, fw), min(1600, fh)), (24, 24, 28)); d2 = ImageDraw.Draw(fs); y = 0
            for bl, tl in rows:
                d2.text((4, y + 4), f"{LETTER.get(bl['shot'], bl['shot'])}\nblink {bl['t']} s", font=fnt, fill=(235, 235, 235))
                for df, t in tl: fs.paste(t, (lab + (df + 3) * 164, y)); d2.text((lab + (df + 3) * 164 + 2, y + 2), f'{df:+d}', font=fnt, fill=(255, 214, 120))
                y += max(t.height for _, t in tl) + 6
            fs.save(os.path.join(sub, 'face-strip.png')); print('face strip', fs.size)
    # ---- the mp4 with the spliced voice ----
    every = 1 if len(frames) < 2 else int(frames[1][6:11]) - int(frames[0][6:11])
    v = json.load(open(a.voice)) if os.path.exists(a.voice) else None
    cmd = ['ffmpeg', '-v', 'error', '-y', '-framerate', str(fps / every), '-start_number', str(int(frames[0][6:11])), '-i', os.path.join(burned, 'frame-%05d.png')]
    if v and os.path.exists(v['source']):
        cmd += ['-i', v['source']]; parts = []
        for i, p in enumerate(v['parts']):
            ms = max(0, round(p['at'] * 1000)); parts.append(f"[1:a]atrim={p['src'][0]}:{p['src'][1]},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,adelay={ms}|{ms}[a{i}]")
        mix = ''.join(f'[a{i}]' for i in range(len(v['parts']))) + f"amix=inputs={len(v['parts'])}:normalize=0,apad=whole_dur={spec['end']}[aout]"
        cmd += ['-filter_complex', ';'.join(parts + [mix]), '-map', '0:v', '-map', '[aout]', '-c:a', 'aac', '-b:a', '128k']
    cmd += ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-t', str(spec['end']), os.path.join(a.out, f'{a.tag}.mp4')]
    subprocess.run(cmd, check=True); print('mp4', os.path.join(a.out, f'{a.tag}.mp4'))


if __name__ == '__main__':
    main()
