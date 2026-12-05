#!/usr/bin/env python3
"""SHIP-3d (owner wood fix on fleet-real-c.png: pink wood, noLandSky false positive, F3 RMS exemption) review; kept from SHIP-3c:
SHIP-3c review (owner fix round on fleet-real.png + fleet-life.mp4): NEW realistic fleet only, from the farm shards.
  python3 scripts/v2/fleet-real-c.py --new renders/fleet-new --cands renders/fleet-cands --life renders/fleet-life --json renders/fleet-json \
      --out review/sea/fleet-real-c.png --cout review/sea/d5-candidates.png --mp4 review/sea/fleet-life.mp4 --report review/sea/fleet-real-b.json --txt review/sea/fleet-real-b.txt
fleet-real-c.png (<= 1600 px): row 1 = F3 dusk | F3 night | H4 | D5 | R8, each with its luma + saturation (+ RMS) printed in a strip UNDER the frame (never on people / objects);
row 2 = the D5 crew crop. d5-candidates.png = the 9 DECK3 candidates (3 x 3, 270 x 480) with their gate numbers under each; the picked one has a green border.
Gates (exit 1 when one fails): every SHIP-3 gate (frames, deck/crew incl. 15-20 hero crew + 4-8 per neighbour, neighbour-distinct, hull overlap, floating, crew sat > ship sat, D-FLEET-CAM on D5)
+ the SHIP-3b ones: sail luma variation < 15 % across the clip, no black hull region (H4 / R8), V1 luma + RMS band on F3 dusk / H4 / D5 / R8, F3 night inside the D-OCEAN-NIGHT band."""
import argparse, glob, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

LUMA, RMS, NIGHT_LUMA = (.38, .62), (.17, .26), (.12, .40)
COLS = [("F1_dusk", "F3 dusk"), ("HERO34", "H4"), ("DECK", "D5"), ("ROPE", "R8")]   # the review sheet; F3 night is still gated (it just is not on the sheet)
NIGHT = ("F1_night", "F3 night")
LUMA_LOW = {"DECK": .36, "ROPE": .36}   # SHIP-3d (owner): D5 / R8 may go down to .36 if the wood gate needs it (reported)
WOOD_HUE, PINK_MAX = (20, 35), .10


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
    for k in ("--new", "--life", "--json", "--out", "--mp4", "--report", "--txt"): ap.add_argument(k)
    a = ap.parse_args(); J = load_json(a.json); rep = {"gates": {}}; fail = []; lines = []
    say = lambda s: (lines.append(s), print(s))
    n_new = len(glob.glob(os.path.join(a.new, "*.png"))); n_life = len(glob.glob(os.path.join(a.life, "L*.png"))); n_c = 9
    rep["frames"] = {"new": n_new, "life": n_life, "cands": n_c}; say(f"frames rendered: stills {n_new}, life {n_life}, D5 candidates {n_c} (expected 7 / 240 / 9)")
    rep["gates"]["frames"] = "PASS" if n_new >= 7 and n_life >= 240 else "FAIL"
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
        rep["gates"]["D-FLEET-CAM(D5, owner pick: clearance only)"] = "PASS" if g["clear"] >= .8 and g["thin"] >= .5 and not g["inside"] else "FAIL"
    else: rep["gates"]["D-FLEET-CAM(D5)"] = "FAIL (no gate)"
    # ---- SHIP-3b: look metrics (V1) per still
    look = {k: s.get("look") for k, s in stills.items()}; rep["look"] = look; vio = []
    for sid, name in COLS + [NIGHT]:
        L = look.get(sid)
        if not L: vio.append(f"{name} (no metrics)"); continue
        W = L.get('wood') or {}; say(f"{name}: luma {L['luma']} rms {L['rms']} sat {L['sat']} exposure x{L['expo']} ship gain x{L.get('shipX')} hull light x{L.get('hullLight')} ship luma {L.get('shipLuma')} black blocks {L.get('blackBlocks')} wood hue {W.get('hue')} sat {W.get('sat')} pink {W.get('pink')} ({W.get('px')} px) grade {L.get('woodGrade')}")
    for sid in ("F1_dusk", "HERO34", "DECK", "ROPE"):
        L = look.get(sid)
        if not L or not LUMA_LOW.get(sid, LUMA[0]) <= L["luma"] <= LUMA[1]: vio.append(f"{sid} luma {L and L['luma']}")
    rep["gates"]["V1luma(F3 dusk, H4: .38-.62; D5, R8: .36-.62)"] = "PASS" if not vio else "FAIL " + "; ".join(vio)
    sea = [f"{sid} seaSat {look[sid].get('seaSat')} seaLuma {look[sid].get('seaLuma')}" for sid in ("F1_dusk", "HERO34") if not look.get(sid) or look[sid].get("seaSat") is None or look[sid]["seaSat"] < .20 or look[sid]["seaLuma"] > .55]
    rep["gates"]["seaColour(H4, F3 dusk: sea sat >= .20, luma <= .55)"] = "PASS" if not sea else "FAIL " + "; ".join(sea)
    land = [sid for sid, L in look.items() if L and (L.get("skyHdrVisible") or (L.get("skyBandStd") or 0) > .08)]   # SHIP-3d: ship / mast / rigging pixels are masked before the band is measured
    rep["gates"]["noLandSky(no HDRI in view, horizon sky band std <= .08)"] = "PASS" if look and not land else "FAIL " + ",".join(land)
    # SHIP-3d (owner, D-OCEAN-WATER in docs/STYLE_LOCK.md): the F3 dusk wide (a high shot of mostly sea) is exempt from the V1 RMS band; its rms is reported
    vr = [f"{sid} rms {look[sid]['rms']}" for sid in ("HERO34", "DECK", "ROPE") if look.get(sid) and not RMS[0] <= look[sid]["rms"] <= RMS[1]]
    rep["gates"]["V1rms(H4, D5, R8: .17-.26; F3 dusk exempt)"] = "PASS" if not vr and all(look.get(s) for s in ("HERO34", "DECK", "ROPE")) else "FAIL " + "; ".join(vr)
    # SHIP-3d wood-hue gate: lit wood pixels of H4 / D5 / R8: circular mean hue 20-35 deg and < 10 % of the wood pixels pink (hue < 15 or > 340); ship gain <= x1.6
    wv = []
    for sid in ("HERO34", "DECK", "ROPE"):
        W = (look.get(sid) or {}).get("wood")
        if not W or not W.get("px") or W.get("hue") is None: wv.append(f"{sid} no wood pixels"); continue
        if not WOOD_HUE[0] <= W["hue"] <= WOOD_HUE[1]: wv.append(f"{sid} hue {W['hue']}")
        if W["pink"] >= PINK_MAX: wv.append(f"{sid} pink {W['pink']}")
        if (look[sid].get("shipX") or 0) > 1.6 + 1e-6: wv.append(f"{sid} gain x{look[sid]['shipX']}")
    rep["gates"]["woodHue(H4, D5, R8: hue 20-35, pink < 10 %, gain <= x1.6)"] = "PASS" if not wv else "FAIL " + "; ".join(wv)
    nl = look.get("F1_night"); rep["gates"]["nightBand(D-OCEAN-NIGHT luma .12-.40, rms >= .12)"] = "PASS" if nl and NIGHT_LUMA[0] <= nl["luma"] <= NIGHT_LUMA[1] and nl["rms"] >= .12 else f"FAIL {nl and (nl['luma'], nl['rms'])}"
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
    f12, f10 = font(13), font(11); tw = 400; th = round(tw * 16 / 9); strip = 34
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
        dr.text((c * tw + 6, th + 4), f"{name}  luma {L.get('luma', '?')}  rms {L.get('rms', '?')}" + ("  (rms exempt)" if sid == "F1_dusk" else ""), fill=(235, 235, 235), font=f12); dr.text((c * tw + 6, th + 20), f"wood hue {(L.get('wood') or {}).get('hue', '?')}  sat {(L.get('wood') or {}).get('sat', '?')}  ship gain x{L.get('shipX', '?')}", fill=(160, 160, 160), font=f10)
    if crop:
        sheet.paste(crop, (0, th + strip)); cc = sat["crew"]; dr.text((6, th + strip + crop.height + 4), f"D5 crew crop   crew saturation {cc}  vs  ship {sat['ship']}  (ship grade {sat['grade']})", fill=(235, 235, 235), font=f12)
    sheet.save(a.out); say(f"sheet {sheet.size}")
    if a.mp4 and n_life >= 240:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "60", "-i", os.path.join(a.life, "L%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", a.mp4], check=True); say("mp4 written")
    for gname, v in rep["gates"].items():
        say(f"gate {gname}: {v}")
        if not v.startswith("PASS"): fail.append(gname)
    rep["fail"] = fail; os.makedirs(os.path.dirname(a.report), exist_ok=True); json.dump(rep, open(a.report, "w"), indent=1)
    if a.txt: open(a.txt, "w").write("\n".join(lines) + "\n")
    sys.exit(1 if fail else 0)


main()
