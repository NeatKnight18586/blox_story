#!/usr/bin/env python3
"""scripts/v2/lf-motion-collect.py — THE LAST FLOOR MOTION TEST collect (the MOTION KIT proof; docs/MOTION.md).
Burns the captions plan (scripts/v2/acts-captions.js: big bold white words with a dark outline, the stressed word bigger) into the rendered frames,
then writes review/last-floor/motion-test-sheet.png (6 shots x first / middle / last frame, <= 1600 px) and review/last-floor/motion-test.mp4
(9:16, the frames as rendered, the voice spliced from stories/last-floor/voice.flac by motion-test-voice.json).
  python3 scripts/v2/lf-motion-collect.py --frames <dir of frame-%05d.png> --spec stories/last-floor/board/motion-test.episode.json
         --captions <captions.json> [--voice stories/last-floor/board/motion-test-voice.json] [--out review/last-floor]
"""
import argparse, json, os, shutil, subprocess
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
LETTER = {101: 'A walk', 102: 'B climb', 103: 'C turn + handshake', 104: 'D crowd alive + cheer', 105: 'E light fill .6', 106: 'F captions'}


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
    cols = len(shots); tw = min(266, 1600 // cols); W0, H0 = Image.open(os.path.join(burned, frames[0])).size; th = round(tw * H0 / W0); head = 22
    sheet = Image.new('RGB', (tw * cols, head + th * 3), (24, 24, 28)); d = ImageDraw.Draw(sheet); fnt = ImageFont.truetype(FONT, 12)
    for c, s in enumerate(shots):
        a0 = starts[c]; a1 = (starts[c + 1] if c + 1 < len(shots) else total) - 1
        d.text((c * tw + 4, 4), LETTER.get(s['lay']['n'], s['id']), font=fnt, fill=(235, 235, 235))
        for r, fr in enumerate([a0, (a0 + a1) // 2, a1]):
            im = Image.open(os.path.join(burned, f'frame-{pick(fr):05d}.png')).convert('RGB').resize((tw, th), Image.LANCZOS)
            sheet.paste(im, (c * tw, head + r * th))
    os.makedirs(a.out, exist_ok=True); sheet.save(os.path.join(a.out, 'motion-test-sheet.png')); print('sheet', sheet.size)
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
    cmd += ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-t', str(spec['end']), os.path.join(a.out, 'motion-test.mp4')]
    subprocess.run(cmd, check=True); print('mp4', os.path.join(a.out, 'motion-test.mp4'))


if __name__ == '__main__':
    main()
