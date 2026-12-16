# HANDOFF-Noobified.md — for the "Noobified" chat session (Claude chat, not Claude Code)

> **PROCESS CHANGE 2026-12-16 (owner): read docs/season1/LESSONS.md section 0 BEFORE anything below; it overrides this file where they conflict.** Reel first: script → voice → BRIEF.md → brief2spec → whole low-res reel → ONE fix list → ONE fix round → final. Owner approves twice (reel, final). No new kit, look-dev round or test sheet before the whole reel exists; missing pieces go on the fix list. Soft gates report, only hard gates block. ≤ 45 shots. Grep docs/LIBRARY.md before building anything. CAMERA: docs/CAMERA.md (Gneef camera standard) for every shot.

Written 2026-12-09 by the pirate-episode chat session. Read this whole file first, then docs/season1/LESSONS.md and NEXT.md in this repo (NeatKnight18586/blox_story). Other chat sessions: the pirate episode (branch claude/gallant-ptolemy-j8rs30), Gneef (HANDOFF.md) and RoStoriez (HANDOFF-RoStoriez.md, building "You Win Again"). Do not touch their branches or files, and do not reuse their seeds (Nobody, The Fourth Hand, Blink, You Win Again, Trade You, Wax). Keep this episode on its own branch.

## 1. The goal
- Channel: "In this town/world…" Roblox-style story Shorts for YouTube (US kids–teens, all ages). Owner: Mark (19, CS student, works from an iPad). Mark decides every open choice; Claude in chat ideates, reviews and writes paste-only prompts; Claude Code sessions implement in this repo; renders run free on the GitHub Actions farm.
- NEW goal: a fourth episode inspired by Noobified (@Noobifiedd). vidIQ (2026-11-10): 531K subscribers, 740M total views, 100.8M views in the previous 28 days; Mark's notes (December) say ~616–630K and 837M+, so it is growing fast.
- Take inspiration from his storytelling and visuals; do NOT resemble his plots. Improve on him.

### What Noobified does (Mark's notes; I could not watch the videos myself)
- Story pattern: (1) instant world rule; (2) castes, tiers or factions with clear archetypes (what raised you, how deep you were dug from the ice, which door opens for you); (3) the EXCEPTION protagonist who lacks the standard trait (blank family door, unbreakable ice, never died, fell from the sky); (4) rising pressure: a tyrant from the top tier or a deadline; (5) premise flip: the flaw becomes power, protection or family, usually via a giant creature.
- Hooks: rule + personal exception in the first line ("…and I'm the only kid who hasn't died yet"); micro-escalation (rule, daily life, crisis, escalation, twist) with no slow setup; titles like "Egg World…", "Ice World…".
- Visual storytelling: SCALE and SILHOUETTE carry the power story without exposition (tiny kids next to towering beasts, rising walls of water/ice, a deep-water eye); environmental caste markers (a blank family door next to carved animal doors; glowing eyes in a storm drain); exaggerated Roblox expressions and posture shifts; tight 9:16 framing with bold centre/upper-third captions; calm, matter-of-fact narration so the bizarre lands harder.
- How he captures the whole scene (what we steal): the hierarchy is a PLACE. Tiers become a spatial gradient one wide shot can show (lands 1–100 in a valley, layers of a glacier, districts with their own doors), so a single establishing image explains the rule. Spectacle wides always keep a tiny readable character against the giant thing (our "epic wide with a foreground anchor" rule in NEXT.md).
- His weakness (harsh council): the payoff repeats. In Wild World, Ice World, Death World and Where You're Found the outcast is secretly the child of, or tied to, the biggest creature. Regular viewers now predict it. His best episodes win by a CHOICE: Egg World (the hero asks instead of steals) and Four Monsters (the slow best friend becomes the bridge between factions).

### Owner decisions (interview 2026-12-09)
- Same rules as the other new episodes: family-safe (taken/lost/found, never hurt or dead), ≤ 2:05, the red-bear-beanie hero is the only recurring character, Roblox Creator Store worlds/props/characters, the realistic locked look only for the creature or spectacle.
- A NEW creature for this episode (do not reuse the kraken).
- Story source: Mark's list (playground games, public-domain myths, anime); pick what has the best potential (section 6).

## 2. Where things stand
- Pirate episode: all big assets built and approved; cast lineup in progress (next: CAST-4 + SHOT KIT + HOOK PREVIS). The shot kit (shot menu + group framing + deoccluder) it builds is reusable here.
- Gneef and RoStoriez sessions running separately.
- Noobified episode: nothing built, no branch.

## 3. Files involved
- Process: CLAUDE.md, NEXT.md, docs/season1/LESSONS.md, docs/archive/NEXT-log-2026-12.md, docs/STORY_CRAFT.md, docs/PRODUCTION.md, docs/STUDY_VOLZE.md, docs/STYLE_LOCK.md, docs/LIBRARY.md, HANDOFF.md, HANDOFF-RoStoriez.md.
- Reusable: engine/store6.js (Creator Store importer + genuine R6), parts/seacast.js (cast remix), cast/searope.json (hero data, red bear beanie), roblox-fetch on the farm (secret ROBLOX_API_KEY; Roblox files only in the farm cache), the face pack, the shot kit once merged, parts/kraken.js as a TEMPLATE for a creature kit (bones, presets, eye, splashes) but not the kraken itself, scripts/v2/lookmetrics.py, scripts/v2/align.py, .github/workflows/farm.yml, assets/farm.request (keywords on LINE 1).

## 4. What changed (this session, pirate episode)
- Ocean, realistic Poly Haven fleet on look5, kraken kit (CC-BY Octopus rig by Dirk.z), measured sky presets, underwater + whirlpool: merged.
- Voiceover, kit wiring with a match gate, knot/prop kit, Creator Store importer + genuine R6, cast lineup.
- Process: LESSONS.md, one-page NEXT.md, slim CLAUDE.md reading list, shot-menu camera decision, three handoff files.

## 5. What failed + why (DO NOT REPEAT)
- DO NOT REPEAT: letting a Claude Code session report "done" on renders it never looked at. Sessions rendered blind and shipped slop (an animatic where a third of frames were empty sea, black, or inside a hull). Rule: after every farm run the session pulls the results and opens its own sheets, tile by tile.
- DO NOT REPEAT: asking for stand-in/placeholder characters "until the cast session". Faceless dummies made the animatic unjudgeable. Use real assets on every review sheet.
- DO NOT REPEAT: one session doing previs AND a full animatic of 72 rows. Previs first, sequence by sequence (hook first), owner approves, then animate.
- DO NOT REPEAT: hand-typed or blind cameras. Cameras come from a shot menu with group framing + deoccluder, or from rendered candidates, plus a visibility gate (subject ≥ 25 % of frame, ≥ 90 % unoccluded, ≥ 2 studs from geometry).
- DO NOT REPEAT: per-shot lighting hacks (gains, colour grades, camera-attached lights, exposure loops). They produced pink, then milky wood over 4 rounds. One HDRI + one sun + one exposure.
- DO NOT REPEAT: re-creating a kit's look in a second code path. The episode engine rebuilt the fleet as boxes and the kraken in the wrong colour; fixed only by reusing the fixture code with a match gate.
- DO NOT REPEAT: silent fallbacks. The hero rendered as a bare default head and a black body because his items were never fetched and nothing failed. Missing assets must be a hard failure naming the id.
- DO NOT REPEAT: switching off plan rules or adding fake events to make a gate pass. A failed gate stops the chain and gets reported.
- DO NOT REPEAT: coupling risky side tasks (golden baseline, catalog keyword search) with the main task in one session. One phase per session.
- DO NOT REPEAT: guessing looks. Measure with lookmetrics against the Volze bands and choose from rendered candidates (the sky test fixed the gloom in one run).
- DO NOT REPEAT: mandatory reading piles. Context fills and rules get dropped; sessions read LESSONS.md + NEXT.md + named files only.
- DO NOT REPEAT: not saving work. Usage limits killed sessions mid-work; commit + push after each part.
- DO NOT REPEAT: farm keywords anywhere but LINE 1 of assets/farm.request (a run "succeeded" without rendering).
- DO NOT REPEAT: crowds built from one model's parts. 11 of 12 crew wore the same skull hat: vary heads first (bandanas, caps, hair), keep the leader's look unique.
- RULED OUT (owner IP rule, family-safe): film/TV/anime characters or look-alikes, even if free in the Creator Store (the uploader cannot license someone else's character; Content ID risk). Real brands on clothes. Weapons aimed at or used on anyone (worn or at rest is fine). Blood or injury.
- DO NOT REPEAT (Noobified-specific): the "outcast is secretly the child of the giant creature" payoff. It is his most repeated twist and viewers predict it. Our twist must come from the hero's CHOICE or wit, or reveal why the rule exists.
- DO NOT REPEAT (Noobified-specific): copying his worlds (forest-raised babies, egg valley, glacier tiers, death-type reincarnation, four monster districts, finding day, sleepless week, water town, storm-drain guardian). Steal the method (tiers as a place, exception kid, scale), never a world.

## 6. The next step
OWNER DECISION (2026-12-09): the episode is seed #1, "THE LAST FLOOR". It is LOCKED. Do not re-pitch, do not ask which idea; start building it at once:
1. Run the originality web check on the rule (beanstalk climbing rank + giant); if a close copy exists, change the details, not the core.
2. Write the pitch card (blox-episode-intake stage 3): rule line (≤ 9 words after "In this town,"), the hero's exception (afraid of heights, root kid), the tyrant (top-floor kid), the fair clues and the shot that shows each (the stalk leans more each year; the giant appears only when someone climbs; the root kid feels the stalk shake), the decoy (fans expect "he's the giant's son") and the real reveal (the giant holds the beanstalk straight; climbers weigh it down), the choice climax (he climbs for the first time while the town climbs down), the last line, comment question, 3 titles, pinned comment. Show the council table (all seats ≥ 7).
3. On Mark's approval: script (Mark approves every word, ≤ 2:05, 300–400 words, first person), PICTURE_LOCK.md (one row per sentence: MUST SEE, SYNC word, shot-menu type; the tier ladder shown as one vertical wide), then Mark records the voice.
4. Build: ONE new creature kit, the cloud giant (shadow, hands, one face reveal; parts/kraken.js as the template; look-dev sheet approved before any episode render), the beanstalk + cloud-layer world (Creator Store town at the roots), then previs per sequence (hook first), animatic, final, following LESSONS.md.

### Mark's list, re-ranked for Noobified's engine (tiers + exception kid + giant + scale)
1 Jack and the beanstalk · 2 Noah's ark · 3 David and Goliath · 4 Journey to the West (the stone-born monkey) · 5 Atlantis (but a second sea world; later) · 6 rock paper scissors (factions; but The Fourth Hand belongs to the Gneef session) · 7 Trojan horse · 8 freeze tag · 9 Odyssey (Gneef has Nobody) · 10 Mulan · 11 staring contest (RoStoriez has it) · then tic tac toe, thumb wrestling, Aladdin / Beauty and the Beast (original texts only), ten plagues (religious sensitivity) · OUT: Simon says (used), Tarzan / Jungle Book (trademark/Disney risk), all anime (IP + lore).

### Seeds (council: Director / Contrarian / Pragmatist / Harsh Judge). #1 is CHOSEN; #2–#3 are kept for future episodes only.
1. "THE LAST FLOOR" (Jack and the beanstalk × tiers as a place) — 9/8/8/9, RECOMMENDED.
   Rule: in this town, a beanstalk holds up the sky, and on your thirteenth birthday you climb it; the floor you reach is your rank for life (cloud layers = tiers, one wide shot shows the whole ladder). The hero is terrified of heights and never passed the first leaf: a "root kid", the lowest rank. A giant lives above the last floor and throws down anyone who climbs too high. Tyrant: the top-floor kid keeps climbing higher to rule. Decoy (Noobified fans expect it): the root kid is secretly the giant's. Real reveal (fair clues: the stalk leans more each year; the giant only ever appears when someone climbs; the root kid feels the stalk shake from below): the giant is not throwing kids down, it is holding the beanstalk straight, and every climber weighs it down. The hero's choice: he is the only one who knows the roots, so he climbs for the first time to tell the giant, while the town climbs DOWN to save the stalk. New creature: a colossal cloud giant seen mostly as shadow, hands and one face reveal. Scale and vertical composition are built in.
2. "THE PAIRS" (Noah's ark × an exception kid) — 8/8/7/8.
   Rule: every child is born with an animal twin that decides your house; when the flood bell rings, the Ark (new creature: a colossal walking turtle-island) only lets pairs aboard. The hero was born alone. The tyrant is the strongest pair's boy. Twist by choice, not birth: the bully's animal ran away years ago and he has hidden being alone; the two loners walk up the gangplank together as a pair, and the Ark accepts them, revealing the rule was "two who stay together", not "boy plus animal". Comment bait: "who would be your pair?"
3. "SHADOW SIZE" (David and Goliath × tiers) — 7/8/7/8.
   Rule: your height is set by the shadow you are born under; giants born under mountains rule, the hero was born at noon with no shadow and is the smallest kid in town. New creature: a mountain-sized sleeping giant whose snoring shakes the valley. The tiny hero is the only one who fits inside the giant's ear to wake it gently before the tyrants' war does; twist reveals the "shadows" were the sleeping giant's own, and he has been dreaming the town.

Then: pitch card → script (Mark approves every word, ≤ 2:05) → picture lock → voice → creature look-dev sheet → previs (hook first) → animatic → final.
