"""scripts/v2/giantread.py (Sunset Giant look-dev 3): every metric M1..M7 on 2 synthetic images — one that passes, one that fails.
  python3 -m unittest tests/v2/test_giantread.py"""
import os, sys, unittest
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'scripts', 'v2'))
import giantread as G

W, H = 120, 200
BOX = [40, 40, 80, 80]


def silhouette(peaks_x, peaks_h, base=38):
    """giant mask: a block from y=base down to 150, topped by triangular peaks (x, height in px)"""
    m = np.zeros((H, W), bool)
    m[base:150, 10:110] = True
    for x, h in zip(peaks_x, peaks_h):
        for dx in range(-8, 9):
            top = base - int(h * (1 - abs(dx) / 8.5))
            if 10 <= x + dx < 110: m[top:base, x + dx] = True
    return m


def scene(good):
    """L, giant, eyes, sky: a mid-grey giant on a sky, a face box with 3 clear planes (good) or a flat face (bad)"""
    L = np.full((H, W), .45)
    giant = silhouette([20, 33, 47, 60, 74, 88, 101], [10, 16, 14, 20, 12, 30, 8]) if good else silhouette([30, 90], [30, 30])
    sky = ~giant
    sky[140:, :] = False
    L[giant] = .3 if good else .55
    L[sky] = .6 if good else .6
    x0, y0, x1, y1 = BOX
    giant[y0:y1, x0:x1] = True; sky[y0:y1, x0:x1] = False
    if good:
        L[y0:y0 + 13, x0:x1] = .85; L[y0 + 13:y0 + 26, x0:x1] = .35; L[y0 + 26:y1, x0:x1] = .05
    else:
        L[y0:y1, x0:x1] = .5 + .01 * np.random.default_rng(1).standard_normal((y1 - y0, x1 - x0))
    eyes = np.zeros((H, W), bool); eyes[50:52, 48:51] = True; eyes[50:52, 69:72] = True
    L[eyes] = 1.0 if good else .4
    L[140:, :] = .25 if good else .95   # plaza (bottom 30 %)
    return L, giant, eyes, sky


class GiantRead(unittest.TestCase):
    def setUp(self):
        self.g = G.evaluate(*scene(True), BOX, birds=[14, 20], plaza=.3)
        self.b = G.evaluate(*scene(False), BOX, birds=[6, 20], plaza=.3)
    def test_m1(self): self.assertTrue(self.g['M1']['pass']); self.assertFalse(self.b['M1']['pass'])
    def test_m2(self): self.assertTrue(self.g['M2']['pass']); self.assertFalse(self.b['M2']['pass'])
    def test_m3(self): self.assertTrue(self.g['M3']['pass']); self.assertFalse(self.b['M3']['pass'])
    def test_m4(self): self.assertTrue(self.g['M4']['pass']); self.assertFalse(self.b['M4']['pass'])
    def test_m5(self):
        self.assertTrue(self.g['M5']['pass'], self.g['M5']); self.assertFalse(self.b['M5']['pass'])
        self.assertTrue(self.b['M5']['catEars'])   # two equal peaks mirrored about the face-box centre (x 60)
    def test_m6(self): self.assertTrue(self.g['M6']['pass'], self.g['M6']); self.assertFalse(self.b['M6']['pass'])
    def test_m7(self):
        self.assertTrue(self.g['M7']['pass']); self.assertFalse(self.b['M7']['pass'])
        self.assertTrue(G.m7_birds(None)['pass'])   # birds removed
    def test_peaks_prominence(self):
        top, any_ = G.top_contour(silhouette([60], [20]))
        self.assertEqual(len(G.peaks(top, any_)), 1)


if __name__ == '__main__':
    unittest.main()
