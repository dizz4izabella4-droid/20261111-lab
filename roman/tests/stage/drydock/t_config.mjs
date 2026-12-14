// t_config.mjs — Layer 1 (config) test for Stage DRYDOCK (NOT RUN)
import { CONFIG, TIER } from '../../../js/stage/drydock/drydock_config.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let passed = true;

function check(name, cond) {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  if (!cond) passed = false;
}

check('CONFIG is frozen', Object.isFrozen(CONFIG) && Object.isFrozen(CONFIG.ship) && Object.isFrozen(CONFIG.arms));
check('TIER is frozen', Object.isFrozen(TIER) && Object.isFrozen(TIER.pc) && Object.isFrozen(TIER.phone));
check('stage id is drydock', CONFIG.id === 'drydock');
check('21 radio keys defined', Array.isArray(CONFIG.radioKeys) && CONFIG.radioKeys.length === 21);
check('7 jump points defined (0..6)', Array.isArray(CONFIG.jump) && CONFIG.jump.length === 7);
check('6 perfPoints defined', Array.isArray(CONFIG.perfPoints) && CONFIG.perfPoints.length === 6);
check('PC and phone budgets valid', TIER.pc.maxDrawCalls === 41 && TIER.phone.maxDrawCalls === 28);

// Verify stage_drydock_lines.json keys match CONFIG.radioKeys
const linesPath = path.resolve(__dirname, '../../../conversation/stage_drydock_lines.json');
const linesJson = JSON.parse(fs.readFileSync(linesPath, 'utf8'));
check('lines.json has empty lines array', Array.isArray(linesJson.lines) && linesJson.lines.length === 0);
const jsonKeys = Object.keys(linesJson.keys || {});
check('lines.json has all 21 keys', CONFIG.radioKeys.every((k) => jsonKeys.includes(k)) && jsonKeys.length === 21);

console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
