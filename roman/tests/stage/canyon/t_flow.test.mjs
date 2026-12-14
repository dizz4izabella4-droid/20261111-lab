// Layer 5 (flow) unit test for "canyon" (WHITE VEIN).
// Runs with FAKE actors and FAKE cine (no CanyonActors / CanyonCine imports).
// Run: node roman/tests/stage/canyon/t_flow.test.mjs

import * as THREE from 'three';
import { FINISH_Z, cx, zOfS, canyonFloor } from '../../../js/stage/canyon/canyon_world_shape.js';
import { CanyonFlow } from '../../../js/stage/canyon/canyon_flow.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

function makeFakeFlowEnv() {
  const base = new THREE.Vector3(0, 0, 240000);
  const said = [];
  const cineCalls = [];
  let talking = false;
  let ended = null;

  const padCenter = new THREE.Vector3(70, 58.5, zOfS(8600) + 46);
  const fakeCanyon = {
    arches: [0, 1, 2, 3, 4, 5].map((i) => ({
      index: i,
      z: zOfS(700 + i * 700),
      broken: false,
      unstable: i >= 4,
      center: new THREE.Vector3(0, 140, zOfS(700 + i * 700)),
    })),
    caves: [3600, 4400, 5100].map((s, i) => ({ index: i, s })),
    dam: { floor: 40, broken: false },
    gate: { opened: false },
    pad: {
      center: padCenter,
      top: 58.5,
      x0: padCenter.x - 15,
      x1: padCenter.x + 15,
      z0: padCenter.z - 15,
      z1: padCenter.z + 15,
    },
  };

  let s2PodsDown = 0;
  let portPodsDown = 0;
  let s2SwarmsAlive = 0;
  let gateOpening = false;
  let gateSteps = 0;
  let seracLandOnce = false;

  const fakeActors = {
    s2PodCount: 6,
    s2Waves: [{ aliveCount: 0 }, { aliveCount: 0 }, { aliveCount: 0 }],
    get passageOpen() { return fakeCanyon.gate.opened || fakeCanyon.dam.broken; },
    get gateOpening() { return gateOpening; },
    registerDynamicBoxes() {},
    deactivateAllSwarms() { s2SwarmsAlive = 0; },
    setPodsState() {},
    snapGateOpen() { fakeCanyon.gate.opened = true; },
    activatePortSwarms() {},
    activatePortForces() {},
    wakeS2PodsNear() { return 1; },
    spawnS2Wave(w) { fakeActors.s2Waves[w].aliveCount = 0; },
    spawnLockWave() {},
    updateFoes() {},
    countS2PodsDown() { return s2PodsDown; },
    countPortPodsDown() { return portPodsDown; },
    countLivingS2Swarms() { return s2SwarmsAlive; },
    countS2SwarmsUnderArch(idx) { return idx === 4 ? 4 : 0; },
    findNearestLivingSwarm() { return null; },
    updateSeracs(_dt, _s, _lx, _vx, allow) {
      if (allow && !seracLandOnce) {
        seracLandOnce = true;
        return [new THREE.Vector3(0, 55, zOfS(6700))];
      }
      return [];
    },
    openGate() {
      gateOpening = true;
      fakeCanyon.gate.opened = true;
      return true;
    },
    updateGate() {
      if (!gateOpening) return false;
      gateSteps++;
      if (gateSteps >= 2) gateOpening = false;
      return true;
    },
  };

  const fakeCine = {
    play(name, data) { cineCalls.push({ name, data }); },
  };

  const player = {
    pos: new THREE.Vector3(0, 520, 1400).add(base),
    vel: new THREE.Vector3(0, 0, -250),
    form: 'cruise',
    boosting: false,
  };

  const ctx = {
    THREE,
    base,
    player,
    wing: [],
    say(key) { said.push(key); return true; },
    talking() { return talking; },
    hitPlayer() {},
    holdWing() {},
    wingShot() {},
    rinSnipe() { return false; },
    marker: { label: '', set(_p, l) { this.label = l; }, clear() { this.label = ''; } },
    bar: { v: 0, label: '', set(v, l) { this.v = v; this.label = l; }, clear() { this.v = 0; this.label = ''; } },
    end(kind) { ended = kind; },
  };

  const flow = new CanyonFlow({ ctx, actors: fakeActors, cine: fakeCine, canyon: fakeCanyon });
  return {
    flow, ctx, fakeCanyon, fakeActors, said, cineCalls,
    setS2PodsDown(v) { s2PodsDown = v; },
    setPortPodsDown(v) { portPodsDown = v; },
    setTalking(v) { talking = v; },
    getEnded() { return ended; },
  };
}

// 1. Full phase progression 0 -> 1 -> 2 -> 3 -> 3.5 -> 4 -> 5 -> done using fake actors & cine
{
  const env = makeFakeFlowEnv();
  const vel = new THREE.Vector3(0, 0, -250);
  const pLocal = new THREE.Vector3(0, 520, 1400);
  env.flow.start();

  // Phase 0 -> haru_dive after 4s
  for (let i = 0; i < 42; i++) env.flow.update(0.1, pLocal, vel, env.ctx.player);

  // Phase 1
  let z = zOfS(200);
  pLocal.set(cx(z), canyonFloor(200) + 50, z);
  env.flow.update(0.1, pLocal, vel, env.ctx.player);
  z = zOfS(750);
  pLocal.set(cx(z), canyonFloor(750) + 50, z);
  env.flow.update(0.1, pLocal, vel, env.ctx.player);

  // Phase 2 -> wake pods, waves, mio_mark_arch, narrows_clear
  z = zOfS(3650);
  pLocal.set(cx(z), canyonFloor(3650) + 50, z);
  env.flow.update(0.1, pLocal, vel, env.ctx.player);
  env.setS2PodsDown(6);
  z = zOfS(6050);
  pLocal.set(cx(z), canyonFloor(6050) + 50, z);
  env.flow.update(0.1, pLocal, vel, env.ctx.player); // enters Phase 3
  env.flow.update(0.1, pLocal, vel, env.ctx.player); // serac_first

  // Phase 3.5 (lock) -> pad hold 3s in MS form
  z = zOfS(8200);
  pLocal.set(cx(z), canyonFloor(8200) + 50, z);
  env.flow.update(0.1, pLocal, vel, env.ctx.player);

  const pad = env.fakeCanyon.pad;
  env.ctx.player.form = 'ms';
  pLocal.set(pad.center.x, pad.top + 0.5, pad.center.z);
  for (let i = 0; i < 32; i++) env.flow.update(0.1, pLocal, vel, env.ctx.player);

  // Phase 4 -> clear 4 port pods -> Phase 5 -> clear
  env.ctx.player.form = 'cruise';
  z = zOfS(9200);
  pLocal.set(cx(z), canyonFloor(9200) + 80, z);
  env.flow.update(0.1, pLocal, vel, env.ctx.player);
  env.setPortPodsDown(4);
  env.flow.update(0.1, pLocal, vel, env.ctx.player);

  pLocal.set(0, 60, FINISH_Z - 10);
  const status = env.flow.update(0.1, pLocal, vel, env.ctx.player);

  const required = [
    'start', 'haru_dive', 'canyon_enter', 'arch_first',
    'pods_awake', 'swarm_wave', 'mio_mark_arch', 'narrows_clear',
    'serac_first', 'lock_seen', 'pad_hold', 'gate_open',
    'port_seen', 'port_clear', 'finish',
  ];
  const allSaid = required.every((k) => env.said.includes(k));
  const cineNames = env.cineCalls.map((c) => c.name);
  const cineOk = cineNames.includes('serac_land')
    && cineNames.includes('gate_open')
    && cineNames.includes('port_occupy')
    && cineNames.includes('port_clear');

  report(
    'Phase machine 0->5 with fake actors & fake cine',
    status === 'done' && env.getEnded() === 'clear' && allSaid && cineOk,
    `phase=${env.flow.phase} status=${status} triggers=${env.said.length}`,
  );
}

// 2. onBeamResult triggers radio & cine calls
{
  const env = makeFakeFlowEnv();
  env.flow.onBeamResult({
    killed: 1,
    brokenArchCenters: [new THREE.Vector3(0, 120, -700)],
    unstableArchDropped: true,
    damBroken: true,
    damBreakPos: new THREE.Vector3(0, 90, -8600),
    brokenSeracPositions: [new THREE.Vector3(0, 50, -6700)],
    killedUnits: [{ localPos: new THREE.Vector3(0, 80, -700) }],
  });
  const ok = env.said.includes('arch_broken')
    && env.said.includes('arch_drop')
    && env.said.includes('dam_broken')
    && env.cineCalls.some((c) => c.name === 'arch_break')
    && env.cineCalls.some((c) => c.name === 'dam_break')
    && env.cineCalls.some((c) => c.name === 'serac_break')
    && env.cineCalls.some((c) => c.name === 'foe_kill');
  report('onBeamResult dispatches radio triggers and cine moments', ok);
}

// 3. jump('3b') and jump(4) set phase, markers, and open gate
{
  const env = makeFakeFlowEnv();
  env.flow.jump('3b');
  const p3bOk = env.flow.phase === 3.5 && env.ctx.marker.label === 'PAD';
  env.flow.jump(4);
  const p4Ok = env.flow.phase === 4 && env.fakeCanyon.gate.opened && env.ctx.bar.label === 'PODS 0/4';
  report('jump() switches phases and configures gate/markers/bars', p3bOk && p4Ok);
}

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
