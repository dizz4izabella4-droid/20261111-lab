// Layer 3 (actors) unit test: tests carrier, fighters, missiles, barrier clipping, and hit routing without flow.
// Run: node roman/tests/stage/ocean/t_actors.test.mjs

import * as THREE from 'three';
import { SUN_DIR, FANS, VENT, toWorld } from '../../../js/stage/ocean/ocean_math.js';
import { createOceanActors } from '../../../js/stage/ocean/ocean_actors.js';

let allPassed = true;

function test(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (e) {
    allPassed = false;
    console.log(`FAIL ${name}: ${e.message}`);
  }
}

function check(cond, msg) { if (!cond) throw new Error(msg); }

test('barrier clips outside beams, passes inside beams, and drops after 4 emitters die', () => {
  const actors = createOceanActors(THREE, { pc: true });
  actors.syncPose(0, 0);

  const em0 = actors.carrier.parts.emitters[0];
  const outside = toWorld(actors.pose, new THREE.Vector3(0, 900, 1400), new THREE.Vector3());
  const dirOut = new THREE.Vector3().subVectors(em0.pos, outside);
  const Lout = dirOut.length();
  dirOut.multiplyScalar(1 / Lout);
  check(actors.beamClip(outside, dirOut, Lout) < Lout, 'outside beam should clip');

  const inside = toWorld(actors.pose, new THREE.Vector3(0, 95, 0), new THREE.Vector3());
  const dirIn = new THREE.Vector3().subVectors(em0.pos, inside);
  const Lin = dirIn.length();
  dirIn.multiplyScalar(1 / Lin);
  check(Math.abs(actors.beamClip(inside, dirIn, Lin) - Lin) < 1e-4, 'inside beam should not clip');

  const events = [];
  const onEvent = (type, payload) => events.push({ type, payload });
  for (let i = 0; i < 4; i++) actors.kill(actors.carrier.parts.emitters[i], null, onEvent);

  check(actors.state.barrierUp === false, 'barrier down after 4 emitters');
  check(events.filter((e) => e.type === 'emitter_down').length === 4, '4 emitter_down events');
  check(events.filter((e) => e.type === 'barrier_down').length === 1, '1 barrier_down event');
  check(Math.abs(actors.beamClip(outside, dirOut, Lout) - Lout) < 1e-4, 'unclipped once barrier down');
  actors.dispose();
});

test('beam routes vent vs hull armor and open vs closed fans', () => {
  const actors = createOceanActors(THREE, { pc: true });
  actors.configureForPhase(4);
  actors.syncPose(0, 0);
  actors.rebuildTargetLists();

  const events = [];
  const onEvent = (type, payload) => events.push({ type, payload });

  // Thick beam on hull outside vent -> armor_hold, 0 kills
  const hullFrom = toWorld(actors.pose, new THREE.Vector3(60, 260, 150), new THREE.Vector3());
  const hullTgt = toWorld(actors.pose, new THREE.Vector3(60, 60, 150), new THREE.Vector3());
  const hullDir = new THREE.Vector3().subVectors(hullTgt, hullFrom).normalize();
  const hk = actors.beam(hullFrom, hullDir, 400, 6, false, 1 / 60, null, onEvent);
  check(hk === 0 && events.some((e) => e.type === 'armor_hold'), 'hull thick shot emits armor_hold');

  // Thick beam into open vent -> vent_hit, 1 kill
  const ventFrom = toWorld(actors.pose, new THREE.Vector3(VENT.x, 260, VENT.z), new THREE.Vector3());
  const ventTgt = toWorld(actors.pose, new THREE.Vector3(VENT.x, VENT.y, VENT.z), new THREE.Vector3());
  const ventDir = new THREE.Vector3().subVectors(ventTgt, ventFrom).normalize();
  const vk = actors.beam(ventFrom, ventDir, 400, 6, false, 1 / 60, null, onEvent);
  check(vk === 1 && actors.state.ventHit && events.some((e) => e.type === 'vent_hit'), 'vent thick shot emits vent_hit');

  // Fan closed vs open
  actors.configureForPhase(3);
  actors.syncPose(0, 0);
  const fan0 = actors.carrier.parts.fans[0];
  fan0.open = false;
  const fFrom = toWorld(actors.pose, new THREE.Vector3(FANS[0].x, -260, FANS[0].z), new THREE.Vector3());
  const fDir = new THREE.Vector3().subVectors(fan0.pos, fFrom).normalize();
  actors.beam(fFrom, fDir, 300, 8, false, 1 / 60, null, onEvent);
  check(fan0.alive === true, 'closed fan takes no damage');

  fan0.open = true;
  const fk = actors.beam(fFrom, fDir, 300, 8, false, 1 / 60, null, onEvent);
  check(fk === 1 && !fan0.alive, 'open fan destroyed');
  actors.dispose();
});

test('rinFoes excludes carrier parts and fighters inside barrier; sun breaks missile lock', () => {
  const actors = createOceanActors(THREE, { pc: true });
  actors.syncPose(0, 0);
  actors.launchWave(4, 1);

  // Put fighter 0 inside barrier, fighter 1 outside barrier
  toWorld(actors.pose, new THREE.Vector3(0, 95, 0), actors.fighters.fighters[0].pos);
  toWorld(actors.pose, new THREE.Vector3(0, 1500, 0), actors.fighters.fighters[1].pos);
  actors.rebuildTargetLists();

  check(actors.rinFoes.every((t) => t.kind === 'fighter'), 'rinFoes contains fighters only');
  check(!actors.rinFoes.includes(actors.fighters.fighters[0]), 'fighter inside barrier excluded from rinFoes');
  check(actors.rinFoes.includes(actors.fighters.fighters[1]), 'fighter outside barrier included in rinFoes');

  let sunBroke = false;
  const pPos = new THREE.Vector3(0, 2600, 0);
  const mPos = new THREE.Vector3(-SUN_DIR.x * 700, 2600 - SUN_DIR.y * 700, -SUN_DIR.z * 700);
  const m = actors.fighters.spawnMissile(mPos, new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z));
  actors.updateFighters(1 / 60, {
    playerPos: pPos,
    playerVel: new THREE.Vector3(),
    playerQuickDodged: false,
    haruPos: null,
    carrierPos: actors.pose.pos,
    allowMissiles: false,
    ctx: null,
    onSunBreak: () => { sunBroke = true; },
    onFirstMissile: null,
    burst: actors.burst,
  });
  check(m.lost === true && sunBroke === true, 'missile broke lock on sun');
  actors.dispose();
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
