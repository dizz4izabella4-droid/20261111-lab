// t_config.test.mjs — Layer 1 (config) unit tests for `millring` (G36).
// Verifies CONFIG and TIER are deeply frozen plain data with no functions and exact design 75 values.

import { CONFIG, TIER } from '../../../js/stage/millring/millring_config.js';

let allPassed = true;
function report(num, name, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} (${num}) ${name}${detail ? ' — ' + detail : ''}`);
}

function walkCheck(obj, path = 'root', issues = []) {
  if (typeof obj === 'function') {
    issues.push(`function at ${path}`);
    return issues;
  }
  if (obj !== null && typeof obj === 'object') {
    if (!Object.isFrozen(obj)) issues.push(`unfrozen object at ${path}`);
    for (const k of Object.keys(obj)) {
      walkCheck(obj[k], `${path}.${k}`, issues);
    }
  }
  return issues;
}

function runTests() {
  // (1) CONFIG is deeply frozen and contains no functions
  {
    const issues = walkCheck(CONFIG, 'CONFIG');
    report(1, 'CONFIG is deeply frozen plain data with zero functions', issues.length === 0, issues.join('; '));
  }

  // (2) TIER.pc and TIER.phone are deeply frozen, share identical keys, and contain no functions
  {
    const issues = walkCheck(TIER, 'TIER');
    const pcKeys = Object.keys(TIER.pc).sort().join(',');
    const phoneKeys = Object.keys(TIER.phone).sort().join(',');
    const keysMatch = pcKeys === phoneKeys && pcKeys.length > 0;
    report(2, 'TIER.pc and TIER.phone are deeply frozen with matching keys', issues.length === 0 && keysMatch, issues.join('; '));
  }

  // (3) Core ring, rail, spawn, and slug numbers match design 75
  {
    const ok =
      CONFIG.ring.rIn === 1400 &&
      CONFIG.ring.rOut === 1520 &&
      CONFIG.ring.halfZ === 110 &&
      CONFIG.ring.segCount === 48 &&
      Math.abs(CONFIG.ring.omega0 - (Math.PI * 2) / 90) < 1e-12 &&
      CONFIG.rail.z0 === 420 &&
      CONFIG.rail.z1 === 1700 &&
      CONFIG.rail.coreZ === 470 &&
      CONFIG.rail.coilCount === 24 &&
      CONFIG.spawn.pos[0] === 2600 &&
      CONFIG.spawn.pos[1] === 300 &&
      CONFIG.spawn.pos[2] === 7600 &&
      CONFIG.slug.poolSize === 8 &&
      CONFIG.slug.interval === 6.0 &&
      CONFIG.slug.speed === 1800 &&
      CONFIG.player.radius === 6.5;
    report(3, 'Core ring, rail, spawn, slug, and player values match design 75', ok);
  }

  // (4) PC and phone tier budgets match design 75 §3 & §11
  {
    const ok =
      TIER.pc.beltSmallCount === 900 &&
      TIER.pc.beltBigCount === 40 &&
      TIER.phone.beltSmallCount === 300 &&
      TIER.phone.beltBigCount === 20 &&
      TIER.pc.dustMax === 1600 &&
      TIER.phone.dustMax === 400 &&
      TIER.pc.subSteps === 8 &&
      TIER.phone.subSteps === 4;
    report(4, 'PC and phone tier counts match design 75', ok);
  }

  console.log(`ALL_PASSED=${allPassed ? 'true' : 'false'}`);
  if (!allPassed) process.exitCode = 1;
}

runTests();
