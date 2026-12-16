# HANDOFF-RoStoriez.md — for the "RoStoriez" chat session (Claude chat, not Claude Code)

> **PROCESS CHANGE 2026-12-16 (owner): read docs/season1/LESSONS.md section 0 BEFORE anything below; it overrides this file where they conflict.** Reel first: script → voice → BRIEF.md → brief2spec → whole low-res reel → ONE fix list → ONE fix round → final. Owner approves twice (reel, final). No new kit, look-dev round or test sheet before the whole reel exists; missing pieces go on the fix list. Soft gates report, only hard gates block. ≤ 45 shots. Grep docs/LIBRARY.md before building anything. CAMERA: docs/CAMERA.md (Gneef camera standard) for every shot.

Written 2026-12-09 by the pirate-episode chat session. Read this whole file first, then docs/season1/LESSONS.md and NEXT.md in this repo (NeatKnight18586/blox_story). Two other chat sessions exist: the pirate episode ("The Sea Takes One Rope", branch claude/gallant-ptolemy-j8rs30) and the Gneef session (HANDOFF.md). Do not touch their branches or files. Keep this episode on its own branch.

## 1. The goal
- Channel: "In this town/world…" Roblox-style story Shorts for YouTube (US kids–teens, all ages). Owner: Mark (19, CS student, works from an iPad). Mark decides every open choice; Claude in chat ideates, reviews and writes paste-only prompts; Claude Code sessions implement in this repo; renders run free on the GitHub Actions farm.
- NEW goal for this session: a third episode built on the proven formula of RoStoriez (@RoStoriezYT). Mark's study notes (his attachment) report 418K+ subscribers and several 10M–20M-view uploads in late 2026; these numbers were NOT verified (no public stats page found); treat them as Mark's research.
- What RoStoriez does (from Mark's notes), and what we steal:
  - Emotional engine = family and brotherhood: the person the hero fears or suspects is secretly protecting him; the person he trusts is the threat (false betrayal / red herring).
  - 6 beats: (1) world rule incl. its loophole in plain words (0:00–0:12); (2) the hero's wound + a long-held private RITUAL with one person (a secret knock, a nightly phrase, a pact) (0:12–0:40); (3) the rule selects the hero or a loved one; (4) false betrayal / red herring; (5) a small overlooked detail (the ritual) exposes the truth → the true protector's sacrifice; (6) the ritual phrase repeats in a new, bittersweet context (the echo ending).
  - Loophole planted in the first 15 s and paid off at the climax.
  - Frame 1 = a sweeping establishing shot of the gimmick (giant wall, giant arm, glowing counter), never a talking head.
  - Recurring lead (Eli: messy white hair, black hoodie) builds familiarity across standalone stories.
  - Clean, colour-blocked Roblox Studio-style sets; warm golden light for memories vs desaturated blue/purple night for the climax.
  - Snappy R6 posing with micro-holds on emotional beats; 2D face decals carry most of the acting; 1.5–2.5 s average shot; dutch angles and whip-zooms on realizations; POV/foreground framing (through a crack in a wall, over the shoulder); visual motifs tied to sound (rings pulsing out from a secret knock).
  - Single-word bold white centre captions popping on each syllable.
  - Music: he layers famous copyrighted songs. WE DO NOT (see section 5).

### Owner decisions for the RoStoriez episode (interview 2026-12-09)
- Darkness: FAMILY-SAFE. Keep the emotional punch (sacrifice, false betrayal, echo line) but people are taken, sealed away or lost and later found, never killed; no abuse on screen; no guns pointed at people.
- Length: ≤ 2:05 (FORMAT v6). Squeeze his 6 beats into ~2:00 (beats roughly 0:00–0:10, 0:10–0:35, 0:35–0:55, 0:55–1:25, 1:25–1:50, 1:50–2:00).
- Recurring cast: HERO ONLY. Our red-bear-beanie hero (white hair, cream/green outfit) stars as the recurring lead, like Eli; the rest of the cast changes per episode.
- Look (same as the Gneef decision): Roblox Creator Store / catalog worlds, props and characters; the locked realistic look only if a bizarre creature or spectacle asset appears.
- Faces: Gneef-style swappable 2D faces are being trialled in the Gneef episode first; reuse whatever it proves. Men and women must have clearly different face sets.
- Story source: Mark's rough list (playground games, public-domain myths/fables, anime). He asked for a harsh 4-seat council on what RoStoriez would most likely pick, stealing like an artist (section 6).

## 2. Where things stand
- Pirate episode: all big assets built and approved (ocean, realistic fleet, kraken, underwater, whirlpool); on its branch: voice, wiring, knots/props, Creator Store character importer with genuine R6 bodies, cast (hero = red bear beanie). Its next step is CAST-4 + SHOT KIT + HOOK PREVIS.
- Gneef session: started from HANDOFF.md; idea undecided.
- RoStoriez episode: nothing built. No branch. Idea undecided (section 6).
- Process rules are permanent: docs/season1/LESSONS.md + the one-page NEXT.md; CLAUDE.md makes every Claude Code session read only those plus the files its prompt names.

## 3. Files involved
- Process: CLAUDE.md, NEXT.md, docs/season1/LESSONS.md, docs/archive/NEXT-log-2026-12.md, docs/STORY_CRAFT.md (story scorecard, owner decisions), docs/PRODUCTION.md, docs/STUDY_VOLZE.md, docs/STYLE_LOCK.md, docs/LIBRARY.md, HANDOFF.md (Gneef session).
- Reusable from the pirate episode (branch claude/gallant-ptolemy-j8rs30 until merged): engine/store6.js (Creator Store importer + genuine R6), parts/seacast.js (cast remix), cast/searope.json (hero data incl. the red bear beanie), roblox-fetch on the farm (secret ROBLOX_API_KEY; Roblox files only in the farm cache), the face pack, the shot kit once built (shot menu + group framing + deoccluder), scripts/v2/lookmetrics.py, scripts/v2/align.py, .github/workflows/farm.yml, assets/farm.request (keywords on LINE 1).

## 4. What changed (this session, pirate episode)
- Ocean, realistic Poly Haven fleet on look5, kraken kit (CC-BY Octopus rig by Dirk.z, credit required), sky presets chosen by measurement, underwater + whirlpool: all merged.
- Owner voiceover, kit wiring with a match gate, knot/prop kit, Creator Store importer + genuine R6, cast lineup.
- Process: LESSONS.md, one-page NEXT.md, slim CLAUDE.md reading list, shot menu + group framing decision, HANDOFF.md for the Gneef session.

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
- DO NOT REPEAT (RoStoriez-specific): copying his soundtrack trick with famous songs (he layers copyrighted tracks). Shorts over 60 s with an active Content ID claim are blocked; use original or royalty-free music only.
- DO NOT REPEAT (RoStoriez-specific): copying his plots (giant arm and well, bounty platform, doppelgänger chamber, girl behind the wall, truth-or-dare clone, ghost walking to its killer, under-bed monster). Steal the STRUCTURE (ritual → false betrayal → ritual exposes the truth → echo), never a plot.

## 5b. Update 2026-12-09 (RoStoriez chat): Medusa
- Episode branch: claude/rostoriez-you-win-again. Pitch card v2: stories/you-win-again/PITCH.md (locked decisions at its top).
- Mark locked: Medusa replaces the Eye (forgotten-brother twist kept), her pet = a tiny snake with eyelids, sister = Mae, Greek-myth town (agora + amphitheatre), gods = Zeus + Hermes only, IP screen on every god model.
- Next: GREEK-1 catalog discovery phase (Claude Code, Sonnet) → numbered candidate sheet with asset links; Mark picks the loophole + echo and approves the card; then the script.

## 5c. Update 2026-12-10
- Script approved (stories/you-win-again/script.txt), picture lock v1 (PICTURE_LOCK.md), cast + theatre approved; see PITCH.md "Locked by Mark". Next: voice at 1.20x, GREEK-5 sets (agora + house), then HOOK previs.

## 6. The next step
OWNER DECISION (2026-12-09): the episode is seed #1, "YOU WIN AGAIN" (staring contest × Sixth-Sense reveal). It is LOCKED. Do not re-pitch other seeds, do not ask which idea; start building it at once:
1. Run the originality web check on the rule (staring contest + "forgets you"); if a close copy exists, change the details, not the core.
2. Write the pitch card (blox-episode-intake stage 3) for "You Win Again": rule line (≤ 9 words after "In this world,"), the sister's name and slot, every fair clue with the shot that shows it, the decoy (she loses on purpose) at ~0:55, the real reveal (the whole town already forgot him) at ~1:25, the loophole climax, the echo ending on "You win again", comment question, 3 titles, pinned comment. Show the council table (all seats ≥ 7).
3. On Mark's approval: script draft (stage 4; Mark approves every word, ≤ 2:05, 300–400 words, first person), then PICTURE_LOCK.md (one row per sentence, MUST SEE + SYNC word + shot-menu type), then Mark records the voice.
4. Build with the proven pipeline (LESSONS.md, shot menu + group framing, previs per sequence, hook first). Reuse the pirate episode's hero (red bear beanie) and the Creator Store importer; the house/school/street come from the Roblox Creator Store.

### Story rules for this session (owner: "movie-worthy, not predictable, irresistible to rewatch and discuss")
- RoStoriez's signature twist (the feared person secretly protects you / the trusted one betrays you) is now EXPECTED by his regular viewers. Use it only as the decoy: let viewers guess it at the midpoint, then pay off a second, bigger reveal that recontextualizes the whole video.
- Fair play: every clue is visible on first watch and obvious on the second (background details, who looks at whom, an empty plate, a swapped hat). Misdirect with assumptions, never with false narration.
- Our first-person narration is the strongest lever: limited perspective (the hero tells the truth as he understands it) makes Sixth-Sense-style reveals fair.
- Every seed keeps the RoStoriez engine: a private ritual planted early → false lead → the ritual exposes the truth → the ritual line echoes at the end.

### Re-ranked source list (fit for this engine)
1 staring contest · 2 Noah's ark · 3 Icarus · 4 freeze tag · 5 Odyssey (Nobody; the old dog who recognizes Odysseus) · 6 Mulan (the ballad) · 7 Jack and the beanstalk · 8 Trojan horse · 9 David and Goliath · 10 rock paper scissors · 11 Journey to the West · 12 thumb wrestling · 13 tic tac toe · 14 Aladdin / Beauty and the Beast (original texts only) · 15 Atlantis · 16 ten plagues (religious sensitivity) · OUT: Simon says (used), Tarzan / Jungle Book (trademark and Disney-version risk), all anime (IP + lore).

### Seeds (council-scored; Director / Contrarian / Pragmatist / Harsh Judge). #1 is CHOSEN; #2–#4 are kept for future episodes only.
1. "YOU WIN AGAIN" (staring contest × Sixth-Sense reveal) — 9/8/9/9, PICK #1.
   Rule: in this world, if you blink first in a staring contest, the winner forgets you forever. Ritual: every night the hero's big sister stares him down and always blinks first ("You win again"). Decoy: she loses on purpose to protect him (viewers guess this). Real reveal: years ago the hero lost a contest to the whole town; everyone already forgot him. His sister is the only person who still remembers him, so she can never let him lose to her. Climax: she is forced into a contest with someone she must not lose to; the hero finds a loophole in the wording. Echo: "You win again", said in a new way. Fair clues: no one but the sister ever looks at him or answers him; his school name is skipped; only she sets his plate. Comment bait: "go back and watch the dinner table." Cheap: house + school + street; the 2D face decals make every blink a beat.
2. "TRADE YOU" (Noah's ark × swapped beanie) — 8/8/7/9, PICK #2.
   Rule: when the flood comes, each family gets one seat fewer than it has members. Ritual: the hero and his brother swap hats ("Trade you"). Decoy: the brother stole the hero's seat. Real reveal: the boy we watched on the roof all along wore the hero's beanie because they had traded; the hero was on the ark, told a lie so he would not fight to stay. The brother is found when the water falls. Fair clue: the roof boy's face is never shown, only the beanie. Reuses the ocean kit; schedule after the pirate episode.
3. "WAX" (Icarus × the feared father, double-twisted) — 8/7/7/8, PICK #3.
   Rule: every kid grows wings at twelve; fly above the clouds and the sun takes you. Ritual: dad clips the hero's wings each night with a quiet line. Decoy: dad is cruel, then dad is the secret protector (both guessed). Real reveal: the "sun" is a rule the grown-ups invented; the ones above the clouds are the lost kids waiting for someone brave enough to fly up and bring them home, and dad was one of them. Sky spectacle (locked look only if the sun/creature needs it).
4. "NOBODY" (Odyssey × name-calling giant) — 7/8/8/7, reserve.
   Rule: every night the giant calls one name and that person is taken up the beanstalk; families hide one child's name. The hero's name is Nobody. Twist on the wording ("Nobody is hiding"). Better suited to the Gneef session's puzzle style; RoStoriez's family core is weaker here.
