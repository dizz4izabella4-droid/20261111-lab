// Layer 3 (actors) unit test for "canyon" (WHITE VEIN).
// Runs without flow, cine, or game.
// Run: node roman/tests/stage/canyon/t_actors.test.mjs

import * as THREE from 'three';
import { buildWorld } from '../../../js/stage/canyon/canyon_world.js';
import { CanyonActors, computeSeracDropX } from '../../../js/stage/canyon/canyon_actors.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

function makeHarness() {
  const world = buildWorld(THREE, 'pc');
  const scene = new THREE.Scene();
  const added = [];
  const removed = [];
  let movedDy = 0;

  const actors = new CanyonActors({
    THREE,
    canyon: world,
    mats: world.mats,
    base: new THREE.Vector3(0, 0, 240000),
    fogU: null,
    stageScene: scene,
    pc: true,
    boxApi: {
      addBoxes(list) { added.push(list); },
      removeBoxes(list) { removed.push(list); },
      mover(_name, boxes) {
        return {
          boxes,
          move(_dx, dy, _dz) {
            movedDy += dy;
            for (let i = 0; i < boxes.length; i++) {
              boxes[i][1] += dy;
              boxes[i][4] += dy;
            }
          },
        };
      },
    },
  });
  actors.registerDynamicBoxes();

  return {
    world,
    actors,
    added,
    removed,
    getMovedDy: () => movedDy,
    dispose() {
      actors.dispose();
      world.dispose();
      world.mats.dispose();
    },
  };
}

// 1. Foe counts & rinFoes excludes gun pods
{
  const h = makeHarness();
  const hasPodInRin = h.actors.rinFoes.some((u) => u.kind === 'gunpod');
  const ok = h.actors.foes.length === 52 && h.actors.rinFoes.length === 42 && !hasPodInRin;
  h.dispose();
  report('Foe pools (10 pods + 42 drones) and rinFoes excludes gun pods', ok, `foes=${h.actors.foes.length} rin=${h.actors.rinFoes.length}`);
}

// 2. Wake S2 pods near player & kill updates countS2PodsDown
{
  const h = makeHarness();
  const pod0 = h.actors.foes[0];
  const woken = h.actors.wakeS2PodsNear(pod0.localPos.x, pod0.localPos.y, pod0.localPos.z);
  const killed = h.actors.kill(pod0);
  const ok = woken >= 1 && killed && h.actors.countS2PodsDown() === 1;
  h.dispose();
  report('wakeS2PodsNear wakes pods and kill updates countS2PodsDown', ok, `woken=${woken} down=${h.actors.countS2PodsDown()}`);
}

// 3. hitBeam: thin breaks unstable arch (not normal) and kills drone below; thick breaks dam
{
  const h = makeHarness();
  const normalArch = h.world.arches[0];
  h.actors.hitBeam(
    new THREE.Vector3(normalArch.center.x, normalArch.center.y, normalArch.center.z + 100),
    new THREE.Vector3(0, 0, -1),
    200,
    8,
    true,
  );
  const normalIntact = !normalArch.broken;

  const unstable = h.world.arches[4];
  const drone = h.actors.rinFoes[0];
  drone.alive = true;
  drone.hp = 1;
  drone.localPos.set(unstable.center.x, unstable.center.y - 40, unstable.center.z);
  const res1 = h.actors.hitBeam(
    new THREE.Vector3(unstable.center.x, unstable.center.y, unstable.center.z + 100),
    new THREE.Vector3(0, 0, -1),
    200,
    8,
    true,
  );
  const unstableOk = unstable.broken && res1.unstableArchDropped && res1.killed >= 1 && !drone.alive;

  const dam = h.world.dam;
  const res2 = h.actors.hitBeam(
    new THREE.Vector3(dam.x, dam.floor + 120, dam.z + 100),
    new THREE.Vector3(0, 0, -1),
    200,
    12,
    false,
  );
  const damOk = res2.damBroken && h.actors.passageOpen;
  h.dispose();
  report('hitBeam handles normal/unstable arches and thick-beam dam breach', normalIntact && unstableOk && damOk);
}

// 4. Serac drop clearance, landing in 2.5s, and gate lift +70m over 2s
{
  const h = makeHarness();
  const dropX = computeSeracDropX(6700, 0, 20, 0.3);
  const clearanceOk = Math.abs(dropX - 0) - 20 >= 40 - 1e-6;

  // Trigger serac[1] (s=6700) from s=6000 (ahead=700 in [600, 900])
  let landedCount = 0;
  for (let i = 0; i < 30; i++) {
    const landed = h.actors.updateSeracs(0.1, 6000, 0, 0, true);
    landedCount += landed.length;
  }
  const seracOk = landedCount >= 1 && h.actors.seracs[1].state === 2;

  h.actors.openGate();
  for (let i = 0; i < 25; i++) h.actors.updateGate(0.1);
  const gateOk = Math.abs(h.world.gate.openY - 70) < 1e-3 && Math.abs(h.getMovedDy() - 70) < 1e-3;

  const pad = h.world.pad;
  const padOk = h.actors.groundAt(pad.center.x, pad.center.z, pad.top) === pad.top;
  h.dispose();
  report('Serac drop clearance/landing, gate +70m lift, and pad groundAt', clearanceOk && seracOk && gateOk && padOk);
}

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
