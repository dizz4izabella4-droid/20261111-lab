// Layer 1 unit tests: tether_config.js (G35).
// Verifies plain frozen data, zero functions, and canonical PC/Phone tier values.

import { CONFIG, TIER } from '../../../js/stage/tether/tether_config.js';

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

function walkObject(obj, path, visitor) {
  visitor(obj, path);
  if (obj && typeof obj === 'object') {
    for (const key of Object.keys(obj)) {
      walkObject(obj[key], `${path}.${key}`, visitor);
    }
  }
}

await runTest('1_frozen_and_no_functions', async () => {
  walkObject(CONFIG, 'CONFIG', (val, path) => {
    assert(typeof val !== 'function', `function found at ${path}`);
    if (val && typeof val === 'object') {
      assert(Object.isFrozen(val), `not frozen at ${path}`);
    }
  });
  walkObject(TIER, 'TIER', (val, path) => {
    assert(typeof val !== 'function', `function found at ${path}`);
    if (val && typeof val === 'object') {
      assert(Object.isFrozen(val), `not frozen at ${path}`);
    }
  });
});

await runTest('2_core_stage_and_structure_numbers', async () => {
  assert(CONFIG.stage.id === 'tether', 'stage id');
  assert(CONFIG.stage.radius === 16000, 'radius');
  assert(CONFIG.stage.gravity === 0, 'gravity');
  assert(CONFIG.stage.space === true, 'space');
  assert(CONFIG.ribbon.sectionCount === 48 && CONFIG.ribbon.sectionLen === 250, 'ribbon sections');
  assert(CONFIG.ribbon.lampCount === 240, 'lamp count');
  assert(CONFIG.structures.nodeYs.length === 5, '5 nodes');
  assert(CONFIG.cutters.ys.length === 5, '5 cutters');
  assert(CONFIG.car.startY === -7000 && CONFIG.car.boltOffsets.length === 4, 'car start & 4 bolts');
  assert(CONFIG.drill.legCount === 6 && CONFIG.drill.clampsToSwing === 4, 'drill 6 legs, 4 clamps');
  assert(CONFIG.perfPoints.length === 6, '6 perf points');
});

await runTest('3_tier_pc_vs_phone', async () => {
  assert(TIER.pc.lod0Dist > TIER.phone.lod0Dist, 'PC lod0Dist > Phone');
  assert(TIER.pc.lod1Dist > TIER.phone.lod1Dist, 'PC lod1Dist > Phone');
  assert(TIER.pc.burstMax > TIER.phone.burstMax, 'PC burstMax > Phone');
  assert(TIER.pc.ribbonDrawCallsMax === 6 && TIER.phone.ribbonDrawCallsMax === 3, 'ribbon draw call caps');
  assert(TIER.pc.splitRibbonRails === true && TIER.phone.splitRibbonRails === false, 'ribbon split tier');
});

const allPassed = results.every((r) => r.ok);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
