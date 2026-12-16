# YOU WIN AGAIN — panel board (chat-drawn, owner method 2026-12-16: manga-panel boarding).
# This file is the board's single source: PANELS -> board.json (render spec) + board-p1..3.png (drawings).
# Coordinates are frame fractions of a 9:16 frame: x 0 (left) -> 1 (right), y 0 (top) -> 1 (bottom).
# Usage: python3 stories/you-win-again/board/board.py
import json, math, os, cairocffi as cairo

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 216, 384           # one panel, 9:16
CAP = 118                 # caption height under each panel
COLS, ROWS = 5, 3

C = {  # character colours (board only)
  'hero': dict(body=(0.93, 0.90, 0.82), legs=(0.20, 0.36, 0.25), skin=(0.94, 0.85, 0.71), hat=(0.85, 0.20, 0.18), hair=(0.80, 0.80, 0.80)),
  'mae': dict(body=(0.53, 0.75, 0.93), legs=(0.53, 0.75, 0.93), skin=(0.94, 0.85, 0.71), hair=(0.40, 0.25, 0.15)),
  'mom': dict(body=(0.92, 0.88, 0.78), legs=(0.92, 0.88, 0.78), skin=(0.94, 0.85, 0.71), hair=(0.95, 0.95, 0.95)),
  'zeus': dict(body=(0.97, 0.97, 0.97), legs=(0.97, 0.97, 0.97), skin=(0.94, 0.85, 0.71), hair=(1, 1, 1), beard=True),
  'medusa': dict(body=(0.93, 0.93, 0.90), legs=(0.93, 0.93, 0.90), skin=(0.55, 0.68, 0.50), hair=(0.20, 0.55, 0.22), snakes=True),
  'teacher': dict(body=(0.70, 0.68, 0.62), legs=(0.70, 0.68, 0.62), skin=(0.85, 0.72, 0.58), hair=(0.30, 0.22, 0.15)),
  'town': dict(body=(0.72, 0.70, 0.66), legs=(0.55, 0.53, 0.50), skin=(0.85, 0.75, 0.62), hair=(0.35, 0.30, 0.25)),
  'mino': dict(body=(0.45, 0.30, 0.20), legs=(0.40, 0.27, 0.18), skin=(0.45, 0.30, 0.20), hair=(0.45, 0.30, 0.20), horns=True),
  'statue': dict(body=(0.90, 0.90, 0.88), legs=(0.90, 0.90, 0.88), skin=(0.90, 0.90, 0.88), hair=(0.90, 0.90, 0.88)),
}
BG = {  # background treatments (manga touches)
  'set': ((0.93, 0.86, 0.72), (0.98, 0.94, 0.86)), 'agora': ((0.70, 0.84, 0.95), (0.95, 0.90, 0.80)),
  'room': ((0.85, 0.72, 0.55), (0.93, 0.82, 0.66)), 'night': ((0.20, 0.24, 0.40), (0.45, 0.38, 0.35)),
  'tone': ((0.30, 0.30, 0.34), (0.55, 0.55, 0.58)), 'soft': ((0.99, 0.93, 0.85), (1.0, 0.98, 0.95)),
  'desat': ((0.62, 0.62, 0.60), (0.80, 0.80, 0.78)), 'flat': ((0.98, 0.86, 0.45), (0.98, 0.86, 0.45)),
  'theatre': ((0.80, 0.72, 0.60), (0.95, 0.90, 0.80)),
}

# --- the board: one entry per setup (= BRIEF shot #). cuts = punch-ins on the stressed word inside the setup.
# size: ECU/CU/MCU/MS/WS/TOP · cam: low/eye/high · move: in/out/tilt/pan · fx: manga touch · mood: shonen/horror/soft/comedy
P = []
def panel(n, vo, size, cam, move, mood, bg, items, fx='', dutch=0, cuts='', note=''):
    P.append(dict(n=n, vo=vo, size=size, cam=cam, move=move, mood=mood, bg=bg, items=items, fx=fx, dutch=dutch, cuts=cuts, note=note))

panel(1, 'lose to Medusa… forgets you', 'WS', 'low', 'in', 'horror', 'theatre',
  [('crowd', 0.30, 0.62), ('giant', 0.70, 0.20, 0.36, 'stare'), ('body', 'hero', 0.22, 0.97, 0.21, 'scared', 0.7)],
  fx='dutch 12°; tiers blurred behind', dutch=-12, cuts='punch +15% on MEDUSA, +15% on FORGETS',
  note="FRAME 0 (flashback, already happening). Medusa 4x: her FACE in the top 20% (stare), body cropped by the right edge. Tiny beanie kid bottom-left looking UP at her, face 3/4 to camera. Packed tiers behind. Never frame her dress.")
panel(2, 'We say they blinked out', 'CU', 'eye', 'in', 'horror', 'tone',
  [('head', 'hero', 0.5, 0.52, 0.50, 'closed', 0.7)], fx='radial focus lines', cuts='eyes close ON "blinked" (+tick)',
  note='Kid face fills 50% width. Dark screentone + focus lines = the moment he loses.')
panel(3, 'Medusa never blinks', 'ECU', 'eye', 'in', 'horror', 'tone',
  [('eyes', 'medusa', 0.45)], fx='eye strip, snakes at the top edge', dutch=8,
  note='Manga eye strip: her two open eyes fill the frame width. Nothing else.')
panel(4, "Snakes don't have eyelids", 'ECU', 'low', 'in', 'horror', 'tone',
  [('snake', 0.35, 0.40, 0.30), ('snake', 0.68, 0.55, 0.34)], fx='lidless eyes to lens',
  note='Macro: two snake heads from her hair stare into the lens.')
panel(5, 'Beat her… back. Nobody ever has.', 'MS', 'low', 'tilt', 'horror', 'theatre',
  [('statue', 0.78, 0.66, 0.24, False), ('statue', 0.52, 0.76, 0.34, True), ('statue', 0.20, 0.98, 0.50, False), ('jar', 0.86, 0.90, 0.12)],
  cuts='tilt from the statues to the jar on "Nobody"',
  note='Low on the stage floor: marble kid statues in natural poses (never T-pose); the beanie statue sharp in the middle (clue). End on the empty jar.')
panel(6, 'Friday is Blink Day', 'WS', 'low', 'in', 'comedy', 'agora',
  [('banner', 0.5, 0.25, 0.80), ('crowd', 0.70, 0.95)], fx='bright, confetti',
  note='Agora from knee height: the Blink Day banner (eye emblem) across the top, townsfolk bustling below (heads big, blurred in front).')
panel(7, 'Zeus picks… "Nobody loses!"', 'MCU', 'low', 'in', 'comedy', 'agora',
  [('body', 'zeus', 0.5, 1.15, 1.10, 'smile'), ('jar', 0.30, 0.55, 0.16)], fx='sparkles on "Nobody loses"',
  cuts='punch to CU beaming face on "NOBODY loses"', note='Face + object: Zeus shaking the name jar, temple steps behind.')
panel(8, "I'm the best starer… dares look at me", 'MS', 'low', 'in', 'comedy', 'agora',
  [('body', 'town', 0.12, 0.85, 0.45, 'side'), ('body', 'town', 0.90, 0.85, 0.45, 'side'), ('body', 'hero', 0.52, 1.05, 0.80, 'smug')],
  cuts='punch to CU smirk on "DARES"', note='Hero arms crossed, smug, face to camera. Townsfolk walk past looking AWAY from him (fair play).')
panel(9, 'The Minotaur never finds the stage', 'MS', 'low', 'in', 'comedy', 'agora',
  [('body', 'mino', 0.40, 1.02, 0.85, 'lost'), ('sign', 0.80, 0.60, 0.20)], fx='chibi sweat drop',
  note='Minotaur at a corner, head turning left-right, lost; the signpost (theatre) points the other way.')
panel(10, 'roll call skips my name… "Everyone\'s here"', 'MS', 'eye', 'in', 'comedy', 'agora',
  [('body', 'teacher', 0.25, 1.05, 0.85, 'smile'), ('scroll', 0.40, 0.55, 0.14), ('body', 'hero', 0.75, 0.92, 0.45, 'hand')],
  cuts='punch on teacher smile "EVERYONE\'S here"', note='Face + object: teacher reading the scroll (left, near); hero behind (right) with his hand up, ignored.')
panel(11, 'Teachers hate champions', 'CU', 'eye', 'in', 'comedy', 'flat',
  [('head', 'hero', 0.5, 0.50, 0.55, 'deadpan', 1.0)], fx='flat comedy colour bg', note='The ONE look into the lens. Deadpan shrug.')
panel(12, "Even the bus won't stop", 'WS', 'low', 'pan', 'comedy', 'agora',
  [('chariot', 0.40, 0.80, 0.55), ('body', 'hero', 0.80, 0.98, 0.50, 'side')], fx='speed lines + dust',
  note='Road level: the chariot-bus whooshes through the foreground; hero at the stop, head following it.')
panel(13, 'Medusa\'s little snake follows me everywhere', 'ECU', 'low', 'in', 'horror', 'agora',
  [('pet', 0.40, 0.78, 0.40), ('legs', 'hero', 0.78, 0.30)], note='Floor level: the pet peeks out under the bench (eyes sharp), hero\'s legs behind. Viewer sees it; he doesn\'t.')
panel(14, 'On my pillow. She\'s watching me.', 'CU', 'eye', 'in', 'comedy', 'night',
  [('pet', 0.35, 0.70, 0.40), ('head', 'hero', 0.70, 0.35, 0.36, 'scared', 1.0)], cuts='focus pull to his eyes on "WATCHING"',
  note='Face + object: pet coiled on the pillow (near), hero in bed, sheet to his nose (far). Warm lamp.')
panel(15, 'Only my big sister, Mae, trains me', 'MS', 'eye', 'in', 'soft', 'room',
  [('fg', 'left'), ('body', 'mae', 0.55, 1.05, 0.75, 'smile')], fx='soft glow',
  note='Mae sitting on the floor, smiling up at him; his shoulder blurred in the foreground. First warm moment.')
panel(16, 'Every night we stare… "You win again"', 'CU', 'eye', 'in', 'soft', 'room',
  [('head', 'hero', 0.24, 0.50, 0.38, 'stare', 1.0, 'R'), ('head', 'mae', 0.76, 0.50, 0.38, 'stare', 1.0, 'L')],
  cuts='ECU Mae eyes: she blinks (+tick) → CU Mae smile "You win AGAIN"', note='Profile two-shot, faces almost touching the frame edges, eye-line across the middle.')
panel(17, '"One day, I\'ll win," she jokes', 'MS', 'eye', 'in', 'comedy', 'room',
  [('body', 'hero', 0.30, 1.05, 0.75, 'grin'), ('body', 'mae', 0.72, 1.05, 0.75, 'smile')], note='Mae pokes his beanie; he grins.')
panel(18, 'Mom sets three plates. Mae sets a fourth.', 'CU', 'high', 'in', 'soft', 'room',
  [('plate', 0.25, 0.62, 0.16), ('plate', 0.50, 0.70, 0.16), ('plate', 0.75, 0.62, 0.16), ('plate', 0.50, 0.40, 0.16), ('hand', 'mae', 0.55, 0.36, 0.12), ('head', 'mom', 0.15, 0.15, 0.22, 'side', 1.0)],
  cuts='insert: Mae\'s hands set the 4th plate on "FOURTH"', note='CLUE C2. Tabletop: 3 plates, Mae\'s hands add the 4th; Mom (blurred, top-left) not looking.')
panel(19, 'So why does a champion\'s sister always lose?', 'CU', 'eye', 'in', 'comedy', 'room',
  [('head', 'hero', 0.5, 0.50, 0.50, 'puzzled', 1.0)], fx='"?" symbol', note='Hero chewing, puzzled glance off-screen at Mae.')
panel(20, 'Tuesday, I catch Mae at the mirror. Not one blink.', 'MS', 'eye', 'in', 'tension', 'room',
  [('fg', 'left'), ('mirror', 0.62, 0.45, 0.28), ('head', 'mae', 0.62, 0.45, 0.16, 'stare', 1.0)],
  cuts='CU on the mirror: Mae\'s wide eyes, the candle burned low', note='Over his shoulder in the doorway → Mae in front of the bronze mirror.')
panel(21, 'She\'s been losing on purpose. So I quit training.', 'CU', 'eye', 'out', 'tension', 'tone',
  [('head', 'hero', 0.5, 0.48, 0.52, 'hurt', 1.0)], fx='dark tone', dutch=10, cuts='he turns away on "QUIT"',
  note='His face falls. Taboo broken here.')
panel(22, 'That night, nobody says "You win again."', 'MS', 'eye', 'out', 'soft', 'night',
  [('body', 'mae', 0.40, 1.02, 0.60, 'sad')], fx='push-out, lonely', note='Mae alone on the floor facing the empty spot by the bed.')
panel(23, 'Friday, the whole town fills the theater. "Mae!"', 'WS', 'low', 'in', 'shonen', 'theatre',
  [('crowd', 0.20, 0.95), ('body', 'zeus', 0.50, 0.42, 0.18, 'smile')], cuts='cut on "MAE!": heads turn toward Mae in the tiers',
  note='From the orchestra floor: the tiers packed, big heads blurred in front; Zeus small on stage with the jar.')
panel(24, 'My sister walks down… toward the last step', 'MS', 'low', 'in', 'tension', 'theatre',
  [('snakefg', 'right'), ('body', 'mae', 0.40, 0.95, 0.55, 'scared')], cuts='insert TOP-DOWN sundial: shadow on line 2',
  note='Medusa\'s giant snakes blurred in the right foreground; Mae walking down the aisle toward her.')
panel(25, "Mae's eyes start to water", 'ECU', 'eye', 'in', 'horror', 'tone',
  [('eyes', 'mae', 0.45)], fx='eye strip; tear', cuts='reverse: Medusa\'s eye strip', note='Eye strip vs eye strip: the contest.')
panel(26, 'I yell for help. Nobody turns.', 'CU', 'low', 'in', 'shonen', 'theatre',
  [('head', 'hero', 0.5, 0.45, 0.50, 'yell', 1.0)], fx='impact lines', cuts='MS: hero shouting among the crowd, every face looking past him',
  note='Shonen shout, then the crowd frame: his face to camera, theirs past it.')
panel(27, "I grab Mom's sleeve. She looks right through me.", 'CU', 'low', 'in', 'tension', 'theatre',
  [('hand', 'hero', 0.40, 0.70, 0.16), ('head', 'mom', 0.55, 0.30, 0.40, 'blank', 1.0)], cuts='CU Mom\'s eyes past him on "THROUGH"',
  note='Face + object: his hand on her sleeve (bottom), her face above looking straight ahead.')
panel(28, 'Mae looks up. Only at me.', 'CU', 'low', 'in', 'soft', 'theatre',
  [('head', 'mae', 0.5, 0.50, 0.50, 'sad', 1.0)], cuts='OTS from Mae up the tiers: hero alone sharp in the blurred crowd',
  note='Her face lit, looking up into the lens side.')
panel(29, 'Years ago, a little kid… a red beanie', 'WS', 'low', 'in', 'soft', 'desat',
  [('crowd', 0.30, 0.62), ('giant', 0.70, 0.20, 0.36, 'stare'), ('body', 'hero', 0.22, 0.97, 0.21, 'scared', 0.7)],
  fx='desaturated flashback; 0.7 s silence before', cuts='punch to the kid\'s beanie + face on "BEANIE"', note='Frame 0 again, wider and grey: now we know who he is.')
panel(30, 'He blinked. The whole town forgot him.', 'CU', 'eye', 'out', 'soft', 'desat',
  [('head', 'hero', 0.5, 0.50, 0.50, 'closed', 0.7)], cuts='push-out wide: the crowd\'s eyes slide away, kid alone on stage',
  note='Same as panel 2, now explained.')
panel(31, 'Except one girl, hands over her eyes. "You won."', 'MS', 'eye', 'in', 'soft', 'desat',
  [('crowd', 0.55, 0.98), ('body', 'mae', 0.50, 0.95, 0.45, 'cover', 0.7)], fx='only Mae in colour',
  cuts='little Mae hugs the kid at the stage edge on "You WON"', note='CLUE C1 paid: one small girl in colour, both hands over her eyes.')
panel(32, 'Training was the only time she could look at me', 'CU', 'eye', 'in', 'soft', 'room',
  [('head', 'mae', 0.5, 0.50, 0.50, 'smile', 1.0)], fx='warm glow', note='Call-back to the bedroom stare: Mae\'s face, warm.')
panel(33, 'Now Mae closes her eyes… "You won\'t be alone."', 'CU', 'eye', 'out', 'soft', 'theatre',
  [('head', 'mae', 0.5, 0.50, 0.50, 'closed', 1.0)], cuts='sad smile up at him on "ALONE"', note='On stage, she closes her eyes ON PURPOSE.')
panel(34, 'But Medusa is looking at me. She can see me.', 'ECU', 'eye', 'in', 'horror', 'tone',
  [('eyes', 'medusa', 0.45)], cuts='CU hero realizing on "SEE"', note='Her eye strip, pupils slide toward the lens = toward him.')
panel(35, 'Her statues… she carved every kid… remembers us', 'MS', 'low', 'in', 'soft', 'theatre',
  [('statue', 0.30, 0.95, 0.60, True), ('giant', 0.74, 0.30, 0.30, 'calm')], cuts='CU the beanie statue (it\'s HIM) on "CARVED"',
  note='CLUE C3 paid: the beanie statue sharp; Medusa beside her statues, quiet.')
panel(36, 'Her little snake… keeping me company', 'CU', 'eye', 'in', 'soft', 'theatre',
  [('pet', 0.50, 0.70, 0.40), ('head', 'hero', 0.50, 0.30, 0.35, 'smile', 1.0)], cuts='pet blinks (+tick) on "COMPANY"', note='He holds the pet up; face + pet.')
panel(37, 'So I walk onto the stage… nobody twice', 'MS', 'low', 'in', 'shonen', 'theatre',
  [('crowd', 0.80, 0.98), ('body', 'hero', 0.50, 0.95, 0.70, 'determined')], fx='speed lines', cuts='cut to him stepping between Mae and Medusa on "TWICE"',
  note='Low, heads blurred in front, he walks down the aisle toward camera.')
panel(38, 'I look at Medusa. Not scared.', 'MS', 'low', 'in', 'shonen', 'theatre',
  [('giant', 0.60, 0.22, 0.40, 'stare'), ('fg', 'left')], cuts='CU his calm face on "SCARED"',
  note='Over his shoulder, way up at her face (scale). Then his calm face.')
panel(39, 'Nobody has looked at her like that in centuries', 'CU', 'eye', 'in', 'soft', 'soft',
  [('head', 'medusa', 0.5, 0.50, 0.55, 'moved', 1.0)], fx='soft tone', note='Her eyes soften.')
panel(40, 'And Medusa looks away. That counts.', 'CU', 'eye', 'in', 'shonen', 'flat',
  [('head', 'medusa', 0.62, 0.50, 0.48, 'away', 1.0, 'R')], fx='IMPACT FRAME on "AWAY"', cuts='TOP-DOWN sundial: shadow stops short of the last line',
  note='TWIST IMAGE: her head snaps away (70°). Biggest change in the film.')
panel(41, 'One by one, the town remembers', 'MS', 'eye', 'in', 'soft', 'soft',
  [('body', 'town', 0.30, 1.05, 0.70, 'smile'), ('body', 'hero', 0.70, 1.00, 0.45, 'smile', 0.7)], fx='glow',
  note='A parent turns and hugs a kid who just reappeared; more behind.')
panel(42, 'Mom turns around. She sees me.', 'CU', 'eye', 'in', 'soft', 'soft',
  [('head', 'mom', 0.5, 0.48, 0.55, 'tears', 1.0)], fx='sparkle; brightest frame', cuts='MS Mom turning → CU on "SEES" (held)',
  note='PAYOFF: Mom looking straight at him, hand to mouth.')
panel(43, 'Zeus says nobody loses… For once, he\'s right', 'MS', 'low', 'in', 'comedy', 'theatre',
  [('body', 'zeus', 0.5, 1.10, 1.00, 'smile')], cuts='CU Medusa tiny smile, pet back in her hair on "RIGHT"', note='Zeus front, arms wide. Comedy button.')
panel(44, 'That night, Mae stares. I blink first.', 'CU', 'eye', 'in', 'soft', 'night',
  [('head', 'hero', 0.24, 0.50, 0.38, 'stare', 1.0, 'R'), ('head', 'mae', 0.76, 0.50, 0.38, 'stare', 1.0, 'L')],
  cuts='ECU: he blinks on purpose (+tick)', note='Profile two-shot again (rhymes with 16).')
panel(45, '"You win again," I tell her.', 'CU', 'eye', 'in', 'soft', 'night',
  [('head', 'hero', 0.30, 0.52, 0.36, 'smile', 1.0), ('head', 'mae', 0.70, 0.50, 0.38, 'laugh', 1.0)], fx='warm lamp glow',
  note='Final close two-shot: Mae\'s surprised laugh. Ends 0.85 s after "again".')

# ---------------- drawing ----------------
def rect(cx, x, y, w, h, col):
    cx.set_source_rgb(*col); cx.rectangle(x, y, w, h); cx.fill()
def face(cx, x, y, s, kind, look=None):
    cx.set_source_rgb(0.1, 0.1, 0.1); e = s * 0.18; dx = s * 0.2
    ox = {'L': -s * 0.12, 'R': s * 0.12}.get(look, 0)
    for sx in (-dx, dx):
        ex = x + sx + ox
        if kind in ('closed',):
            cx.set_line_width(max(1, s * 0.04)); cx.move_to(ex - e * 0.6, y); cx.line_to(ex + e * 0.6, y); cx.stroke()
        elif kind in ('stare', 'scared', 'yell'):
            cx.set_source_rgb(1, 1, 1); cx.arc(ex, y, e * 0.75, 0, 7); cx.fill(); cx.set_source_rgb(0.1, 0.1, 0.1); cx.arc(ex, y, e * 0.3, 0, 7); cx.fill()
        elif kind == 'away':
            cx.set_line_width(max(1, s * 0.04)); cx.move_to(ex + e * 0.1, y - e * 0.3); cx.line_to(ex + e * 0.8, y); cx.stroke()
        else:
            cx.arc(ex, y, e * 0.35, 0, 7); cx.fill()
    cx.set_line_width(max(1, s * 0.035)); my = y + s * 0.22
    if kind in ('smile', 'grin', 'laugh', 'smug', 'tears'):
        cx.arc(x + ox, my - s * 0.06, s * 0.12, 0.3, 2.8); cx.stroke()
    elif kind in ('sad', 'hurt', 'moved'):
        cx.arc(x + ox, my + s * 0.06, s * 0.1, 3.5, 5.9); cx.stroke()
    elif kind in ('yell', 'scared'):
        cx.arc(x + ox, my, s * 0.06, 0, 7); cx.fill()
    else:
        cx.move_to(x - s * 0.08 + ox, my); cx.line_to(x + s * 0.08 + ox, my); cx.stroke()
def head(cx, who, x, y, s, kind, scale=1.0, look=None):
    c = C[who]; X, Y, S = x * W, y * H, s * W
    if c.get('snakes'):
        cx.set_source_rgb(*c['hair']); cx.set_line_width(S * 0.07)
        for i in range(9):
            a = math.pi * (0.95 + i * 0.14); r = S * 0.55
            cx.move_to(X + math.cos(a) * S * 0.3, Y - S * 0.25); cx.curve_to(X + math.cos(a) * r, Y + math.sin(a) * r, X + math.cos(a) * r * 1.2, Y + math.sin(a) * r * 0.9 - S * 0.2, X + math.cos(a) * r * 1.15, Y + math.sin(a) * r * 1.1 - S * 0.1); cx.stroke()
    rect(cx, X - S / 2, Y - S / 2, S, S, c['skin'])
    if who in ('hero',):
        rect(cx, X - S * 0.56, Y - S * 0.78, S * 1.12, S * 0.42, c['hat'])
        for sx in (-0.34, 0.34):
            cx.set_source_rgb(*c['hat']); cx.arc(X + sx * S, Y - S * 0.78, S * 0.14, 0, 7); cx.fill()
    elif not c.get('snakes'):
        rect(cx, X - S * 0.55, Y - S * 0.62, S * 1.1, S * 0.2, c['hair'])
        if who in ('mae', 'mom'): rect(cx, X - S * 0.62, Y - S * 0.5, S * 0.14, S * 0.8, c['hair']); rect(cx, X + S * 0.48, Y - S * 0.5, S * 0.14, S * 0.8, c['hair'])
    if c.get('beard'): rect(cx, X - S * 0.4, Y + S * 0.3, S * 0.8, S * 0.4, c['hair'])
    if c.get('horns'):
        cx.set_source_rgb(0.95, 0.92, 0.85)
        for sx in (-1, 1): cx.move_to(X + sx * S * 0.45, Y - S * 0.45); cx.line_to(X + sx * S * 0.75, Y - S * 0.8); cx.line_to(X + sx * S * 0.35, Y - S * 0.55); cx.fill()
    face(cx, X, Y, S, kind, look)
def body(cx, who, x, y, h, kind, scale=1.0):
    c = C[who]; Hh = h * H; X, Yb = x * W, y * H
    u = Hh / 5.0  # R6: head 1, torso 2, legs 2
    rect(cx, X - u, Yb - 2 * u, u * 0.95, 2 * u, c['legs']); rect(cx, X + u * 0.05, Yb - 2 * u, u * 0.95, 2 * u, c['legs'])
    rect(cx, X - u, Yb - 4 * u, 2 * u, 2 * u, c['body'])
    rect(cx, X - 2 * u, Yb - 4 * u, u * 0.95, 2 * u, c['skin'] if who != 'statue' else c['body']); rect(cx, X + u * 1.05, Yb - 4 * u, u * 0.95, 2 * u, c['skin'] if who != 'statue' else c['body'])
    head(cx, who, (X) / W, (Yb - 4.5 * u) / H, (u * 1.0) / W, 'closed' if kind == 'cover' else kind)
    if kind == 'cover':  # both hands over the eyes
        rect(cx, X - u * 0.75, Yb - 4.75 * u, u * 0.7, u * 0.45, c['skin']); rect(cx, X + u * 0.05, Yb - 4.75 * u, u * 0.7, u * 0.45, c['skin'])
        cx.set_source_rgb(0.4, 0.3, 0.2); cx.set_line_width(1); cx.rectangle(X - u * 0.75, Yb - 4.75 * u, u * 1.5, u * 0.45); cx.stroke()
def crowd(cx, y0, y1):
    import random; r = random.Random(7)
    for row in range(6):
        yy = y0 + (y1 - y0) * row / 5.0; s = 0.05 + 0.05 * row / 5.0
        for i in range(int(1 / s) + 1):
            xx = (i + r.random() * 0.4) * s
            col = r.choice([(0.72, 0.70, 0.66), (0.60, 0.66, 0.72), (0.78, 0.70, 0.58), (0.66, 0.72, 0.62)])
            rect(cx, xx * W - s * W * 0.4, yy * H, s * W * 0.8, s * W * 0.9, col)
            rect(cx, xx * W - s * W * 0.25, yy * H - s * W * 0.5, s * W * 0.5, s * W * 0.5, (0.85, 0.75, 0.62))
def draw_item(cx, it):
    k = it[0]
    if k == 'body': body(cx, it[1], it[2], it[3], it[4], it[5])
    elif k == 'head': head(cx, it[1], it[2], it[3], it[4], it[5], look=(it[7] if len(it) > 7 else None))
    elif k == 'crowd': crowd(cx, it[1], it[2])
    elif k == 'giant':  # giant MEDUSA: face first (head at headY), shoulders + dress run off the bottom; never a dress-only frame
        x, hy, hs = it[1], it[2], it[3]; c = C['medusa']; X, Y, S = x * W, hy * H, hs * W
        rect(cx, X - S * 1.0, Y + S * 0.5, S * 2.0, H, c['body']); rect(cx, X - S * 1.5, Y + S * 0.5, S * 0.5, H, c['skin']); rect(cx, X + S * 1.0, Y + S * 0.5, S * 0.5, H, c['skin'])
        head(cx, 'medusa', x, hy, hs, it[4])
    elif k == 'eyes':
        who = it[1]; y = it[2] * H; c = C[who]
        rect(cx, 0, y - H * 0.08, W, H * 0.16, c['skin'])
        if c.get('snakes'): rect(cx, 0, y - H * 0.16, W, H * 0.08, c['hair'])
        else: rect(cx, 0, y - H * 0.16, W, H * 0.08, c['hair'])
        for ex in (0.28, 0.72):
            cx.set_source_rgb(1, 1, 1); cx.arc(ex * W, y, W * 0.12, 0, 7); cx.fill()
            cx.set_source_rgb(0.05, 0.05, 0.05); cx.arc(ex * W, y, W * 0.05, 0, 7); cx.fill()
    elif k == 'snake':
        x, y, s = it[1] * W, it[2] * H, it[3] * W
        cx.set_source_rgb(0.2, 0.55, 0.22); cx.arc(x, y, s * 0.5, 0, 7); cx.fill()
        for sx in (-0.2, 0.2):
            cx.set_source_rgb(0.95, 0.85, 0.2); cx.arc(x + sx * s, y - s * 0.1, s * 0.11, 0, 7); cx.fill(); cx.set_source_rgb(0, 0, 0); cx.rectangle(x + sx * s - s * 0.02, y - s * 0.2, s * 0.04, s * 0.2); cx.fill()
    elif k == 'pet':
        x, y, s = it[1] * W, it[2] * H, it[3] * W
        cx.set_source_rgb(0.25, 0.6, 0.3); cx.set_line_width(s * 0.18); cx.arc(x, y + s * 0.15, s * 0.35, 0, 7); cx.stroke()
        rect(cx, x - s * 0.2, y - s * 0.45, s * 0.4, s * 0.35, (0.25, 0.6, 0.3))
        for sx in (-0.09, 0.09): cx.set_source_rgb(1, 1, 1); cx.arc(x + sx * s, y - s * 0.32, s * 0.07, 0, 7); cx.fill(); cx.set_source_rgb(0, 0, 0); cx.arc(x + sx * s, y - s * 0.32, s * 0.03, 0, 7); cx.fill()
    elif k == 'statue': body(cx, 'statue', it[1], it[2], it[3], 'closed'); (it[4] and rect(cx, it[1] * W - it[3] * H * 0.12, (it[2] - it[3] * 0.98) * H, it[3] * H * 0.24, it[3] * H * 0.08, (0.85, 0.85, 0.83)))
    elif k == 'jar': x, y, s = it[1] * W, it[2] * H, it[3] * W; cx.set_source_rgb(0.75, 0.42, 0.25); cx.arc(x, y, s * 0.5, 0, 7); cx.fill(); rect(cx, x - s * 0.2, y - s * 0.8, s * 0.4, s * 0.4, (0.75, 0.42, 0.25))
    elif k == 'plate': x, y, s = it[1] * W, it[2] * H, it[3] * W; cx.set_source_rgb(0.95, 0.95, 0.92); cx.arc(x, y, s * 0.5, 0, 7); cx.fill(); cx.set_source_rgb(0.8, 0.8, 0.78); cx.arc(x, y, s * 0.3, 0, 7); cx.fill()
    elif k == 'hand': rect(cx, it[2] * W - it[4] * W / 2, it[3] * H - it[4] * W / 2, it[4] * W, it[4] * W, C[it[1]]['skin'])
    elif k == 'mirror': x, y, s = it[1] * W, it[2] * H, it[3] * W; cx.set_source_rgb(0.80, 0.60, 0.25); cx.set_line_width(5); cx.arc(x, y, s * 0.5, 0, 7); cx.stroke()
    elif k == 'banner':
        rect(cx, W * 0.1, it[2] * H - 30, W * 0.8, 60, (0.85, 0.30, 0.25)); cx.set_source_rgb(1, 1, 1); cx.set_line_width(3)
        cx.move_to(W * 0.35, it[2] * H); cx.curve_to(W * 0.45, it[2] * H - 18, W * 0.55, it[2] * H - 18, W * 0.65, it[2] * H); cx.curve_to(W * 0.55, it[2] * H + 18, W * 0.45, it[2] * H + 18, W * 0.35, it[2] * H); cx.stroke(); cx.arc(W * 0.5, it[2] * H, 6, 0, 7); cx.fill()
    elif k == 'sign': x, y, s = it[1] * W, it[2] * H, it[3] * W; rect(cx, x - 3, y, 6, s * 2, (0.4, 0.28, 0.18)); cx.set_source_rgb(0.6, 0.45, 0.3); cx.move_to(x + s * 0.6, y - s * 0.2); cx.line_to(x - s * 0.6, y - s * 0.2); cx.line_to(x - s, y + s * 0.1); cx.line_to(x - s * 0.6, y + s * 0.4); cx.line_to(x + s * 0.6, y + s * 0.4); cx.fill()
    elif k == 'scroll': rect(cx, it[1] * W - it[3] * W / 2, it[2] * H, it[3] * W, it[3] * W * 1.3, (0.96, 0.92, 0.80))
    elif k == 'chariot':
        x, y, s = it[1] * W, it[2] * H, it[3] * W; rect(cx, x - s * 0.5, y - s * 0.4, s, s * 0.4, (0.6, 0.35, 0.2))
        for wx in (-0.3, 0.3): cx.set_source_rgb(0.3, 0.2, 0.1); cx.set_line_width(4); cx.arc(x + wx * s, y, s * 0.18, 0, 7); cx.stroke()
    elif k == 'legs': rect(cx, it[2] * W - 14, it[3] * H, 12, H * 0.6, C[it[1]]['legs']); rect(cx, it[2] * W + 2, it[3] * H, 12, H * 0.6, C[it[1]]['legs'])
    elif k == 'fg': cx.set_source_rgba(0.25, 0.22, 0.2, 0.55); cx.rectangle(0 if it[1] == 'left' else W * 0.72, H * 0.25, W * 0.28, H * 0.75); cx.fill()
    elif k == 'snakefg':
        cx.set_source_rgba(0.2, 0.55, 0.22, 0.6); cx.set_line_width(14)
        for i in range(4): cx.move_to(W * (0.8 + i * 0.05), 0); cx.curve_to(W * 0.7, H * 0.3, W * 1.0, H * 0.5, W * (0.75 + i * 0.06), H * 0.9); cx.stroke()
def fxlayer(cx, p):
    fx = p['fx']
    if 'focus lines' in fx or 'impact' in fx.lower() or 'IMPACT' in fx:
        cx.set_source_rgba(1, 1, 1, 0.55) if 'IMPACT' in fx else cx.set_source_rgba(0, 0, 0, 0.35); cx.set_line_width(2)
        for i in range(48):
            a = i * math.pi * 2 / 48; cx.move_to(W / 2 + math.cos(a) * W * 0.45, H / 2 + math.sin(a) * H * 0.35); cx.line_to(W / 2 + math.cos(a) * W, H / 2 + math.sin(a) * H); cx.stroke()
    if 'speed lines' in fx:
        cx.set_source_rgba(1, 1, 1, 0.6); cx.set_line_width(1.5)
        for i in range(22): y = (i * 37 % 100) / 100 * H; cx.move_to(0, y); cx.line_to(W * (0.25 + (i % 4) * 0.05), y); cx.stroke()
    if 'sparkle' in fx or 'glow' in fx:
        cx.set_source_rgba(1, 1, 0.8, 0.9)
        for (sx, sy) in ((0.15, 0.15), (0.85, 0.22), (0.2, 0.8), (0.82, 0.7)):
            cx.move_to(sx * W, sy * H - 8); cx.line_to(sx * W + 2, sy * H); cx.line_to(sx * W, sy * H + 8); cx.line_to(sx * W - 2, sy * H); cx.fill()
    if 'tone' in p['bg']:
        cx.set_source_rgba(0, 0, 0, 0.12)
        for yy in range(0, H, 6):
            for xx in range(0, W, 6): cx.arc(xx + (yy // 6 % 2) * 3, yy, 1, 0, 7); cx.fill()
def draw_panel(cx, p, ox, oy):
    cx.save(); cx.translate(ox, oy); cx.rectangle(0, 0, W, H); cx.clip()
    a, b = BG[p['bg']]; g = cairo.LinearGradient(0, 0, 0, H); g.add_color_stop_rgb(0, *b); g.add_color_stop_rgb(1, *a); cx.set_source(g); cx.paint()
    if p['dutch']: cx.translate(W / 2, H / 2); cx.rotate(math.radians(p['dutch'])); cx.translate(-W / 2, -H / 2)
    if p['bg'] == 'tone': fxlayer(cx, dict(p, fx=''))
    for it in p['items']: draw_item(cx, it)
    fxlayer(cx, dict(p, bg=''))
    cx.restore()
    cx.set_source_rgb(0, 0, 0); cx.set_line_width(3); cx.rectangle(ox, oy, W, H); cx.stroke()
    # caption
    cx.select_font_face('DejaVu Sans', 0, 1); cx.set_font_size(13); cx.move_to(ox + 4, oy + H + 16)
    cx.show_text(f"{p['n']}  {p['size']} · {p['cam']} · {p['move']} · {p['mood']}")
    cx.select_font_face('DejaVu Sans', 0, 0); cx.set_font_size(10.5)
    lines = wrap('"' + p['vo'] + '"', 36) + wrap(p['cuts'] and ('cut: ' + p['cuts']) or '', 38)[:2] + wrap(p['fx'] and ('fx: ' + p['fx']) or '', 38)[:1]
    for i, l in enumerate(lines[:7]): cx.move_to(ox + 4, oy + H + 32 + i * 13); cx.show_text(l)
def wrap(t, n):
    out, cur = [], ''
    for w in t.split():
        if len(cur) + len(w) + 1 > n: out.append(cur); cur = w
        else: cur = (cur + ' ' + w).strip()
    return out + ([cur] if cur else [])

def main():
    per = COLS * ROWS
    for page in range(0, len(P), per):
        PW, PH = COLS * (W + 16) + 16, ROWS * (H + CAP + 16) + 50
        s = cairo.ImageSurface(cairo.FORMAT_RGB24, PW, PH); cx = cairo.Context(s)
        cx.set_source_rgb(1, 1, 1); cx.paint()
        cx.set_source_rgb(0, 0, 0); cx.select_font_face('DejaVu Sans', 0, 1); cx.set_font_size(20); cx.move_to(16, 32)
        cx.show_text(f"YOU WIN AGAIN — panel board v1 · page {page // per + 1}/3 · red beanie = hero, sky blue = Mae, green = Medusa, white beard = Zeus")
        for i, p in enumerate(P[page:page + per]):
            draw_panel(cx, p, 16 + (i % COLS) * (W + 16), 50 + (i // COLS) * (H + CAP + 16))
        s.write_to_png(os.path.join(HERE, f'board-p{page // per + 1}.png'))
    json.dump([{k: v for k, v in p.items()} for p in P], open(os.path.join(HERE, 'board.json'), 'w'), indent=1)
    print(len(P), 'panels')

if __name__ == '__main__':
    main()
