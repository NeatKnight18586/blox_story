# CLAUDE.md — blox_story engine
Read docs/season1/LESSONS.md (§0: reel first, docs/CAMERA.md, docs/STORYBOARD.md = storyboard first, docs/MOTION.md = every cut moves) (mistakes we never repeat) and NEXT.md (the one-page brief: goal, look, camera, process, where we are) first, then ONLY the files your prompt names. Other docs (RULEBOOK.md, docs/PRODUCTION.md, docs/STUDY_VOLZE.md, docs/STORY_CRAFT.md, docs/LIBRARY.md) are reference: open only the section your prompt names. The old long state log is docs/archive/NEXT-log-2026-12.md. Old briefs/specs are in docs/archive/ (reference only).

- Find code via CODEMAP.md (`npm run codemap`) + `grep -n`; reusable pieces: docs/LIBRARY.md (add one line per new piece).
- Frozen: `stories/names100/**`, `production/render.js`, existing module behaviour; extend via new opt-in options. `npm test` stays green.
- STYLE LOCK (V9, R2c): the look, hero, crowd palette, faces, camera kit and movement are frozen for the next 6 episodes (docs/STYLE_LOCK.md). Engine changes only as new opt-in options, with the owner's approval, and `npm run golden:check` (farm) must stay green; episodes change the world only.
- Never read `evidence/`; look only at contact sheets ≤ 1600 px (`scripts/v2/sheet.py`). No labels on people/objects (Season 1).
- Commit source, `cues.json`, the voice file and `review/<slug>/`; never `stories/*/build/` or `renders/`. Brand: no Roblox logo.

## Folder map
- `engine/`: episode.html/.js renderer, timeline.js, plancheck*.js, camera.js, camtpl.js (camera templates), r6.js (R6 rig), look.js.
- `avatar-style/` actors, faces, hair, clothing; `parts/` primitives, materials, terrain, vegetation, props, `parts/locations/` saved sets.
- `cast/` hero + troupe data; `beasts/` creature specs; `scripts/v2/` pipeline tools; `tests/v2/` pure-logic tests.
- `stories/<slug>/`: script.txt, voice.flac, cues.json, episode.json, world.js (`build/` ignored); `review/<slug>/` owner review material.
- Legacy/frozen: `avatar/`, `production/`, `studio/`, `stories/names100/`. State: PROGRESS.md (this phase), docs/RESULTS.md, docs/season1/STATE.md.
Git identity is automatic (.claude/settings.json + scripts/git-identity.sh). Every report ends with `git log -1 --format='%an <%ae>'`. Keep the Claude Co-Authored-By trailer.
If the author is not the owner, fix it before pushing.
