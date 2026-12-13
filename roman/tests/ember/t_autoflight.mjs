import * as THREE from 'three';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, AutoFlight } from '../../js/ember/autoflight.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const autoflightPath = resolve(__dir, '../../js/ember/autoflight.js');
const endcardPath = resolve(__dir, '../../js/ember/endcard.js');

const WORLD_UP = new THREE.Vector3(0, 1, 0);

function makeFakePlayer() {
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(1, 0, 0)
  );
  return {
    pos: new THREE.Vector3(0, 0, 0),
    vel: new THREE.Vector3(200, 0, 0),
    quat,
    angVel: new THREE.Vector3(),
    throttle: 0.65,
    form: 'cruise',
    get fwd() {
      return new THREE.Vector3(0, 0, -1).applyQuaternion(this.quat);
    },
  };
}

function measureBank(quat) {
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(quat).normalize();
  const lvlR = new THREE.Vector3().crossVectors(fwd, WORLD_UP);
  if (lvlR.lengthSq() < 1e-8) return 0;
  lvlR.normalize();
  const lvlU = new THREE.Vector3().crossVectors(lvlR, fwd).normalize();
  const actR = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);
  const actU = new THREE.Vector3(0, 1, 0).applyQuaternion(quat);
  return Math.abs(Math.atan2(actR.dot(lvlU), actU.dot(lvlU)));
}

const player = makeFakePlayer();
const path = [
  [0, 0, -2000],
  [0, 800, -4000],
  [0, 1500, -5000],
];

let doneCount = 0;
const af = new AutoFlight();
af.start(player, path, {
  onDone: () => {
    doneCount++;
  },
});

const fps = 60;
const dt = 1 / fps;
const totalFrames = 60 * fps;

let prevFwd = player.fwd.clone();
let maxStepAngle = 0;
let minSpeedAfterBlend = Infinity;
let maxSpeedAfterBlend = 0;
let maxBankObserved = measureBank(player.quat);

for (let i = 1; i <= totalFrames; i++) {
  af.update(dt);
  const t = i * dt;

  const curFwd = player.fwd.clone();
  const dot = Math.max(-1, Math.min(1, prevFwd.dot(curFwd)));
  const ang = Math.acos(dot);
  if (ang > maxStepAngle) maxStepAngle = ang;
  prevFwd.copy(curFwd);

  if (t > AUTO.ease + 1e-6) {
    const spd = player.vel.length();
    if (spd < minSpeedAfterBlend) minSpeedAfterBlend = spd;
    if (spd > maxSpeedAfterBlend) maxSpeedAfterBlend = spd;
  }

  const bank = measureBank(player.quat);
  if (bank > maxBankObserved) maxBankObserved = bank;
}

const maxAllowedAngle = AUTO.maxTurn * dt * 1.05;
const c1 = doneCount === 1 && af.progress === 1;
const c2 = maxStepAngle <= maxAllowedAngle;
const c3 = minSpeedAfterBlend >= AUTO.speed * 0.98 && maxSpeedAfterBlend <= AUTO.speed * 1.02;
const c4 = maxBankObserved <= AUTO.maxBank + 1e-6;

// Check 5: stop() -> active is false after AUTO.ease seconds
af.stop();
const stopFrames = Math.ceil(AUTO.ease * fps);
for (let i = 0; i < stopFrames; i++) {
  af.update(dt);
}
const c5 = af.active === false;

// Check 6: node --check passes for both modules
const chkA = spawnSync(process.execPath, ['--check', autoflightPath], { encoding: 'utf8' });
const chkB = spawnSync(process.execPath, ['--check', endcardPath], { encoding: 'utf8' });
const c6 = chkA.status === 0 && chkB.status === 0;

const checks = [
  `CHECK 1 (onDone once & progress===1): ${c1 ? 'PASS' : 'FAIL'} (doneCount=${doneCount}, progress=${af.progress})`,
  `CHECK 2 (turn rate <= maxTurn*dt*1.05): ${c2 ? 'PASS' : 'FAIL'} (maxAngle=${maxStepAngle.toFixed(6)}, limit=${maxAllowedAngle.toFixed(6)})`,
  `CHECK 3 (speed within +-2% of AUTO.speed): ${c3 ? 'PASS' : 'FAIL'} (min=${minSpeedAfterBlend.toFixed(3)}, max=${maxSpeedAfterBlend.toFixed(3)}, target=${AUTO.speed})`,
  `CHECK 4 (bank <= maxBank): ${c4 ? 'PASS' : 'FAIL'} (maxBank=${maxBankObserved.toFixed(6)}, limit=${AUTO.maxBank})`,
  `CHECK 5 (stop() -> active===false after AUTO.ease): ${c5 ? 'PASS' : 'FAIL'} (active=${af.active})`,
  `CHECK 6 (node --check both modules): ${c6 ? 'PASS' : 'FAIL'} (autoflight=${chkA.status}, endcard=${chkB.status})`,
];

for (const line of checks) console.log(line);

const allPassed = c1 && c2 && c3 && c4 && c5 && c6;
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
