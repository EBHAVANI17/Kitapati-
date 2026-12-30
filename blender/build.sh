#!/bin/sh
# Rebuild all game assets. Needs a python with `bpy`, `numpy` and `Pillow`, plus @gltf-transform/cli
# (with @gltf-transform/core and extensions) installed beside it; run `node tools/lod.mjs` from that folder.
set -e; cd "$(dirname "$0")"; PY=${PY:-python3}; GTDIR=${GTDIR:?folder where @gltf-transform/cli is installed}; GT="$GTDIR/node_modules/.bin/gltf-transform"
[ -n "$SKIP_TEXTURES" ] || $PY build_textures.py > /tmp/bt.log 2>&1
$PY build_chars.py > /tmp/bc.log 2>&1 & A=$!; $PY build_world.py > /tmp/bw.log 2>&1 & B=$!; wait $A; wait $B
for n in chars world; do mv ../web/public/assets/$n.glb /tmp/$n-raw.glb; $GT quantize /tmp/$n-raw.glb ../web/public/assets/$n.glb --quantize-position 14 --quantize-normal 10 --quantize-texcoord 14 > /dev/null; done
A=$(cd ../web/public/assets && pwd); cp ../tools/lod.mjs "$GTDIR/"; cd "$GTDIR"; node lod.mjs "$A"
