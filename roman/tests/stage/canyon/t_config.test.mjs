// Layer 1 (config) unit test for "canyon" (WHITE VEIN).
// Run: node roman/tests/stage/canyon/t_config.test.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CONFIG, TIER } from '../../../js/stage/canyon/canyon_config.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

function checkFrozenAndPure(obj, path = 'root', issues = []) {
  if (obj === null || typeof obj !== 'object') {
    if (typeof obj === 'function') issues.push(`function at ${path}`);
    return issues;
  }
  if (!Object.isFrozen(obj)) issues.push(`not frozen at ${path}`);
  for (const k of Object.keys(obj)) {
    checkFrozenAndPure(obj[k], `${path}.${k}`, issues);
  }
  return issues;
}

// 1. CONFIG and TIER exist and are deeply frozen with no functions
{
  const issues = [
    ...checkFrozenAndPure(CONFIG, 'CONFIG'),
    ...checkFrozenAndPure(TIER, 'TIER'),
  ];
  report('CONFIG and TIER deeply frozen with zero functions', issues.length === 0, issues.join(', '));
}

// 2. TIER has pc and phone with matching key sets
{
  const pcKeys = Object.keys(TIER.pc).sort().join(',');
  const phKeys = Object.keys(TIER.phone).sort().join(',');
  const budgetsOk = TIER.pc.far === 12000
    && TIER.phone.far === 5000
    && TIER.pc.floeCount === 120
    && TIER.phone.floeCount === 40
    && TIER.pc.conesPerCluster === 30
    && TIER.phone.conesPerCluster === 12;
  report('TIER.pc and TIER.phone keys match and hold expected tier budgets', pcKeys === phKeys && budgetsOk);
}

// 3. Key WHITE VEIN design numbers preserved
{
  const ok = CONFIG.seed === 6101
    && CONFIG.coords.sEnd === 12500
    && CONFIG.coords.rim === 260
    && CONFIG.coords.portZ === -11200
    && CONFIG.coords.finishZ === -11900
    && CONFIG.coords.floorY === 40
    && CONFIG.coords.gravity === 3.0
    && CONFIG.coords.radius === 14000
    && CONFIG.actors.pods.hp === 24
    && CONFIG.actors.pods.fireEvery === 1.6
    && CONFIG.actors.seracs.sList.length === 6
    && CONFIG.world.arches.specs.length === 6
    && CONFIG.world.shelves.sList.length === 6
    && CONFIG.world.caves.sList.length === 3;
  report('Key WHITE VEIN design constants preserved in CONFIG', ok);
}

// 4. canyon_config.js has zero import statements
{
  const here = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(here, '../../../js/stage/canyon/canyon_config.js'), 'utf8');
  const hasImport = /^\s*import\s+/m.test(src);
  report('canyon_config.js imports nothing', !hasImport);
}

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
