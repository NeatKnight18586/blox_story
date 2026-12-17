# CLAY v2e review (THE LAST FLOOR, REEL v2C): run 50043183944, sheets clay-v2e-p1/p2/p4.png, numbers clay-v2e.json
Board v2 = 45 setups / 86 cuts (episode.json regenerated). Tooling: beat `key: []` now gates no id (it used to fall back to all ids); layout `expectFix` boxes applied to S05a / S05b / S06b (lflayout applyExpectFix, opt-in). Hard gates pass on all 11 frames. I opened all three sheets. GATE: **OFF** (4, 41) -> no reel.
| tag | MATCH (centre / height / visible) |
|---|---|
| 4 / 4b / 4c / 4d | new13 .003 -7 % ; .007 -3 % ; .010 -4 % ; .015 -4 % (all PASS, as v2d) |
| 4e WHEREVER / 4f LIFE | no boxes (key: none) |
| 18 / 18b | giant.head .003 / -0.4 % / .87 ; .009 / +3 % / .87 PASS |
| 41 | hero .019 / +2 % ; crest .036 / -15 % PASS |
| 41b FIRST | crest .049 / -11 % / **visible .53** (< .6) |
| 41c TOOK | hero .044 / +12 % PASS ; crest **centre .056** (> .05) / -6 % |
- 4 OFF (4e, 4f): the low camera up the stalk is filled by the nearest bark coils and three big leaves; the sky shows one mist puff top-right, NOT the five clouds stacked above (rank = height). The stalk's own lower bulge hides everything above it from y 2.2 at 48 studs out. 4f LIFE (20 % punch) = the same, tighter. 4-4d OK.
- 18 OK: no climber; the giant above the cloud, arms round the stalk (hugLow), head on its box; BARN punch OK.
- 41 OFF: 41 two-shot OK (3.4 studs apart). 41b FIRST: with the marks closer, the hero's raised arm + shoulder now cover Crest's face (one eye shows); Crest visible .53. 41c TOOK: the hero's hand reaches Crest's chest, Crest's own reaching arm is hidden behind it: the hands don't read as meeting; Crest centre .056 (over by .006).
golden:check PASS (run 50043183966). Not moved (board fixed in chat). Note: tests/v2/lastfloor-reel.test.js (45 vs 86 cuts) and cand.test.js already failed before this change; npm test PASS.
