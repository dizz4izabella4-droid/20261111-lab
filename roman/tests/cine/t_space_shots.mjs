// Node unit test with fakes for SpaceShots (TASK G23)
// Run with: node roman/tests/cine/t_space_shots.mjs
import * as THREE from 'three';
import { SUN_DIR } from '../../js/space.js';
import { SpaceShots, SHOTS } from '../../js/cine/space_shots.js';

function makeHarness() {
  const cine = {
    active: false,
    locked: false,
    audio: null,
    calls: [],
    _curOpts: null,
    play(shots, opts = {}) {
      this.active = true;
      this.locked = opts.lock !== false;
      this._curOpts = opts;
      const snap = shots.map((s) => ({
        ...s,
        from: Array.isArray(s.from) ? [...s.from] : s.from,
        to: Array.isArray(s.to) ? [...s.to] : s.to,
        look: Array.isArray(s.look) ? [...s.look] : s.look,
        lookTo: Array.isArray(s.lookTo) ? [...s.lookTo] : s.lookTo,
      }));
      this.calls.push({ shots: snap, opts });
      return this.calls.length;
    },
    finish() {
      const o = this._curOpts;
      this.active = false;
      this.locked = false;
      this._curOpts = null;
      if (o && o.onDone) o.onDone();
    },
    stop() {
      this.finish();
    },
  };

  const player = {
    pos: new THREE.Vector3(0, 0, 0),
    vel: new THREE.Vector3(0, 0, -250),
    quat: new THREE.Quaternion(),
  };

  const wing = [
    { state: 'formation', pos: new THREE.Vector3(-42, -6, 34) },
    { state: 'formation', pos: new THREE.Vector3(42, -6, 34) },
  ];

  const fleet = {
    active: true,
    hold: false,
    ships: [{ pos: new THREE.Vector3(0, 0, -4000), dir: new THREE.Vector3(0, 0, -1), sunk: false }],
    list: [],
    lampsOffCalls: 0,
    lampOnCalls: [],
    lampsResetCalls: 0,
    lampsOff() {
      this.lampsOffCalls++;
    },
    lampOn(k) {
      this.lampOnCalls.push(k);
    },
    lampsReset() {
      this.lampsResetCalls++;
    },
  };

  let speaking = false;
  const radio = {
    speaking() {
      return speaking;
    },
    setSpeaking(v) {
      speaking = !!v;
    },
  };

  const ss = new SpaceShots({ cine, player, wing, fleet, radio, pc: true });
  return { cine, player, wing, fleet, radio, ss };
}

const results = [];
function check(idx, label, ok, detail = '') {
  results.push(ok);
  console.log(`(${idx}) ${ok ? 'PASS' : 'FAIL'} - ${label}${detail ? ' [' + detail + ']' : ''}`);
}

// (1) onLaunchStart() then 0.3 s of updates: exactly one play, first shot has fov 40 and dur 1.6
{
  const { cine, ss } = makeHarness();
  const ctx = { mode: 'launch', inDest: false, foesNear: 0, start: 'free' };
  ss.onLaunchStart();
  for (let i = 0; i < 6; i++) ss.update(0.05, ctx); // 0.30 s total
  const c0 = cine.calls[0];
  const ok =
    cine.calls.length === 1 &&
    c0.shots[0].fov === 40 &&
    c0.shots[0].dur === 1.6 &&
    c0.opts.duck === null &&
    c0.shots[c0.shots.length - 1].cockpit === true;
  check(1, 'A-01 plays once after 0.3s with fov 40 and dur 1.6', ok, `calls=${cine.calls.length}`);
}

// (2) second onLaunchStart() in same sortie does not play again; after resetSortie() it plays again
{
  const { cine, ss } = makeHarness();
  const ctx = { mode: 'launch', inDest: false, foesNear: 0, start: 'free' };
  ss.onLaunchStart();
  for (let i = 0; i < 6; i++) ss.update(0.05, ctx);
  cine.finish();

  ss.onLaunchStart();
  for (let i = 0; i < 6; i++) ss.update(0.05, ctx);
  const afterSecond = cine.calls.length;

  ss.resetSortie();
  ss.onLaunchStart();
  for (let i = 0; i < 6; i++) ss.update(0.05, ctx);
  const afterReset = cine.calls.length;

  const ok = afterSecond === 1 && afterReset === 2;
  check(2, 'A-01 once per sortie and replays after resetSortie()', ok, `second=${afterSecond}, reset=${afterReset}`);
}

// (3) B-01 does not play before 22 s, does not play while radio.speaking() is true, plays once after both met
// (4) for B-01, vector from camera to C points within 10 degrees of SUN_DIR
{
  const { cine, player, wing, radio, ss } = makeHarness();
  // Place formation at z=+2000 (6000 m from ship at z=-4000, outside FLEET.wake)
  player.pos.set(0, 0, 2000);
  wing[0].pos.set(-42, -6, 2034);
  wing[1].pos.set(42, -6, 2034);
  const ctx = { mode: 'flight', inDest: false, foesNear: 0, start: 'free' };

  radio.setSpeaking(true);
  for (let i = 0; i < 210; i++) ss.update(0.1, ctx); // 21.0 s
  const before22 = cine.calls.length;

  for (let i = 0; i < 30; i++) ss.update(0.1, ctx); // 24.0 s total, still speaking
  const whileSpeaking = cine.calls.length;

  radio.setSpeaking(false);
  for (let i = 0; i < 15; i++) ss.update(0.1, ctx); // 1.5 s quiet (< 2.0 s)
  const beforeQuiet2s = cine.calls.length;

  for (let i = 0; i < 10; i++) ss.update(0.1, ctx); // 2.5 s quiet (>= 2.0 s)
  const afterQuiet2s = cine.calls.length;

  cine.finish();
  for (let i = 0; i < 30; i++) ss.update(0.1, ctx); // extra time, should not replay
  const afterExtra = cine.calls.length;

  const ok3 = before22 === 0 && whileSpeaking === 0 && beforeQuiet2s === 0 && afterQuiet2s === 1 && afterExtra === 1;
  check(3, 'B-01 waits for 22s flight and 2s radio silence then plays once', ok3,
    `b22=${before22}, spk=${whileSpeaking}, q1.5=${beforeQuiet2s}, q2.5=${afterQuiet2s}, extra=${afterExtra}`);

  let ok4 = false;
  let degStr = 'n/a';
  if (cine.calls.length >= 1) {
    const camFrom = new THREE.Vector3(...cine.calls[0].shots[0].from);
    const C = new THREE.Vector3().copy(player.pos).add(wing[0].pos).add(wing[1].pos).multiplyScalar(1 / 3);
    const toC = new THREE.Vector3().subVectors(C, camFrom).normalize();
    const deg = THREE.MathUtils.radToDeg(Math.acos(Math.min(1, Math.max(-1, toC.dot(SUN_DIR)))));
    degStr = `${deg.toFixed(2)}deg`;
    ok4 = deg < 10;
  }
  check(4, 'B-01 camera-to-C vector points within 10 deg of SUN_DIR', ok4, degStr);
}

// (5) moving player to 4400 m from the ship plays fleet sequence once, sets fleet.hold true, onDone sets it false
{
  const { cine, player, fleet, ss } = makeHarness();
  const ctx = { mode: 'flight', inDest: false, foesNear: 0, start: 'free' };

  player.pos.set(0, 0, 2000); // 6000 m from ship at (0, 0, -4000)
  ss.update(0.05, ctx);
  const beforeApproach = cine.calls.length;

  player.pos.set(0, 0, 400); // 4400 m from ship at (0, 0, -4000) (< FLEET.wake 4500)
  ss.update(0.05, ctx);
  const playedCount = cine.calls.length;
  const holdWhilePlaying = fleet.hold;
  const lampsOffCount = fleet.lampsOffCalls;

  // Tick through part of shot 1 so lampOn is called
  ss.update(0.6, ctx);
  const lampOnCount = fleet.lampOnCalls.length;

  // Trigger onDone
  cine.finish();
  const holdAfterDone = fleet.hold;
  const lampsResetCount = fleet.lampsResetCalls;

  // Stay within wake: should not replay
  ss.update(0.1, ctx);
  const afterRepeat = cine.calls.length;

  const ok =
    beforeApproach === 0 &&
    playedCount === 1 &&
    holdWhilePlaying === true &&
    lampsOffCount === 1 &&
    lampOnCount >= 1 &&
    holdAfterDone === false &&
    lampsResetCount >= 1 &&
    afterRepeat === 1;
  check(5, 'C-01 triggers at 4400m, holds fleet, and releases onDone', ok,
    `calls=${playedCount}->${afterRepeat}, hold=${holdWhilePlaying}->${holdAfterDone}`);
}

// (6) onXformStart() with an enemy 1000 m away does not play; later with none near plays once with slow 0.35
{
  const { cine, fleet, ss } = makeHarness();
  ss.done.add('c01'); ss.done.add('b01'); // [統合時修正] 試験用の艦隊が近くにいて C-01 が先に流れるため、この試験では D-01 だけを見る
  const ctx = { mode: 'flight', inDest: false, foesNear: 1, start: 'free' };
  fleet.list = [{ pos: new THREE.Vector3(0, 0, -1000), alive: true }];
  ss.update(0.016, ctx);
  ss.onXformStart();
  const withEnemy = cine.calls.length;

  fleet.list[0].alive = false;
  ctx.foesNear = 0;
  ss.update(0.016, ctx);
  ss.onXformStart();
  const withNone = cine.calls.length;
  const slowVal = cine.calls[0] ? cine.calls[0].shots[0].slow : null;

  cine.finish();
  ss.onXformStart();
  const thirdCall = cine.calls.length;

  const ok = withEnemy === 0 && withNone === 1 && slowVal === SHOTS.d01Slow && slowVal === 0.35 && thirdCall === 1;
  check(6, 'D-01 skips when enemy within 1500m, plays once later with slow 0.35', ok,
    `enemy=${withEnemy}, clear=${withNone}, slow=${slowVal}, repeat=${thirdCall}`);
}

// (7) nothing plays while ctx.inDest is true or ctx.start === 'tut'
{
  let totalCalls = 0;
  let heldAny = false;
  for (const modeCase of [
    { inDest: true, start: 'free' },
    { inDest: false, start: 'tut' },
  ]) {
    const { cine, player, fleet, ss } = makeHarness();
    const launchCtx = { mode: 'launch', inDest: modeCase.inDest, foesNear: 0, start: modeCase.start };
    ss.update(0.016, launchCtx);
    ss.onLaunchStart();
    for (let i = 0; i < 10; i++) ss.update(0.05, launchCtx);

    const flightCtx = { mode: 'flight', inDest: modeCase.inDest, foesNear: 0, start: modeCase.start };
    player.pos.set(0, 0, 400); // within FLEET.wake of (0,0,-4000)
    for (let i = 0; i < 250; i++) ss.update(0.1, flightCtx); // 25 s flight
    ss.onXformStart();

    totalCalls += cine.calls.length;
    if (fleet.hold) heldAny = true;
  }
  const ok = totalCalls === 0 && !heldAny;
  check(7, 'Nothing plays while ctx.inDest is true or ctx.start === "tut"', ok, `calls=${totalCalls}, held=${heldAny}`);
}

// (8) 10,000 update calls run in under 30 ms
{
  const { player, ss } = makeHarness();
  player.pos.set(0, 0, 2000);
  const ctx = { mode: 'flight', inDest: false, foesNear: 1, start: 'free' };
  const t0 = performance.now();
  for (let i = 0; i < 10000; i++) {
    ss.update(0.016, ctx);
  }
  const elapsed = performance.now() - t0;
  const ok = elapsed < 30;
  check(8, '10,000 update calls run in under 30 ms', ok, `${elapsed.toFixed(2)}ms`);
}

const allPassed = results.every(Boolean);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
