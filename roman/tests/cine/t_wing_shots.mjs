// [CINE G25] Node unit test for roman/js/cine/wing_shots.js
import * as THREE from 'three';
import { WingShots, WSHOT } from '../../js/cine/wing_shots.js';

function cloneShots(shots) {
  return shots.map((s) => ({
    ...s,
    from: Array.isArray(s.from) ? [...s.from] : s.from,
    to: Array.isArray(s.to) ? [...s.to] : s.to,
    look: Array.isArray(s.look) ? [...s.look] : s.look,
  }));
}

function makeEnv() {
  const cine = {
    active: false,
    calls: [],
    play(shots, opts = {}) {
      this.active = true;
      this.calls.push({ shots: cloneShots(shots), opts });
    },
    stop() {
      this.active = false;
    },
  };

  const player = {
    pos: new THREE.Vector3(0, 0, 0),
    quat: new THREE.Quaternion(),
  };

  const wing = [
    { role: 'haru', pos: new THREE.Vector3(0, 0, -300), quat: new THREE.Quaternion() },
    { role: 'rin', pos: new THREE.Vector3(200, 60, 700), quat: new THREE.Quaternion() },
  ];

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 50000);
  camera.position.set(0, 0, 0);
  camera.lookAt(0, 0, -1);
  camera.updateMatrixWorld(true);

  const rinSniper = {
    onShot: null,
    glowCalls: [],
    holdGlow(sec) {
      this.glowCalls.push(sec);
    },
  };

  const ws = new WingShots({ cine, player, wing, rinSniper, camera, pc: true });
  return { cine, player, wing, camera, rinSniper, ws };
}

let allPassed = true;
function report(num, ok, detail) {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} (${num}) ${detail}`);
}

// (1) Visible Rin shot at (0, 0, -3000): after 0.5 s of updates, 1 play, target 'wing1', slow 0.5, holdGlow once
{
  const { cine, wing, rinSniper, ws } = makeEnv();
  const ctx = { inDest: false, bolts: [], foesNear: 1 };
  rinSniper.onShot(wing[1].pos.clone(), new THREE.Vector3(0, 0, -3000), { alive: false });
  for (let i = 0; i < 5; i++) ws.update(0.1, ctx);

  const ok =
    cine.calls.length === 1 &&
    cine.calls[0].shots[0].target === 'wing1' &&
    cine.calls[0].shots[0].slow === 0.5 &&
    rinSniper.glowCalls.length === 1 &&
    rinSniper.glowCalls[0] === WSHOT.f01Glow;
  report(1, ok, `calls=${cine.calls.length} glow=${rinSniper.glowCalls.length}`);
}

// (2) Second shot in same episode does not play; after resetEpisode(), next valid shot plays
{
  const { cine, wing, rinSniper, ws } = makeEnv();
  const ctx = { inDest: false, bolts: [], foesNear: 1 };

  rinSniper.onShot(wing[1].pos.clone(), new THREE.Vector3(0, 0, -3000), { alive: false });
  for (let i = 0; i < 6; i++) ws.update(0.1, ctx);
  const afterFirst = cine.calls.length;

  cine.active = false;
  rinSniper.onShot(wing[1].pos.clone(), new THREE.Vector3(0, 0, -3000), { alive: false });
  for (let i = 0; i < 6; i++) ws.update(0.1, ctx);
  const afterSecond = cine.calls.length;

  ws.resetEpisode();
  rinSniper.onShot(wing[1].pos.clone(), new THREE.Vector3(0, 0, -3000), { alive: false });
  for (let i = 0; i < 6; i++) ws.update(0.1, ctx);
  const afterReset = cine.calls.length;

  const ok = afterFirst === 1 && afterSecond === 1 && afterReset === 2;
  report(2, ok, `afterFirst=${afterFirst} afterSecond=${afterSecond} afterReset=${afterReset}`);
}

// (3) Shot behind camera (z = +3000) does not play, and the next visible one does
{
  const { cine, wing, rinSniper, ws } = makeEnv();
  const ctx = { inDest: false, bolts: [], foesNear: 1 };

  rinSniper.onShot(wing[1].pos.clone(), new THREE.Vector3(0, 0, 3000), { alive: false });
  for (let i = 0; i < 6; i++) ws.update(0.1, ctx);
  const afterBehind = cine.calls.length;

  rinSniper.onShot(wing[1].pos.clone(), new THREE.Vector3(0, 0, -3000), { alive: false });
  for (let i = 0; i < 6; i++) ws.update(0.1, ctx);
  const afterVisible = cine.calls.length;

  const ok = afterBehind === 0 && afterVisible === 1;
  report(3, ok, `afterBehind=${afterBehind} afterVisible=${afterVisible}`);
}

// (4) 3 bolts within 40 m of Haru within 1 s, foesNear 1 -> plays Haru moment once with slow 0.32; shielding true until onDone
{
  const { cine, ws } = makeEnv();
  const nearBolts = [
    new THREE.Vector3(20, 0, -300),
    new THREE.Vector3(-25, 0, -300),
    new THREE.Vector3(0, 30, -300),
  ];
  const ctx = { inDest: false, bolts: nearBolts, foesNear: 1 };
  ws.update(0.1, ctx);
  const shieldDuring = ws.shielding;

  // Another update while still active should not replay
  ws.update(0.1, ctx);
  const countBeforeDone = cine.calls.length;

  const shot0 = cine.calls[0] && cine.calls[0].shots[0];
  const opts0 = cine.calls[0] && cine.calls[0].opts;
  if (opts0 && typeof opts0.onDone === 'function') {
    opts0.onDone();
    cine.active = false;
  }
  const shieldAfter = ws.shielding;

  // Further updates in the same episode must not replay G-01
  ws.update(0.1, ctx);
  const countAfterDone = cine.calls.length;

  const ok =
    countBeforeDone === 1 &&
    countAfterDone === 1 &&
    shot0 &&
    shot0.anchor === 'wing0' &&
    shot0.slow === 0.32 &&
    shieldDuring === true &&
    shieldAfter === false;
  report(4, ok, `calls=${countAfterDone} slow=${shot0 ? shot0.slow : 'none'} shield=${shieldDuring}->${shieldAfter}`);
}

// (5) Bolts passing 80 m from Haru do not play it
{
  const { cine, ws } = makeEnv();
  const farBolts = [
    new THREE.Vector3(80, 0, -300),
    new THREE.Vector3(-80, 0, -300),
    new THREE.Vector3(0, 80, -300),
  ];
  const ctx = { inDest: false, bolts: farBolts, foesNear: 1 };
  for (let i = 0; i < 5; i++) ws.update(0.1, ctx);

  const ok = cine.calls.length === 0 && ws.shielding === false;
  report(5, ok, `calls=${cine.calls.length}`);
}

// (6) Nothing plays while cine.active is true; plays on a later frame when it becomes false and conditions still hold
{
  const { cine, ws } = makeEnv();
  const nearBolts = [
    new THREE.Vector3(15, 0, -300),
    new THREE.Vector3(-15, 0, -300),
    new THREE.Vector3(0, 20, -300),
  ];
  cine.active = true;
  ws.update(0.1, { inDest: false, bolts: nearBolts, foesNear: 1 });
  ws.update(0.1, { inDest: false, bolts: nearBolts, foesNear: 1 });
  const whileActive = cine.calls.length;

  cine.active = false;
  ws.update(0.1, { inDest: false, bolts: [], foesNear: 1 });
  const afterInactive = cine.calls.length;

  const ok = whileActive === 0 && afterInactive === 1 && cine.calls[0].shots[0].slow === 0.32;
  report(6, ok, `whileActive=${whileActive} afterInactive=${afterInactive}`);
}

// (7) 10,000 update calls with 40 bolts run in under 40 ms
{
  const { ws } = makeEnv();
  const bolts = [];
  for (let i = 0; i < 40; i++) {
    bolts.push(new THREE.Vector3(500 + i * 20, 0, -300));
  }
  const ctx = { inDest: false, bolts, foesNear: 1 };

  const t0 = performance.now();
  for (let i = 0; i < 10000; i++) {
    ws.update(0.016, ctx);
  }
  const elapsed = performance.now() - t0;

  const ok = elapsed < 40;
  report(7, ok, `elapsed=${elapsed.toFixed(2)}ms (<40ms)`);
}

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
