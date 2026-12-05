#!/usr/bin/env python3
"""SHIP-2 fix-round pass checks, AFTER vs BEFORE per shot (F3 dusk = F1_dusk, F3 night = F1_night, H4 = HERO34, D5 = DECK, R8 = ROPE).
  python3 scripts/v2/fleet-check.py --before renders/fleet-old --after renders/fleet --bj review/sea/fleet-old.json --aj review/sea/fleet.json --out review/sea/fleet-checks.json
luma = mean Rec.601 luma of the sRGB frame; saturation = mean HSV S; hue = circular mean hue (deg, weighted by S); red tint = mean R / mean((G+B)/2).
PASS: luma within +-10 %; F3 night not darker; saturation and hue within +-5 % (relative); H4 red tint <= BEFORE x 1.05; F3 dusk top 15 % luma <= BEFORE x 1.05; s/frame <= BEFORE x 1.10."""
import argparse, colorsys, json, math, os
import numpy as np
from PIL import Image
IDS = {"F1_dusk": "F3 dusk", "F1_night": "F3 night", "HERO34": "H4", "DECK": "D5", "ROPE": "R8"}


def stats(path):
    a = np.asarray(Image.open(path).convert("RGB").resize((270, 480), Image.LANCZOS), dtype=np.float64) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    luma = .299 * r + .587 * g + .114 * b
    mx, mn = a.max(-1), a.min(-1); sat = np.where(mx > 1e-6, (mx - mn) / np.maximum(mx, 1e-6), 0)
    d = np.maximum(mx - mn, 1e-9)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    w = sat * (mx > .02)
    hue = math.degrees(math.atan2((np.sin(np.radians(h)) * w).sum(), (np.cos(np.radians(h)) * w).sum())) % 360
    return {"luma": luma.mean(), "sat": sat.mean(), "hue": hue, "red": r.mean() / max(((g + b) / 2).mean(), 1e-6), "top15": luma[: int(.15 * luma.shape[0])].mean()}


def main():
    ap = argparse.ArgumentParser()
    for k in ("--before", "--after", "--bj", "--aj", "--out"): ap.add_argument(k)
    a = ap.parse_args(); bj = json.load(open(a.bj)); aj = json.load(open(a.aj))
    spf = lambda j: {s["id"]: s["sPerFrame"] for s in j["stills"]}
    sb, sa = spf(bj), spf(aj); out = {}; fails = 0
    for k, name in IDS.items():
        B, A = stats(os.path.join(a.before, k + ".png")), stats(os.path.join(a.after, k + ".png"))
        rel = lambda x, y: (y - x) / x * 100
        c = {"luma": {"before": round(B["luma"], 4), "after": round(A["luma"], 4), "pct": round(rel(B["luma"], A["luma"]), 1), "pass": abs(rel(B["luma"], A["luma"])) <= 10 and (k != "F1_night" or A["luma"] >= B["luma"] * .999)},
             "saturation": {"before": round(B["sat"], 4), "after": round(A["sat"], 4), "pct": round(rel(B["sat"], A["sat"]), 1), "pass": abs(rel(B["sat"], A["sat"])) <= 5},
             "hue": {"before": round(B["hue"], 1), "after": round(A["hue"], 1), "pct": round(rel(B["hue"], A["hue"]), 1), "pass": abs(rel(B["hue"], A["hue"])) <= 5},
             "sPerFrame": {"before": sb[k], "after": sa[k], "pct": round(rel(sb[k], sa[k]), 1), "pass": sa[k] <= sb[k] * 1.10}}
        if k == "HERO34": c["redTint"] = {"before": round(B["red"], 3), "after": round(A["red"], 3), "pct": round(rel(B["red"], A["red"]), 1), "pass": A["red"] <= B["red"] * 1.05}
        if k == "F1_dusk": c["top15"] = {"before": round(B["top15"], 4), "after": round(A["top15"], 4), "pct": round(rel(B["top15"], A["top15"]), 1), "pass": A["top15"] <= B["top15"] * 1.05}
        out[name] = c
        for m, v in c.items():
            fails += not v["pass"]; print(f"{'PASS' if v['pass'] else 'FAIL'}  {name:9s} {m:11s} before {v['before']}  after {v['after']}  ({v['pct']:+}%)")
    out["fails"] = fails; json.dump(out, open(a.out, "w"), indent=1); print("checks failed:", fails)


main()
