#!/bin/bash
# Full rebuild. TEX=<folder with B087 B089 P149 P151 (ambientCG CC0, 1K-JPG)>  WORK=<scratch>  NODE_DIR=<folder with node_modules>
set -e; cd "$(dirname "$0")"; : ${TEX:?} ${WORK:?}; SPP=${SPP:-400}; mkdir -p $WORK/t $WORK/b data
[ "$1" = notex ] || python3 tools/textures.py $TEX $WORK/t > /dev/null
gcc -O3 -march=native -ffast-math -fopenmp tools/bake.c -lm -o $WORK/bake
node tools/export-scene.mjs $WORK/t $WORK/b/scene.bin
[ "$1" = mix ] || $WORK/bake $WORK/b/scene.bin $WORK/b $WORK/t $SPP
node --input-type=module -e "import('$PWD/src/materials.js').then(async m=>(await import('fs')).writeFileSync('$WORK/b/mix.json',JSON.stringify({...m.MIX,range:[8,14,8,8]})))"
python3 tools/combine.py $WORK/b $WORK/lm $WORK/b/mix.json
cp $WORK/lm/lm?.webp $WORK/lm/dir[01].webp data/; cp $WORK/t/*_c.jpg $WORK/t/*_n.jpg $WORK/t/sky.png $WORK/t/wet.png $WORK/t/tex.json data/; rm -f data/grain_n.jpg
node tools/build.mjs
