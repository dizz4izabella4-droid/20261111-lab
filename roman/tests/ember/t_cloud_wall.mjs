import * as THREE from 'three';
import { CloudWall, WALL } from '../../js/ember/cloud_wall.js';

let allPassed = true;
function check(idx, name, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`CHECK ${idx}: ${ok ? 'PASS' : 'FAIL'} - ${name}${detail ? ' (' + detail + ')' : ''}`);
}

const CENTER = [100, 732, -3790];
const parent = new THREE.Group();
const wall = new CloudWall(parent, { pc: true, center: CENTER });

// 1. hides() and inside() with default center
{
  const eye = new THREE.Vector3(100, 700, 2200);
  const ring = new THREE.Vector3(100, 732, -3790);
  const ok = wall.hides(eye, ring) === true && wall.inside(ring) === true;
  check(1, 'hides() from outside and inside() at ring center', ok);
}

// 2. hitByBeam() with weak power vs full power
{
  wall.reset();
  const origin = new THREE.Vector3(100, 732, 1000);
  const dir = new THREE.Vector3(0, 0, -1);
  const weakHit = wall.hitByBeam(origin, dir, 0.3);
  const stillNull = wall.hole === null;
  const strongHit = wall.hitByBeam(origin, dir, 1.0);
  const h = wall.hole;
  const expectedZ = CENTER[2] + WALL.radii[2];
  const zOk = h !== null && Math.abs(h.pos.z - expectedZ) <= 5;
  check(2, 'hitByBeam power threshold and outer surface position', weakHit === false && stillNull && strongHit === true && zOk,
    `z=${h ? h.pos.z.toFixed(2) : 'null'} expected=${expectedZ}`);
}

// 3. Hole radius lifecycle: fastSec, 10 s, closeSec
{
  wall.reset();
  wall.hitByBeam(new THREE.Vector3(100, 732, 1000), new THREE.Vector3(0, 0, -1), 1.0);
  const dt = 0.05;
  let t = 0;
  let rAtFast = -1;
  let rAt10 = -1;
  while (t < WALL.closeSec + 0.001) {
    wall.update(dt);
    t += dt;
    if (rAtFast < 0 && Math.abs(t - WALL.fastSec) < dt * 0.6) {
      rAtFast = wall.hole.r;
    }
    if (rAt10 < 0 && Math.abs(t - 10.0) < dt * 0.6) {
      rAt10 = wall.hole.r;
    }
  }
  const hEnd = wall.hole;
  const ok =
    Math.abs(rAtFast - WALL.holeFastTo) <= 1.0 &&
    rAt10 > 10.0 &&
    hEnd !== null &&
    hEnd.r === 0 &&
    hEnd.state === 'closed';
  check(3, 'Hole radius curve (fastSec, 10s, closeSec)', ok,
    `rFast=${rAtFast.toFixed(2)}, r10=${rAt10.toFixed(2)}, rEnd=${hEnd.r}, state=${hEnd.state}`);
}

// 4. Sphere r=8 flying straight through hole center at 200 m/s from 1000 m before hole
{
  wall.reset();
  wall.hitByBeam(new THREE.Vector3(100, 732, 1000), new THREE.Vector3(0, 0, -1), 1.0);
  const hPos = wall.hole.pos.clone();
  const pos = new THREE.Vector3(hPos.x, hPos.y, hPos.z + 1000);
  const out = new THREE.Vector3();
  const dt = 0.02;
  let everBlocked = false;
  let passedInnerAt = null;
  let closedAfterInner = null;

  for (let step = 0; step < 500; step++) {
    const t = step * dt;
    pos.z -= 200 * dt;
    if (wall.blocks(pos, 8, out)) {
      everBlocked = true;
    }
    wall.update(dt, pos);
    if (passedInnerAt === null && wall.inside(pos)) {
      passedInnerAt = t;
    }
    if (passedInnerAt !== null && wall.hole.state === 'closed' && closedAfterInner === null) {
      closedAfterInner = t - passedInnerAt;
      break;
    }
  }
  const ok =
    !everBlocked &&
    wall.inside(pos) === true &&
    passedInnerAt !== null &&
    closedAfterInner !== null &&
    closedAfterInner <= WALL.closeBehind + 0.1;
  check(4, 'Straight flight through hole without blocking and closeBehind', ok,
    `blocked=${everBlocked}, inside=${wall.inside(pos)}, closeAfter=${closedAfterInner !== null ? closedAfterInner.toFixed(3) : 'never'}s`);
}

// 5. Sphere 3 * passR off hole axis is blocked at outer surface
{
  wall.reset();
  wall.hitByBeam(new THREE.Vector3(100, 732, 1000), new THREE.Vector3(0, 0, -1), 1.0);
  const h = wall.hole;
  const offPos = new THREE.Vector3(h.pos.x + 3 * h.passR, h.pos.y, h.pos.z - 20);
  const out = new THREE.Vector3();
  const blocked = wall.blocks(offPos, 8, out);
  check(5, 'Off-axis sphere (3*passR) is blocked at outer surface', blocked === true && out.length() > 0);
}

// 6. whiteness() outside, halfway through shell on hole axis, and at ring center
{
  const wOutside = wall.whiteness(new THREE.Vector3(100, 700, 2200));
  const midZ = CENTER[2] + WALL.radii[2] - WALL.thick * 0.5;
  const wMid = wall.whiteness(new THREE.Vector3(100, 732, midZ));
  const wCenter = wall.whiteness(new THREE.Vector3(100, 732, -3790));
  const ok = wOutside === 0 && wMid > 0.9 && wCenter === 0;
  check(6, 'whiteness() profile (outside, mid-shell, ring center)', ok,
    `out=${wOutside.toFixed(3)}, mid=${wMid.toFixed(3)}, center=${wCenter.toFixed(3)}`);
}

// 7. After hole closes before entry, hitByBeam with power 1 opens a new hole
{
  wall.reset();
  wall.hitByBeam(new THREE.Vector3(100, 732, 1000), new THREE.Vector3(0, 0, -1), 1.0);
  const dt = 0.2;
  for (let t = 0; t <= WALL.closeSec + 0.5; t += dt) {
    wall.update(dt);
  }
  const wasClosed = wall.hole.state === 'closed';
  const reopened = wall.hitByBeam(new THREE.Vector3(100, 732, 1000), new THREE.Vector3(0, 0, -1), 1.0);
  const isOpen = wall.hole !== null && wall.hole.state === 'open' && wall.hole.r > 0;
  check(7, 'Re-opening hole after natural close', wasClosed && reopened && isOpen);
}

wall.dispose();
console.log(`ALL_PASSED=${allPassed}`);
