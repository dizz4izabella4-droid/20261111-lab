// Run: node roman/tests/stage/landship/desert_shape.test.mjs
import {
  noise, PATH_W, dunes, duneH, pathH, groundH, WRECKS, ROCKS,
} from '../../../js/stage/landship/desert_shape.js';
import { performance } from 'node:perf_hooks';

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

// fixed simple LCG (not Math.random)
function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('noise range and repeatability', () => {
  const rnd = lcg(12345);
  for (const v of [noise(0.5), noise(3.2, -7.9)]) check(v >= 0 && v <= 1, `out of range: ${v}`);
  for (let n = 0; n < 1000; n++) {
    const a = (rnd() - 0.5) * 2000, b = (rnd() - 0.5) * 2000;
    const v1 = noise(a), v2 = noise(a, b);
    check(v1 >= 0 && v1 <= 1, `1D out of range at ${a}: ${v1}`);
    check(v2 >= 0 && v2 <= 1, `2D out of range at ${a},${b}: ${v2}`);
    check(noise(a) === v1 && noise(a, b) === v2, `not repeatable at ${a},${b}`);
  }
});

test('duneH range over 20 km square', () => {
  let min = Infinity, max = -Infinity;
  for (let x = -10000; x <= 10000; x += 50) {
    for (let z = -10000; z <= 10000; z += 50) {
      const h = duneH(x, z);
      check(Number.isFinite(h), `not finite at ${x},${z}`);
      if (h < min) min = h;
      if (h > max) max = h;
    }
  }
  console.log(`  duneH min=${min.toFixed(6)} max=${max.toFixed(6)}`);
  check(min >= 0, `min ${min} < 0`);
  check(max <= 53, `max ${max} > 53`);
});

test('pathH slope limit', () => {
  let worst = 0;
  for (let k = 0; k < 1800; k++) {
    const x = -9000 + k * 10;
    const d = Math.abs(pathH(x + 10) - pathH(x));
    if (d > worst) worst = d;
    check(d <= 0.2 + 1e-9, `step ${d} at x=${x}`);
  }
  console.log(`  largest step=${worst.toFixed(6)} m per 10 m`);
  check(pathH(-20000) === pathH(-9000) && pathH(20000) === pathH(9000), 'x is not clamped');
});

test('groundH on the track and outside it', () => {
  for (let n = 0; n < 100; n++) {
    const x = -8900 + n * 179.3;
    check(groundH(x, 0) === pathH(x), `z=0 differs at x=${x}`);
    for (const z of [PATH_W / 2 + 200, -(PATH_W / 2 + 200), 400, -400, 2500]) {
      check(Math.abs(groundH(x, z) - duneH(x, z)) <= 1e-9, `differs from duneH at ${x},${z}`);
    }
  }
});

test('WRECKS constraints', () => {
  check(WRECKS.length === 7, `count ${WRECKS.length}`);
  check(Object.isFrozen(WRECKS), 'not frozen');
  WRECKS.forEach((w, i) => {
    check(w.x >= -4000 && w.x <= 5500, `#${i} x`);
    if (i > 0) check(w.x > WRECKS[i - 1].x, `#${i} x not increasing`);
    check(i % 2 === 0 ? w.z > 0 : w.z < 0, `#${i} z sign`);
    check(Math.abs(w.z) >= 600 && Math.abs(w.z) <= 2500, `#${i} |z|`);
    check(w.tilt >= 8 && w.tilt <= 25, `#${i} tilt`);
    check(w.len >= 120 && w.len <= 260, `#${i} len`);
    check(w.yaw >= 0 && w.yaw <= 359, `#${i} yaw`);
  });
});

test('ROCKS constraints', () => {
  check(ROCKS.length === 30, `count ${ROCKS.length}`);
  check(Object.isFrozen(ROCKS), 'not frozen');
  ROCKS.forEach((r, i) => {
    check(r.w >= 20 && r.w <= 80, `#${i} w`);
    check(r.h >= 6 && r.h <= 25, `#${i} h`);
    check(r.yaw >= 0 && r.yaw <= 359, `#${i} yaw`);
    check(Number.isInteger(r.seed) && r.seed >= 1 && r.seed <= 9999, `#${i} seed`);
    check(Math.abs(r.z) > 150 + r.w / 2, `#${i} inside track corridor`);
    check(Math.abs(r.x) <= 9000 && Math.abs(r.z) <= 9000, `#${i} outside area`);
    for (let j = i + 1; j < ROCKS.length; j++) {
      const q = ROCKS[j];
      const d = Math.hypot(r.x - q.x, r.z - q.z);
      check(d >= (r.w + q.w) / 2 + 20, `#${i} and #${j} too close (${d.toFixed(1)})`);
    }
  });
  const p1 = ROCKS.filter((r) => r.x >= -8650 && r.x <= -8200 && Math.abs(r.z - 2500) <= 300);
  const p6 = ROCKS.filter((r) => r.z >= -3600 && r.z <= -3150 && Math.abs(r.x + 5200) <= 300);
  check(p1.length >= 3, `only ${p1.length} near point 1`);
  check(p6.length >= 3, `only ${p6.length} near point 6`);
});

test('no allocation in duneH and groundH', () => {
  let sink = 0;
  const run = (count) => {
    for (let n = 0; n < count; n++) {
      const x = (n % 1801) * 10 - 9000, z = (n % 997) - 498;
      sink += duneH(x, z) + groundH(x, z);
    }
  };
  run(20000); // warm up
  if (global.gc) global.gc();
  const before = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  run(200000);
  const ms = performance.now() - t0;
  if (global.gc) global.gc();
  const grown = process.memoryUsage().heapUsed - before;
  console.log(`  200000 calls each: ${ms.toFixed(1)} ms, heap change ${(grown / 1048576).toFixed(3)} MB`);
  check(Number.isFinite(sink), 'bad sum');
  check(grown <= 2 * 1048576, `heap grew by ${grown} bytes`);
});

test('determinism', () => {
  const gridSum = () => {
    let sum = 0;
    for (let i = 0; i < 41; i++) {
      for (let j = 0; j < 41; j++) sum += groundH(-9000 + i * 450, -9000 + j * 450);
    }
    return sum;
  };
  const a = gridSum(), b = gridSum();
  console.log(`  groundH grid sum=${a}`);
  check(a === b, `${a} !== ${b}`);
});

test('dune crest spacing 260..420 m', () => {
  // crest = where the dune phase passes 0.75; measured along X at 21 lines of Z
  let mn = Infinity, mx = 0;
  for (let zi = -10; zi <= 10; zi++) {
    const z = zi * 900;
    let prev = null, last = null;
    for (let x = -9500; x <= 9500; x += 1) {
      const up = dunes(x + 1, z) - dunes(x, z);
      const top = prev !== null && prev > 0 && up <= 0;
      if (top) { if (last !== null) { const g = x - last; mn = Math.min(mn, g); mx = Math.max(mx, g); } last = x; }
      prev = up;
    }
  }
  console.log(`  crest spacing min=${mn} m max=${mx} m`);
  check(mn >= 260 && mx <= 420, `spacing ${mn}..${mx}`);
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
