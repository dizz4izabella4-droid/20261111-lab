// Run: node roman/tests/stage/landship/t_flow.test.mjs
// Layer 5 (flow) unit test: runs purely with fake actors and fake cine (no Three.js meshes).

import { CONFIG } from '../../../js/stage/landship/landship_config.js';
import { LandshipFlow } from '../../../js/stage/landship/landship_flow.js';

let allPassed = true;

function test(name, fn) {
  try {
    fn();
    console.log(`PASS | ${name}`);
  } catch (e) {
    allPassed = false;
    console.log(`FAIL | ${name} — ${e.message}`);
  }
}

function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

function makeFakeActors() {
  const covers = [0, 1, 2, 3].map((i) => ({
    kind: 'cover', index: i, alive: true, localPos: { x: -5200 + i * 10, y: 30, z: 100 },
  }));
  const hubs = [0, 1, 2, 3].map((i) => ({
    kind: 'hub', index: i, alive: true, exposed: false, rinDelay: 0, localPos: { x: -5200 + i * 10, y: 30, z: 92 },
  }));
  const valves = [0, 1, 2].map((i) => ({
    kind: 'valve', index: i, alive: true, localPos: { x: -5380 + i * 60, y: 125, z: -12 },
  }));
  const core = { kind: 'core', alive: true, hp: 60, maxHp: 60, localPos: { x: -4875, y: 110, z: 0 } };

  const actors = {
    shipX: -5200,
    shipY: 120,
    v: 30,
    turretsDown: 0,
    hubsLost: 0,
    valvesDown: 0,
    coreLockable: false,
    covers,
    hubs,
    valves,
    core,
    events: [],
    deckSpawned: false,
    stepCalls: 0,
    setCoreLockable(f) { this.coreLockable = !!f; },
    spawnDeckUnits() { this.deckSpawned = true; },
    resetHatch() {},
    stepShip() { this.stepCalls++; },
    updateTurrets() {},
    updateHangarDoors() {},
    countActiveSwarms() { return 0; },
    releaseSwarm() { this.events.push('swarm_released'); return true; },
    launchCatapultSquad() { this.events.push('squad_launched'); return true; },
    updateHostiles() {},
    updateHatch() {},
    updateBurst() {},
    destroyHub(h, byRin) {
      if (!h.alive) return false;
      h.alive = false;
      this.hubsLost++;
      this.events.push(byRin ? 'hub_destroyed_rin' : 'hub_destroyed_player');
      return true;
    },
    kill(t) {
      if (!t || !t.alive) return false;
      if (t.kind === 'cover') {
        t.alive = false;
        this.hubs[t.index].exposed = true;
        this.events.push('hub_exposed', 'cover_broken');
        return true;
      }
      if (t.kind === 'hub') return this.destroyHub(t, false);
      if (t.kind === 'valve') {
        t.alive = false;
        this.valvesDown++;
        this.events.push('valve_destroyed');
        return true;
      }
      if (t.kind === 'core') {
        t.alive = false;
        this.events.push('core_destroyed');
        return true;
      }
      return false;
    },
    beam() { return 0; },
    resetState({ turretsDownCount, hubsBroken, valvesDown, coreDead, stopShip }) {
      this.turretsDown = turretsDownCount;
      this.hubsLost = hubsBroken ? 4 : 0;
      this.valvesDown = valvesDown ? 3 : 0;
      this.core.alive = !coreDead;
      this.v = stopShip ? 0 : 30;
    },
  };
  return actors;
}

function makeFakeCine() {
  const played = [];
  return {
    played,
    breakupDone: false,
    play(name) { played.push(name); },
    updateScan() {},
    updateBreakup() {},
    reset() { this.breakupDone = false; },
  };
}

function makeFakeCtx() {
  const said = [];
  const holds = [];
  let ended = null;
  let talkingFlag = false;
  return {
    base: { x: 0, y: 0, z: 0 },
    player: {
      pos: { x: -8800, y: 450, z: 2500, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
      vel: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
      form: 'cruise',
      boosting: false,
      grounded: false,
    },
    wing: [
      { pos: { x: -8840, y: 450, z: 2460 }, acroCalls: 0, startAcro() { this.acroCalls++; } },
      { pos: { x: -8840, y: 450, z: 2540 } },
    ],
    said,
    holds,
    get ended() { return ended; },
    setTalking(v) { talkingFlag = v; },
    say(k) { said.push(k); },
    talking() { return talkingFlag; },
    holdWing(i, goal) { holds.push({ i, active: goal !== null }); },
    rinSnipe() { return true; },
    marker: { set() {}, clear() {} },
    bar: { set() {}, clear() {} },
    end(kind) { ended = kind; },
  };
}

test('flow transitions cleanly from phase 0 to 6 using fake actors and fake cine', () => {
  const actors = makeFakeActors();
  const cine = makeFakeCine();
  const ctx = makeFakeCtx();
  const flow = new LandshipFlow(ctx, actors, cine);

  flow.start();
  check(flow.phase === 0 && ctx.said.includes('start'), 'phase 0 start');

  // Approach within 1500 m -> scan + ship_seen + phase 1
  ctx.player.pos.set(actors.shipX - 1000, actors.shipY + 100, 200);
  flow.update(0.1);
  check(flow.phase === 1, `expected phase 1, got ${flow.phase}`);
  check(cine.played.includes('scan') && ctx.said.includes('mio_scan') && ctx.said.includes('ship_seen'), 'scan/seen');
  check(ctx.said.includes('turrets_awake') && ctx.said.includes('haru_decoy'), 'p1 radio');

  // Phase 1 -> 2 via 5 turrets down
  actors.turretsDown = CONFIG.flow.p1TurretTarget;
  flow.update(0.1);
  check(flow.phase === 2, `expected phase 2, got ${flow.phase}`);

  // Break all 4 covers and let Rin snipe / player kill hubs
  for (let i = 0; i < 4; i++) {
    flow.kill(actors.covers[i]);
    if (i === 0) flow.kill(actors.hubs[i]);
    else { actors.hubs[i].rinDelay = 0; flow.update(0.1); }
  }
  flow.update(0.1);
  check(flow.phase === 3 && actors.deckSpawned, `expected phase 3, got ${flow.phase}`);
  check(ctx.said.includes('hub_exposed') && ctx.said.includes('player_hub') && ctx.said.includes('rin_hub'), 'p2 radio');
  check(ctx.said.includes('tracks_down') && ctx.said.includes('deck_order'), 'p3 radio');

  // Land MS on deck
  ctx.player.form = 'ms';
  ctx.player.pos.set(actors.shipX, actors.shipY + 2, 0);
  flow.update(0.1);
  check(ctx.said.includes('deck_landed'), 'deck_landed radio');

  // Destroy 3 valves & stop ship -> phase 4
  for (let i = 0; i < 3; i++) flow.kill(actors.valves[i]);
  actors.v = 0;
  flow.update(0.1);
  check(flow.phase === 4 && actors.coreLockable, `expected phase 4, got ${flow.phase}`);
  check(ctx.said.includes('ship_stops') && ctx.said.includes('core_open'), 'p4 radio');

  // Destroy core -> phase 5
  flow.kill(actors.core);
  flow.update(0.1);
  check(flow.phase === 5 && cine.played.includes('breakup'), `expected phase 5, got ${flow.phase}`);

  // Breakup done & radio quiet -> phase 6
  cine.breakupDone = true;
  const res = flow.update(0.1);
  check(flow.phase === 6 && res === 'done' && ctx.ended === 'clear', 'phase 6 end');
});

test('idle_hint fires once after 40s without progress and jump resets phases', () => {
  const actors = makeFakeActors();
  const cine = makeFakeCine();
  const ctx = makeFakeCtx();
  const flow = new LandshipFlow(ctx, actors, cine);

  flow.jump(2);
  check(flow.phase === 2, 'jump(2)');
  for (let i = 0; i < 41; i++) flow.update(1.0);
  const hints = ctx.said.filter((k) => k === 'idle_hint').length;
  check(hints === 1, `expected 1 idle_hint, got ${hints}`);

  flow.jump(4);
  check(flow.phase === 4 && actors.v === 0 && actors.coreLockable, 'jump(4)');
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
