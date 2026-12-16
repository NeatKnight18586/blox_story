# HANDOFF-Gneef.md — for the "The Sunset Game" chat session (Claude chat, not Claude Code)

> **PROCESS CHANGE 2026-12-16 (owner): read docs/season1/LESSONS.md section 0 BEFORE anything below; it overrides this file where they conflict.** Reel first: script → voice → BRIEF.md → brief2spec → whole low-res reel → ONE fix list → ONE fix round → final. Owner approves twice (reel, final). No new kit, look-dev round or test sheet before the whole reel exists; missing pieces go on the fix list. Soft gates report, only hard gates block. ≤ 45 shots. Grep docs/LIBRARY.md before building anything. CAMERA: docs/CAMERA.md (Gneef camera standard) for every shot.

Written 2026-12-15 by the Sunset Game wrap-up session. Read this whole file first, then docs/season1/LESSONS.md and NEXT.md in this repo (NeatKnight18586/blox_story). Do not touch the pirate branch (claude/gallant-ptolemy-j8rs30), assets/farm.request or .github/workflows/*. Keep this episode on its own branches.

## 1. The goal
- Episode: "The Sunset Game" (slug `sunset-game`). Channel format: "In this world…" Roblox-style story Short (family-safe, all ages), ≤ 2:05. Owner: Mark; he decides every open choice and records the voice.
- Seed: NOBODY (freeze tag × Odyssey "Nobody"). A kid named Nobody is the only one the Giant cannot freeze, so the winter game never ends. The twist: the winter is *him*. He stays, says "Nobody's left", the game ends, spring comes.
- Script: `stories/sunset-game/script.txt`, owner approved, 364 words by `wc -w` (the brief said 365), about 111 s at 197 wpm.

## 2. Where things stand
- Status: script approved; Giant look-dev done (PR #63, owner approved); voice NOT recorded; no previs, no animatic, no render.
- Giant: P3 + F2 + horns kits and frost letters kit are on branch `claude/giant-polish-round-2-m2yyo3`, in PR #63. Two checks in that branch's last sheet are still open: KNEEL M2 FAIL, IT contrast .239 FAIL.
- Pirate episode (`claude/gallant-ptolemy-j8rs30`) is separate and untouched.

## 3. LOCKED decisions
- Hero name: **Nobody**. Best friend: **Milo** (has never seen grass). **Grandma** pulls him inside and "doesn't look surprised" at the end.
- Rule line: "In this world, if the Giant says your name, you freeze." Echo ending: "Mine melted the whole world."
- Script approved, 364 words. Stressed words are marked `*like this*` in the file; keep them.
- Giant = **P3** upright power pose + **F2** Old Man Winter face + thick ram horns (~0.8 turn) + icicle beard + pines + blue hour, two glowing eyes. The hook frame is `review/sunset-giant/frame0-final2.png`.
- Acting: hunch only in the twist (TIRED_HUNCH). Emotion lives in medium shots (posture + eye glow) and an eye-only ECU (EYE_ECU). No tight face close-ups.
- "IT" frost mark on the Giant's chest for "It's stuck being It" (IT_MARK / itMark).
- Frost letters style **L3** (frostCall timeline).
- Named presets: HOOK_POWER, LEAN_DOWN, TIRED_HUNCH, CHEST_TAP, KNEEL_SMILE.

## 4. Branches
- `claude/giant-polish-round-2-m2yyo3` = everything Giant + frost letters (PR #63 to main). It already contains the merged `claude/frost-letters-k8nip6`.
- `claude/sunset-game-wrapup` = this script + this handoff (PR to main).

## 5. What failed + why (DO NOT REPEAT) — from docs/TASTE.md (owner verdicts)
- Googly eye with white = goofy.
- Emoji mouth line = sticker.
- Slab / box face = too rocky.
- Two symmetric top peaks = cat ears.
- Tiny head between pillar arms = archway.
- Polishing a weak base for 4 rounds = sunk cost.
- V2's sky gaps between arms and body = GOOD.
- V1's hunched mass = GOOD.
- Grey silhouette first = the process that worked.
- Hunch = weak/tired, never in the hook.
- Too big for the frame = huge; shrinking to fit = wrong trade.
- Thin horns at giant scale = wire springs / headphones.
- Gaze-down hides the eye glow.
- The Giant's face doesn't hold a tight close-up; play emotion in medium shots (posture + eye glow) and an eye-only ECU.
- Plus the permanent process rules in docs/season1/LESSONS.md (look at your own sheets, real assets only, previs before animatic, one phase per session).

## 6. Open items
- Frost-letters motion round 2: deferred to previs.
- HERO v3 beanie swap: pending the pirate merge.
- B4 winter dressing for school + home.
- B5 thaw wave (the petals / spring ending).
- Giant sheet fails still open: KNEEL M2, IT contrast .239.
- `.github/workflows/assets.yml` carries a `sunsetgiant` look-dev step from an earlier Giant commit (in PR #63); review before merge.
- `npm run golden:check` was not run (needs the farm); run it on the farm before merging PR #63.

## 7. NEXT STEP
PREVIS: one still per script line (68 lines), hook first, sequence by sequence, owner approves each sequence before any animatic. Real assets only. Runs while the owner records the voice (`stories/sunset-game/voice.flac`).
