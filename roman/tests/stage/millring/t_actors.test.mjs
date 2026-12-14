// t_actors.test.mjs — Layer 3 (actors) unit tests for `millring` (G36).
// Runs MillringActors directly without MillringFlow or MillringCine.

import * as THREE from 'three';
import { CONFIG } from '../../../js/stage/millring/millring_config.js';
import { buildWorld } from '../../../js/stage/millring/millring_world.js';
import { MillringActors } from '../../../js/stage/millring/millring_actors.js';

const DT = 1 / 60;
const R_IN = CONFIG.ring.rIn;
const OMEGA0 = CONFIG.ring.omega0;
const PLAYER_R = CONFIG.player.radius;

let allPassed = true;
function report(num, name, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} (${num}) ${name}${detail ? ' — ' + detail : ''}`);
}

function runTests() {
  // (1) Ring spin advances theta by PI in 45 s at OMEGA0
  {
    const w = buildWorld(THREE, { pc: true });
    const actors = new MillringActors(THREE, w.plant, w.belt, { pc: true });
    actors.initFrame();
    for (let i = 0; i < 45 * 60; i++) actors.stepSpin(DT);
    const err = Math.abs(actors.theta - Math.PI);
    report(1, 'Ring spin advances theta by PI in 45 s', err < 0.01, `err=${err.toFixed(6)}`);
    actors.dispose();
    w.dispose();
  }

  // (2) Pad hold requires 3 s in MS standing (not cruise, not 2.9 s)
  {
    const w = buildWorld(THREE, { pc: true });
    const actors = new MillringActors(THREE, w.plant, w.belt, { pc: true });
    actors.initFrame();
    const pad0 = w.plant.drives[0].pad;
    const pLocal = new THREE.Vector3();
    const pVel = new THREE.Vector3();
    const pl = { form: 'cruise', xf: false, jump: false, boosting: false };
    const cb = { push() {}, surface() {} };

    const stepOnPad = (isMS) => {
      pl.form = isMS ? 'ms' : 'cruise';
      actors.stepSpin(DT);
      const rStand = R_IN - PLAYER_R;
      pLocal.set(Math.cos(pad0.angle) * rStand, Math.sin(pad0.angle) * rStand, 0).applyMatrix4(w.plant.ringFrame.matrixWorld);
      const angW = pad0.angle + w.plant.ringFrame.rotation.z;
      pVel.set(-Math.sin(angW) * actors.omega * rStand, Math.cos(angW) * actors.omega * rStand, 0);
      actors.updatePlayerRingFrame(pLocal);
      actors.updateSpinPhysics(pLocal, pVel, pl, isMS, cb);
      actors.updatePadsAndHatches(DT, isMS);
    };

    for (let i = 0; i < 200; i++) stepOnPad(false);
    const cruiseOpened = w.plant.drives[0].opening;

    for (let i = 0; i < 174; i++) stepOnPad(true);
    const at29Opened = w.plant.drives[0].opening;

    for (let i = 0; i < 12; i++) stepOnPad(true);
    const at31Opened = w.plant.drives[0].opening;

    report(2, 'Pad opens hatch after 3 s MS standing only', !cruiseOpened && !at29Opened && at31Opened, `cruise=${cruiseOpened}, at2.9=${at29Opened}, at3.1=${at31Opened}`);
    actors.dispose();
    w.dispose();
  }

  // (3) Slugs spawn 1 every 6 s when powered, 0 when unpowered, fixed pool of 8
  {
    const w = buildWorld(THREE, { pc: true });
    const actors = new MillringActors(THREE, w.plant, w.belt, { pc: true });
    const pFar = new THREE.Vector3(2600, 300, 7600);
    let spawnedPowered = 0;
    let prev = 0;
    for (let i = 0; i < 30 * 60; i++) {
      actors.updateSlugs(DT, pFar, true, null);
      const cur = actors.activeSlugCount;
      if (cur > prev) spawnedPowered += cur - prev;
      prev = cur;
    }
    for (let i = 0; i < 6 * 60; i++) actors.updateSlugs(DT, pFar, false, null);
    let spawnedOff = 0;
    prev = actors.activeSlugCount;
    for (let i = 0; i < 18 * 60; i++) {
      actors.updateSlugs(DT, pFar, false, null);
      const cur = actors.activeSlugCount;
      if (cur > prev) spawnedOff += cur - prev;
      prev = cur;
    }
    const ok = spawnedPowered === 5 && spawnedOff === 0 && actors.slugPoolSize === 8;
    report(3, 'Slugs spawn 1 per 6 s powered, 0 unpowered, pool=8', ok, `powered=${spawnedPowered}, off=${spawnedOff}, pool=${actors.slugPoolSize}`);
    actors.dispose();
    w.dispose();
  }

  // (4) Beam damages open drives, drops omegaTarget by OMEGA0/3 each, eases omega to 0
  {
    const w = buildWorld(THREE, { pc: true });
    const actors = new MillringActors(THREE, w.plant, w.belt, { pc: true });
    actors.initFrame();
    for (let d = 0; d < 3; d++) {
      const drv = w.plant.drives[d];
      drv.hatch.setOpen(1);
      const dWorld = drv.posRing.clone().applyMatrix4(w.plant.ringFrame.matrixWorld);
      const P = dWorld.clone().multiplyScalar(0.8);
      const D = dWorld.clone().sub(P).normalize();
      for (let s = 0; s < 4 && !drv.destroyed; s++) actors.beam(P, D, 600, 22, false, false);
    }
    for (let i = 0; i < 20 * 60; i++) actors.easeOmega(DT);
    const ok = actors.drivesDestroyed === 3 && actors.omegaTarget === 0 && actors.omega === 0;
    report(4, 'Destroying 3 open drives drops omegaTarget to 0 and eases omega to 0', ok, `destroyed=${actors.drivesDestroyed}, omega=${actors.omega}`);
    actors.dispose();
    w.dispose();
  }

  // (5) Open core only breaks on thick beam when allowCoreHit is true
  {
    const w = buildWorld(THREE, { pc: true });
    const actors = new MillringActors(THREE, w.plant, w.belt, { pc: true });
    actors.initFrame();
    w.plant.shutter.setOpen(1);
    const P = new THREE.Vector3(0, 0, CONFIG.rail.coreZ + 160);
    const D = new THREE.Vector3(0, 0, -1);

    actors.beam(P, D, 400, 8, true, true);
    const thinHit = actors.beamState.coreHit;

    actors.beam(P, D, 400, 22, false, true);
    const thickHit = actors.beamState.coreHit;

    report(5, 'Core rejects thin beam and breaks on thick beam when open', !thinHit && thickHit, `thin=${thinHit}, thick=${thickHit}`);
    actors.dispose();
    w.dispose();
  }

  console.log(`ALL_PASSED=${allPassed ? 'true' : 'false'}`);
  if (!allPassed) process.exitCode = 1;
}

runTests();
