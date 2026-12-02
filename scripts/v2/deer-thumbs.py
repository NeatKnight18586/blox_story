#!/usr/bin/env python3
"""scripts/v2/deer-thumbs.py — review/99nights/deer-thumbs.png (≤ 1600 px): 6 columns t1..t6; row 1 solid-black ¾ silhouette fitted to 390 px tall, row 2 the night staged frame. Labels on the border only."""
from PIL import Image, ImageChops, ImageFilter, ImageDraw
R, NAMES = 'renders/deer', ['t1 TOO-TALL', 't2 STOOD-UP', 't3 LONG NECK', 't4 ANTLER CROWN', 't5 SKULL DEER', 't6 CONTROL']
W, GAP, LAB, BG = 1600, 6, 16, (24, 24, 28)
CW = (W - GAP * 7) // 6
def sil(i):
    a, b = Image.open(f'{R}/thumb-t{i}-sil.png').convert('RGB'), Image.open(f'{R}/thumb-t{i}-sil0.png').convert('RGB')
    dark = a.convert('L').point(lambda v: 255 if v < 22 else 0)   # the unlit body is pure black
    diff = ImageChops.difference(a, b).convert('L')
    d = ImageChops.multiply(diff.point(lambda v: 255 if v > 6 else 0), dark)
    d = ImageChops.lighter(d, diff.point(lambda v: 255 if v > 120 else 0)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))   # opening: drop specks (tree / shadow noise)
    m = d.crop(d.getbbox()); s = Image.new('RGB', m.size, (255, 255, 255)); s.paste((0, 0, 0), mask=m)
    h = 390; s = s.resize((max(1, round(s.width * h / s.height)), h), Image.NEAREST)
    if s.width > CW: s = s.resize((CW, round(s.height * CW / s.width)), Image.NEAREST)
    cell = Image.new('RGB', (CW, 390), (255, 255, 255)); cell.paste(s, ((CW - s.width) // 2, 390 - s.height)); return cell
def night(i):
    im = Image.open(f'{R}/thumb-t{i}-night.png').convert('RGB'); return im.resize((CW, round(im.height * CW / im.width)), Image.LANCZOS)
rows = [[sil(i) for i in range(1, 7)], [night(i) for i in range(1, 7)]]
H = GAP + sum(max(c.height for c in r) + LAB + GAP for r in rows)
sheet = Image.new('RGB', (W, H), BG); dr = ImageDraw.Draw(sheet); y = GAP
for r in rows:
    for k, c in enumerate(r):
        x = GAP + k * (CW + GAP); dr.text((x + 2, y), NAMES[k], fill=(225, 225, 225)); sheet.paste(c, (x, y + LAB))
    y += max(c.height for c in r) + LAB + GAP
sheet.save('review/99nights/deer-thumbs.png'); print('review/99nights/deer-thumbs.png', sheet.size)
