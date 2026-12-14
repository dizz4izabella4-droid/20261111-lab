// Run: node roman/tests/stage/landship/t_world.test.mjs
// Layer 2 (world) unit test: shape, materials, and static world builder without actors or flow.

import * as THREE from 'three';
import { CONFIG } from '../../../js/stage/landship/landship_config.js';
import { buildWorld, getPerfPoints } from '../../../js/stage/landship/landship_world.js';
import { makeMaterials } from '../../../js/stage/landship/landship_world_materials.js';
import { duneH, groundH, pathH, rockTop, ROCKS, SHIP_X0, WRECKS } from '../../../js/stage/landship/landship_world_shape.js';

let allPassed = true;

async function test(name, fn) {
  try {
    await fn();
    console.log(`PASS | ${name}`);
  } catch (e) {
    allPassed = false;
    console.log(`FAIL | ${name} — ${e.message}`);
  }
}

function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

await test('world shape functions are consistent and deterministic', () => {
  check(groundH(SHIP_X0, 0) === pathH(SHIP_X0), 'corridor centre must equal pathH');
  const h = duneH(1234, -567);
  check(Number.isFinite(h) && h >= 0 && h <= 53, `duneH out of range: ${h}`);
  check(rockTop(ROCKS[0]) === groundH(ROCKS[0].x, ROCKS[0].z) + ROCKS[0].h, 'rockTop formula');
  check(WRECKS.length === CONFIG.wrecks.length, 'wrecks count');
});

await test('makeMaterials builds PC and phone material sets cleanly', () => {
  const pcMats = makeMaterials(THREE, {}, true, null);
  check(pcMats.sand && pcMats.steel && pcMats.paint && pcMats.brass, 'missing pc core mats');
  check(pcMats.glow && pcMats.glow.hub && pcMats.glow.lamp && pcMats.glow.bridge, 'missing glow mats');
  check(Array.isArray(pcMats.storm) && pcMats.storm.length === 3, 'storm layer count');
  pcMats.dispose();

  const phoneMats = makeMaterials(THREE, {}, false, null);
  check(phoneMats.treadTex.image.width === 128, `phone tread size=${phoneMats.treadTex.image.width}`);
  phoneMats.dispose();
});

await test('buildWorld builds static desert world, boxes, furrows, and perf points', async () => {
  const world = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
  check(world.stage && world.mats && world.group, 'missing stage/mats/group');
  check(Array.isArray(world.boxes) && world.boxes.length >= WRECKS.length + ROCKS.length, `boxes=${world.boxes.length}`);
  check(world.perfPoints.length === 6, `perfPoints=${world.perfPoints.length}`);
  check(getPerfPoints().length === 6, 'getPerfPoints count');

  // Advancing furrows moves geometry without throwing
  world.furrows.advance(SHIP_X0 + 100);
  world.dispose();
});

await test('buildWorld builds phone tier with blob shadow and no heat haze', async () => {
  const world = await buildWorld(THREE, { pc: false, phone: true, renderer: null });
  check(world.blobShadow !== null, 'expected blobShadow on phone');
  check(world.heatHaze === null, 'expected no heatHaze on phone');
  world.dispose();
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
