// Layer 3 unit tests: tether_actors.js + tether_actors_mesh.js (G35).
// Runs actors completely without flow or cine. Uses real `three`.

import * as THREE from 'three';
import { buildActorMeshes, TetherActors } from '../../../js/stage/tether/tether_actors.js';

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

function makeActors() {
  const group = new THREE.Group();
  const meshes = buildActorMeshes(THREE);
  group.add(meshes.car.group, meshes.drill.root);
  for (const c of meshes.cutters) group.add(c.group);
  const actors = new TetherActors(THREE, meshes, {
    group,
    base: new THREE.Vector3(0, 0, 360000),
    pc: true,
  });
  actors.init();
  return { actors, meshes };
}

await runTest('1_cutter_shield_turn_and_beam_hit', async () => {
  const { actors, meshes } = makeActors();
  const c0 = actors.cutters[0];
  c0.s = 0;

  const pBehind = new THREE.Vector3(0, c0.y, 13 - 200);
  const haruFar = new THREE.Vector3(1000, c0.y, 1000);
  for (let i = 0; i < 60; i++) {
    actors.clearEvents();
    actors.updateCutters(1 / 60, pBehind, true, haruFar, 2);
  }
  assert(Math.abs(Math.abs(c0.s) - 0.8) <= 0.01, `expected ~0.8 rad turn, got ${Math.abs(c0.s)}`);

  // Thick laser on front shield spins by PI/2 and sets events.shieldSpin
  c0.s = 0;
  actors.clearEvents();
  const hp0 = c0.hp;
  actors.hitBeam(new THREE.Vector3(0, c0.y, 13 + 150), new THREE.Vector3(0, 0, -1), 300, 12, false);
  assert(c0.hp === hp0, 'front shield must block damage');
  assert(actors.events.shieldSpin === true, 'expected shieldSpin event');
  assert(Math.abs(c0.s - Math.PI / 2) < 1e-4, 'expected PI/2 spin');

  // Thick laser from behind destroys cutter and increments cutterDownCount
  c0.s = 0;
  actors.clearEvents();
  const broken = actors.hitBeam(new THREE.Vector3(0, c0.y, 13 - 150), new THREE.Vector3(0, 0, 1), 300, 12, false);
  assert(broken === 1 && !c0.alive && actors.events.cutterDownCount === 1, 'expected cutter destroyed');

  actors.dispose();
  meshes.dispose();
});

await runTest('2_car_braking_and_surface', async () => {
  const { actors, meshes } = makeActors();
  actors.releaseCar();

  let t = 0;
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 5; i++) {
    t += dt;
    actors.clearEvents();
    actors.updateCar(dt, t);
  }
  assert(actors.carVy < -50 && actors.carY < -7000, 'car should accelerate downward');

  // Destroy all 4 brake bolts
  actors.clearEvents();
  for (const b of actors.car.bolts) actors.killTarget(b, new THREE.Vector3());
  assert(actors.events.boltHit === true, 'expected boltHit event');

  let stoppedEvent = false;
  for (let i = 0; i < 60 * 10; i++) {
    t += dt;
    actors.clearEvents();
    actors.updateCar(dt, t);
    if (actors.events.carStop) stoppedEvent = true;
    if (actors.carStopped) break;
  }
  assert(actors.carStopped && stoppedEvent, 'car should stop with carStop event');

  // Car top surface check
  const pt = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const st = { found: false, bestD: 10.5, isRibbon: false };
  actors.findCarSurface(0, actors.carY + 45, 0, pt, nrm, vel, st);
  assert(st.found && nrm.y === 1 && Math.abs(pt.y - (actors.carY + 40)) < 1e-4, 'expected car top surface');

  actors.dispose();
  meshes.dispose();
});

await runTest('3_drill_clamps_swing_core_and_burn', async () => {
  const { actors, meshes } = makeActors();
  let clampSays = 0;
  for (let i = 0; i < 4; i++) {
    actors.clearEvents();
    actors.killTarget(actors.drill.clamps[i], new THREE.Vector3());
    clampSays += actors.events.clampSayCount;
  }
  assert(clampSays === 2, `expected 2 clampSayCount (1st and 4th), got ${clampSays}`);

  let t = 0;
  let coreOpenedEvent = false;
  const pLocal = new THREE.Vector3(0, -11600, 400);
  for (let i = 0; i < 60 * 4; i++) {
    t += 1 / 60;
    actors.clearEvents();
    actors.updateDrill(1 / 60, t, pLocal, null, true, []);
    if (actors.events.coreOpen) coreOpenedEvent = true;
  }
  assert(actors.coreOpen && coreOpenedEvent, 'expected coreOpen event within 4 s');

  // Thin laser cannot hit core; thick laser can
  const cp = actors.updateCoreLocal().clone();
  const origin = cp.clone().add(new THREE.Vector3(0, 0, 150));
  const dir = new THREE.Vector3(0, 0, -1);
  actors.clearEvents();
  assert(actors.hitBeam(origin, dir, 300, 12, true) === 0, 'thin laser must not hit core');
  actors.clearEvents();
  assert(actors.hitBeam(origin, dir, 300, 18, false) >= 1 && actors.events.coreHit, 'thick laser must hit core');

  let burnEvent = false;
  for (let i = 0; i < 60 * 4; i++) {
    t += 1 / 60;
    actors.clearEvents();
    actors.updateDrill(1 / 60, t, pLocal, null, true, []);
    if (actors.events.drillBurn) burnEvent = true;
  }
  assert(burnEvent, 'expected drillBurn event after 3 s of fall');

  // Verify rinFoes never contains non-swarm targets
  for (const f of actors.rinFoes) {
    assert(f.kind === 'swarm', `expected only swarm in rinFoes, got ${f.kind}`);
  }

  actors.dispose();
  meshes.dispose();
});

const allPassed = results.every((r) => r.ok);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
