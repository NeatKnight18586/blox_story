#!/bin/sh
# PREVIS vo-sheet: node scripts/v2/brief2spec.js --story 99nights && node stories/99nights/previs.js → render every row → cells → ≤ 1600 px sheets
set -e; cd "$(dirname "$0")/../.."
node stories/99nights/previs.js && node stories/99nights/vorender.js "$@" && python3 stories/99nights/vosheet.py && python3 scripts/v2/sheet.py stories/99nights/build/vocells --every-sec 0.0001 --fps 1 --labels stories/99nights/build/shots.json --max 6 --out review/99nights/vo-sheet.png
