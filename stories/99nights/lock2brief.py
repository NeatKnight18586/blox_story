#!/usr/bin/env python3
"""stories/99nights/lock2brief.py — MECHANICAL conversion PICTURE_LOCK.md → BRIEF.md (owner-authorized, 99nights PREVIS; the lock is the creative truth).
One BEATS row per lock row; VO words, MUST SEE, sync word, place and notes are copied verbatim; cue start–end come from cues.json (row words in order,
shared reader scripts/v2/lock2brief.py). The lock's Camera text is mapped to (size, move, flight stop type, camtpl) by the CAMERA table by row number;
anything the engine cannot express is listed in build/lock2brief.json `unmapped`, never substituted.   python3 stories/99nights/lock2brief.py
"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(ROOT, '..', '..', 'scripts', 'v2'))
import importlib.util
spec = importlib.util.spec_from_file_location('l2b', os.path.join(ROOT, '..', '..', 'scripts', 'v2', 'lock2brief.py')); L = importlib.util.module_from_spec(spec); spec.loader.exec_module(L)

# row → (size, move, stop type, camtpl, place, look, subject, [unmapped])
CAM = {
 1: ('medium', 'static-drift', 'frame', 'ms', 'n99camp', 'night', 'hero', ''), 2: ('wide', 'static-drift', 'reveal', 'wide', 'n99camp', 'night', 'hero', ''),
 3: ('wide', 'static-drift', 'establish', 'establish', 'n99camp', 'dawn', 'hero', ''), 4: ('medium', 'tiltUp', 'frame', 'ms', 'n99tree', 'night', 'hero', '"glide up the trunk" = a tilt (tiltUp)'),
 5: ('medium', 'static-drift', 'frame', 'ms', 'n99camp', 'night', 'hero', ''), 6: ('close', 'static-drift', 'frame', 'mcu', 'n99camp', 'night', 'kevin', ''),
 7: ('medium', 'static-drift', 'frame', 'ms', 'n99camp', 'night', 'hero', ''), 8: ('close', 'push', 'frame', 'cu', 'n99camp', 'night', 'hero', ''),
 9: ('medium', 'static-drift', 'frame', 'ms', 'n99camp', 'night', 'lulu', ''), 10: ('medium', 'track', 'follow', 'ms', 'n99camp', 'night', 'mia', ''),
 11: ('wide', 'push', 'frame', 'wide', 'n99camp', 'night', 'mia', ''), 12: ('wide', 'static-drift', 'establish', 'establish', 'n99camp', 'dawn', 'mia', ''),
 13: ('medium', 'static-drift', 'frame', 'ms', 'n99camp', 'night', 'kevin', ''), 14: ('medium', 'static-drift', 'frame', 'ms', 'n99camp', 'night', 'kevin', '"match-cut empty" (a second framing inside one shot)'),
 15: ('wide', 'static-drift', 'frame', 'wide', 'n99camp', 'night', 'hero', ''), 16: ('medium', 'static-drift', 'frame', 'ms', 'n99camp', 'night', 'hero', ''),
 17: ('wide', 'static-drift', 'establish', 'establish', 'n99cliff', 'night', 'hero', ''), 18: ('medium', 'push', 'frame', 'ms', 'n99camp', 'storm', 'hero', ''),
 19: ('wide', 'static-drift', 'establish', 'establish', 'n99wave', 'night', 'hero', ''), 20: ('close', 'static-drift', 'frame', 'cu', 'n99camp', 'night', 'lulu', ''),
 21: ('wide', 'static-drift', 'reveal', 'wide', 'n99camp', 'storm', 'hero', ''), 22: ('medium', 'static-drift', 'frame', 'two', 'n99camp', 'storm', 'lulu', ''),
 23: ('wide', 'static-drift', 'frame', 'wide', 'n99camp', 'storm', 'lulu', ''), 24: ('wide', 'whip', 'frame', 'wide', 'n99camp', 'storm', 'hero', ''),
 25: ('medium', 'track', 'follow', 'ms', 'n99forest', 'storm', 'hero', ''), 26: ('medium', 'track', 'follow', 'ms', 'n99forest', 'night', 'hero', ''),
 27: ('wide', 'static-drift', 'reveal', 'wide', 'n99cave', 'night', 'hero', ''), 28: ('medium', 'static-drift', 'frame', 'ms', 'n99cave', 'night', 'hero', ''),
 29: ('medium', 'static-drift', 'frame', 'ms', 'n99cave', 'night', 'lulu', ''), 30: ('close', 'static-drift', 'frame', 'mcu', 'n99cave', 'night', 'kevin', ''),
 31: ('medium', 'push', 'frame', 'ms', 'n99cave', 'night', 'hero', ''), 32: ('medium', 'track', 'follow', 'ms', 'n99forest', 'night', 'hero', ''),
 33: ('medium', 'static-drift', 'frame', 'ms', 'n99cave', 'night', 'hero', ''), 34: ('medium', 'push', 'frame', 'ms', 'n99cave', 'night', 'hero', ''),
 35: ('medium', 'static-drift', 'frame', 'ms', 'n99cave', 'night', 'hero', ''), 36: ('wide', 'crane', 'frame', 'wide', 'n99cave', 'night', 'hero', ''),
 37: ('ecu', 'crashZoom', 'crash', 'ecu', 'n99cave', 'night', 'hero', ''), 38: ('wide', 'static-drift', 'establish', 'establish', 'n99forest', 'day', 'hero', ''),
 39: ('insert', 'static-drift', 'frame', 'insert', 'n99camp', 'night', 'hero', ''), 40: ('medium', 'static-drift', 'frame', 'two', 'n99camp', 'night', 'hero', ''),
 41: ('medium', 'static-drift', 'frame', 'ms', 'n99camp', 'night', 'hero', ''), 42: ('close', 'static-drift', 'frame', 'two', 'n99camp', 'night', 'hero', ''),
}
MOOD = [('emotional', 'emotion'), ('SET PIECE', 'awe'), ('spectacle', 'awe'), ('crisis', 'tension'), ('comedy', 'comedy'), ('comic', 'comedy'), ('stakes', 'tension'), ('escalation', 'tension')]
norm = L.norm


def main():
    md = open(f'{ROOT}/PICTURE_LOCK.md').read(); cues = json.load(open(f'{ROOT}/cues.json')); W = [w for l in cues['lines'] for w in l['words']]
    rows = L.row_starts(L.lock_rows(md), cues); un = []; out = []
    for k, r in enumerate(rows):
        n = r['n']; r['end'] = rows[k + 1]['start'] if k + 1 < len(rows) else W[-1]['end']
        size, move, typ, tpl, place, look, subj, um = CAM[n]
        if um: un.append(f'row {n} camera: {um}')
        notes_all = ' '.join([r.get('notes', ''), r.get('must see', '')]); mood = next((m for kw, m in MOOD if kw in notes_all), 'fun')
        sync = norm(r.get('sync', '')); hit = [w for w in W if r['start'] - .01 <= w['start'] < r['end'] and norm(w['w']) == sync]
        if not hit: un.append(f"row {n} sync word \"{r.get('sync')}\" not spoken in the row")
        toks = [typ] if typ in ('establish', 'follow', 'reveal', 'crash') else []
        if 'Dutch' in r.get('camera (flight / stop)', '') or 'lowDutch' in r.get('camera (flight / stop)', ''): toks.append('dutch')
        if 'hard cut' in r.get('camera (flight / stop)', ''): toks.append('cut')
        note = ' · '.join(toks + [f'tpl: {tpl}', f'loc: {place}', f'look: {look}'] + ([f"sync: {r['sync']} @ {hit[0]['start']:.2f}"] if hit else []) + [f"lock camera: {r.get('camera (flight / stop)', '')}", f"MUST SEE: {r.get('must see', '')}"] + ([f"clue: {r['clue']}"] if L.clue_of(r) else []) + ([f"lock notes: {r['notes']}"] if r.get('notes') else []))
        out.append(f"| {n} | {r['start']:.2f}–{r['end']:.2f} | {r['line'].replace('|', '/')} | {mood} | {size} | {move} | {subj} | - | - | none | {note.replace('|', '/')} |")
    brief = f"""# EPISODE BRIEF: 99nights (mechanical conversion of stories/99nights/PICTURE_LOCK.md by stories/99nights/lock2brief.py; the lock is the creative truth)

## META
- slug: 99nights
- title: (from the owner; not in the PICTURE_LOCK)
- pinned comment: (from the owner; not in the PICTURE_LOCK)
- comment question: (from the owner; not in the PICTURE_LOCK)
- length target: 92.2 (VO 91.65 s + 0.5 s, no meme gaps)
- spec flags: format: 8, lengthVariant: long

## PREMISE
- rule line: "Keep your campfire lit, and the Deer can't reach you."
- loved one: Lulu · LITTLE
- clue plants: row 1 (C1) · row 17 (C2)
- twist line: The Deer was never eating us.
- last line: Let it go out... and it carries you home.

## CAST
- HERO (fixed, `cast/hero.json`): outfit unchanged
- lulu → LITTLE
- kevin → SECOND
- mia → SECOND · costume LILA

## WORLD
- setting: wild-edge forest, five sets on one terrain (stories/99nights/world.js)
- world module: stories/99nights/world.js
- locations: n99camp, n99tree, n99cliff, n99wave, n99cave, n99forest
- palette: v3ForestNight, natural, no red except the Deer's eyes
- COLOUR SCRIPT: (not in the PICTURE_LOCK)

## BEATS
Mechanical: one row per PICTURE_LOCK row. size/move/stop type/tpl from the lock Camera (CAMERA table by row); mood from the lock Notes by keyword; verbs/faces/effects are not lock columns (`-` / `none`); notes = stop type, tpl, loc, look, sync word time, lock camera, MUST SEE, clue and lock notes verbatim.

| # | cue start–end (s) | VO words | mood | size | move | subject | action verb | expression + word it lands on | effect | notes |
|---|---|---|---|---|---|---|---|---|---|---|
""" + '\n'.join(out) + """

## AUDIO
- VO plays straight through: no meme gaps, no stingers, no ducking (owner 2026-12-02).

## PAYOFF SHOT
- shows: row 42 — final close two-shot: hero + Deer, gold eyes, fire glow
- light: fire glow

## CHECKS
- [ ] hero on screen ≤ 10 s (row 7)
- [ ] loved one named and on screen by 0:40 (row 9)
- [ ] clue shown twice (rows 1, 17)
- [ ] final shot not wide (row 42 CU)
"""
    open(f'{ROOT}/BRIEF.md', 'w').write(brief); os.makedirs(f'{ROOT}/build', exist_ok=True)
    json.dump({'rows': len(rows), 'unmapped': un}, open(f'{ROOT}/build/lock2brief-brief.json', 'w'), indent=1); print(json.dumps({'rows': len(rows), 'unmapped': len(un), 'detail': un}))


if __name__ == '__main__': main()
