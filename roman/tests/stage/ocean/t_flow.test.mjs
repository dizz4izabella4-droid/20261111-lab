// Layer 4 (flow) unit test: runs mission phase machine 0..5 with fake actors and fake cine (no meshes).
// Run: node roman/tests/stage/ocean/t_flow.test.mjs

import { createOceanFlow } from '../../../js/stage/ocean/ocean_flow.js';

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

function makeHarness() {
  const says = [];
  const pushes = [];
  const holds = [];
  const plays = [];
  let ended = null;

  const ctx = {
    say(k) { says.push(k); },
    talking() { return false; },
    push(ax, ay, az) { pushes.push({ ax, ay, az }); },
    holdWing(i, goal, look, mover) { holds.push({ i, goal: !!goal, mover }); },
    wingShot() {},
    marker: { last: null, set(pos, label) { this.last = { pos, label }; }, clear() { this.last = null; } },
    bar: { last: null, set(v, label) { this.last = { v, label }; }, clear() { this.last = null; } },
    dev: { on: false, phase: null },
    end(kind) { ended = kind; },
  };

  const waveAlive = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let playerInside = false;
  let triggerSeeOpen = false;

  const actors = {
    pose: { pos: { x: 0, y: 2200, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 }, vel: { x: 0, y: 0, z: -60 } },
    state: { barrierUp: true, emittersAlive: 4, fansAliveMask: 63, fansDestroyed: 0, ventHit: false },
    carrier: { parts: { vent: { pos: { x: 0, y: 2280, z: -100 } } } },
    resetAll() {
      waveAlive[1] = waveAlive[2] = waveAlive[3] = waveAlive[4] = 0;
      this.state.barrierUp = true;
      this.state.emittersAlive = 4;
      this.state.fansAliveMask = 63;
      this.state.fansDestroyed = 0;
      this.state.ventHit = false;
    },
    configureForPhase(p) {
      this.state.barrierUp = p <= 2;
      this.state.emittersAlive = p <= 2 ? 4 : 0;
      this.state.fansDestroyed = p >= 4 ? 4 : 0;
      this.state.fansAliveMask = p >= 4 ? 0b110000 : 63;
      this.state.ventHit = p === 5;
    },
    syncPose() {},
    rebuildTargetLists() {},
    beamClip(_p, _d, L) { return L * 0.5; },
    launchWave(count, waveId) { waveAlive[waveId] = count; return count; },
    aliveFighters(waveId) { return waveAlive[waveId] || 0; },
    firstAliveEmitterPos() { return { x: 110, y: 2280, z: 420 }; },
    isPlayerInsideBarrier() { return playerInside; },
    updateFlak() {},
    updateLouvres(_t, _dt, _pLocal, _pFwd, onSeeOpen) {
      if (triggerSeeOpen && onSeeOpen) onSeeOpen(0);
      return 0;
    },
  };

  const cine = {
    fallT: 0,
    play(name) {
      plays.push(name);
      if (name === 'fall') this.fallT = 0;
    },
    reset() { this.fallT = 0; },
    setVentImmediate() {},
    update(dt) {
      if (plays[plays.length - 1] === 'fall') this.fallT += dt;
    },
  };

  const flow = createOceanFlow(ctx, { actors, cine });
  return {
    ctx, actors, cine, flow, says, pushes, holds, plays, waveAlive,
    setPlayerInside(v) { playerInside = v; },
    setTriggerSeeOpen(v) { triggerSeeOpen = v; },
    getEnded() { return ended; },
  };
}

test('full phase progression 0 -> 5 -> done with fake actors and fake cine', () => {
  const h = makeHarness();
  const fwd = { x: 0, y: 0, z: -1 };
  let t = 0;

  h.flow.start();
  check(h.flow.phase === 0 && h.says.includes('start'), 'phase 0 start');

  // Phase 0: low_alt check + mio_scan + approach within 6 km -> phase 1
  h.flow.checkFloorPush({ x: -9000, y: 500, z: 4000 });
  check(h.says.includes('low_alt') && h.pushes.length === 1, 'low_alt + floor push');
  for (let i = 0; i < 45; i++) { t += 0.1; h.flow.update(0.1, t, { x: -9000, y: 2600, z: 4000 }, fwd, 2600); }
  check(h.says.includes('mio_scan') && h.plays.includes('scan'), 'mio_scan played');

  t += 0.1;
  h.flow.update(0.1, t, { x: 0, y: 2200, z: -4000 }, fwd, 2200);
  check(h.flow.phase === 1 && h.says.includes('dogfight'), 'entered phase 1');

  // Phase 1: clear 3 waves -> phase 2
  h.waveAlive[1] = 0;
  t += 0.1; h.flow.update(0.1, t, { x: 0, y: 2200, z: -4000 }, fwd, 2200);
  h.flow.onActorEvent('missile_first', 0);
  h.flow.onActorEvent('sun_break', 0);
  h.waveAlive[2] = 0;
  t += 0.1; h.flow.update(0.1, t, { x: 0, y: 2200, z: -4000 }, fwd, 2200);
  h.waveAlive[3] = 0;
  t += 0.1; h.flow.update(0.1, t, { x: 0, y: 2200, z: -4000 }, fwd, 2200);
  check(h.flow.phase === 2 && h.says.includes('rin_barrier') && h.plays.includes('rinBarrier'), 'entered phase 2');
  check(h.says.filter((k) => k === 'wave_clear').length === 3, '3 wave_clear triggers');

  // Phase 2: mio_barrier + haru_inside + 4 emitters -> phase 3
  for (let i = 0; i < 12; i++) { t += 0.1; h.flow.update(0.1, t, { x: 0, y: 2200, z: -4000 }, fwd, 2200); }
  check(h.says.includes('mio_barrier'), 'mio_barrier fired');
  h.setPlayerInside(true);
  t += 0.1; h.flow.update(0.1, t, { x: 0, y: 2200, z: 0 }, fwd, 2200);
  check(h.says.includes('haru_inside'), 'haru_inside fired');
  for (let i = 0; i < 4; i++) h.flow.onActorEvent('emitter_down', i);
  h.flow.onActorEvent('barrier_down', 3);
  check(h.flow.phase === 3 && h.says.includes('barrier_down') && h.says.includes('louvre_rhythm'), 'entered phase 3');

  // Phase 3: louvre_open + 4 fans -> phase 4
  h.setTriggerSeeOpen(true);
  t += 0.1; h.flow.update(0.1, t, { x: 0, y: 2000, z: 0 }, fwd, 2000);
  check(h.says.includes('louvre_open') && h.ctx.bar.last.label === 'LOUVRE', 'louvre_open + bar');
  for (let i = 1; i <= 4; i++) h.flow.onActorEvent('fan_down', i);
  check(h.flow.phase === 4 && h.says.filter((k) => k === 'fan_down').length === 2 && h.says.includes('vent_open'), 'entered phase 4');

  // Phase 4: armor_hold + vent_hit -> phase 5
  h.flow.onActorEvent('armor_hold', 0);
  h.flow.onActorEvent('armor_hold', 0);
  check(h.says.filter((k) => k === 'armor_hold').length === 1, 'armor_hold once');
  h.flow.onActorEvent('vent_hit', 0);
  check(h.flow.phase === 5 && h.says.includes('vent_hit') && h.plays.includes('fall'), 'entered phase 5');

  // Phase 5: 20s -> climb, then 15km -> finish + end('clear')
  for (let i = 0; i < 205; i++) { t += 0.1; h.flow.update(0.1, t, { x: 0, y: 2200, z: 0 }, { x: 0, y: 1, z: 0 }, 2200); }
  check(h.says.includes('climb'), 'climb trigger fired');
  const status = h.flow.update(0.1, t + 0.1, { x: 0, y: 15100, z: 0 }, { x: 0, y: 1, z: 0 }, 15100);
  check(status === 'done' && h.says.includes('finish') && h.getEnded() === 'clear', 'mission completed cleanly');
  h.flow.dispose();
});

test('idle_hint fires once per phase after 40s and jump(n) sets phase directly', () => {
  const h = makeHarness();
  h.flow.start();
  h.flow.jump(2);
  check(h.flow.phase === 2, 'jumped to phase 2');
  let t = 0;
  for (let i = 0; i < 410; i++) { t += 0.1; h.flow.update(0.1, t, { x: 0, y: 2200, z: -4000 }, { x: 0, y: 0, z: -1 }, 2200); }
  check(h.says.filter((k) => k === 'idle_hint').length === 1, 'idle_hint fired once in phase 2');
  h.flow.dispose();
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
