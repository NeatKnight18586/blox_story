#!/usr/bin/env python3
"""SHIP-3e LOOK5 RE-BASE review (owner: pink / milky wood from per-shot hacks -> re-base on the locked look + one HDRI + one sun). NEW realistic fleet only, from the farm shards.
  python3 scripts/v2/fleet-real-e.py --new renders/fleet-new --life renders/fleet-life --json renders/fleet-json \
      --out review/sea/fleet-real-e.png --mp4 review/sea/fleet-life.mp4 --report review/sea/fleet-real-e.json --txt review/sea/fleet-real-e.txt
fleet-real-e.png (<= 1600 px): row 1 = REFERENCE GATE: our ship_pinnace alone (3/4, same HDRI + sun + look5) | Poly Haven's own preview of it, each with the mean hue / sat / luma of the hull wood under it
(ours by the wood-material mask AND by the same colour filter as the preview, so the pair is like for like); row 2 = F3 dusk | F3 night | H4 | D5 | R8 with luma / rms (never printed on people / objects).
Gates (exit 1 when one fails): frames, deck / crew, neighbour-distinct, overlap, floating, crew sat > ship sat (D5), D-FLEET-CAM(D5), V1 luma (F3 dusk, H4, D5, R8), F3 night band, sea colour, no-land, no black hulls,
sail luma, ONE exposure (every shot the same), HDRI + sun present. Reported only: RMS (F3 exempt), wood hue / sat / luma, the reference pair (judged by eye)."""
import argparse, glob, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

LUMA, RMS, NIGHT_LUMA = (.38, .62), (.17, .26), (.12, .40)
COLS = [("F1_dusk", "F3 dusk"), ("HERO34", "H4"), ("DECK", "D5"), ("ROPE", "R8")]
NIGHT = ("F1_night", "F3 night")
LUMA_LOW = {}   # SHIP-3e: no per-shot allowance; every dusk shot is in the one V1 luma band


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
    n_new = len(glob.glob(os.path.join(a.new, "*.png"))); n_life = len(glob.glob(os.path.join(a.life, "L*.png"))); n_c = 0
    rep["frames"] = {"new": n_new, "life": n_life, "cands": n_c}; say(f"frames rendered: stills {n_new}, life {n_life}, D5 candidates {n_c} (expected 8 / 240)")
    rep["gates"]["frames"] = "PASS" if n_new >= 8 and n_life >= 240 and os.path.exists(os.path.join(a.new, "REF.png")) else "FAIL"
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
        W = L.get('wood') or {}; say(f"{name}: luma {L['luma']} rms {L['rms']} sat {L['sat']} exposure x{L['expo']} ship luma {L.get('shipLuma')} black blocks {L.get('blackBlocks')} wood hue {W.get('hue')} sat {W.get('sat')} pink {W.get('pink')} ({W.get('px')} px) grade {L.get('woodGrade')}")
    for sid in ("F1_dusk", "HERO34", "DECK", "ROPE"):
        L = look.get(sid)
        if not L or not LUMA_LOW.get(sid, LUMA[0]) <= L["luma"] <= LUMA[1]: vio.append(f"{sid} luma {L and L['luma']}")
    rep["gates"]["V1luma(F3 dusk, H4, D5, R8: .38-.62)"] = "PASS" if not vio else "FAIL " + "; ".join(vio)
    sea = [f"{sid} seaSat {look[sid].get('seaSat')} seaLuma {look[sid].get('seaLuma')}" for sid in ("F1_dusk", "HERO34") if not look.get(sid) or look[sid].get("seaSat") is None or look[sid]["seaSat"] < .20 or look[sid]["seaLuma"] > .55]
    rep["gates"]["seaColour(H4, F3 dusk: sea sat >= .20, luma <= .55)"] = "PASS" if not sea else "FAIL " + "; ".join(sea)
    land = [sid for sid, L in look.items() if L and (L.get("skyHdrVisible") or (L.get("skyBandStd") or 0) > .08)]   # SHIP-3d: ship / mast / rigging pixels are masked before the band is measured
    rep["gates"]["noLandSky(no HDRI in view, horizon sky band std <= .08)"] = "PASS" if look and not land else "FAIL " + ",".join(land)
    # SHIP-3e: RMS is REPORTED only (the F3 dusk wide is exempt anyway: D-OCEAN-WATER); the wood hue / sat / luma are reported, never gated or graded
    rep["rms"] = {sid: look[sid]["rms"] for sid in ("F1_dusk", "HERO34", "DECK", "ROPE") if look.get(sid)}; say("V1 rms (reported only, band .17-.26, F3 exempt): " + json.dumps(rep["rms"]))
    rep["wood"] = {sid: (look.get(sid) or {}).get("wood") for sid in ("HERO34", "DECK", "ROPE", "REF")}; say("hull wood (mask): " + json.dumps(rep["wood"]))
    ex = {round(L["expo"], 4) for L in look.values() if L}; rep["gates"]["oneExposure(every shot the same, no per-shot values)"] = "PASS" if len(ex) == 1 else f"FAIL {sorted(ex)}"
    env = next((L.get("env") for L in look.values() if L and L.get("env")), None); rep["env"] = env; say("HDRI: " + json.dumps(env))
    rep["gates"]["hdriAndSun(one HDRI as scene.environment, sun from its direction)"] = "PASS" if env and env.get("id") else "FAIL (no HDRI in the cache: the fleet is lit by the sun alone)"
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
    # ---- REFERENCE GATE: ours (ship_pinnace alone) vs Poly Haven's own preview: mean hue / sat / luma of the hull wood, both by the SAME colour filter (the preview has no mask)
    import colorsys, math
    def wood_filter(img):
        im = img.convert("RGBA"); px = im.load(); n = sx = sy = sat = lum = 0
        for y in range(0, im.height, 2):
            for x in range(0, im.width, 2):
                r, g, b, al = px[x, y]
                if al < 200: continue
                h, sv, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                if not (6 / 360 <= h <= 55 / 360 and sv >= .15 and v >= .12): continue
                n += 1; sx += math.cos(h * 2 * math.pi); sy += math.sin(h * 2 * math.pi); sat += sv; lum += .299 * r / 255 + .587 * g / 255 + .114 * b / 255
        return {"hue": round((math.atan2(sy, sx) * 180 / math.pi + 360) % 360, 1), "sat": round(sat / n, 3), "luma": round(lum / n, 3), "px": n} if n else {"hue": None, "sat": None, "luma": None, "px": 0}
    ours_p, ph_p = os.path.join(a.new, "REF.png"), os.path.join(a.new, "REF_polyhaven.png")
    ours_im = Image.open(ours_p).convert("RGB") if os.path.exists(ours_p) else None; ph_im = Image.open(ph_p) if os.path.exists(ph_p) else None
    rep["reference"] = {"oursMask": (look.get("REF") or {}).get("wood"), "oursFilter": wood_filter(ours_im) if ours_im else None, "polyhavenFilter": wood_filter(ph_im) if ph_im else None, "polyhavenThumb": bool(ph_im)}
    say("REFERENCE GATE (judged by eye): " + json.dumps(rep["reference"]))
    if not ph_im: say("NOTE: no Poly Haven preview could be fetched on the farm; the pair shows ours only")
    # ---- sheet (<= 1600 px): row 1 = the reference pair (800 x 800 each), row 2 = F3 dusk | F3 night | H4 | D5 | R8 (320 x 569)
    f12, f10 = font(13), font(11); PW = 800; tw = 320; th = round(tw * 16 / 9); strip = 34; cols = [COLS[0], NIGHT, COLS[1], COLS[2], COLS[3]]
    sheet = Image.new("RGB", (PW * 2, PW + strip + th + strip), (17, 17, 17)); dr = ImageDraw.Draw(sheet)
    def fit(img, box):   # centre crop to the box aspect, then resize
        w, h = img.size; bw, bh = box; k = max(bw / w, bh / h); im2 = img.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS); l, t = (im2.width - bw) // 2, (im2.height - bh) // 2; return im2.crop((l, t, l + bw, t + bh))
    if ours_im:
        w, h = ours_im.size; side = min(w, round(h * .55)); sheet.paste(ours_im.crop(((w - side) // 2, int(h * .5 - side / 2), (w + side) // 2, int(h * .5 + side / 2))).resize((PW, PW), Image.LANCZOS), (0, 0))
    if ph_im:
        bg = Image.new("RGB", ph_im.size, (60, 60, 64)); bg.paste(ph_im.convert("RGBA"), mask=ph_im.convert("RGBA").split()[3]); sheet.paste(fit(bg, (PW, PW)), (PW, 0))
    wm, wf, wp = (look.get("REF") or {}).get("wood") or {}, rep["reference"]["oursFilter"] or {}, rep["reference"]["polyhavenFilter"] or {}
    dr.text((6, PW + 4), f"OURS  ship_pinnace alone, same HDRI + sun + look5   hull wood (mask) hue {wm.get('hue')} sat {wm.get('sat')} luma {wm.get('luma')}", fill=(235, 235, 235), font=f12)
    dr.text((6, PW + 20), f"colour filter (same as right): hue {wf.get('hue')} sat {wf.get('sat')} luma {wf.get('luma')}", fill=(200, 200, 200), font=f12)
    dr.text((PW + 6, PW + 4), "POLY HAVEN preview of ship_pinnace (CC0)" + ("" if ph_im else "  - NOT FETCHED"), fill=(235, 235, 235), font=f12)
    dr.text((PW + 6, PW + 20), f"colour filter: hue {wp.get('hue')} sat {wp.get('sat')} luma {wp.get('luma')}", fill=(200, 200, 200), font=f12)
    y0 = PW + strip
    for c, (sid, name) in enumerate(cols):
        p = os.path.join(a.new, sid + ".png"); L = look.get(sid) or {}
        if os.path.exists(p): sheet.paste(Image.open(p).convert("RGB").resize((tw, th), Image.LANCZOS), (c * tw, y0))
        W = L.get("wood") or {}
        dr.text((c * tw + 4, y0 + th + 3), f"{name} luma {L.get('luma', '?')} rms {L.get('rms', '?')}" + (" (exempt)" if sid == "F1_dusk" else ""), fill=(235, 235, 235), font=f10)
        dr.text((c * tw + 4, y0 + th + 18), f"wood hue {W.get('hue', '-')} sat {W.get('sat', '-')}", fill=(200, 200, 200), font=f10)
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
