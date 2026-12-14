// Layer 4 unit tests: tether_flow.js (G35).
// Runs TetherFlow with fake actors and fake cine (zero Three.js meshes built).

import * as THREE from 'three';
import { TetherFlow, altKm } from '../../../js/stage/tether/tether_flow.js';

const results = [];
async function runTest(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.log(`FAIL ${name}: ${err && err.message ? err.message : String(err)}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function makeFakeActors() {
  const mkSwarm = (n) => ({
    units: Array.from({ length: n }, () => ({ alive: false })),
    get aliveCount() {
      return this.units.filter((u) => u.alive).length;
    },
  });
  const cutters = [-2300, -4300, -6300, -8800, -10600].map((y, i) => ({
    index: i,
    alive: true,
    localPos: new THREE.Vector3(0, y, 13),
  }));
  const clamps = Array.from({ length: 6 }, (_, i) => ({
    index: i,
    alive: true,
    localPos: new THREE.Vector3(100, -12070, 0),
  }));
  const coreLocal = new THREE.Vector3(0, -11960, 44);

  const actors = {
    wave1: mkSwarm(8),
    wave2: mkSwarm(10),
    escort: mkSwarm(6),
    wave1Active: false,
    wave2Active: false,
    escortActive: false,
    cutters,
    cutterOutlineObjs: cutters.map((c) => c),
    carY: -7000,
    carStopped: false,
    boltsDown: 0,
    drill: { clamps },
    clampsDown: 0,
    coreOpen: false,
    drillFalling: false,
    events: {
      progress: false,
      shieldTurned: false,
      shieldSpin: false,
      cutterDownCount: 0,
      boltHit: false,
      carStop: false,
      carBumper: false,
      clampSayCount: 0,
      coreOpen: false,
      coreHit: false,
      drillBurn: false,
    },
    clearEvents() {
      const e = this.events;
      e.progress = e.shieldTurned = e.shieldSpin = e.boltHit = false;
      e.carStop = e.carBumper = e.coreOpen = e.coreHit = e.drillBurn = false;
      e.cutterDownCount = e.clampSayCount = 0;
    },
    startWave1() {
      this.wave1Active = true;
      for (const u of this.wave1.units) u.alive = true;
    },
    startWave2() {
      this.wave2Active = true;
      for (const u of this.wave2.units) u.alive = true;
    },
    stopStationWaves() {
      this.wave1Active = false;
      this.wave2Active = false;
    },
    releaseCar() {
      this.escortActive = true;
    },
    stopEscort() {
      this.escortActive = false;
    },
    resetSwarms() {
      this.wave1Active = this.wave2Active = this.escortActive = false;
      for (const u of this.wave1.units) u.alive = false;
      for (const u of this.wave2.units) u.alive = false;
    },
    resetCutters(p) {
      for (let i = 0; i < this.cutters.length; i++) {
        this.cutters[i].alive = (p <= 2) || (p <= 4 && i >= 3);
      }
    },
    resetCarTo(y, _loose, stopped, bolts) {
      this.carY = y;
      this.carStopped = stopped;
      this.boltsDown = bolts;
    },
    resetDrill(gone) {
      this.coreOpen = false;
      this.drillFalling = false;
      this.clampsDown = 0;
      for (const cl of this.drill.clamps) cl.alive = !gone;
    },
    updateCoreLocal() {
      return coreLocal;
    },
    findCarSurface() {},
  };
  return actors;
}

function makeFakeCine() {
  return {
    played: [],
    play(name) {
      this.played.push(name);
      return true;
    },
    reset() {},
  };
}

function makeFakeCtx() {
  const said = [];
  let ended = null;
  let surfOn = false;
  return {
    THREE,
    base: new THREE.Vector3(0, 0, 360000),
    player: { pos: new THREE.Vector3(700, 350, 361200), vel: new THREE.Vector3(), form: 'cruise', xf: null },
    dev: { on: false, phase: null },
    say(k) { said.push(k); },
    rinSnipe(u) { if (u) u.alive = false; },
    surface(pt) { surfOn = !!pt; },
    holdWing() {},
    marker: { set() {}, clear() {} },
    bar: { set() {}, clear() {} },
    end(k) { ended = k; },
    _said: said,
    _getEnded: () => ended,
    _getSurfOn: () => surfOn,
  };
}

await runTest('1_altKm_values', async () => {
  assert(Math.abs(altKm(0) - 400) < 1e-6, 'altKm(0) = 400');
  assert(Math.abs(altKm(-6000) - 250) < 1e-6, 'altKm(-6000) = 250');
  assert(Math.abs(altKm(-12000) - 100) < 1e-6, 'altKm(-12000) = 100');
});

await runTest('2_full_phase_transitions_with_fake_actors', async () => {
  const ctx = makeFakeCtx();
  const actors = makeFakeActors();
  const cine = makeFakeCine();
  const flow = new TetherFlow(ctx, actors, cine);
  flow.start();

  const pLocal = new THREE.Vector3(700, 350, 1200);
  const step = (sec) => {
    const n = Math.round(sec * 60);
    let r = 'run';
    for (let i = 0; i < n; i++) {
      flow.advanceTime(1 / 60);
      flow.handleActorEvents();
      r = flow.updatePhase(pLocal, altKm(pLocal.y));
      if (r === 'done') return r;
    }
    return r;
  };

  // Phase 0 -> 1
  step(6.2);
  assert(flow.phaseN === 1, `expected phase 1, got ${flow.phaseN}`);
  assert(cine.played.includes('mio_scan'), 'expected cine.play(mio_scan)');

  // Phase 1 -> 2
  step(2.2);
  for (const u of actors.wave1.units) u.alive = false;
  step(0.1);
  for (const u of actors.wave2.units) u.alive = false;
  step(0.1);
  assert(flow.phaseN === 2, `expected phase 2, got ${flow.phaseN}`);

  // Phase 2 -> 3 (with ribbon stand & altitude callouts)
  ctx.player.form = 'ms';
  flow.updateStanding(ctx.player, new THREE.Vector3(0, -3000, 9.0));
  assert(ctx._getSurfOn() && ctx._said.includes('ribbon_stand'), 'expected ribbon_stand');
  ctx.player.form = 'cruise';
  pLocal.set(0, -6300, 150);
  for (let i = 0; i < 3; i++) actors.cutters[i].alive = false;
  step(0.1);
  assert(flow.phaseN === 3, `expected phase 3, got ${flow.phaseN}`);

  // Phase 3 -> 4
  actors.carStopped = true;
  step(0.1);
  assert(flow.phaseN === 4, `expected phase 4, got ${flow.phaseN}`);

  // Phase 4 -> 5
  pLocal.set(0, -10600, 150);
  actors.cutters[3].alive = false;
  actors.cutters[4].alive = false;
  step(0.1);
  assert(flow.phaseN === 5, `expected phase 5, got ${flow.phaseN}`);
  assert(ctx._said.includes('glow_seen'), 'expected glow_seen');

  // Phase 5 -> 6 via drillBurn event + 10 s
  pLocal.set(0, -11600, 400);
  actors.events.drillBurn = true;
  step(10.2);
  assert(flow.phaseN === 6, `expected phase 6, got ${flow.phaseN}`);
  assert(cine.played.includes('up_chase'), 'expected cine.play(up_chase)');

  // Phase 6 -> done
  const res = step(8.2);
  assert(res === 'done' && ctx._getEnded() === 'clear', 'expected done & clear');
  assert(ctx._said.filter((k) => k === 'alt_call').length === 5, 'expected 5 alt_call');
});

await runTest('3_idle_hint_after_40s', async () => {
  const ctx = makeFakeCtx();
  const actors = makeFakeActors();
  const cine = makeFakeCine();
  const flow = new TetherFlow(ctx, actors, cine);
  flow.start();
  flow.jump(2);

  const pLocal = new THREE.Vector3(0, -1700, 300);
  for (let i = 0; i < 60 * 41; i++) {
    flow.advanceTime(1 / 60);
    flow.updatePhase(pLocal, altKm(pLocal.y));
  }
  assert(ctx._said.filter((k) => k === 'idle_hint').length === 1, 'expected idle_hint once after 40 s');
});

const allPassed = results.every((r) => r.ok);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
