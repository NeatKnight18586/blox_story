# RULEBOOK — the one doc every session reads (owner reset, 2026-11-25)
Where an older doc (now in docs/archive/) conflicts, this list wins. Read this, then only the files your prompt names.

## 0. Session habits
- Every episode meets docs/PRODUCTION.md (story + picture standard; R6 limbs never detach). Every stage report runs its §D gate. Keep this line in any RULEBOOK rewrite.
- One phase per session; report ≤ 20 lines (numbers + PASS/FAIL + 5 weakest items), then STOP.
- Find code via CODEMAP.md + grep -n; never explore the repo; never read evidence/; look only at contact sheets ≤ 1600 px.
- Reuse before build (docs/LIBRARY.md); every new reusable piece gets one LIBRARY.md line the same session.
- Episode sessions never touch engine code (npm run ep:check must pass).
- ENGINE FREEZE: Engine frozen from 2026-12-02 for 6 episodes; only an owner-approved fix may change engine/. Episode assets (sets, creatures, props) are data and are allowed.
  Owner 2026-12-03: the freeze is LIFTED for the look/camera sprint S1–S3 in docs/STUDY_VOLZE.md §9 (before Fool Night), then re-freezes (V9).
- Read docs/STUDY_VOLZE.md §0 + §8 every session: V1 look gate (scripts/v2/lookmetrics.py) blocks any episode that fails it.
- Never promise a feature the engine lacks: verify with a 1-frame-per-shot smoke render before building on it.
- A measured check that fails after two fix passes: stop and report the number; never loosen it.
- Scripts, picture locks and story decisions are made by the owner in chat. Claude Code never writes or edits script.txt, PICTURE_LOCK.md or BRIEF.md content.

## 1. Production loop (target: 5 episodes/week, ≤ 3 Claude Code sessions each, Sonnet unless the prompt names Opus)
- Chat: idea → questions → script + PICTURE LOCK (one row per sentence: MUST SEE, sync word, camera template, location) → owner voices it in ElevenLabs.
- Session 1 PREVIS: 1-frame-per-row vo-sheet with existing assets; fix staging until every row shows its MUST SEE. No look/world polish.
- Session 2 ANIMATIC: stability + read + plan gates, 270×480 animatic, phone sheet.
- Session 3 FINAL: farm render + v2:qc PASS + DELIVERY.md.

## 2. World
- One permanent ISLAND with districts (Downtown + Governor's Hall, School + homes, Harbor + beach, Wild edge) and meme-worthy landmarks. Laid out once; each district is detailed the first time an episode needs it, then reused and redressed forever.
- Every world/town built for an episode is saved as a reusable set (parts/locations/ + one LIBRARY.md line).
- The city: parts/city/ (plan.json is the source of truth).
- Some episodes leave a permanent mark on the town; record it in docs/CONTINUITY.md and apply it as a world flag.
- Look v3 (format 8, `lookV3: true`; outline OFF everywhere, owner 2026-12-02): real CC0 textures (Poly Haven etc. via the farm), natural warm palette, soft + contact shadows, rim light, DOF by shot size (wides crisp); Claude places and arranges, never hand-models what a CC0 asset can supply. No film grain or moody grade.
- Spectacle budget: ONE hero asset per episode gets hyperreal materials and the only real animation (holds a 100 % crop); everything else is plain plastic.
- Crowds: posed or looping instanced crowds may be large (hundreds); only acting characters are costly.

## 3. Cast
- Recurring hero (cast/hero.json): current look and flaw, adult-sized, first-person narrator. The GOVERNOR: recurring comic rule-maker. Rigid classic R6, no name tags or labels ever.
- R6 bodies (format 8): every limb rotates only about its real shoulder / hip / neck joint (engine/r6.js joint mode); `npm run v2:joints` FAIL blocks any render. 60 fps on every frame (no twos).
- People hold natural poses with a seeded idle sway and move like real Roblox (movement library engine/r6clips.js: walk, run, jump, sit, wave, cheer, cower …) only when the line needs it. Clips blend 0.15–0.25 s; only a shock SNAPs (0.10 s). A stressed word = a 0.3-stud bounce. Faces swap on the frame the pose changes.
- Crowd rule: actors in one frame never share a pose or a clip phase (seeded variants + phases).

## 4. Story + hook
- Frame 0 = the bizarre creature / impossible thing; its scale is revealed by 3 s (STUDY_VOLZE V3, owner D3). Life-under-the-rule montage in the first 15 s (V8).
- Every rule has a CLOCK: a recurring visible event every 2–4 s (fast clock) or an episode-level cycle/counter (slow clock).
- Hook ladder (format 8 default; may vary): frame 0 = mid-action spectacle, no setup shot → the rule + its visible clock → a strange concrete object → personal stakes by 10 s; one odd-one-out clue in the first 10 s that the ending explains; every strange image is explained by the next line within ~2 s. Hero on screen by 0:10.
- Frame 0 = the clue the twist re-explains. A seamless loop line is the default; drop it when it weakens the twist line.
- Escalation: the stakes jump a size every ~8 s. Each hook noun gets its own picture (≤ 0.6 s).
- Checks: `scriptcheck --format 8` (WARN: no concrete noun in lines 1–3, stakes after 10 s); PICTURE_LOCK rows carry a `clue` column; `scripts/v2/lock2brief.py --story <slug>` FAILS without a clue row in the first 10 s.
- The rule object stays visible across shots and sits in a fixed screen zone (anchor lock).
- One "watched" shot per episode (rule object or a character looks into the lens). 1–2 readable in-world signs / a 0.3 s flashed detail as rewind bait.
- Ending: cut on the twist (end ≈ 0.5 s after the last word), final shot a close-up or two-shot. An open mystery is optional, never default.
- Every episode ships a pinned self-question; a dilemma choice only when the owner picks it.
- Length A/B: SHORT 60–75 s vs LONG 85–100 s (alternate for the next 6 episodes, then decide from data).

## 5. Camera
- S2 (owner 2026-12-03, STUDY_VOLZE D2): the SHOT PALETTE replaces lowWide. Every pose is solved from subject / anchor positions (engine/camtpl.js
  `solvePalette`, never typed coordinates): volzeCU (head + shoulders + upper chest, face 30–40 % of the height, eyes on the upper-third line, centred ±10 %,
  3/4 turn, ≥ 2 depth layers behind, shallow DOF) · ecu (fills ≥ 60 %) · highDrone (55–70° down, anchor in the upper third) · topDown (90°, patterns only)
  · dronePass (over roofs / crowd) · throughObject (between foreground objects) · superWide (crowd sea, sky ≤ 30 %, hero whole) · whip (0.25–0.40 s, blurred).
  Camera flies, cuts only on place/time change; sizes are bimodal (V4). The format-8 lowWide numbers in §9 (A) are WARN only.
- Format 8 = camera v2 flight rail (engine/flight.js, shot `flight` stops in narration order, one direction, never a dead still frame); look v3; 60 fps.
- Shots use named templates only (engine/camtpl.js), chosen by what the sentence does: rule → establish/insert; feeling → mcu/cu; action → wide/track; reveal/twist → snap or crashZoom to cu; dialogue → ots/two. The noun being spoken is the biggest thing in frame. Default people angle: low worm's-eye, slow push.
- One authored WOW shot per episode, picked from 2–3 rendered candidates. Never hand-typed coordinates.
- Cut mid-motion (motion blur on whips/snaps).

## 6. Pace (measured)
- Novelty event every ≤ 1.0 s in the hook (0–12 s) and ≤ 1.5 s after: FAIL. Emotion/awe shots ≤ 3.0 s.
- Voice gaps > 0.4 s: WARN (caught at script stage).
- Captions: ONE word at a time, bold yellow with thick black outline, fixed lower-centre zone.
- Render speed (owner, fearbell ENGINE add-on): the Season 1 s/frame gate is RELATIVE. Every bench run also renders the fixed reference scene
  (`engine/fixtures/r6/episode.json`, 270×480, frames 12…180; `scripts/v2/benchref.js`) on the same runner. ratio = bench s/frame ÷ reference s/frame;
  normalised = ratio × 0.068 s (the reference's tuft-1A time); PASS = normalised ≤ 0.62 s/frame (raw s/frame, ratio and normalised are all reported; 0.62 is never loosened).

## 7. Brand + safety
- Never show the Roblox logo/wordmark or imply official. Family-safe: taken / lost / found / scared off; never hurt or dead (no gore, no romance, no real brands). Steal methods, never another creator's rule, names, images or twists.
- Banned rules (already used in the niche): battery percentage, no frowning, never step on the ground, giant mouth, never go outside, luck number, Simon says, five-second floor, hide from the Seeker, crying turns you into your pet, photo day.
- Borrow the engine of a famous story, never its characters, names, imagery or beats. Monsters are scared off, bonked or out-thought, never killed.
- A new episode differs from the previous three in ≥ 5 of 8 SERIES_LOG.md columns (setting, rule type, hook form, twist type, ending type, palette, landmark, ground plan).

## 8. Measure
- Log 48 h numbers per episode in docs/RESULTS.md: views, stayed %, avg % viewed, ret@0:10, ret@end, shares/1k, subs/1k, length variant.

## 9. Commands (only ones that exist; npm run … from the repo root)
- `codemap` → CODEMAP.md (regenerate after adding files) · `test` (node-only, must stay green) · `v2:test` (pure-logic) · `v2:preflight` · `v2:joints` (R6 joint gate: gap ≤ 0.02, penetration ≤ 0.10 studs; run by v2:plan / v2:render on format 8 R6 specs).
- `ep -- --story <slug> --stage <align|spec|plan|animatic|final>`: chains a stage's commands, logs to stories/<slug>/logs/, ≤ 20 lines, stops at the first FAIL.
- `ep:check -- --story <slug>`: engine freeze; diff vs stories/<slug>/BASE (first commit writes BASE) may touch only stories/<slug>/, beasts/*.json, parts/locations/*.json, cast/*.json.
- `v2:align -- --story <slug>` (voice → build/cues.json; copy to stories/<slug>/cues.json) · `v2:plan -- --story <slug>` (§5.2 gate, exit 1 on error).
- `v2:bench -- --story <slug>`: tris and s/frame per shot + ratio to the reference + normalised (PASS ≤ 90k tris, normalised ≤ 0.62 s/frame for Season 1 worlds, §6; `--absolute` = the old raw gate).
- `v2:read -- --story <slug>`: readability checks on rendered frames → review/<slug>/read.json.
- `v2:stability -- --story <slug>` (or --spec): camera-nudge flicker gate (4 mm, ≤ 0.30 %); must pass before any animatic/final is shown.
- `v2:render -- --spec <episode.json> --out <dir> [--final | --width 270 --height 480 --every 2 --aa 0]`; farm: .github/workflows/render.yml (dispatch, or stories/<slug>/render.request).
- `python3 scripts/v2/sheet.py <frames dir|video> [--frames a,b] [--labels shots.json] [--stats]`: contact sheets.
- `python3 scripts/v2/captions.py --story <slug> --spec <episode.json> --out <file.ass>` · `python3 scripts/v2/assemble.py --story <slug> --frames <dir> --captions <ass> --out <master.mp4> [--proxy …] [--animatic]`.
- `v2:qc -- --story <slug> --video <master>`: final gate (loudness, SSIM/PSNR, sharpness) → review/<slug>/qc.json; must pass before a final reaches the owner.
- `python3 scripts/v2/scriptcheck.py --story <slug>`: script checks, reported to the owner, never fixed by rewriting.
- Brief → spec: `node scripts/v2/brief2spec.js` (reads stories/<slug>/BRIEF.md + cues.json). Masters and stories/*/build/ never go in git.
- Format 7 (opt-in, default stays 6): Brief `SPEC FLAGS: format: 7, lengthVariant: short|long`; end = voice + 0.5 s; max end 77 s (short) / 102 s (long); hero on screen by 10.0 s; final shot not wide / not pull.
- lengthVariant: short = 60–75 s, long = 85–100 s. `python3 scripts/v2/scriptcheck.py --story <slug> --variant short|long`: short 200–250 words, long 280–330.
- `v2:framecheck -- --golden`: S2 golden check (palette bands, face cut, blob, occlusion, hold, stability, joints; scripts/v2/framecheck5.js). FAIL in every mode: R6 joints,
  subject occlusion (fgleak), dead endings, stability, the subject's face cut by a frame edge, an untextured / single-colour blob > 15 % of the frame (open sky has the palette's sky band).
- Format 8 gates (owner decisions 2026-12-01; (A) RETIRED to WARN by S2, 2026-12-03): (A) lowWide: the lens sits 0.60–0.75 × the SUBJECT's height above its feet (hero and kids alike), 5–8 studs away, pitch −10…+10° (owner 2026-12-01), lens 28–35 mm equivalent at frame / reveal arrivals + dwells (18–24 mm only establish / pass-by / follow, blended ≥ 0.3 s), subject 45–65 % of the frame, face in the upper third, headroom ≥ 10 %, a second person / prop behind it, never within 4 studs of a face. (B) Pan = the subject's on-screen drift (face point, fraction of the frame per second) ≤ 35 %/s measured only in each stop's DWELL window (arrival → the camera leaves, ≥ 0.6 s; owner 2026-12-01); travel between stops is governed by the speed cap + motion blur, not the pan rule; whip / follow / crash / establish-descent segments are listed. (C) Shot-length rules (plan5 + mood length) apply per STOP; a crash-ending stop is a transition and skips the mood-length rule. (fgleak) occlusion of the SUBJECT's screen box only, ground excluded, a declared `reveal` exempt until its arrival frame, an off-screen subject is reported (never scored 100 %). Pace (dead stretch, voiceGap) runs on every format 8 spec, with or without `moods`. No dead endings: every 0.5 s the camera moves ≥ 2 % of its distance (last stop drifts until the row ends); the subject stays on screen 0.5 s after arrival; every framed frame has background (≤ 75 % ground, ≥ 50 % of the top 30 % not ground); a foreground pass-by covers ≤ 35 % of the frame for ≤ 0.35 s, is blurred above 15 %, and never touches the face box. `v2:framecheck` measures all of it per arrival frame, plus establish (12–22 studs up, 20–35° down, horizon in the top 15–30 %, whole place in frame) and crash (declared subject / ≥ 6-stud dark area, centred) rows.
- Format 7 pace (plancheck6): dead-stretch window 1.0 s before 12.0 s, 1.5 s after (emotion/awe 3.0 s); voiceGap WARN for any silence > 0.4 s between words.
- Captions `pop-shorts-v7` (default for format 7): one word at a time, #FFE135, outline 20, fixed y 1250; check `python3 scripts/v2/caption-phone.py --style v7`.
