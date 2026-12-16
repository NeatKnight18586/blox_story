import json, sys, math
__file__ = '/home/claude/blox_story/stories/sea-rope/board/layout.py'
exec(open(__file__).read().split("if __name__")[0]); exec(open('solve.py').read()); exec(open('specs.py').read())
sel = [int(a) for a in sys.argv[1:]] or list(SPECS)
try: CAM = json.load(open('camov.json'))
except Exception: CAM = {}
for n in sel:
    pts, piv, azs, ds, hs, fov, roll, face = SPECS[n]
    err, pos, look = compose({k: v[0] for k, v in pts.items()}, {k: v[1] for k, v in pts.items()}, piv, azs, ds, hs, fov, roll, face)
    CAM[str(n)] = dict(pos=pos, look=look, fov=fov, roll=roll, err=round(err, 4)); print(n, round(err, 4), pos)
json.dump(CAM, open('camov.json', 'w'), indent=1)
