// Run: node roman/tests/stage/landship/t_config.test.mjs
// Layer 1 (config) unit test: plain frozen data, no functions, PC & phone tiers.

import { CONFIG, TIER } from '../../../js/stage/landship/landship_config.js';

let allPassed = true;

function test(name, fn) {
  try {
    fn();
    console.log(`PASS | ${name}`);
  } catch (e) {
    allPassed = false;
    console.log(`FAIL | ${name} — ${e.message}`);
  }
}

function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

function walkCheckFrozenAndPlain(obj, path = 'root') {
  check(typeof obj !== 'function', `function found at ${path}`);
  if (obj && typeof obj === 'object') {
    check(Object.isFrozen(obj), `not frozen at ${path}`);
    for (const [k, v] of Object.entries(obj)) {
      walkCheckFrozenAndPlain(v, `${path}.${k}`);
    }
  }
}

test('CONFIG is deeply frozen and contains no functions', () => {
  walkCheckFrozenAndPlain(CONFIG, 'CONFIG');
});

test('TIER.pc and TIER.phone are deeply frozen and contain no functions', () => {
  walkCheckFrozenAndPlain(TIER, 'TIER');
  check(TIER.pc && TIER.phone, 'missing pc or phone tier');
  const pcKeys = Object.keys(TIER.pc).sort();
  const phoneKeys = Object.keys(TIER.phone).sort();
  check(pcKeys.length === phoneKeys.length, `tier key count mismatch: ${pcKeys.length} vs ${phoneKeys.length}`);
  for (let i = 0; i < pcKeys.length; i++) {
    check(pcKeys[i] === phoneKeys[i], `tier key mismatch: ${pcKeys[i]} vs ${phoneKeys[i]}`);
  }
});

test('core stage identity and design numbers match spec', () => {
  check(CONFIG.id === 'landship', `id=${CONFIG.id}`);
  check(CONFIG.code === 'IRON TIDE', `code=${CONFIG.code}`);
  check(CONFIG.seed === 6201, `seed=${CONFIG.seed}`);
  check(CONFIG.ship.x0 === -5200 && CONFIG.ship.x1 === 6000, 'ship path bounds');
  check(CONFIG.ship.v0 === 30 && CONFIG.ship.deckYAbove === 110, 'ship v0 / deckYAbove');
  check(CONFIG.wrecks.length === 7, `wrecks=${CONFIG.wrecks.length}`);
  check(CONFIG.rocks.length === 30, `rocks=${CONFIG.rocks.length}`);
  check(CONFIG.ship.drives.length === 4, `drives=${CONFIG.ship.drives.length}`);
  check(CONFIG.ship.turretCoords.length === 8, `turrets=${CONFIG.ship.turretCoords.length}`);
  check(CONFIG.ship.stackSpecs.length === 3, `stacks=${CONFIG.ship.stackSpecs.length}`);
  check(TIER.pc.far > TIER.phone.far, 'pc far <= phone far');
  check(TIER.pc.clipmapLevels === 8 && TIER.phone.clipmapLevels === 7 && TIER.pc.clipmapCell * (1 << 7) * 32 >= 8000 && TIER.phone.clipmapCell * (1 << 6) * 32 >= 8000, 'clipmap levels');
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
