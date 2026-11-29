#!/usr/bin/env bash
# Download the scans listed in tools/scans/sketchfab.json from Sketchfab (needs SKETCHFAB_API_TOKEN, a Sketchfab API token, in the environment),
# then shrink each one for the game: to metal-roughness materials, weld, simplify, textures to 1024 webp, Draco geometry. Output: assets/scans/<out>.glb
# Usage: tools/scans/sketchfab.sh [work dir]
set -euo pipefail
: "${SKETCHFAB_API_TOKEN:?set SKETCHFAB_API_TOKEN (a Sketchfab API token) in the environment}"
cd "$(dirname "$0")/../.."
WORK="${1:-/tmp/sketchfab}"; mkdir -p "$WORK" assets/scans
GT="${GT:-npx --yes @gltf-transform/cli@4.1.1}"
python3 - "$WORK" <<'PY' > "$WORK/list.tsv"
import json, sys
for m in json.load(open('tools/scans/sketchfab.json'))['models']: print(m['uid'], m['out'], sep='\t')
PY
while IFS=$'\t' read -r uid out; do
  [ -f "assets/scans/$out.glb" ] && { echo "have $out"; continue; }
  echo "== $out ($uid)"
  url=$(curl -sf -H "Authorization: Token $SKETCHFAB_API_TOKEN" "https://api.sketchfab.com/v3/models/$uid/download" | python3 -c 'import json,sys; d=json.load(sys.stdin); print((d.get("glb") or d.get("gltf"))["url"])')
  dir="$WORK/$out"; mkdir -p "$dir"
  curl -sfL "$url" -o "$dir/dl"
  if unzip -tq "$dir/dl" >/dev/null 2>&1; then unzip -oq "$dir/dl" -d "$dir"; src=$(ls "$dir"/*.gltf "$dir"/*.glb 2>/dev/null | head -1); else src="$dir/model.glb"; mv "$dir/dl" "$src"; fi
  $GT metalrough "$src" "$dir/m.glb"      # (some scans come in the old specular-glossiness materials, which three.js no longer reads)
  $GT weld "$dir/m.glb" "$dir/a.glb"
  $GT simplify "$dir/a.glb" "$dir/b.glb" --ratio 0.25 --error 0.002
  $GT resize "$dir/b.glb" "$dir/c.glb" --width 1024 --height 1024
  $GT webp "$dir/c.glb" "$dir/d.glb"
  $GT draco "$dir/d.glb" "assets/scans/$out.glb"
  ls -la "assets/scans/$out.glb"
done < "$WORK/list.tsv"
