// [EMBER G7] Node ESM unit test for roman/js/descent.js (no DOM / no WebGL / no network)
import * as THREE from 'three';
import { Descent, DSC } from '../../js/descent.js';

function makePlayer() {
  return {
    pos: new THREE.Vector3(0, 0, -400),
    vel: new THREE.Vector3(0, 0, -280),
    prevVel: new THREE.Vector3(0, 0, -280),
    quat: new THREE.Quaternion(),
    angVel: new THREE.Vector3(),
    speed: 280,
    form: 'cruise',
    xf: null,
    drift: false,
  };
}

function advanceToBurn(d, player) {
  // Place player at first guide ring to trigger autoOn, then let autopilot fly to burn
  player.pos.copy(d.pts[0]);
  let guard = 0;
  let promptDuringAuto = false;
  while (d.phase === 'nav' && guard < 4000) {
    const r = d.update(0.05, player, true);
    if (d.autoOn && r.prompt) promptDuringAuto = true;
    guard++;
  }
  return { enteredBurn: d.phase === 'burn', promptDuringAuto };
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
}

// 1. Default (without opts): flame time is unchanged (DSC.burn = 3.4 s ± 0.1)
{
  const d = new Descent({});
  const p = makePlayer();
  d.begin(null);
  const { enteredBurn, promptDuringAuto } = advanceToBurn(d, p);
  let burnElapsed = 0;
  let goAt = null;
  const dt = 0.01;
  for (let i = 0; i < 1000; i++) {
    const r = d.update(dt, p, true);
    burnElapsed += dt;
    if (r.go) { goAt = burnElapsed; break; }
  }
  const ok = enteredBurn && !promptDuringAuto && goAt !== null && Math.abs(goAt - DSC.burn) <= 0.1;
  check('default_flame_time', ok, `goAt=${goAt !== null ? goAt.toFixed(2) : 'null'}s expected=${DSC.burn}±0.1s`);
}

// 2. With { burnHold: 20 }: go happens at 25 s ± 0.1
{
  const d = new Descent({});
  const p = makePlayer();
  d.begin(null, { burnHold: 20 });
  const { enteredBurn } = advanceToBurn(d, p);
  let burnElapsed = 0;
  let goAt = null;
  let sawReturnFields = true;
  const dt = 0.02;
  for (let i = 0; i < 2000; i++) {
    const r = d.update(dt, p, true);
    if (typeof r.prompt !== 'string' || typeof r.burn !== 'number' || typeof r.go !== 'boolean' ||
        typeof r.phaseT !== 'number' || typeof r.hold !== 'boolean' || typeof r.shake !== 'number') {
      sawReturnFields = false;
    }
    burnElapsed += dt;
    if (r.go) { goAt = burnElapsed; break; }
  }
  const ok = enteredBurn && sawReturnFields && goAt !== null && Math.abs(goAt - 25.0) <= 0.1;
  check('burn_hold_20_go_at_25s', ok, `goAt=${goAt !== null ? goAt.toFixed(2) : 'null'}s expected=25.0±0.1s`);
}

// 3. With ready=false: stays in hold, never triggers go, never drops below hold brightness (0.80)
{
  const d = new Descent({});
  const p = makePlayer();
  d.begin(null, { burnHold: 20 });
  advanceToBurn(d, p);
  const dt = 0.02;
  let enteredHold = false;
  let minHoldBurn = Infinity;
  let leakedGo = false;
  let leftBurnPhase = false;
  for (let i = 0; i < 1600; i++) { // 32 s total (> 23 s holdEnd and > 25 s)
    const r = d.update(dt, p, false);
    if (r.hold) {
      enteredHold = true;
      if (r.burn < minHoldBurn) minHoldBurn = r.burn;
    }
    if (r.go) leakedGo = true;
    if (d.phase !== 'burn') leftBurnPhase = true;
  }
  // Then flip ready=true and verify it completes cleanly
  let releasedGo = false;
  for (let i = 0; i < 200; i++) {
    const r = d.update(dt, p, true);
    if (r.go) { releasedGo = true; break; }
  }
  const ok = enteredHold && !leakedGo && !leftBurnPhase && minHoldBurn >= 0.80 && releasedGo;
  check('ready_false_stays_in_hold', ok, `minHoldBurn=${minHoldBurn.toFixed(3)} releasedGo=${releasedGo}`);
}

// 4. Control returned at end of reveal inside target box (-50, 200±60, 2000±300) — under the cloud layer [2026-12-15], level, heading -Z, <= 230 m/s
{
  const d = new Descent({});
  const p = makePlayer();
  const base = new THREE.Vector3(0, 0, -120000);
  d.begin(null);
  advanceToBurn(d, p);
  let go = false;
  for (let i = 0; i < 600 && !go; i++) {
    go = d.update(0.02, p, true).go;
  }
  d.onArrive({ base }, p, []);
  let promptInReveal = false;
  let steps = 0;
  while (d.active && steps < 1000) {
    const r = d.update(0.02, p, true);
    if (r.prompt) promptInReveal = true;
    steps++;
  }
  const local = p.pos.clone().sub(base);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(p.quat);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(p.quat);
  const spd = p.vel.length();

  const controlReturned = !d.active && !d.autoOn && d.phase === 'off';
  const inBox = Math.abs(local.x - (-50)) <= 1 &&
                Math.abs(local.y - 200) <= 60 && local.y < DSC.cloudY &&
                Math.abs(local.z - 2000) <= 300;
  // [2026-12-16] 向きは −Z から DSC.arriveYaw 回した向き（本人「真正面に進むとリングがあるのもダメ」）
  const want = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), DSC.arriveYaw * Math.PI / 180);
  const headingNegZ = fwd.dot(want) >= 0.99 && Math.abs(fwd.y) <= 0.05;
  const level = up.y >= 0.99;
  const speedOk = spd <= 230 + 1e-6;
  const ok = go && controlReturned && inBox && headingNegZ && level && speedOk && !promptInReveal;
  check(
    'control_returned_in_box',
    ok,
    `local=(${local.x.toFixed(1)},${local.y.toFixed(1)},${local.z.toFixed(1)}) spd=${spd.toFixed(1)}m/s fwdZ=${fwd.z.toFixed(3)} upY=${up.y.toFixed(3)}`
  );
}

const allPassed = results.every(r => r.ok);
console.log(`ALL_PASSED=${allPassed}`);
