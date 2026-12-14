// Layer 5 (cine) unit test: tests staged moments with fake carrier and fx (no flow).
// Run: node roman/tests/stage/ocean/t_cine.test.mjs

import * as THREE from 'three';
import { createOceanCine } from '../../../js/stage/ocean/ocean_cine.js';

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

function makeFakeCarrier() {
  let scanFlash = false;
  let ventK = 0;
  let splitCalled = false;
  let collapseCalled = false;
  const pieces = [0, 1, 2].map(() => ({
    group: { position: new THREE.Vector3(), rotation: new THREE.Vector3() },
    vel: new THREE.Vector3(0, -100, 0),
    ang: new THREE.Vector3(0.1, 0.1, 0.1),
    splashed: false,
  }));
  return {
    group: { position: new THREE.Vector3(0, 200, 0) },
    parts: { pieces },
    barrier: { startCollapse() { collapseCalled = true; } },
    setScanFlash(active) { scanFlash = !!active; },
    setVentOpen(k) { ventK = k; },
    split() { splitCalled = true; },
    get isSplit() { return splitCalled; },
    get collapsing() { return false; },
    get _scanFlash() { return scanFlash; },
    get _ventK() { return ventK; },
    get _collapseCalled() { return collapseCalled; },
  };
}

test('scan, rinBarrier, barrierCollapse, and ventOpen moments work via cine.play()', () => {
  const fakeCarrier = makeFakeCarrier();
  const cine = createOceanCine(THREE, { pc: true, carrier: fakeCarrier });
  check(cine.busy === false, 'idle initially');

  // scan
  cine.play('scan');
  check(cine.busy === true, 'busy during scan');
  cine.update(0.1, { t: 5, phaseT: 5 });
  check(fakeCarrier._scanFlash === true, 'scan flash on');
  cine.update(0.1, { t: 11, phaseT: 11 });
  check(fakeCarrier._scanFlash === false && cine.busy === false, 'scan stops after 10s');

  // rinBarrier
  let shotArgs = null;
  cine.play('rinBarrier', {
    pose: { pos: new THREE.Vector3(1000, 2200, 0) },
    beamClip: (_p, _d, L) => L * 0.5,
    wingShot: (i, from, to) => { shotArgs = { i, from: from.clone(), to: to.clone() }; },
  });
  check(shotArgs !== null && shotArgs.i === 1, 'rinBarrier fired wingShot(1)');

  // barrierCollapse
  cine.play('barrierCollapse');
  check(fakeCarrier._collapseCalled === true, 'barrierCollapse started');

  // ventOpen
  cine.play('ventOpen');
  check(cine.busy === true, 'busy while opening vent');
  for (let i = 0; i < 25; i++) cine.update(0.1, { t: i * 0.1, phaseT: i * 0.1 });
  check(fakeCarrier._ventK === 1 && cine.ventOpenT === 1 && cine.busy === false, 'vent fully opened');

  cine.dispose();
});

test('fall moment runs chain explosions, splits at 6s, splashes at sea level, and fades rings', () => {
  const fakeCarrier = makeFakeCarrier();
  const burstEvents = [];
  const fakeBurst = { emit(_p, kind) { burstEvents.push(kind); } };
  const fakePlume = { update() {} };
  const explodes = [];
  const fakeCtx = { explode() { explodes.push(1); } };
  const pose = {
    pos: new THREE.Vector3(0, 200, 0),
    quat: new THREE.Quaternion(),
    vel: new THREE.Vector3(0, 0, 0),
  };

  const cine = createOceanCine(THREE, { pc: true, carrier: fakeCarrier, burst: fakeBurst, plume: fakePlume });
  cine.play('fall');
  check(cine.busy === true, 'busy during fall');

  // 0..6 s chain explosions
  for (let i = 0; i < 55; i++) cine.update(0.1, { t: i * 0.1, pose, ctx: fakeCtx });
  check(explodes.length > 0 && fakeCarrier.isSplit === false, 'chain explosions before 6s');

  // Past 6 s -> split & fall to y <= 0 -> splash rings activate
  for (let i = 0; i < 40; i++) cine.update(0.1, { t: 6 + i * 0.1, pose, ctx: fakeCtx });
  check(fakeCarrier.isSplit === true, 'split triggered at 6s');
  check(burstEvents.includes('steam'), 'steam splash emitted');
  check(cine.splashRings.every((r) => r.active || r.age > 0), 'splash rings triggered');

  // Advance 9s so splash rings finish fading
  for (let i = 0; i < 90; i++) cine.update(0.1, { t: 10 + i * 0.1, pose, ctx: fakeCtx });
  check(cine.splashRings.every((r) => !r.active && !r.mesh.visible), 'splash rings hidden after 8s');

  cine.reset();
  check(cine.busy === false && cine.fallT === 0, 'reset clears cine state');
  cine.dispose();
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
