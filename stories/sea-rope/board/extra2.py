# props v2 on the REAL world (board studs). Rope ends: CH (our forecastle rail) -> CS (her rail).
def _b(c, s, col, tag=''): return [(f[0], f[1], tag) for f in box(c, s, col)]
GAPX, GAPZ = 29.5, 2.7          # middle of the 8-stud gap under the rope
EXTRA = {
 'hookArm':   lambda: arm((76, WATER, 54), (70, 34, 50), -10, 7.5) + rope((58, 1.5, 28), (70, 33, 50), 0.0, 0.8) + rope((70, 33, 50), (90, 2.4, 66), 0.0, 0.8),
 'loose':     lambda: rope((44, 5.9, -2.3), (45, WATER, 2), 1.5, 0.5),
 'drifter':   lambda: ship(150, 260, 40, (0.4, 0.3, 0.22), lit=True),
 'net':       lambda: rope((-26, -2.0, -19), (-19.5, -2.0, -19), 1.0, 0.3, (0.85, 0.80, 0.62)) + _b((-22.8, -3.2, -19), (2.6, 0.5, 1.5), (0.85, 0.80, 0.62)) + _b((-26, -3.6, -19), (0.5, 3.4, 0.5), DARKW) + _b((-19.5, -3.6, -19), (0.5, 3.4, 0.5), DARKW),
 'baby':      lambda: _b((-22.8, -2.6, -19), (1.0, 0.7, 0.9), (0.95, 0.85, 0.70)),
 'wedding':   lambda: rope((25, 5.9, -2.3), (25, 1.0, 7.8), 0.4, 0.5, (0.95, 0.92, 0.82)),
 'washline':  lambda: rope((35.8, 16, -2.6), (26, 11, 9.5), 1.4, 0.18) + _b((31.5, 12.0, 3.3), (1.8, 1.6, 1.8), (0.25, 0.25, 0.28)) + sum([_b((33.5 - 2.2*i, 13.2 - 0.7*i, 0.5 + 2.0*i), (0.25, 2.6, 1.8), c) for i, c in enumerate(((0.8, 0.5, 0.6), (0.5, 0.7, 0.85), (0.9, 0.85, 0.5)))], []),
 'knotHand':  lambda: _b((30.2, FC + 3.9, -2.9), (0.9, 0.9, 0.9), (0.55, 0.40, 0.22)),
 'bestKnot':  lambda: _b((29.3, 3.0, 9.4), (0.6, 0.6, 0.6), (0.85, 0.70, 0.42)),
 'classKnots': lambda: sum([_b((x, WA + 1.4, z), (0.5, 0.5, 0.5), (0.85, 0.70, 0.42)) for x, z in ((14.6, -12.4), (16.6, -15.4), (18.6, -18.4))], []),
 'fogwall':   lambda: _b((0, 15, 420), (1400, 70, 6), (0.80, 0.82, 0.86)),
 'tentRope':  lambda: arm((GAPX + 1, WATER, GAPZ + 1), (GAPX, 3.6, GAPZ + 0.3), 2.5, 1.6),
 'tentPull':  lambda: arm((GAPX + 1, WATER, GAPZ + 3), (29.2, 1.6, 7.2), 3.0, 1.7),
 'knife':     lambda: _b((30.4, FC + 1.2, -2.6), (0.2, 0.2, 1.2), (0.75, 0.75, 0.78)),
 'sisterAway': lambda: ship(60, 260, 25, (0.50, 0.33, 0.20), lit=True),
 'eyeGap':    lambda: eye((GAPX, WATER - 3, GAPZ), 14),
 'lanternsFC': lambda: sum([_b((x, FC + 2.2, -2.4), (0.8, 1.0, 0.8), LAMP, 'glow') for x in (26, 33, 40)] + [_b((x, 2.4, 8.0), (0.8, 1.0, 0.8), LAMP, 'glow') for x in (24, 31)], []),
 'emptyGap':  lambda: [],
}
