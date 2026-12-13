import * as THREE from 'three';
import { performance } from 'node:perf_hooks';
import { RepairDrones, REPAIR } from '../../js/ember/repair_drones.js';

let allPassed = true;
function record(name, ok, detail) {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${detail}`);
}

// 1. spawn 3 drones -> list.length === 3, every entry has lockable === false and alive === true
{
  const scene = new THREE.Scene();
  const rd = new RepairDrones(scene, { pc: true });
  rd.spawn([
    { id: 'd1', pos: [0, 10, 0], job: 'vines', at: [10, 10, 0] },
    { id: 'd2', pos: [30, 10, 0], job: 'carry', at: [30, 10, 0], to: [90, 10, 0] },
    { id: 'd3', pos: [60, 10, 0], job: 'mend', at: [60, 10, 0] },
  ]);
  const list = rd.list;
  const ok =
    list.length === 3 &&
    list.every(
      (e) =>
        e.lockable === false &&
        e.alive === true &&
        e.hp === Infinity &&
        e.repair === true &&
        e.r === REPAIR.r &&
        e.pos instanceof THREE.Vector3
    );
  record('test1_spawn', ok, `len=${list.length}`);
  rd.dispose();
}

// 2. hit() 10 times -> drone still alive, job continues, onShot called 10 times
{
  const scene = new THREE.Scene();
  let shotCalls = 0;
  const rd = new RepairDrones(scene, {
    pc: true,
    onShot: (id) => {
      if (id === 'carrier') shotCalls += 1;
    },
  });
  rd.spawn([{ id: 'carrier', pos: [0, 20, 0], job: 'carry', at: [0, 20, 0], to: [200, 20, 0] }]);
  const entry = rd.list[0];
  const startX = entry.pos.x;
  for (let i = 0; i < 10; i++) {
    rd.hit(entry, 25, entry.pos);
    rd.update(1 / 60, { pos: new THREE.Vector3(0, 20, 100) });
  }
  for (let i = 0; i < 30; i++) {
    rd.update(1 / 60, { pos: new THREE.Vector3(0, 20, 100) });
  }
  const moved = entry.pos.x > startX + 10;
  const ok = entry.alive === true && entry.hp === Infinity && shotCalls === 10 && moved;
  record('test2_hit_resilience', ok, `alive=${entry.alive} onShot=${shotCalls} dx=${(entry.pos.x - startX).toFixed(1)}`);
  rd.dispose();
}

// 3. setPath + follow with player 500 m behind -> progress increases;
//    player 2500 m away -> stops increasing within 1 s;
//    player back to 500 m -> increases again.
{
  const scene = new THREE.Scene();
  const rd = new RepairDrones(scene, { pc: true });
  rd.spawn([{ id: 'guide', pos: [0, 100, 0], job: 'mend', at: [0, 100, 0] }]);
  rd.setPath('guide', [
    [0, 100, 0],
    [0, 100, -3000],
  ]);
  rd.follow('guide');

  const d = rd.list[0];
  const player = { pos: new THREE.Vector3(0, 100, 500) };

  // Step 1 s with player 500 m behind
  const p0 = rd.progress('guide');
  for (let i = 0; i < 60; i++) {
    player.pos.set(d.pos.x, d.pos.y, d.pos.z + 500);
    rd.update(1 / 60, player);
  }
  const p1 = rd.progress('guide');

  // Move player 2500 m away and step 1 s, then verify progress stops increasing
  player.pos.set(d.pos.x, d.pos.y, d.pos.z + 2500);
  for (let i = 0; i < 60; i++) rd.update(1 / 60, player);
  const pWaitStart = rd.progress('guide');
  for (let i = 0; i < 60; i++) rd.update(1 / 60, player);
  const pWaitEnd = rd.progress('guide');

  // Move player back to 500 m behind and step 1 s
  for (let i = 0; i < 60; i++) {
    player.pos.set(d.pos.x, d.pos.y, d.pos.z + 500);
    rd.update(1 / 60, player);
  }
  const pResumed = rd.progress('guide');

  const ok = p1 > p0 && pWaitEnd === pWaitStart && pResumed > pWaitEnd;
  record(
    'test3_path_wait_resume',
    ok,
    `p0=${p0.toFixed(4)} p1=${p1.toFixed(4)} wait=${pWaitStart.toFixed(4)}->${pWaitEnd.toFixed(4)} resumed=${pResumed.toFixed(4)}`
  );
  rd.dispose();
}

// 4. retire -> after retireFade light level is 0, y decreases, stops falling after at most fallMax
{
  const scene = new THREE.Scene();
  const rd = new RepairDrones(scene, { pc: true });
  const startY = 1200;
  rd.spawn([{ id: 'old', pos: [0, startY, 0], job: 'mend', at: [0, startY, 0] }]);
  const d = rd.list[0];
  const player = { pos: new THREE.Vector3(0, startY, 100) };

  rd.retire('old');
  // Step just past retireFade (1.5 s -> 96 frames = 1.6 s)
  for (let i = 0; i < 96; i++) rd.update(1 / 60, player);
  const lightAfterFade = d.lightLevel;

  // Step 1 s more to confirm falling
  for (let i = 0; i < 60; i++) rd.update(1 / 60, player);
  const yMidFall = d.pos.y;

  // Step 20 s more (enough to reach fallMax = 900 m under 9.8 m/s^2)
  for (let i = 0; i < 1200; i++) rd.update(1 / 60, player);
  const yAfterStop = d.pos.y;
  const totalDrop = startY - yAfterStop;

  // Step 1 s more to confirm it stays still
  for (let i = 0; i < 60; i++) rd.update(1 / 60, player);
  const yFinal = d.pos.y;

  const ok =
    lightAfterFade === 0 &&
    yMidFall < startY &&
    totalDrop > 0 &&
    totalDrop <= REPAIR.fallMax + 1e-6 &&
    Math.abs(yFinal - yAfterStop) < 1e-6;
  record(
    'test4_retire',
    ok,
    `light=${lightAfterFade} yMid=${yMidFall.toFixed(1)} drop=${totalDrop.toFixed(1)} stopped=${yFinal === yAfterStop}`
  );
  rd.dispose();
}

// 5. makeWreckField with count 1000 and pc=false -> instance count is 120
{
  const scene = new THREE.Scene();
  const rd = new RepairDrones(scene, { pc: false });
  const mesh = rd.makeWreckField([0, 0, 0], 500, 1000);
  const ok = mesh instanceof THREE.InstancedMesh && mesh.count === REPAIR.wreckPhone && mesh.count === 120;
  record('test5_wreck_phone_cap', ok, `count=${mesh.count}`);
  rd.dispose();
}

// 6. 600 calls of update(1/60) with 8 drones finish in under 50 ms total in Node
{
  const scene = new THREE.Scene();
  const rd = new RepairDrones(scene, { pc: true });
  const jobs = ['vines', 'carry', 'mend'];
  const defs = [];
  for (let i = 0; i < 8; i++) {
    defs.push({
      id: `perf-${i}`,
      pos: [i * 40, 50, 0],
      job: jobs[i % 3],
      at: [i * 40, 50, 0],
      to: [i * 40, 50, -120],
    });
  }
  rd.spawn(defs);
  rd.setPath('perf-7', [
    [280, 50, 0],
    [280, 50, -1500],
  ]);
  rd.follow('perf-7');
  const player = { pos: new THREE.Vector3(100, 50, 300) };

  const t0 = performance.now();
  for (let i = 0; i < 600; i++) {
    rd.update(1 / 60, player);
  }
  const elapsed = performance.now() - t0;
  const ok = elapsed < 50;
  record('test6_perf_600_frames', ok, `elapsed=${elapsed.toFixed(2)}ms (<50ms)`);
  rd.dispose();
}

console.log(`ALL_PASSED=${allPassed}`);
process.exit(allPassed ? 0 : 1);
