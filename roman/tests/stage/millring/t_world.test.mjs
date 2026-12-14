// t_world.test.mjs — Layer 2 (world) unit tests for `millring` (G36).
// Tests buildWorld (plant, belt, lights, collider shapes, deterministic seed) without actors or flow.

import * as THREE from 'three';
import { Collider } from '../../../js/stage/stage_collide.js';
import { CONFIG } from '../../../js/stage/millring/millring_config.js';
import {
  buildWorld,
  distPointToSegment,
  distPointToSlugLane,
} from '../../../js/stage/millring/millring_world.js';

let allPassed = true;
function report(num, name, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} (${num}) ${name}${detail ? ' — ' + detail : ''}`);
}

function runTests() {
  // (1) buildWorld PC builds plant (18 meshes, 3 drives, 18 turret anchors, 6 flak anchors) & collider <= 400 shapes
  {
    const w = buildWorld(THREE, { pc: true });
    const col = new Collider(THREE);
    const handles = w.plant.colliderShapes(col);
    const ok =
      w.plant.meshes.length === 18 &&
      w.plant.drives.length === 3 &&
      w.plant.turretAnchors.length === 18 &&
      w.plant.flakAnchors.length === 6 &&
      handles.drives.length === 3 &&
      handles.turrets.length === 18 &&
      handles.core !== null &&
      col.shapeCount <= 400;
    report(1, 'PC world plant structure and collider budget (<= 400 shapes)', ok, `meshes=${w.plant.meshes.length}, shapes=${col.shapeCount}`);
    col.dispose();
    w.dispose();
  }

  // (2) buildWorld Phone stays within collider budget (<= 200 shapes)
  {
    const w = buildWorld(THREE, { pc: false });
    const col = new Collider(THREE);
    w.plant.colliderShapes(col);
    const ok = col.shapeCount <= 200 && col.shapeCount > 0;
    report(2, 'Phone world collider budget (<= 200 shapes)', ok, `shapes=${col.shapeCount}`);
    col.dispose();
    w.dispose();
  }

  // (3) Belt rock placement is deterministic (seed 4401) and respects slug lane & spawn line exclusions
  {
    const w1 = buildWorld(THREE, { pc: true, seed: 4401 });
    const w2 = buildWorld(THREE, { pc: true, seed: 4401 });
    const sp = CONFIG.spawn.pos;
    let violations = 0;
    for (const rec of w1.belt.placements) {
      const [x, y, z] = rec.pos;
      if (distPointToSlugLane(x, y, z) < CONFIG.belt.slugLaneClear) violations++;
      if (distPointToSegment(x, y, z, sp[0], sp[1], sp[2], 0, 0, 0) < CONFIG.belt.spawnLineClear) violations++;
    }
    const sameCount = w1.belt.placements.length === w2.belt.placements.length;
    const sameFirst = sameCount && w1.belt.placements.length > 0 &&
      w1.belt.placements[0].pos[0] === w2.belt.placements[0].pos[0] &&
      w1.belt.placements[0].pos[2] === w2.belt.placements[0].pos[2];
    report(3, 'Belt placement is deterministic and respects exclusions', violations === 0 && sameFirst, `count=${w1.belt.placements.length}, violations=${violations}`);
    w1.dispose();
    w2.dispose();
  }

  // (4) Plant visual state setters (shutter, hatch, lamps, rail, setDriveDestroyed) operate cleanly
  {
    const w = buildWorld(THREE, { pc: true });
    w.plant.shutter.setOpen(0.75);
    w.plant.drives[0].hatch.setOpen(1);
    w.plant.lamps.setMode('emergency', 1.2);
    w.plant.rail.setState('chase', 1.2);
    w.plant.setDriveDestroyed(1);
    const ok =
      Math.abs(w.plant.shutter.open - 0.75) < 1e-6 &&
      w.plant.drives[0].open === 1 &&
      w.plant.lamps.mode === 'emergency' &&
      w.plant.drives[1].destroyed === true &&
      w.plant.drives[1].hp === 0;
    report(4, 'Plant state setters update shutter, hatch, lamps, rail, and drive damage', ok);
    w.dispose();
  }

  console.log(`ALL_PASSED=${allPassed ? 'true' : 'false'}`);
  if (!allPassed) process.exitCode = 1;
}

runTests();
