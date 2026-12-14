// t_flow.test.mjs — Layer 4 (flow) unit tests for `millring` (G36).
// Runs MillringFlow with fake actors, fake cine, and fake ctx (no Three.js meshes).

import * as THREE from 'three';
import { CONFIG } from '../../../js/stage/millring/millring_config.js';
import { MillringFlow } from '../../../js/stage/millring/millring_flow.js';

const DT = 1 / 60;
const R_IN = CONFIG.ring.rIn;
const CORE_Z = CONFIG.rail.coreZ;

let allPassed = true;
function report(num, name, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} (${num}) ${name}${detail ? ' — ' + detail : ''}`);
}

function makeHarness() {
  const said = [];
  const cinePlayed = [];
  const markers = [];
  const bars = [];
  const wingHolds = [];
  const ends = [];

  const plant = {
    ringFrame: { matrixWorld: new THREE.Matrix4() },
    drives: [0, 1, 2].map((i) => ({
      angle: CONFIG.drives.angles[i],
      posRing: new THREE.Vector3(Math.cos(CONFIG.drives.angles[i]) * (R_IN - 15), Math.sin(CONFIG.drives.angles[i]) * (R_IN - 15), 0),
      pad: { angle: CONFIG.drives.angles[i] - 50 / R_IN, posRing: new THREE.Vector3(R_IN, 0, 0) },
      open: 0,
      holdTime: 0,
      destroyed: false,
    })),
  };

  const swarmAlive = [8, 10, 8];
  const fakeFoe = { alive: true, localPos: new THREE.Vector3(1600, 0, 3000) };
  const actors = {
    theta: 0,
    omega: CONFIG.ring.omega0,
    standing: false,
    drivesDestroyed: 0,
    shutterOpening: false,
    turretsAwake: false,
    flakAwake: false,
    q: new THREE.Vector3(),
    rho: 0,
    padState: { activePadHold: -1, startedHold: false, openedHatch: false },
    slugState: { warnNear: false, closeHit: false },
    beamState: { broken: 0, coreHit: false, drivesDestroyedCount: 0, bigRockSplit: false },
    rinFoes: [],
    setTurretsAwake(v) { this.turretsAwake = v; },
    setFlakAwake(v) { this.flakAwake = v; },
    setSwarmActive(idx, active) { swarmAlive[idx] = active ? 8 : 0; },
    swarmAliveCount(idx) { return swarmAlive[idx]; },
    stopSpinImmediate() { this.omega = 0; },
    destroyCore() {},
    openCoreShutter() { this.shutterOpening = true; },
    updateCoreShutter() {},
    resetForPhase(p) {
      if (p >= 4) { this.omega = 0; this.drivesDestroyed = 3; }
      else { this.omega = CONFIG.ring.omega0; this.drivesDestroyed = 0; }
    },
    refreshRinFoes(allow) {
      this.rinFoes.length = 0;
      if (allow && fakeFoe.alive) this.rinFoes.push(fakeFoe);
    },
    nearestLivingDrive() { return plant.drives[0]; },
    findLivingTurretNear() { return null; },
    selectRinRock(_p, out) { out.set(1000, 200, 4000); },
    kill(t) {
      if (!t.alive) return false;
      t.alive = false;
      return true;
    },
  };

  const cine = {
    play(name) { cinePlayed.push(name); },
    update() {},
    updateSeamSparks() {},
  };

  const base = new THREE.Vector3(360000, 0, 0);
  const ctx = {
    THREE,
    base,
    player: { pos: new THREE.Vector3(2600, 300, 7600).add(base), vel: new THREE.Vector3(), form: 'cruise' },
    dev: { on: false, phase: null },
    say(k) { said.push(k); },
    holdWing(i, g, l) { wingHolds.push({ i, g: g.clone(), l: l.clone() }); },
    wingShot() {},
    rinSnipe() {},
    marker: { set(p, label) { markers.push(label); }, clear() {} },
    bar: { set(v, label) { bars.push({ v, label }); }, clear() {} },
    end(kind) { ends.push(kind); },
  };

  const flow = new MillringFlow(ctx, plant, actors, cine);
  return { flow, actors, cine, ctx, said, cinePlayed, markers, bars, wingHolds, ends };
}

function runTests() {
  // (1) Full phase machine 0 -> 6 fires all expected radio triggers and cine cues
  {
    const h = makeHarness();
    const pLocal = new THREE.Vector3(2600, 300, 7600);
    h.flow.start();

    // Phase 0 -> mio_scan after 4 s
    for (let i = 0; i < 250; i++) h.flow.updatePhase(DT, pLocal);
    // Enter belt -> Phase 1
    pLocal.set(1800, 200, 5800);
    h.flow.updatePhase(DT, pLocal);
    h.flow.updateWingmen(pLocal); // Rin snipe

    // Big rock split via beamState
    h.actors.beamState.bigRockSplit = true;
    h.flow.onBeamResult();
    h.actors.beamState.bigRockSplit = false;

    // Enter ring approach -> Phase 2
    pLocal.set(0, 600, 2000);
    for (let i = 0; i < 200; i++) {
      h.flow.updatePhase(DT, pLocal);
      h.flow.updateWingmen(pLocal);
    }

    // Enter ring interior -> Phase 3
    h.actors.rho = R_IN - 20;
    h.actors.q.set(R_IN - 20, 0, 0);
    h.flow.updatePhase(DT, pLocal);

    // Standing + pad hold + hatch open + 3 drives destroyed
    h.actors.standing = true;
    h.flow.onStandingUpdated();
    h.actors.padState.startedHold = true;
    h.actors.padState.openedHatch = true;
    h.flow.updatePhase(DT, pLocal);
    h.actors.padState.startedHold = false;
    h.actors.padState.openedHatch = false;

    h.actors.drivesDestroyed = 3;
    h.actors.beamState.drivesDestroyedCount = 3;
    h.flow.onBeamResult();
    h.actors.beamState.drivesDestroyedCount = 0;
    h.actors.omega = 0;
    h.flow.updatePhase(DT, pLocal); // -> Phase 4

    // Enter muzzle -> Phase 5
    h.actors.q.set(0, 0, 1600);
    h.flow.updatePhase(DT, pLocal);

    // Approach core -> core_open
    h.actors.q.set(0, 0, CORE_Z + 180);
    h.flow.updatePhase(DT, pLocal);

    // Core hit -> Phase 6
    h.actors.beamState.coreHit = true;
    h.flow.onBeamResult();
    h.actors.beamState.coreHit = false;

    // Escape 1500 m from rail -> done
    pLocal.set(1700, 0, 1000);
    const res = h.flow.updatePhase(DT, pLocal);

    const countKey = (k) => h.said.filter((x) => x === k).length;
    const expectedOnce = [
      'start', 'mio_scan', 'belt_enter', 'swarm', 'rin_snipe', 'rock_split',
      'ring_close', 'spoke_timing', 'haru_in', 'inside_ring', 'spin_gravity',
      'pad_hold', 'hatch_open', 'ring_stop', 'rail_seen', 'rail_enter',
      'core_open', 'core_hit', 'finish',
    ];
    const badOnce = expectedOnce.filter((k) => countKey(k) !== 1);
    const cineOk =
      h.cinePlayed.includes('mio_scan') &&
      h.cinePlayed.includes('seam_sparks') &&
      h.cinePlayed.includes('ring_stop') &&
      h.cinePlayed.includes('rail_chase') &&
      h.cinePlayed.includes('chain_explosions');

    const ok = res === 'done' && countKey('drive_down') === 3 && badOnce.length === 0 && cineOk && h.ends[0] === 'clear';
    report(1, 'Flow phase machine 0 -> 6 triggers radio keys and cine cues', ok, `res=${res}, badOnce=[${badOnce.join(',')}]`);
  }

  // (2) idle_hint fires once per phase after 40 s with no progress
  {
    const h = makeHarness();
    const pLocal = new THREE.Vector3(2600, 300, 7600);
    h.flow.start();
    for (let i = 0; i < 45 * 60; i++) h.flow.updatePhase(DT, pLocal);
    const hints = h.said.filter((k) => k === 'idle_hint').length;
    report(2, 'idle_hint fires once after 40 s of no progress in phase 0', hints === 1, `hints=${hints}`);
  }

  // (3) Dev jump(0..6) sets phase and moves player to expected phase anchor
  {
    const h = makeHarness();
    h.flow.start();
    h.flow.jump(5);
    const at5 = h.flow.phase === 5 && h.ctx.player.pos.z - h.ctx.base.z === 1650;
    h.flow.jump(3);
    const at3 = h.flow.phase === 3 && h.ctx.player.form === 'ms';
    report(3, 'Dev jump(n) updates phase and player anchor/form', at5 && at3, `at5=${at5}, at3=${at3}`);
  }

  console.log(`ALL_PASSED=${allPassed ? 'true' : 'false'}`);
  if (!allPassed) process.exitCode = 1;
}

runTests();
