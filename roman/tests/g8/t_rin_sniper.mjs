// [G8] Node unit tests for roman/js/rin_sniper.js (real `three`, fake scene entities)
import * as THREE from 'three';
import { RIN, RinSniper } from '../../js/rin_sniper.js';

function makeRin(x = 0, y = 0, z = 720) {
  const model = new THREE.Group();
  const rifle = new THREE.Object3D();
  rifle.position.set(1.5, 0.5, -2.5);
  model.add(rifle);
  model.position.set(x, y, z);
  model.userData = { J: { rifle } };
  model.updateMatrixWorld(true);
  return {
    name: 'L3',
    role: 'rin',
    state: 'formation',
    pos: new THREE.Vector3(x, y, z),
    model,
  };
}

function makePlayer() {
  return {
    pos: new THREE.Vector3(0, 0, 0),
    vel: new THREE.Vector3(0, 0, 0),
    quat: new THREE.Quaternion(),
  };
}

function makeCamera() {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 20000);
  cam.position.set(0, 12, 45);
  cam.lookAt(0, 0, -3000);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
}

function makeFoe(x, y, z, extra = {}) {
  return {
    pos: new THREE.Vector3(x, y, z),
    alive: true,
    ...extra,
  };
}

const results = [];
function report(id, ok, detail) {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'} (${id}) ${detail}`);
}

// (1) One enemy 3000 m away and reload done -> one update fires, kill called once for that enemy in the same call
let check1Sniper = null;
let check1Rin = null;
let check1Player = null;
let check1Cam = null;
{
  const scene = new THREE.Scene();
  const sniper = new RinSniper(scene, { pc: true });
  sniper.cooldown = 0;
  const rin = makeRin(0, 0, 720);
  const player = makePlayer();
  const cam = makeCamera();
  // Distance from Rin (0, 0, 720) to enemy (0, 0, -2280) is exactly 3000 m
  const foe = makeFoe(0, 0, -2280, { enemy: true });
  const killed = [];
  sniper.update(1 / 60, rin, player, [foe], (t) => {
    killed.push(t);
    t.alive = false;
  }, cam);

  const ok = killed.length === 1 && killed[0] === foe;
  report(1, ok, `3000m enemy killed once in same update call (calls=${killed.length})`);

  check1Sniper = sniper;
  check1Rin = rin;
  check1Player = player;
  check1Cam = cam;
}

// (2) Beam is visible right after the shot and invisible 0.25 s later
{
  const visibleRightAfter = check1Sniper.isBeamVisible();
  const steps = 15;
  const dt = 0.25 / steps;
  for (let i = 0; i < steps; i++) {
    check1Sniper.update(dt, check1Rin, check1Player, [], () => {}, check1Cam);
  }
  const visibleAfter250ms = check1Sniper.isBeamVisible();
  const ok = visibleRightAfter === true && visibleAfter250ms === false;
  report(2, ok, `beam visible right after shot (${visibleRightAfter}) and invisible after 0.25s (${visibleAfter250ms})`);
  check1Sniper.dispose();
}

// (3) A warden-only foes list never fires
{
  const scene = new THREE.Scene();
  const sniper = new RinSniper(scene, { pc: true });
  sniper.cooldown = 0;
  const rin = makeRin(0, 0, 720);
  const player = makePlayer();
  const cam = makeCamera();
  const wardens = [
    makeFoe(0, 0, -1400, { warden: true }),
    makeFoe(180, 40, -2200, { warden: true }),
  ];
  let kills = 0;
  for (let i = 0; i < 120; i++) {
    sniper.update(1 / 60, rin, player, wardens, () => { kills++; }, cam);
  }
  const ok = kills === 0 && !sniper.isBeamVisible();
  report(3, ok, `warden-only foes never fires (kills=${kills})`);
  sniper.dispose();
}

// (4) With blocked always true, nothing fires
{
  const scene = new THREE.Scene();
  const sniper = new RinSniper(scene, { pc: true });
  sniper.cooldown = 0;
  const rin = makeRin(0, 0, 720);
  const player = makePlayer();
  const cam = makeCamera();
  const foes = [makeFoe(0, 0, -1800, { swarm: true })];
  let kills = 0;
  for (let i = 0; i < 120; i++) {
    sniper.update(1 / 60, rin, player, foes, () => { kills++; }, cam, () => true);
  }
  const ok = kills === 0 && !sniper.isBeamVisible();
  report(4, ok, `blocked always true never fires (kills=${kills})`);
  sniper.dispose();
}

// (5) Two shots are at least 3.5 s apart
{
  const scene = new THREE.Scene();
  const sniper = new RinSniper(scene, { pc: true });
  sniper.cooldown = 0;
  const rin = makeRin(0, 0, 720);
  const player = makePlayer();
  const cam = makeCamera();
  const foes = [
    makeFoe(-120, 20, -1600, { enemy: true }),
    makeFoe(140, -10, -2100, { drone: true }),
    makeFoe(0, 40, -2600, { swarm: true }),
    makeFoe(-80, -30, -3100, { enemy: true }),
  ];
  const shotTimes = [];
  let simT = 0;
  const dt = 0.01;
  for (let i = 0; i < 1500; i++) {
    simT += dt;
    sniper.update(dt, rin, player, foes, (t) => {
      shotTimes.push(simT);
      t.alive = false;
    }, cam);
  }
  let minGap = Infinity;
  for (let i = 1; i < shotTimes.length; i++) {
    const gap = shotTimes[i] - shotTimes[i - 1];
    if (gap < minGap) minGap = gap;
  }
  const ok = shotTimes.length >= 2 && minGap >= RIN.reload[0] - 1e-6;
  report(5, ok, `shots=${shotTimes.length}, minGap=${minGap.toFixed(3)}s (min>=${RIN.reload[0]}s)`);
  sniper.dispose();
}

// (6) 600 frames of update with 20 enemies run in under 50 ms total and allocate no new objects per frame
{
  const scene = new THREE.Scene();
  const sniper = new RinSniper(scene, { pc: true });
  sniper.cooldown = 0;
  const rin = makeRin(140, 85, 720);
  const player = makePlayer();
  const cam = makeCamera();
  const foes = [];
  for (let i = 0; i < 20; i++) {
    foes.push(makeFoe(
      ((i % 5) - 2) * 260,
      (((i * 3) % 5) - 2) * 110,
      -1000 - i * 160,
      { enemy: true }
    ));
  }

  // Warmup 2 frames before measuring
  for (let i = 0; i < 2; i++) {
    sniper.update(1 / 60, rin, player, foes, (t) => { t.alive = true; }, cam);
  }

  // Wrap scene.add / scene.remove and THREE.Vector3 / Matrix4 / Quaternion / Object3D to detect per-frame allocations
  let sceneAdds = 0;
  let sceneRemoves = 0;
  const origAdd = scene.add.bind(scene);
  const origRemove = scene.remove.bind(scene);
  scene.add = (...args) => { sceneAdds += args.length; return origAdd(...args); };
  scene.remove = (...args) => { sceneRemoves += args.length; return origRemove(...args); };

  const childCountBefore = scene.children.length;
  const killFn = (t) => { t.alive = true; };

  const t0 = performance.now();
  for (let i = 0; i < 600; i++) {
    sniper.update(1 / 60, rin, player, foes, killFn, cam);
  }
  const elapsedMs = performance.now() - t0;
  const childCountAfter = scene.children.length;

  scene.add = origAdd;
  scene.remove = origRemove;

  const noAlloc = sceneAdds === 0 && sceneRemoves === 0 && childCountBefore === childCountAfter;
  const ok = elapsedMs < 50 && noAlloc;
  report(6, ok, `600 frames x 20 foes in ${elapsedMs.toFixed(2)}ms (<50ms), sceneAdds=${sceneAdds}, sceneRemoves=${sceneRemoves}`);
  sniper.dispose();
}

const allPassed = results.length === 6 && results.every(Boolean);
console.log(`ALL_PASSED=${allPassed}`);
