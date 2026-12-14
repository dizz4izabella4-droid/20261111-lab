// t_cine.test.mjs — Layer 5 (cine) unit tests for `millring` (G36).
// Tests MillringCine staged moments (mio_scan, seam_sparks, ring_stop, rail_chase, chain_explosions) with fakes.

import * as THREE from 'three';
import { CONFIG } from '../../../js/stage/millring/millring_config.js';
import { MillringCine } from '../../../js/stage/millring/millring_cine.js';

const DT = 1 / 60;

let allPassed = true;
function report(num, name, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} (${num}) ${name}${detail ? ' — ' + detail : ''}`);
}

function makeFakePlant() {
  const mkMesh = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  const lampModes = [];
  const railStates = [];
  return {
    ringFrame: { matrixWorld: new THREE.Matrix4() },
    drives: [{ housing: mkMesh() }, { housing: mkMesh() }, { housing: mkMesh() }],
    core: mkMesh(),
    asteroid: { position: new THREE.Vector3(0, 0, 0) },
    lamps: {
      mode: 'normal',
      setMode(m) { this.mode = m; lampModes.push(m); },
    },
    rail: {
      mode: 'on',
      setState(m, _t, blown) { this.mode = m; railStates.push({ m, blown }); },
    },
    lampModes,
    railStates,
  };
}

function runTests() {
  // (1) play('mio_scan') activates outline for 4 s and marks cine.busy
  {
    const plant = makeFakePlant();
    const cine = new MillringCine(THREE, plant, null, { pc: true });
    const idleBefore = !cine.busy;
    cine.play('mio_scan');
    const busyDuring = cine.busy && cine.outline.active;
    for (let i = 0; i < 4.2 * 60; i++) cine.updateOutline(DT);
    const doneAfter = !cine.outline.active && !cine.busy;
    report(1, "play('mio_scan') runs outline ping for 4 s with busy flag", idleBefore && busyDuring && doneAfter);
    cine.dispose();
  }

  // (2) play('ring_stop') shakes for 1 s and sets emergency lamps + bright rail
  {
    const plant = makeFakePlant();
    const shakes = [];
    const cine = new MillringCine(THREE, plant, null, { pc: true, shake: (k) => shakes.push(k) });
    cine.play('ring_stop');
    const busy0 = cine.busy;
    for (let i = 0; i < 1.2 * 60; i++) cine.update(DT);
    const ok = busy0 && !cine.busy && shakes.length >= 60 && shakes[0] === 0.4 && plant.lamps.mode === 'emergency';
    report(2, "play('ring_stop') shakes 0.4 for 1 s and sets emergency lamps", ok, `shakes=${shakes.length}, lamp=${plant.lamps.mode}`);
    cine.dispose();
  }

  // (3) play('seam_sparks') emits sparks for 2.5 s
  {
    const plant = makeFakePlant();
    let emitCount = 0;
    const fakeBurst = { emit() { emitCount++; } };
    const cine = new MillringCine(THREE, plant, fakeBurst, { pc: true });
    cine.play('seam_sparks');
    for (let i = 0; i < 3.0 * 60; i++) {
      cine.update(DT);
      cine.updateSeamSparks(DT, 0);
    }
    const ok = emitCount > 100 && !cine.busy;
    report(3, "play('seam_sparks') emits floor seam sparks for 2.5 s", ok, `emits=${emitCount}`);
    cine.dispose();
  }

  // (4) play('chain_explosions') blows all 24 coils, turns plant dark, and drifts asteroid along -Z at 2 m/s
  {
    const plant = makeFakePlant();
    let explodes = 0;
    const fakeBurst = { emit() {} };
    const cine = new MillringCine(THREE, plant, fakeBurst, { pc: true, explode: () => { explodes++; }, shake: () => {} });
    cine.play('chain_explosions');
    // 12 s for 24 coils + 2 s of drift
    for (let i = 0; i < 14 * 60; i++) cine.update(DT);
    const ok =
      explodes === CONFIG.rail.coilCount &&
      cine.plantDark === true &&
      plant.lamps.mode === 'dark' &&
      plant.rail.mode === 'dark' &&
      plant.asteroid.position.z < -3.0;
    report(4, "play('chain_explosions') explodes 24 coils, darkens plant, drifts asteroid -Z", ok, `explodes=${explodes}, astZ=${plant.asteroid.position.z.toFixed(2)}`);
    cine.dispose();
  }

  console.log(`ALL_PASSED=${allPassed ? 'true' : 'false'}`);
  if (!allPassed) process.exitCode = 1;
}

runTests();
