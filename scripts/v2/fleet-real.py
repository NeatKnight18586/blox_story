#!/usr/bin/env python3
"""SHIP-3 review: realistic fleet (Poly Haven CC0 ships) vs the Roblox fleet, from the farm shards.
  python3 scripts/v2/fleet-real.py --new renders/fleet-new --old renders/fleet-old --life renders/fleet-life --json renders/fleet-json \
      --out review/sea/fleet-real.png --mp4 review/sea/fleet-life.mp4 --report review/sea/fleet-real.json --txt review/sea/fleet-real.txt
fleet-real.png (<= 1600 px, no labels): row 1 OLD (Roblox ships), row 2 NEW (realistic), columns F3 dusk | F3 night | F3 night at phone width 390 (1:1 scale, centred) | H4 | D5 | R8;
row 3 = one NEW D5 close crop of the crew on the deck. fleet-life.mp4 = the 240 H4 life frames, 1080x1920 at 60 fps.
Gates (exit 1 when a frames / hard gate fails; lookmetrics is reported elsewhere, never a gate): frames rendered, deck/crew, floating, neighbour-distinct (hulls + tint + flag),
crew saturation > ship saturation (D5), 3 ships present. Reported: tris + s/frame per shot NEW vs OLD, LOD, ship sizes, re-picked cameras."""
import argparse, glob, json, os, subprocess, sys
from PIL import Image

IDS = ["F1_dusk", "F1_night", "F1_night_phone", "HERO34", "DECK", "ROPE"]   # F3 dusk, F3 night, F3 night phone-390, H4, D5, R8


def load_json(d):
    out = {}
    for f in sorted(glob.glob(os.path.join(d, "*.json"))):
        try: out[os.path.basename(f)[:-5]] = json.load(open(f))
        except Exception as e: print("bad json", f, e)
    return out


def main():
    ap = argparse.ArgumentParser()
    for k in ("--new", "--old", "--life", "--json", "--out", "--mp4", "--report", "--txt"): ap.add_argument(k)
    a = ap.parse_args(); J = load_json(a.json); rep = {"gates": {}, "perf": {}}; fail = []; lines = []
    say = lambda s: (lines.append(s), print(s))
    # ---- frames
    n_new = len(glob.glob(os.path.join(a.new, "*.png"))); n_old = len(glob.glob(os.path.join(a.old, "*.png"))); n_life = len(glob.glob(os.path.join(a.life, "L*.png")))
    rep["frames"] = {"new": n_new, "old": n_old, "life": n_life}; say(f"frames rendered: new {n_new}, old {n_old}, life {n_life} (expected 7 / 7 / 240)")
    rep["gates"]["frames"] = "PASS" if n_new >= 7 and n_old >= 7 and n_life >= 240 else "FAIL"
    # ---- numbers from the shard jsons: stills (s/frame, tris), stats, sat, grade, floating
    def stills(prefix):
        o = {}
        for k, v in J.items():
            if k.startswith(prefix + "-"):
                for s in v.get("stills", []): o[s["id"]] = s
        return o
    sn, so = stills("new"), stills("old")
    first = lambda prefix, key: next((v[key] for k, v in J.items() if k.startswith(prefix + "-") and v.get(key) is not None), None)
    stats, ostats = first("new", "stats"), first("old", "stats")
    for i in ("F1_dusk", "F1_night", "HERO34", "DECK", "ROPE"):
        n, o = sn.get(i), so.get(i)
        rep["perf"][i] = {"new": {"tris": n and n["tris"], "sPerFrame": n and n["sPerFrame"], "full": n and n["fullShips"], "repick": n and n.get("repick"), "picked": n and n.get("picked")},
                          "old": {"tris": o and o["tris"], "sPerFrame": o and o["sPerFrame"], "full": o and o["fullShips"]}}
        say(f"{i}: tris NEW {n and n['tris']} vs OLD {o and o['tris']}; s/frame NEW {n and n['sPerFrame']} vs OLD {o and o['sPerFrame']}" + (f"; camera re-picked {n['repick']['from']} -> {n['repick']['to']}" if n and n.get('repick') else ""))
    life = [v["life"] for v in J.values() if v.get("life")]
    if life: rep["perf"]["life"] = {"gpuSPerFrame": round(sum(l["gpuSPerFrame"] for l in life) / len(life), 3), "frames": sum(l["frames"] for l in life)}
    if stats:
        rep["ships"] = {"perModel": stats["perModel"], "sail": stats.get("sail"), "tintFlag": stats.get("tintFlag"), "shadows": stats.get("shadows"), "droppedTris": stats.get("droppedTris")}
        for m in stats["perModel"]: say(f"ship {m['key']}: {m['trisFull']} tris full, {m['trisLod']} LOD ({round(m['lodRatio'] * 100, 1)} %), deck {m['deck']} studs, overall length {m['overallL']}, {m['materials']} materials")
        say("sail material: " + json.dumps(stats.get("sail"))); say("tint / flag: " + json.dumps(stats.get("tintFlag")))
        dg = stats["deckGate"]; say("deck/crew gate: " + json.dumps(dg)); rep["gates"]["deckCrew"] = "PASS" if dg["verdict"] == "PASS" else "FAIL"
        rep["gates"]["neighbourDistinct"] = "PASS" if not stats["clashes"] and stats["tintFlag"]["tintClashes"] == 0 and stats["tintFlag"]["flagClashes"] == 0 and stats["perModel"] and stats["tintFlag"]["tints"] >= 3 else "FAIL"
        rep["gates"]["noHullOverlap"] = "PASS" if stats["overlaps"] == 0 else "FAIL"
    else: rep["gates"]["deckCrew"] = rep["gates"]["neighbourDistinct"] = "FAIL (no stats: the new shards did not run)"
    fl = first("new", "floatRendered"); rep["floating"] = fl; rep["gates"]["floating"] = fl["verdict"] if fl else "FAIL (not measured)"; say("floating (rendered): " + json.dumps(fl))
    sat_new = (first("new", "sat") or [None])[0]; sat_old = (first("old", "sat") or [None])[0]
    rep["saturationD5"] = {"new": sat_new, "old": sat_old, "grade": first("new", "grade")}
    if sat_new: say(f"D5 mean saturation NEW: crew {sat_new['crew']} ({sat_new['crewPx']} px) vs ship {sat_new['ship']} ({sat_new['shipPx']} px), ship grade {sat_new['grade']}")
    if sat_old: say(f"D5 mean saturation OLD: crew {sat_old['crew']} vs ship {sat_old['ship']}")
    rep["gates"]["crewSat>shipSat"] = ("PASS" if sat_new["pass"] else "FAIL") if sat_new else "FAIL (not measured)"
    # ---- the sheet
    tw = 1600 // len(IDS); th = round(tw * 16 / 9); sheet_h = th * 2
    crop = None
    if sat_new and sat_new.get("crewBox") and os.path.exists(os.path.join(a.new, "DECK.png")):
        x0, y0, x1, y1 = sat_new["crewBox"]; im = Image.open(os.path.join(a.new, "DECK.png")).convert("RGB"); W, H = im.size
        # crew bbox measured at the render size of the sat shard (W x H of that run = the still size): margin 25 %, a 4:3 strip
        mx, my = (x1 - x0) * .25, (y1 - y0) * .25; cw = (x1 - x0) + 2 * mx; ch = max((y1 - y0) + 2 * my, cw * 3 / 4)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; box = (max(0, cx - cw / 2), max(0, cy - ch / 2), min(W, cx + cw / 2), min(H, cy + ch / 2))
        crop = im.crop(tuple(int(v) for v in box)); crop = crop.resize((int(crop.width * 520 / crop.height), 520), Image.LANCZOS)
    sheet = Image.new("RGB", (tw * len(IDS), sheet_h + (crop.height if crop else 0)), (17, 17, 17))
    for r, d in enumerate((a.old, a.new)):
        for c, k in enumerate(IDS):
            p = os.path.join(d, k + ".png")
            if os.path.exists(p):
                im = Image.open(p).convert("RGB")
                if k.endswith("_phone"): sheet.paste(im.resize((tw, round(tw * im.height / im.width)), Image.LANCZOS), (c * tw, r * th))   # 390 px frame shown whole (it is already phone width)
                else: sheet.paste(im.resize((tw, th), Image.LANCZOS), (c * tw, r * th))
    if crop: sheet.paste(crop.crop((0, 0, min(crop.width, sheet.width), crop.height)), (0, sheet_h))
    sheet.save(a.out); say(f"sheet {sheet.size}")
    # ---- the mp4 (60 fps, 1080x1920)
    if a.mp4 and n_life >= 240:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "60", "-i", os.path.join(a.life, "L%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", a.mp4], check=True); say("mp4 written")
    for g, v in rep["gates"].items():
        say(f"gate {g}: {v}")
        if not v.startswith("PASS"): fail.append(g)
    rep["fail"] = fail; os.makedirs(os.path.dirname(a.report), exist_ok=True); json.dump(rep, open(a.report, "w"), indent=1)
    if a.txt: open(a.txt, "w").write("\n".join(lines) + "\n")
    sys.exit(1 if fail else 0)


main()
