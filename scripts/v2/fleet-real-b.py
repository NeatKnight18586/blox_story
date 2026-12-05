#!/usr/bin/env python3
"""SHIP-3b review (owner fix round on fleet-real.png + fleet-life.mp4): NEW realistic fleet only, from the farm shards.
  python3 scripts/v2/fleet-real-b.py --new renders/fleet-new --cands renders/fleet-cands --life renders/fleet-life --json renders/fleet-json \
      --out review/sea/fleet-real-b.png --cout review/sea/d5-candidates.png --mp4 review/sea/fleet-life.mp4 --report review/sea/fleet-real-b.json --txt review/sea/fleet-real-b.txt
fleet-real-b.png (<= 1600 px): row 1 = F3 dusk | F3 night | H4 | D5 | R8, each with its luma + saturation (+ RMS) printed in a strip UNDER the frame (never on people / objects);
row 2 = the D5 crew crop. d5-candidates.png = the 9 DECK3 candidates (3 x 3, 270 x 480) with their gate numbers under each; the picked one has a green border.
Gates (exit 1 when one fails): every SHIP-3 gate (frames, deck/crew incl. 15-20 hero crew + 4-8 per neighbour, neighbour-distinct, hull overlap, floating, crew sat > ship sat, D-FLEET-CAM on D5)
+ the SHIP-3b ones: sail luma variation < 15 % across the clip, no black hull region (H4 / R8), V1 luma + RMS band on F3 dusk / H4 / D5 / R8, F3 night inside the D-OCEAN-NIGHT band."""
import argparse, glob, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

LUMA, RMS, NIGHT_LUMA = (.38, .62), (.17, .26), (.12, .40)
COLS = [("F1_dusk", "F3 dusk"), ("F1_night", "F3 night"), ("HERO34", "H4"), ("DECK", "D5"), ("ROPE", "R8")]


def font(n):
    try: return ImageFont.load_default(size=n)
    except TypeError: return ImageFont.load_default()


def load_json(d):
    out = {}
    for f in sorted(glob.glob(os.path.join(d, "*.json"))):
        try: out[os.path.basename(f)[:-5]] = json.load(open(f))
        except Exception as e: print("bad json", f, e)
    return out


def main():
    ap = argparse.ArgumentParser()
    for k in ("--new", "--cands", "--life", "--json", "--out", "--cout", "--mp4", "--report", "--txt"): ap.add_argument(k)
    a = ap.parse_args(); J = load_json(a.json); rep = {"gates": {}}; fail = []; lines = []
    say = lambda s: (lines.append(s), print(s))
    n_new = len(glob.glob(os.path.join(a.new, "*.png"))); n_life = len(glob.glob(os.path.join(a.life, "L*.png"))); n_c = len(glob.glob(os.path.join(a.cands, "DECK3_*.png")))
    rep["frames"] = {"new": n_new, "life": n_life, "cands": n_c}; say(f"frames rendered: stills {n_new}, life {n_life}, D5 candidates {n_c} (expected 7 / 240 / 9)")
    rep["gates"]["frames"] = "PASS" if n_new >= 7 and n_life >= 240 and n_c >= 9 else "FAIL"
    stills = {}
    for k, v in J.items():
        if k.startswith("new-"):
            for s in v.get("stills", []): stills[s["id"]] = s
    first = lambda prefix, key: next((v[key] for k, v in J.items() if k.startswith(prefix) and v.get(key) is not None), None)
    stats = first("new-", "stats")
    # ---- SHIP-3 gates
    if stats:
        for m in stats["perModel"]: say(f"ship {m['key']}: {m['trisFull']} tris full, {m['trisLod']} LOD ({round(m['lodRatio'] * 100, 1)} %), deck {m['deck']} studs")
        dg = stats["deckGate"]; say("deck / crew gate: " + json.dumps(dg)); rep["crew"] = dg.get("crew")
        rep["gates"]["deckCrew(15-20 hero, 4-8 each neighbour)"] = "PASS" if dg["verdict"] == "PASS" else "FAIL"
        rep["gates"]["neighbourDistinct"] = "PASS" if not stats["clashes"] and stats["tintFlag"]["tintClashes"] == 0 and stats["tintFlag"]["flagClashes"] == 0 and stats["tintFlag"]["tints"] >= 3 else "FAIL"
        rep["gates"]["noHullOverlap"] = "PASS" if stats["overlaps"] == 0 else "FAIL"; rep["gates"]["threeShips"] = "PASS" if len(stats["perModel"]) == 3 else "FAIL"
        say("sail material: " + json.dumps(stats.get("sail")))
    else: rep["gates"]["deckCrew"] = "FAIL (no stats)"
    fl = first("new-", "floatRendered"); rep["gates"]["floating"] = fl["verdict"] if fl else "FAIL (not measured)"; say("floating (rendered): " + json.dumps(fl))
    sat = (first("new-", "sat") or [None])[0]; rep["saturationD5"] = {"sat": sat, "grade": first("new-", "grade")}
    if sat: say(f"D5 mean saturation: crew {sat['crew']} ({sat['crewPx']} px) vs ship {sat['ship']} ({sat['shipPx']} px), ship grade {sat['grade']}")
    rep["gates"]["crewSat>shipSat"] = ("PASS" if sat["pass"] else "FAIL") if sat else "FAIL (not measured)"
    d5 = stills.get("DECK"); g = d5 and d5.get("gate")
    if g:
        d3 = g.get("deck3") or {}; say(f"D5 picked candidate {d5.get('picked')}: {g['note']}; clearance {g['clear']} (thin {g['thin']}), crew in view {d3.get('vis')} of {d3.get('n')}, clear {d3.get('clear')}, faces hidden {d3.get('faceBlocked')}, torsos hidden {d3.get('torsoBlocked')}, centre blocked {d3.get('centreBlocked')}, ships fill {g.get('shipShare')}")
        rep["D5"] = {"picked": d5.get("picked"), "gate": g}
        rep["gates"]["D-FLEET-CAM(D5)"] = "PASS" if g["pass"] and g["clear"] >= .8 else "FAIL"
        rep["gates"]["D5crewVisible(>=6 waist-up, no face crossed, centre clear, ships >=50%)"] = "PASS" if d3.get("ok") and g.get("shipShare", 0) >= .5 and d3.get("faceBlocked") == 0 else "FAIL"
    else: rep["gates"]["D-FLEET-CAM(D5)"] = "FAIL (no gate)"
    # ---- SHIP-3b: look metrics (V1) per still
    look = {k: s.get("look") for k, s in stills.items()}; rep["look"] = look; vio = []
    for sid, name in COLS:
        L = look.get(sid)
        if not L: vio.append(f"{name} (no metrics)"); continue
        say(f"{name}: luma {L['luma']} rms {L['rms']} sat {L['sat']} exposure x{L['expo']} ship luma {L.get('shipLuma')} black blocks {L.get('blackBlocks')}")
    for sid in ("F1_dusk", "HERO34", "DECK", "ROPE"):
        L = look.get(sid)
        if not L or not LUMA[0] <= L["luma"] <= LUMA[1]: vio.append(f"{sid} luma {L and L['luma']}")
    rep["gates"]["V1luma(F3 dusk, H4, D5, R8: .38-.62)"] = "PASS" if not vio else "FAIL " + "; ".join(vio)
    vr = [f"{sid} rms {look[sid]['rms']}" for sid in ("F1_dusk", "HERO34", "DECK", "ROPE") if look.get(sid) and not RMS[0] <= look[sid]["rms"] <= RMS[1]]
    rep["gates"]["V1rms(.17-.26)"] = "PASS" if not vr and all(look.get(s) for s in ("F1_dusk", "HERO34", "DECK", "ROPE")) else "FAIL " + "; ".join(vr)
    nl = look.get("F1_night"); rep["gates"]["nightBand(D-OCEAN-NIGHT .12-.40)"] = "PASS" if nl and NIGHT_LUMA[0] <= nl["luma"] <= NIGHT_LUMA[1] else f"FAIL {nl and nl['luma']}"
    bh = [(sid, look[sid].get("blackBlocks")) for sid in ("HERO34", "ROPE") if look.get(sid)]
    rep["gates"]["noBlackHulls(H4, R8 dusk, no ship region luma<.03)"] = "PASS" if len(bh) == 2 and all(b == 0 for _, b in bh) else f"FAIL {bh}"
    lk = [x for v in J.values() if v.get("life") for x in v["life"].get("lk", [])]; rep["lifeBlackBlocks"] = {"frames": len(lk), "max": max([x.get("blackBlocks", 0) for x in lk], default=None), "minBlockLuma": min([x.get("minBlockLuma", 1) for x in lk], default=None)}
    say("life clip black-hull samples: " + json.dumps(rep["lifeBlackBlocks"]))
    # ---- sail luma across the clip
    sl = sorted((n, l) for v in J.values() if v.get("life") for n, l, px in v["life"].get("sail", []) if l is not None and px >= 300)
    if len(sl) >= 20:
        ls = [l for _, l in sl]; mean = sum(ls) / len(ls); var = (max(ls) - min(ls)) / mean; s2 = sorted(ls); p5, p95 = s2[int(.05 * (len(s2) - 1))], s2[int(.95 * (len(s2) - 1))]
        rep["sailLuma"] = {"samples": len(ls), "mean": round(mean, 4), "min": round(min(ls), 4), "max": round(max(ls), 4), "variation": round(var, 4), "p5p95Variation": round((p95 - p5) / mean, 4)}
        say("sail luma across the clip: " + json.dumps(rep["sailLuma"])); rep["gates"]["sailLuma(<15 % across the clip)"] = "PASS" if var < .15 else f"FAIL {var:.3f}"
    else: rep["gates"]["sailLuma(<15 % across the clip)"] = f"FAIL (only {len(sl)} sail samples)"
    # ---- sheets
    f12, f10 = font(13), font(11); tw = 320; th = round(tw * 16 / 9); strip = 34
    crop = None
    if sat and sat.get("crewBox") and os.path.exists(os.path.join(a.new, "DECK.png")):
        x0, y0, x1, y1 = sat["crewBox"]; im = Image.open(os.path.join(a.new, "DECK.png")).convert("RGB"); W, H = im.size; sc = 1.0
        x0, y0, x1, y1 = x0 * sc, y0 * sc, x1 * sc, y1 * sc; mx, my = (x1 - x0) * .08, (y1 - y0) * .15; cw = (x1 - x0) + 2 * mx; ch = max((y1 - y0) + 2 * my, cw * .4)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; box = tuple(int(v) for v in (max(0, cx - cw / 2), max(0, cy - ch / 2), min(W, cx + cw / 2), min(H, cy + ch / 2)))
        crop = im.crop(box); crop = crop.resize((1600, max(1, int(crop.height * 1600 / crop.width))), Image.LANCZOS)
        if crop.height > 640: crop = crop.crop((0, (crop.height - 640) // 2, 1600, (crop.height - 640) // 2 + 640))
    sheet = Image.new("RGB", (tw * len(COLS), th + strip + (crop.height + strip if crop else 0)), (17, 17, 17)); dr = ImageDraw.Draw(sheet)
    for c, (sid, name) in enumerate(COLS):
        p = os.path.join(a.new, sid + ".png"); L = look.get(sid) or {}
        if os.path.exists(p): sheet.paste(Image.open(p).convert("RGB").resize((tw, th), Image.LANCZOS), (c * tw, 0))
        dr.text((c * tw + 6, th + 4), f"{name}  luma {L.get('luma', '?')}  sat {L.get('sat', '?')}", fill=(235, 235, 235), font=f12); dr.text((c * tw + 6, th + 20), f"rms {L.get('rms', '?')}  exposure x{L.get('expo', '?')}", fill=(160, 160, 160), font=f10)
    if crop:
        sheet.paste(crop, (0, th + strip)); cc = sat["crew"]; dr.text((6, th + strip + crop.height + 4), f"D5 crew crop   crew saturation {cc}  vs  ship {sat['ship']}  (ship grade {sat['grade']})", fill=(235, 235, 235), font=f12)
    sheet.save(a.out); say(f"sheet {sheet.size}")
    # candidates 3 x 3
    cj = next((v for k, v in J.items() if k.startswith("cands")), None); C = {c["k"]: c for c in (cj or {}).get("candidates", []) if c["kind"] == "DECK3"}; pick = d5 and d5.get("picked")
    cw_, ch_, cs = 270, 480, 42; cs_img = Image.new("RGB", (cw_ * 3, (ch_ + cs) * 3), (17, 17, 17)); cd = ImageDraw.Draw(cs_img)
    for k in range(1, 10):
        r, c = divmod(k - 1, 3); p = os.path.join(a.cands, f"DECK3_{k}.png"); x, y = c * cw_, r * (ch_ + cs)
        if os.path.exists(p): cs_img.paste(Image.open(p).convert("RGB").resize((cw_, ch_), Image.LANCZOS), (x, y))
        G = C.get(k) or {}; d3 = G.get("deck3") or {}
        cd.text((x + 5, y + ch_ + 3), f"{k}  {'PASS' if G.get('pass') else 'fail'}{'  PICKED' if k == pick else ''}  clr {G.get('clear')}  fill {G.get('shipShare')}", fill=(120, 230, 120) if k == pick else (225, 225, 225), font=f10)
        cd.text((x + 5, y + ch_ + 17), f"crew {d3.get('vis')} clear {d3.get('clear')} faces hid {d3.get('faceBlocked')} centre {d3.get('centreBlocked')}", fill=(170, 170, 170), font=f10)
        if k == pick: cd.rectangle([x, y, x + cw_ - 1, y + ch_ + cs - 1], outline=(60, 220, 90), width=4)
    cs_img.save(a.cout); say(f"candidates sheet {cs_img.size}"); rep["candidates"] = [{"k": k, "pass": C[k].get("pass"), "note": C[k].get("note"), "deck3": C[k].get("deck3"), "shipShare": C[k].get("shipShare"), "clear": C[k].get("clear")} for k in sorted(C)]
    if a.mp4 and n_life >= 240:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "60", "-i", os.path.join(a.life, "L%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", a.mp4], check=True); say("mp4 written")
    for gname, v in rep["gates"].items():
        say(f"gate {gname}: {v}")
        if not v.startswith("PASS"): fail.append(gname)
    rep["fail"] = fail; os.makedirs(os.path.dirname(a.report), exist_ok=True); json.dump(rep, open(a.report, "w"), indent=1)
    if a.txt: open(a.txt, "w").write("\n".join(lines) + "\n")
    sys.exit(1 if fail else 0)


main()
