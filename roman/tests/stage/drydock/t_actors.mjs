// t_actors.mjs — Layer 3 (arms, workers, defense) test for Stage DRYDOCK (NOT RUN)
import * as THREE from 'three';
import { CONFIG } from '../../../js/stage/drydock/drydock_config.js';
import { Collider } from '../../../js/stage/stage_collide.js';
import { buildArms } from '../../../js/stage/drydock/drydock_arms.js';
import { buildWorkers } from '../../../js/stage/drydock/drydock_workers.js';
import { buildDefense } from '../../../js/stage/drydock/drydock_defense.js';

let passed = true;
function check(name, cond) {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  if (!cond) passed = false;
}

const collider = new Collider(THREE);
const arms = buildArms(THREE, collider, new THREE.Vector3(...CONFIG.base));
const workers = buildWorkers(THREE, { pc: true, base: new THREE.Vector3(...CONFIG.base) });
const defense = buildDefense(THREE, { pc: true, base: new THREE.Vector3(...CONFIG.base), collider });

check('4 mooring arms created', arms.arms.length === 4);
check('12 workers created (3 per arm)', workers.units.length === 12 && workers.aliveOnArm(0) === 3);
check('12 turrets and 6 flak pods created', defense.turrets.units.length === 12 && defense.flaks.units.length === 6);

// Shield blocks actuator until 3 workers on arm A are down
arms.activateArm('A');
arms.update(1.0, workers.aliveOnArm);
check('arm A release advances', arms.arms[0].release > 0 && arms.arms[0].shieldOn === true);
check('shield blocks actuator hit', arms.hitActuator(arms.arms[0], 20) === 'shielded');

for (let i = 0; i < 3; i++) {
  const w = workers.getFirstAliveOnArm(0);
  workers.kill(w);
}
arms.update(0.1, workers.aliveOnArm);
check('shield drops when 3 workers down', arms.arms[0].shieldOn === false);
check('actuator locks arm A at 20 dmg', arms.hitActuator(arms.arms[0], 20) === 'locked' && arms.arms[0].locked === true);

// Release cap at 0.95
arms.activateArm('B');
for (let i = 0; i < 60; i++) arms.update(1.0, workers.aliveOnArm);
check('arm release caps at 0.95', Math.abs(arms.arms[1].release - 0.95) < 1e-4);

// Shutter 9s cycle
defense.setShutterActive(true);
defense.update(6.5, new THREE.Vector3(-460, 10, 0), null, null, null);
check('shutter opens during 6.0..8.6s window', defense.getOpenFrac() > 0.5);

// Thick laser hits open hijack node
const hit = defense.checkCoreBeam(
  new THREE.Vector3(-500, 10, 0),
  new THREE.Vector3(-1, 0, 0),
  100,
  10,
  false,
  null,
);
check('thick laser hits open hijack node', hit === true && !defense.isNodeAlive());

defense.dispose();
workers.dispose();
arms.dispose();
collider.dispose();

console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
