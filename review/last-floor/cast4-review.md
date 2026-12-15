# CAST 4 review (farm run 49515679162, sheet review/last-floor/cast-sheet-4.png, judged by eye tile by tile)
RESULT: NOT LOCKED. One gate FAILED (Dad a), and the sheet shows the reason: the wrong hat.
Collect note: the farm's commit step hit a bash syntax error my workflow edit introduced (`fi if`, fixed in the next commit). The farm's own join had already run and logged the same numbers.
The sheet was then built in-session from THIS run's own artifacts (lfcast-cast, lfcast-hook, lfcastprep-out) with the same scripts. Nothing was re-rendered.

GATES: CREST a, MOM a, GOLD KID a, NEW 13 a PASS. DAD a FAIL: face (brow 1/1 hidden) + visible (Pal Hair s7732869964_1 0.29 % < 1 %); its ROOTS-scarf version FAILs the same way.
CAST 4 gates PASS: Dad hat red share 0 (mean #96A087); Mom hair 16358815092 mean #C0C0BF, L .753, S .013 (hero hair #949392, dE 13); NEW13 moss vs Crest sage dE 12.5, vs her skin 27.2.
Hook R1a / R2b / R3b match 0 PASS. distinct (look a) PASS, min top dE 10.7 (Crest a vs Mom a). no_scripts_imported PASS (112). Hero visibility PASS. Texture wait: no "texture never loaded" fail; every listed item mapsLoaded true.

## By eye
- TEXTURE RACE FIXED: every pair tile shows its hair / hats (CAST 3's bald pair tiles are gone). No bald heads.
- CREST a: top hat + blond hair + GOLD scarf in pair, face CU and 3/4. Clean.
- MOM a: the new hair is a light silver-grey ponytail. It reads clearly as the hero's family next to his grey hair, but it is near-white (L .75), so she may read older than "mum". The sea-glass cardigan and ROOTS scarf are fine. Clean.
- DAD a: DEFECT. 84675967666946 is NOT a straw hat. It is a white cat head sitting in a green watermelon bowl, and it covers the whole face (face CU, 3/4 and the ROOTS version all show it). No red, but it is wrong, and it hides his face and hair.
  Cause: I picked it from the CAST 1 catalog cache by its keyword ("straw hat") and its thumbnail mean colour, without seeing the item (Roblox is blocked in-session). The name is a generic "MeshPartAccessory".
- GOLD KID a: rose dress, brown braids, GOLD scarf. Clean.
- NEW 13 a: the moss tunic reads clearly as clothing (no bare-skin read) and stays apart from Crest's sage. Clean.
## Next (owner)
Dad a needs a real red-free straw / farmer hat. Pick from images, not keywords: a small pinned candidate strip (2–4 ids, face CU each) on the farm, then the owner picks, then one lfcast4 re-run.
