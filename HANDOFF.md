# HANDOFF.md — for the "Gneef" chat session (Claude chat, not Claude Code)

> **PROCESS CHANGE 2026-12-16 (owner): read docs/season1/LESSONS.md section 0 BEFORE anything below; it overrides this file where they conflict.** Reel first: script → voice → BRIEF.md → brief2spec → whole low-res reel → ONE fix list → ONE fix round → final. Owner approves twice (reel, final). No new kit, look-dev round or test sheet before the whole reel exists; missing pieces go on the fix list. Soft gates report, only hard gates block. ≤ 45 shots. Grep docs/LIBRARY.md before building anything. CAMERA: docs/CAMERA.md (Gneef camera standard) for every shot.

Written 2026-12-09 by the pirate-episode chat session. Read this whole file first, then docs/season1/LESSONS.md and NEXT.md in this repo (NeatKnight18586/blox_story). The pirate episode ("The Sea Takes One Rope") continues in the OTHER chat session; do not touch its branch (claude/gallant-ptolemy-j8rs30) or its files.

## 1. The goal
- Channel: "In this town/world…" Roblox-style story Shorts for YouTube (US kids–teens, all ages). Owner: Mark (19, CS student, works from an iPad). Mark decides every open choice; Claude in chat ideates, reviews, writes paste-only prompts; Claude Code sessions implement in this repo; renders run free on the GitHub Actions farm.
- Quality bar: Volze-level production (wide, dense, readable frames; Roblox characters in a world that looks rendered in Blender).
- The pirate session's goal was to build "The Sea Takes One Rope" end to end at that quality with low token cost: realistic world (ocean, fleet, kraken, underwater, whirlpool), genuine Roblox characters, previs → animatic → final.
- NEW goal for the Gneef session: start a second episode built on the proven formula of Gneef (@gneef). Verified on vidIQ (2026-11-20): 2.21M subscribers, 1.87B total views, 1.07B views in the last 28 days. Mark's study notes (his attachment) summarized:
  - 5-beat pattern: (1) 5-second "In this world…" rule hook with immediate stakes; (2) the hero is born at the bottom of the rule (systemic handicap) → empathy within 15 s; (3) a false safe harbour (friend/mentor/parent hides the flaw); (4) mid-video betrayal or rule flip at ~50 % (re-hook where retention dips); (5) rule-lawyer climax: the hero wins through a LOOPHOLE in the opening rule, not power; final line = ironic callback that drives rewatches.
  - Universal visual metaphors (chess, coins, spiders, origami): zero game lore; a 10-year-old and an adult both get the stakes in 3 s.
  - Picture: R6 rigs animated with weight (leans, recoils, squash-and-stretch poses); high-contrast 2D face decals swapped on single frames to match vocal spikes; rules made VISIBLE in 3D (glowing numbers, colour-coded factions, light trails) so muted viewers follow 100 %; warm directional light with rim light and bloom; average shot 1.5–2.5 s, each cut with micro camera motion (crash-zoom on betrayals, low-angle hero tilts); bold colour-coded captions; punchy foley (knock, snap, bang).
  - Clue planting: twists recontextualize early throwaway details → loops/rewatches.

### Owner decisions for the Gneef episode (interview 2026-12-09)
- Length: keep ≤ 2:05 (our FORMAT v6), even though Gneef's late-2026 hits run 2:10–2:58. Note: Shorts over 60 s with an active Content ID claim are blocked, so no copyrighted music, ever.
- Look: a MIX. Worlds, props and characters come from the Roblox Creator Store / catalog (genuine Roblox look). The locked realistic look (Poly Haven + look5, used for the pirate episode) is used ONLY if the episode has a bizarre creature or spectacle asset.
- Faces: try Gneef-style expressive swappable 2D faces in this episode first (shock eyes, tears, villain grin, swapped on emotional words). Face sets must clearly distinguish men from women (different eye/lash/brow styles).
- Story source: Mark's long list (playground games; public-domain myths and fables; anime). He wants a harsh 4-seat council to decide what Gneef would do and what would genuinely get millions of views (see section 6).

## 2. Where things stand
- Pirate episode: all big assets are built and approved on main (ocean, realistic Poly Haven fleet on look5, kraken kit, underwater + whirlpool). On the episode branch: voice + cues, wiring into the episode engine (match gate 0/255), knot + prop kit, Creator Store character importer with genuine R6 bodies, cast lineup (hero = red bear beanie, sister = catalog outfit #1, the Captain, 12 crew). Last review: crew looked like 12 clones of one captain; CAST-4 + SHOT KIT + HOOK PREVIS prompt is written and is the pirate session's next step.
- Process rules are now permanent in the repo: docs/season1/LESSONS.md (18 rules from paid-for mistakes) and a one-page NEXT.md brief; CLAUDE.md makes every Claude Code session read only those two plus the files its prompt names (was ~14,600 words of mandatory reading).
- Gneef episode: nothing built yet. No branch. The idea is undecided (section 6).

## 3. Files involved
- Process: CLAUDE.md, NEXT.md (one-page brief), docs/season1/LESSONS.md (read first), docs/archive/NEXT-log-2026-12.md (old long log), docs/season1/PIPELINE.md, docs/STORY_CRAFT.md (story scorecard, owner decisions D1–D20), docs/PRODUCTION.md, docs/STUDY_VOLZE.md (V1 look bands), docs/STYLE_LOCK.md, docs/LIBRARY.md (one line per reusable piece).
- Engine/kits (main): engine/episode.js, engine/camtpl.js, engine/flight.js, engine/look5.js, parts/ocean.js, parts/kraken.js, parts/underwater.js, parts/whirlpool.js, engine/fixtures/fleet/ (fleet, kraken, tod.json sky presets), scripts/v2/lookmetrics.py, scripts/v2/align.py, scripts/v2/lock2brief.py, scripts/v2/brief2spec.js, .github/workflows/farm.yml, assets/farm.request (keywords on LINE 1), assets/realism.json (Poly Haven CC0 fetch).
- Episode branch claude/gallant-ptolemy-j8rs30 (pirate, not merged): stories/sea-rope/*, parts/seawire.js, parts/knots.js, parts/seaprops.js, parts/seacast.js, engine/store6.js (Creator Store importer + r6genuine), cast/searope.json, cast/captain.json, review/cast/*, review/sea-rope/*.
- Reusable for the Gneef episode: the Creator Store importer + genuine R6 (store6.js), roblox-fetch on the farm (secret ROBLOX_API_KEY; Roblox files live only in the farm cache, never in git), the face pack, the lessons.

## 4. What changed (this session)
- Ocean kit approved and merged; top-down "TV static" fixed with a ~70° oblique camera and less fine-detail energy.
- Fleet: Roblox-store ships replaced by realistic Poly Haven CC0 ships (pinnace, two Dutch ships), then re-based on look5 with one HDRI + one sun after per-shot hacks failed. Merged.
- Kraken kit from the CC-BY "Octopus rig" by Dirk.z (credit line required in the video description; text in docs/LIBRARY.md). Merged.
- Sky chosen by measurement (lookmetrics sky test): dusk = syferfontein_6d_clear_puresky, night = qwantani_moonrise_puresky.
- Underwater + whirlpool kits (SEA-2/2b). Merged.
- Owner voiceover committed (113 s). Kits wired into the episode engine with a match gate. Knot/prop kit. Creator Store character importer, genuine R6, cast.
- Process: LESSONS.md, one-page NEXT.md, slimmed CLAUDE.md reading list; shot menu + group framing camera decision (see NEXT.md camera section).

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
- RULED OUT (family-safe): Real brands on clothes. Weapons aimed at or used on anyone (worn or at rest is fine). Blood or injury.

## 6. The next step
For the Gneef session: run the blox-episode-intake skill (stages 1–5) with Gneef's 5-beat pattern, starting from the council verdict below. Mark picks the idea; nothing gets built until the pitch card passes the council (all seats ≥ 7).

Harsh 4-seat council on Mark's source list (2026-12-09):
| Source group | Gneef fit | Verdict |
|---|---|---|
| Anime (One Piece, DBZ, Pokémon, SAO, Shaman King) | low | REJECT: copyrighted characters/worlds (IP rule), and lore-heavy (Gneef wins with zero-lore metaphors). Only generic mechanics may inspire. |
| Playground games (rock paper scissors, thumb wrestling, staring contest, tic tac toe, freeze tag; Simon says is on our used-rule list) | very high | BEST BASE: universal, visual, rule-bound, instantly understood on mute. Risk: tic tac toe is too close to Gneef's chessboard episode; rock paper scissors is a common trope, so it needs a fresh twist. |
| Public-domain myths/fables (Odyssey, Icarus, Trojan horse, David and Goliath, Jack and the Beanstalk, Noah, Journey to the West, Aladdin/Beauty and the Beast/Jungle Book as the original texts only, never Disney versions; Tarzan is trademark-risky) | high | BEST LOOPHOLES: centuries-old tricks are perfect rule-lawyer climaxes. Use as the hidden engine under a playground-game world (our originality rule: mix two unrelated sources). |

Top three seeds to pitch (Mark decides; run the originality web check on each):
1. "NOBODY" (freeze tag × the Odyssey's "my name is Nobody" trick): a world where whoever's name is called by the Giant/It freezes; the hero is the kid named Nobody. Loophole lives in the wording ("Nobody is hiding"). Strong comment-bait final line.
2. "THE FOURTH HAND" (rock paper scissors × the real folk variant where a fourth hand, the "well", beats rock and scissors but loses to paper): you are born as one hand and must obey whoever beats you; the hero is born the forbidden fourth.
3. "BLINK" (staring contest × Icarus): the first to blink loses something; the hero blinks constantly; the loophole hides in what counts as a blink (one eye = a wink).

Then: pitch card → script (Mark writes/approves, ≤ 2:05, ~300–400 words) → picture lock → Mark records the voice → build with the pirate session's proven pipeline (shot menu, group framing, previs per sequence, LESSONS.md).
