// Layer 2 (world) unit test: builds world (PC & Phone) without actors, cine, or flow.
// Run: node roman/tests/stage/ocean/t_world.test.mjs

import * as THREE from 'three';
import { CONFIG, TIER } from '../../../js/stage/ocean/ocean_config.js';
import { buildWorld } from '../../../js/stage/ocean/ocean_world.js';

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

test('buildWorld PC builds sea, clouds, stage, 7 perfPoints, and ground=400', () => {
  const world = buildWorld(THREE, 'pc', { renderer: null });
  check(world.ground(0, 0, 1000) === CONFIG.floor.y, 'ground should return 400');
  check(Array.isArray(world.perfPoints) && world.perfPoints.length === 7, '7 perfPoints');
  check(Number.isFinite(world.yaw), 'finite yaw');
  check(world.clouds.clusters.length === TIER.pc.cloudClusters, 'PC cluster count');
  check(world.clouds.cloudMask != null, 'PC has cloud shadow mask');
  check(world.sea.tris === TIER.pc.seaSegX * TIER.pc.seaSegY * 2, 'PC sea tris');
  world.dispose();
});

test('buildWorld Phone uses phone tier and disables cloud shadow mask', () => {
  const world = buildWorld(THREE, 'phone', { renderer: null });
  check(world.clouds.clusters.length === TIER.phone.cloudClusters, 'Phone cluster count');
  check(world.clouds.cloudMask === null, 'Phone has no cloud shadow mask');
  check(world.sea.tris === TIER.phone.seaSegX * TIER.phone.seaSegY * 2, 'Phone sea tris');
  world.dispose();
});

test('in-cloud white-out boosts fog density and triggers cloud sfx once on entry', () => {
  const world = buildWorld(THREE, 'pc', { renderer: null });
  const c0 = world.clouds.clusters[0];
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 40000);
  cam.position.set(c0.x, c0.y, c0.z);

  const sfxLog = [];
  const sfx = (kind) => sfxLog.push(kind);
  for (let i = 0; i < 30; i++) world.update(0.05, cam, cam.position.y * 0.001, sfx);

  check(world.clouds.insideCloud === true, 'insideCloud should be true');
  check(sfxLog.filter((k) => k === 'cloud').length === 1, 'cloud sfx fired once');
  check(world.stage.fogU.density.value > world.baseFogDensity * 35, 'fog density boosted ~x40');

  cam.position.set(0, 8000, 0);
  for (let i = 0; i < 30; i++) world.update(0.05, cam, cam.position.y * 0.001, sfx);
  check(world.clouds.insideCloud === false, 'insideCloud cleared outside');
  world.dispose();
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
