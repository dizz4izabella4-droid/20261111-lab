// t_world.mjs — Layer 2 (world) unit test for COLD WAKE (comet).
// Tests zone classification, border fog continuity, nucleus union-sphere vertices, and draw call cap.

import * as THREE from 'three';
import { CONFIG, TIER } from '../../../js/stage/comet/comet_config.js';
import { buildWorld, zoneAt, SPHERES } from '../../../js/stage/comet/comet_world.js';

let passed = true;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`PASS [world] ${name}`);
  } else {
    passed = false;
    console.log(`FAIL [world] ${name}${detail ? ': ' + detail : ''}`);
  }
}

const tail = new THREE.Vector3(...CONFIG.tailDir).normalize();
const sun = new THREE.Vector3(...CONFIG.sunDir).normalize();
const side = new THREE.Vector3(1, 0, 0).cross(tail).normalize();

// 6 hand-made zone sample points
const samples = [
  { name: 'spawn outside', p: new THREE.Vector3(3500, 1800, 6000), expect: 'outside' },
  { name: 'far sunside outside', p: sun.clone().multiplyScalar(6000), expect: 'outside' },
  { name: 'coma sunside', p: sun.clone().multiplyScalar(2500), expect: 'coma' },
  { name: 'coma side of tail', p: tail.clone().multiplyScalar(1500).addScaledVector(side, 2200), expect: 'coma' },
  { name: 'tail along 1000', p: tail.clone().multiplyScalar(1000).addScaledVector(side, 200), expect: 'tail' },
  { name: 'tail along 6000', p: tail.clone().multiplyScalar(6000).addScaledVector(side, 400), expect: 'tail' },
];

const out = {};
let zonesOk = true;
for (const s of samples) {
  zoneAt(s.p, out);
  if (out.zone !== s.expect) {
    zonesOk = false;
    check(`zone ${s.name}`, false, `expected ${s.expect}, got ${out.zone}`);
  }
}
check('6 sample points match zone table', zonesOk);

// Border continuity: no jump > 5% of span between points 10 m apart
const outA = {};
const outB = {};
let maxFracNear = 0;
let maxFracFar = 0;
const nearSpan = CONFIG.fog.outside.near - CONFIG.fog.tail.near;
const farSpan = CONFIG.fog.outside.far - CONFIG.fog.tail.far;
for (let d = 4500; d <= 5500; d += 10) {
  zoneAt(sun.clone().multiplyScalar(d), outA);
  zoneAt(sun.clone().multiplyScalar(d + 10), outB);
  const fn = Math.abs(outB.near - outA.near) / nearSpan;
  const ff = Math.abs(outB.far - outA.far) / farSpan;
  if (fn > maxFracNear) maxFracNear = fn;
  if (ff > maxFracFar) maxFracFar = ff;
}
check('coma/outside border blend continuous (<= 5% per 10 m)', maxFracNear <= 0.05 && maxFracFar <= 0.05, `near=${(maxFracNear * 100).toFixed(2)}% far=${(maxFracFar * 100).toFixed(2)}%`);

// Nucleus vertices within 45 m of union of 7 spheres
const world = buildWorld(THREE, TIER.phone);
const pos = world.mesh.geometry.attributes.position;
let maxErr = 0;
for (let i = 0; i < pos.count; i++) {
  const vx = pos.getX(i);
  const vy = pos.getY(i);
  const vz = pos.getZ(i);
  // Distance to union of 7 spheres: min_k (|v - c_k| - r_k)
  let minSigned = Infinity;
  for (let k = 0; k < SPHERES.length; k++) {
    const [cx, cy, cz, r] = SPHERES[k];
    const sd = Math.hypot(vx - cx, vy - cy, vz - cz) - r;
    if (sd < minSigned) minSigned = sd;
  }
  const err = Math.abs(minSigned);
  if (err > maxErr) maxErr = err;
}
check('every nucleus vertex within 45 m of 7-sphere union', maxErr <= 45, `maxErr=${maxErr.toFixed(2)}m`);

// Nucleus draw calls <= 2 (PC) / <= 1 (phone)
const pcWorld = buildWorld(THREE, TIER.pc);
const pcNucleusDraws = 1 + (pcWorld.comaGlow ? 1 : 0);
const phoneNucleusDraws = 1 + (world.comaGlow ? 1 : 0);
check('nucleus draw calls within budget (<=2 PC, <=1 phone)', pcNucleusDraws <= 2 && phoneNucleusDraws <= 1);

world.dispose();
pcWorld.dispose();

console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
