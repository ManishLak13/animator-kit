#!/bin/bash
# Usage: bash scripts/import-kenney.sh <folder holding the unzipped Kenney kits>
# Copies the 26 models the templates use into public/bridge/kenney/ and lists any still missing.
SRC="${1:?give the folder with the unzipped kits}"; DEST="$(dirname "$0")/../public/bridge/kenney"; mkdir -p "$DEST"
miss=0
for n in tree_oak tree_default tree_detailed tree_fat tree_cone tree-high-round tree plant_bushLarge plant_bushDetailed plant_bush hedge flower_redA flower_yellowA flower_purpleA grass_large grass lily_large lantern cart stall-red stall-green stall-bench banner-red banner-green windmill canoe; do
  f="$(find "$SRC" -type f -name "$n.glb" | head -1)"
  if [ -n "$f" ]; then cp "$f" "$DEST/"; else echo "missing: $n"; miss=$((miss+1)); fi
done
t="$(find "$SRC" -type f -path "*GLB format/Textures/colormap.png" | head -1)"
[ -n "$t" ] && mkdir -p "$DEST/Textures" && cp "$t" "$DEST/Textures/"   # the town models need this
echo "Done, $miss missing."
