#!/usr/bin/env python3
"""SEA-1d OCEAN CORE: a Tessendorf FFT ocean baked in numpy -> a seamless LOOPING set of normal + foam maps (shading only; parts/ocean.js `fft`).

Method: J. Tessendorf, "Simulating Ocean Water" (SIGGRAPH 2001 course notes, sections 3.3-3.5): Phillips spectrum with a small-wave cutoff,
h~(k, t) = h0(k) e^{i w t} + conj(h0(-k)) e^{-i w t}, slopes = IFFT(i k h~), choppy displacement D = IFFT(-i k/|k| h~) and its Jacobian
J = (1 + l dDx/dx)(1 + l dDz/dz) - (l dDx/dz)^2 (J < 1 = the surface folds = whitecap foam). The structure follows the permissive (MIT) reference
port github.com/jbouny/fft-ocean (three.js), the same method Sea of Thieves cites for its ocean detail. Written here from the paper; no code copied.
Tiling by construction (integer wave vectors on the N x N grid); LOOPING in time by quantising every dispersion frequency to a multiple of 2 pi / period
(Tessendorf 3.4.1), so frame `frames` = frame 0 exactly.

The tile is baked in the WIND frame (u = downwind, v = cross-wind): the shader rotates world -> wind with the sea preset's first wave direction.
Output (renders/cache/ocean/, never tracked; the farm and every local run rebuild it from the seed in ~2 s):
  fft-<seed>.bin   frames x N x N x RGBA uint8: r g = slopes dh/du dh/dv (/ slopeK, 0.5 = flat), b = foam 0..1 (from J), a = height (/ hK, 0.5 = level)
  fft-<seed>.json  {n, frames, size, period, wind, slopeK, hK, slopeVar, seed, method}
Usage: python3 scripts/v2/ocean-bake.py [--seed 7] [--n 256] [--frames 64] [--size 64] [--period 12] [--wind 9] [--out renders/cache/ocean]
"""
import argparse
import json
import os
import time

import numpy as np

G = 35.0   # studs/s^2, parts/ocean.js G


def bake(seed=7, n=256, frames=64, size=64.0, period=12.0, wind=9.0, cut=2.0, chop=1.0, slope=0.13):
    rng = np.random.default_rng(seed)
    m = np.fft.fftfreq(n, 1.0 / n)                         # integer wave numbers -> exact tiling
    kx, kz = np.meshgrid(2 * np.pi * m / size, 2 * np.pi * m / size)   # kx along u (downwind), kz along v
    k = np.hypot(kx, kz)
    k[0, 0] = 1e-9
    Lw = wind * wind / G                                   # the largest wave the wind raises
    cosw = kx / k
    ph = np.exp(-1.0 / (k * Lw) ** 2) / k ** 4 * cosw ** 2 * np.exp(-(k * cut) ** 2)
    ph[cosw < 0] *= 0.07                                   # waves running against the wind: damped (Tessendorf 3.3, eq. 25 note)
    ph[0, 0] = 0
    xi = (rng.standard_normal((n, n)) + 1j * rng.standard_normal((n, n))) / np.sqrt(2)
    h0 = xi * np.sqrt(ph / 2)
    h0 *= slope / np.sqrt((np.abs(h0) ** 2 * k ** 2).sum() * 2 / n ** 4)   # Phillips A: set by the RMS slope (Parseval), not a magic constant
    h0m = np.conj(np.roll(np.flip(h0), 1, axis=(0, 1)))   # conj(h0(-k))
    w0 = 2 * np.pi / period
    w = np.floor(np.sqrt(G * k) / w0) * w0                 # looping dispersion (quantised)
    ikx, ikz = 1j * kx, 1j * kz
    out = np.zeros((frames, n, n, 4), np.float32)
    J_all = []
    for f in range(frames):
        t = f / frames * period
        e = np.exp(1j * w * t)
        hk = h0 * e + h0m * np.conj(e)
        hgt = np.fft.ifft2(hk).real
        su, sv = np.fft.ifft2(ikx * hk).real, np.fft.ifft2(ikz * hk).real
        dxx = np.fft.ifft2(-kx * kx / k * hk).real         # d/du of Du = IFFT(-i kx/k h) -> -kx^2/k h
        dzz = np.fft.ifft2(-kz * kz / k * hk).real
        dxz = np.fft.ifft2(-kx * kz / k * hk).real
        J = (1 + chop * dxx) * (1 + chop * dzz) - (chop * dxz) ** 2
        out[f, ..., 0], out[f, ..., 1], out[f, ..., 3] = su, sv, hgt
        J_all.append(J)
    J_all = np.array(J_all)
    sk = float(np.percentile(np.abs(out[..., :2]), 99.9)) or 1.0
    hk_ = float(np.abs(out[..., 3]).max()) or 1.0
    jlo = float(np.percentile(J_all, 0.5))                 # the strongest 0.5 % of folding -> foam 1
    foam = np.clip((1.0 - J_all) / max(1.0 - jlo, 1e-6), 0, 1)
    out[..., 2] = foam
    var = float((out[..., 0] ** 2 + out[..., 1] ** 2).mean())
    px = np.empty((frames, n, n, 4), np.uint8)
    px[..., 0] = np.clip(np.round((out[..., 0] / sk * .5 + .5) * 255), 0, 255)
    px[..., 1] = np.clip(np.round((out[..., 1] / sk * .5 + .5) * 255), 0, 255)
    px[..., 2] = np.clip(np.round(out[..., 2] * 255), 0, 255)
    px[..., 3] = np.clip(np.round((out[..., 3] / hk_ * .5 + .5) * 255), 0, 255)
    meta = {"n": n, "frames": frames, "size": size, "period": period, "wind": wind, "cut": cut, "rmsSlope": slope, "chop": chop, "seed": seed, "slopeK": sk, "hK": hk_,
            "slopeVar": var, "foamShare": float((foam > .5).mean()),
            "method": "Tessendorf 2001 FFT ocean (Phillips, looping dispersion, Jacobian foam); structure after github.com/jbouny/fft-ocean (MIT)"}
    return px, meta


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--n", type=int, default=256)
    ap.add_argument("--frames", type=int, default=64)
    ap.add_argument("--size", type=float, default=64.0)
    ap.add_argument("--period", type=float, default=12.0)
    ap.add_argument("--wind", type=float, default=9.0)
    ap.add_argument("--out", default="renders/cache/ocean")
    a = ap.parse_args()
    t0 = time.time()
    px, meta = bake(a.seed, a.n, a.frames, a.size, a.period, a.wind)
    os.makedirs(a.out, exist_ok=True)
    base = os.path.join(a.out, f"fft-{a.seed}")
    px.tofile(base + ".bin")
    json.dump(meta, open(base + ".json", "w"), indent=1)
    print(f"ocean bake {base}.bin {px.shape} slopeK {meta['slopeK']:.3f} foam>.5 {meta['foamShare']*100:.2f} % in {time.time() - t0:.1f} s")


if __name__ == "__main__":
    main()
