// Layer 1 (config) unit test: verifies CONFIG & TIER freeze, purity (no functions), and design values.
// Run: node roman/tests/stage/ocean/t_config.test.mjs

import { CONFIG, TIER } from '../../../js/stage/ocean/ocean_config.js';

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
function near(a, b, eps, msg) { check(Math.abs(a - b) <= eps, `${msg}: ${a} != ${b}`); }

function assertFrozenAndPure(obj, path = 'root') {
  if (obj === null || typeof obj !== 'object') {
    check(typeof obj !== 'function', `function found at ${path}`);
    return;
  }
  check(Object.isFrozen(obj), `not frozen at ${path}`);
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    check(typeof val !== 'function', `function found at ${path}.${key}`);
    if (val !== null && typeof val === 'object') {
      assertFrozenAndPure(val, `${path}.${key}`);
    }
  }
}

test('CONFIG and TIER are deeply frozen and contain no functions', () => {
  assertFrozenAndPure(CONFIG, 'CONFIG');
  assertFrozenAndPure(TIER, 'TIER');
});

test('core stage, floor, sun, barrier, and carrier values match design 70', () => {
  check(CONFIG.stage.id === 'ocean', 'stage id');
  check(CONFIG.stage.radius === 20000, 'radius');
  check(CONFIG.stage.gravity === 0, 'gravity');
  check(CONFIG.floor.y === 400 && CONFIG.floor.soft === 600 && CONFIG.floor.pushMax === 40, 'floor');
  check(CONFIG.carrier.barrier.a === 260 && CONFIG.carrier.barrier.b === 150 && CONFIG.carrier.barrier.c === 720, 'barrier');
  check(CONFIG.carrier.emitters.positions.length === 4, 'emitters count');
  check(CONFIG.carrier.fans.positions.length === 6, 'fans count');
  check(CONFIG.carrier.flak.defs.length === 12, 'flak count');
  check(CONFIG.carrier.fans.louvrePeriod === 12 && CONFIG.carrier.fans.louvreOpen === 4 && CONFIG.carrier.fans.stagger === 2, 'louvre timing');
  check(CONFIG.flow.phase5.climbKm === 15, 'climbKm');
  const s = CONFIG.sun.dir;
  near(Math.hypot(s.x, s.y, s.z), 1, 1e-9, '|SUN_DIR|');
});

test('TIER.pc and TIER.phone budgets are distinct and valid', () => {
  check(TIER.pc.cloudPuffs === 1500 && TIER.phone.cloudPuffs === 400, 'cloudPuffs');
  check(TIER.pc.cloudClusters === 40 && TIER.phone.cloudClusters === 20, 'cloudClusters');
  check(TIER.pc.cloudShadows === true && TIER.phone.cloudShadows === false, 'cloudShadows');
  check(TIER.pc.seaSegX === 256 && TIER.phone.seaSegX === 128, 'seaSegX');
  check(TIER.pc.maxBolts === 200 && TIER.phone.maxBolts === 80, 'maxBolts');
  check(TIER.pc.burstMax > TIER.phone.burstMax, 'burstMax');
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
