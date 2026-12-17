// Layer 2 (world) unit test for "canyon" (WHITE VEIN).
// Tests world shape, materials, and buildWorld independently of actors/cine/flow/game.
// Run: node roman/tests/stage/canyon/t_world.test.mjs

import * as THREE from 'three';
import {
  PORT_Z,
  FLOOR_Y,
  cx,
  sOfZ,
  zOfS,
  width,
  floorAt,
  wallBoxesAt,
  BOX_MAX,
} from '../../../js/stage/canyon/canyon_world_shape.js';
import {
  buildWorld,
  transformHakuroPoint,
  transformHakuroBox,
  buildPerfPoints,
} from '../../../js/stage/canyon/canyon_world.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

// 1. Shape basics & wallBoxesAt
{
  const z = zOfS(1400);
  const sBack = sOfZ(z);
  const out = new Float64Array(BOX_MAX * 6);
  const n = wallBoxesAt(cx(z), z, out);
  const ok = Math.abs(sBack - 1400) < 1e-4
    && width(4500) === 120
    && floorAt(cx(zOfS(10000)), zOfS(10000)) === FLOOR_Y
    && n > 0 && n <= BOX_MAX;
  report('World shape functions & wallBoxesAt', ok, `n=${n}`);
}

// 2. buildWorld(THREE, 'pc') builds all static scenery & colliders
{
  const w = buildWorld(THREE, 'pc');
  const unstableCount = w.arches.filter((a) => a.unstable).length;
  const ok = w.segments.length === 48
    && w.arches.length === 0   // [2026-12-17] 氷のアーチは外した
    && unstableCount === 0
    && w.shelves.length === 6
    && w.caves.length === 3
    && w.colliders === w.staticBoxes
    && w.staticBoxes.length >= 8
    && w.floes.count > 0;

  // LOD update near mouth vs far
  w.update(new THREE.Vector3(0, 120, -100));
  const nearLod = w.segments[0].lod;
  const farVis = w.segments[47].mesh.visible;
  w.dispose();
  w.mats.dispose();
  report('buildWorld(THREE, "pc") scenery, colliders & LOD', ok && nearLod === 0, `segs=${w.segments.length} nearLod=${nearLod} farVis=${farVis}`);
}

// 3. buildWorld(THREE, 'phone') uses coarser tier counts
{
  const w = buildWorld(THREE, 'phone');
  const ok = w.segments.length === 48
    && w.segments[0].lod === 1
    && w.floes.count <= 40;
  w.dispose();
  w.mats.dispose();
  report('buildWorld(THREE, "phone") uses phone tier LOD and floe budget', ok, `lod=${w.segments[0].lod} floes=${w.floes.count}`);
}

// 4. Hakuro transform helpers & perf points
{
  const pt = transformHakuroPoint(100, 40, -50, PORT_Z);
  const ptOk = pt[0] === -50 && pt[1] === 40 && pt[2] === PORT_Z - 100;
  const box = transformHakuroBox([10, 0, -20, 30, 50, 40], PORT_Z);
  const boxOk = box[0] === -20 && box[3] === 40 && box[1] === 0 && box[4] === 50
    && box[2] === PORT_Z - 30 && box[5] === PORT_Z - 10;
  const pts = buildPerfPoints();
  const orderOk = pts.length === 6 && pts.map((p) => p.id).join(',') === '1,2,3,6,4,5';
  report('Hakuro transforms and 6 perf measurement points', ptOk && boxOk && orderOk);
}

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
