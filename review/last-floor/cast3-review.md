# CAST 3 review (farm run 49449602098, sheet review/last-floor/cast-sheet-3.png, judged by eye tile by tile)
GATES: 14 of 15 looks PASS; 1 FAIL = DAD b `visible`: hair 376548738 (BrownCharmerHair) drew 264 px = 0.49 % of the head region under the Stetson (threshold 1 %, stricter than the literal "> 0"). Chain stopped there.
Hook R1a / R2b / R3b match 0 PASS. no_scripts_imported PASS (112 files). distinct PASS (min top dE 10.2, CREST a vs DAD c). Hero visibility PASS (hair 3.8 %, beanie 16.9 %). ROOTS options + scarf strip PASS.
DEFECT THE GATES MISSED (fixed in code after the run, NOT re-rendered): in the first pair tile Mom a/b/c, Dad a/b and the 13-yo a/b/c are BALD and Dad's hats are missing; the face CU, the
ROOTS re-render and the gate (all taken later) show them. Cause: Roblox hair / hat maps load async (robloxTexture → TextureLoader) and their materials use alphaTest .5: until a first-time
map arrives the whole item is discarded. CAST 2's "invisible" Crest b hair 7193386173 was most likely this race. Fix: engine/fixtures/lastfloor/cast.js show() waits for every map (a map that
never loads = hard FAIL naming its source); the visibility gate now runs BEFORE the shots and also requires the maps loaded. Needs one re-run (`lfcast3`).
## Wardrobe kit
- 8 tops + 3 bottoms read as clothes on the R6 body: collars, plackets + buttons, pockets, bib + straps, apron ties, ribbed hems, pleats, shoes. No text, logos or prints anywhere. Calm palette.
- Under the look-dev light the colours go pale (AgX); long ivory sleeves (Crest's shirt) read close to the hero's cream arms (the vest + hat still separate him).
## Scarf
- Slim roll now hugs the neck (no neck pillow in the face CU); RAIN reads clearly blue next to MIST grey on the strip. GOLD stands out on every Crest / Gold kid outfit.
## Looks (PICK marked)
- CREST a (sage waistcoat + charcoal) PICK: the gold scarf pops on sage, smart + rich with the top hat, stays out of the blue family. b (slate blue): gold pops most, but a blue top beside the hero breaks the STYLE_LOCK blue rule in his frame. c (dove grey): reads drab / MIST-grey. All: blond fringe covers the brows a little in the CU (face gate passes).
- MOM a (sea-glass cardigan over oat, brown skirt, long dark-brown hair) PICK: warm, practical, ROOTS scarf contrasts. b (teal dress): reads like a uniform head to toe, hair reads boyish. c (apron + black bun): apron reads like overalls (too close to Dad a). Defect for all: the beanie hero's own hair is SILVER, so no dark hair "matches his family"; Mark decides the family hair tone.
- DAD a (khaki overalls + straw hat) PICK, with a defect: reads instantly as the turnip seller, but the straw hat has a strong RED band (competes with the hero's red; red share .0056 passes the number) and Pal Hair reads auburn. b: the Stetson renders RAINBOW (not calm) and hides the hair (gate FAIL): reject. c (moss shirt, bald): clean and friendly but no apron / overalls.
- GOLD KID a (rose dress + brown braids) PICK: clearly a girl, pink family far from Crest, gold pops. b: "Black Wavy Pigtails" render lilac-grey (dyed look, not calm). c (mauve cardigan + black side ponytail): fine, less distinct.
- NEW 13 a (apricot tunic + brown high pigtails) PICK, with a defect: hopeful, young, ROOTS contrasts; but apricot sits in the skin family: on her brown skin the torso can read as bare at a glance (b, a tee with short sleeves, reads worst). b: two-tone white / dark bob (dyed, not calm): reject. c: dirty-blonde long hair OK.
