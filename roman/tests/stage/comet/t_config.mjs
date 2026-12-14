// t_config.mjs — Layer 1 (config) unit test for COLD WAKE (comet).
// Run with Node (not executed by Gemini; Claude runs it).

import { CONFIG, TIER } from '../../../js/stage/comet/comet_config.js';

let passed = true;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`PASS [config] ${name}`);
  } else {
    passed = false;
    console.log(`FAIL [config] ${name}${detail ? ': ' + detail : ''}`);
  }
}

function hasNoFunctions(obj) {
  if (typeof obj === 'function') return false;
  if (obj && typeof obj === 'object') {
    for (const k of Object.keys(obj)) {
      if (!hasNoFunctions(obj[k])) return false;
    }
  }
  return true;
}

check('CONFIG and TIER are frozen', Object.isFrozen(CONFIG) && Object.isFrozen(TIER) && Object.isFrozen(TIER.pc) && Object.isFrozen(TIER.phone));
check('CONFIG and TIER contain no functions', hasNoFunctions(CONFIG) && hasNoFunctions(TIER));
check('stage id and base match design §1', CONFIG.id === 'comet' && CONFIG.base[0] === -360000 && CONFIG.radius === 12000 && CONFIG.gravity === 0);
check('7 nucleus spheres match design §3', CONFIG.nucleus.spheres.length === 7 && CONFIG.nucleus.baseRadius === 1200 && CONFIG.nucleus.dispAmp === 40 && CONFIG.nucleus.dispFreq === 300);
check('5 jets with 16s period / 10s on / offsets [0,3,6,9,12]', CONFIG.jets.dirs.length === 5 && CONFIG.jets.period === 16 && CONFIG.jets.onDuration === 10 && CONFIG.jets.offsets.join(',') === '0,3,6,9,12');
check('tier counts match §12 budgets', TIER.pc.nucleusDetail === 6 && TIER.phone.nucleusDetail === 4 && TIER.pc.dustCount === 3000 && TIER.phone.dustCount === 700 && TIER.pc.jetParticles === 600 && TIER.phone.jetParticles === 100);

console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
