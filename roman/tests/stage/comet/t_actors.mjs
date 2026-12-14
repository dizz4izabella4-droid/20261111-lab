// t_actors.mjs — Layer 3 (actors) unit test for COLD WAKE (comet).
// Tests jets cycle & cone push, rig cables & core rules, skimmers, and Mio's ping without flow.

import * as THREE from 'three';
import { CONFIG, TIER } from '../../../js/stage/comet/comet_config.js';
import { CometJets } from '../../../js/stage/comet/comet_jets.js';
import { CometRig } from '../../../js/stage/comet/comet_rig.js';
import { CometSkimmers } from '../../../js/stage/comet/comet_skimmers.js';
import { CometPing } from '../../../js/stage/comet/comet_ping.js';

let passed = true;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`PASS [actors] ${name}`);
  } else {
    passed = false;
    console.log(`FAIL [actors] ${name}${detail ? ': ' + detail : ''}`);
  }
}

// 1. Jet cycle: J0..J4 on iff ((t + offset) mod 16) < 10, sampled every 0.25 s for 64 s
const jets = new CometJets(THREE, TIER.phone);
let cycleOk = true;
for (let step = 0; step <= 256; step++) {
  const t = step * 0.25;
  jets.setTime(t);
  for (let j = 0; j < 5; j++) {
    const expectOn = ((t + CONFIG.jets.offsets[j]) % 16) < 10;
    if (jets.jets[j].on !== expectOn) {
      cycleOk = false;
      break;
    }
  }
  if (!cycleOk) break;
}
check('jet cycle matches ((t + offset) mod 16) < 10 over 64 s', cycleOk);

// 2. Jet push inside active cone = dir * 120 * (1 - s / 1800), zero outside and while off
jets.setTime(2.0); // J0 is on (offset 0, phase 2 < 10)
const j0 = jets.jets[0];
const sTest = 900;
const insidePt = j0.vent.clone().addScaledVector(j0.dir, sTest);
const pushVec = new THREE.Vector3();
jets.pushAt(insidePt, pushVec);
const expectMag = 120 * (1 - sTest / 1800);
const magErr = Math.abs(pushVec.length() - expectMag);
const dirDot = pushVec.clone().normalize().dot(j0.dir);

const outsidePt = j0.vent.clone().addScaledVector(j0.dir, sTest).addScaledVector(j0.tanU, 500);
const outPush = new THREE.Vector3();
jets.pushAt(outsidePt, outPush);

jets.setTime(12.0); // J0 is off (phase 12 >= 10)
const offPush = new THREE.Vector3();
jets.pushAt(insidePt, offPush);

check(
  'jet push magnitude/direction inside cone, zero outside & off',
  magErr < 1e-3 && dirDot > 0.999 && outPush.length() === 0 && offPush.length() === 0,
  `magErr=${magErr.toFixed(4)} dot=${dirDot.toFixed(4)} out=${outPush.length()} off=${offPush.length()}`,
);

// 3. Rig cables (4 thin hits cut 1 cable) and core (thick only, after flip)
const rig = new CometRig(THREE, TIER.phone);
for (let k = 0; k < 3; k++) {
  rig.hitCable(0, 1);
}
const notCutAt3 = !rig.cables[0].cut && rig.cables[0].hp === 1;
rig.hitCable(0, 1);
const cutAt4 = rig.cables[0].cut && rig.cables[0].hp === 0 && rig.cutCount === 1;
check('cable takes 4 thin hits to cut', notCutAt3 && cutAt4);

const hitBeforeFlip = rig.hitCore(1, true);
rig.setFlip(1);
const hitThinAfterFlip = rig.hitCore(1, false);
const hitThickAfterFlip = rig.hitCore(1, true);
check('core damaged only by thick laser after flip', !hitBeforeFlip && !hitThinAfterFlip && hitThickAfterFlip && !rig.core.alive);

// 4. Ping 8 s cycle & 3 s reveal window
const skimmers = new CometSkimmers(THREE, TIER.phone);
skimmers.spawnWave(4, new THREE.Vector3(0, 0, 0), 300);
const ping = new CometPing(THREE);
const origin = new THREE.Vector3(0, 0, 0);
const cam = { quaternion: new THREE.Quaternion() };

ping.setEnabled(false);
for (let i = 0; i < 10; i++) ping.update(1.0, origin, cam, skimmers, rig);
const noPingDisabled = ping.pingCount === 0 && ping.revealed.length === 0;

ping.setEnabled(true);
for (let i = 0; i < 8; i++) ping.update(1.0, origin, cam, skimmers, rig);
const pingedAt8 = ping.pingCount === 1 && ping.revealed.length === 4;

ping.update(2.0, origin, cam, skimmers, rig);
const stillRevealedAt2 = ping.revealed.length === 4;

ping.update(1.2, origin, cam, skimmers, rig);
const clearedAfter3 = ping.revealed.length === 0;

check('ping fires every 8 s when enabled and reveals for 3 s', noPingDisabled && pingedAt8 && stillRevealedAt2 && clearedAfter3);

ping.dispose();
skimmers.dispose();
rig.dispose();
jets.dispose();

console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
