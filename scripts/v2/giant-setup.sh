#!/usr/bin/env bash
# scripts/v2/giant-setup.sh — RIG-1 farm setup for scripts/v2/giant.py (assets.yml request word `rig1`). Into <dir> (an actions/cache path):
#   Blender 4.2 LTS (official tarball; the apt package is older), the MPFB extension zip (extensions.blender.org API, fallback: the GitHub release asset),
#   the MakeHuman system assets CC0 pack (never the CC-BY pack). Writes BLENDER=<path> MPFB_ZIP=<path> PACK=<path> to <dir>/env.sh.
# Every download is paced + retried; a missing piece is a hard FAIL naming it.
set -euo pipefail
D=${1:-renders/cache/rig1}; mkdir -p "$D"; cd "$D"
get() { for i in 1 2 3 4; do curl -fsSL --retry 2 -A 'blox-story-farm/1.0' -o "$2.part" "$1" && mv "$2.part" "$2" && return 0; sleep $((i*10)); done; return 1; }
# Blender 4.2 LTS: newest 4.2.x that exists
if ! ls blender-4.2*/blender >/dev/null 2>&1; then
  for n in 15 14 13 12 11 10 9 8 7 6 5 4 3 2 1 0; do f="blender-4.2.$n-linux-x64.tar.xz"
    if curl -fsI "https://download.blender.org/release/Blender4.2/$f" >/dev/null 2>&1; then get "https://download.blender.org/release/Blender4.2/$f" "$f" && tar xf "$f" && rm -f "$f" && break; fi; done
fi
BL=$(ls -d "$PWD"/blender-4.2*/blender | head -1) || { echo "FAIL: Blender 4.2 LTS tarball not found"; exit 1; }
"$BL" --version | head -1
# MPFB extension zip
if [ ! -s mpfb.zip ]; then
  url=$(curl -fsSL -A 'blox-story-farm/1.0' 'https://extensions.blender.org/api/v1/extensions/?blender_version=4.2.0' | python3 -c "import json,sys; d=json.load(sys.stdin); print(next((e['archive_url'] for e in d.get('data', []) if e.get('id') == 'mpfb'), ''))" || true)
  [ -n "$url" ] || url=$(curl -fsSL 'https://api.github.com/repos/makehumancommunity/mpfb2/releases/latest' | python3 -c "import json,sys; d=json.load(sys.stdin); print(next((a['browser_download_url'] for a in d.get('assets', []) if a['name'].endswith('.zip')), ''))" || true)
  [ -n "$url" ] || { echo "FAIL: MPFB extension zip not found (extensions.blender.org, GitHub releases)"; exit 1; }
  echo "MPFB from $url"; get "$url" mpfb.zip
fi
# MakeHuman system assets, CC0 pack only
if ! ls makehuman_system_assets_cc0*.zip >/dev/null 2>&1; then
  B=http://files.makehumancommunity.org/asset_packs/makehuman_system_assets
  for u in "$B/makehuman_system_assets_cc0.zip" $(curl -fsSL "$B/" 2>/dev/null | grep -oiE 'href="[^"]*cc0[^"]*\.zip"' | sed 's/href="//;s/"$//' | sed "s#^\([^h]\)#$B/\1#"); do
    get "$u" makehuman_system_assets_cc0.zip && break; done
fi
PK=$(ls "$PWD"/makehuman_system_assets_cc0*.zip 2>/dev/null | head -1) || true
[ -n "${PK:-}" ] || { echo "FAIL: makehuman_system_assets CC0 pack not found under files.makehumancommunity.org/asset_packs"; exit 1; }
# MPFB's asset licence (base mesh / targets / rigs): not inside the extension zip, so take it from the repository at the SAME release tag as the zip
MV=$(unzip -p mpfb.zip blender_manifest.toml 2>/dev/null | sed -n 's/^version *= *"\([^"]*\)".*/\1/p' | head -1)
echo "MPFB version $MV"
if [ -n "$MV" ] && [ ! -s "mpfb-LICENSE.ASSETS-$MV.md" ]; then get "https://raw.githubusercontent.com/makehumancommunity/mpfb2/v$MV/LICENSE.ASSETS.md" "mpfb-LICENSE.ASSETS-$MV.md" || true; fi
ML="$PWD/mpfb-LICENSE.ASSETS-$MV.md"; [ -s "$ML" ] && head -1 "$ML" || echo "WARN: MPFB LICENSE.ASSETS.md for v$MV not fetched (giant.py will FAIL on it)"
ls -la "$PK" mpfb.zip
{ echo "BLENDER=$BL"; echo "MPFB_ZIP=$PWD/mpfb.zip"; echo "PACK=$PK"; echo "MPFB_LIC=$ML"; } > env.sh   # source it in the same step ($GITHUB_ENV only reaches later steps)
