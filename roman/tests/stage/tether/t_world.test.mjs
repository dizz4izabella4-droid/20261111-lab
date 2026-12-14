// Layer 2 unit tests: tether_world.js (G35).
// Runs without actors, flow, or cine. Uses real `three`.

import * as THREE from 'three';
import { buildWorld, findStaticSurface } from '../../../js/stage/tether/tether_world.js';
import { CONFIG } from '../../../js/stage/tether/tether_config.js';

const results = [];
async function runTest(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.log(`FAIL ${name}: ${err && err.message ? err.message : String(err)}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

await runTest('1_buildWorld_pc_and_phone', async () => {
  const pcWorld = buildWorld(THREE, 'pc');
  const phoneWorld = buildWorld(THREE, 'phone');

  assert(pcWorld.group && pcWorld.sections && pcWorld.lamps && pcWorld.structures, 'pc world parts');
  assert(pcWorld.staticDrawCallsMax === 16, `expected PC drawCallsMax=16, got ${pcWorld.staticDrawCallsMax}`);
  assert(phoneWorld.staticDrawCallsMax === 10, `expected Phone drawCallsMax=10, got ${phoneWorld.staticDrawCallsMax}`);
  assert(pcWorld.texBytes > phoneWorld.texBytes, 'PC texture bytes > Phone texture bytes');
  assert(pcWorld.staticBoxes.length === 48 + 5 + 6 + 5, `expected 64 static boxes, got ${pcWorld.staticBoxes.length}`);

  pcWorld.dispose();
  phoneWorld.dispose();
});

await runTest('2_ribbon_lod_and_lamp_shader_update', async () => {
  const world = buildWorld(THREE, 'pc');
  const cam = new THREE.Vector3(0, -5000, 100);
  world.sections.update(cam);
  world.lamps.update(12.5, 0.5);
  assert(world.lamps.mat.uniforms.uTime.value === 12.5, 'lamp uTime');
  assert(world.lamps.mat.uniforms.uUpChase.value === 0.5, 'lamp uUpChase');
  world.dispose();
});

await runTest('3_findStaticSurface_ribbon_node_station_terminal', async () => {
  const pt = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const st = { found: false, bestD: 0, isRibbon: false };
  const reach = CONFIG.player.radius + CONFIG.player.standMargin + CONFIG.player.standEps;

  // Ribbon +Z face
  findStaticSurface(0, -3000, 9.0, reach, pt, nrm, vel, st);
  assert(st.found && st.isRibbon, 'expected ribbon surface');
  assert(nrm.z === 1 && pt.z === 1, 'expected +Z normal at z=1');

  // Node top (y = -2000 + 20 = -1980)
  findStaticSurface(40, -1974, 0, reach, pt, nrm, vel, st);
  assert(st.found && !st.isRibbon, 'expected node top');
  assert(nrm.y === 1 && pt.y === -1980, 'expected +Y normal at y=-1980');

  // Station hub top (y = 230)
  findStaticSurface(0, 236, 0, reach, pt, nrm, vel, st);
  assert(st.found && !st.isRibbon && pt.y === 230 && nrm.y === 1, 'expected station hub top');

  // Terminal top (y = -12070)
  findStaticSurface(50, -12064, 50, reach, pt, nrm, vel, st);
  assert(st.found && !st.isRibbon && pt.y === -12070 && nrm.y === 1, 'expected terminal top');

  // Open space (no surface)
  findStaticSurface(500, -3000, 500, reach, pt, nrm, vel, st);
  assert(!st.found, 'expected no surface in open space');
});

const allPassed = results.every((r) => r.ok);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
