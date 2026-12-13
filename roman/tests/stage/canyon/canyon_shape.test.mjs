// Run: node roman/tests/stage/canyon/canyon_shape.test.mjs
import {
  noise, sOfZ, zOfS, cx, width, wallH, rimAt, canyonFloor, halfBase, halfOpen, wallDist,
  floorAt, setPortGround, wallBoxesAt, BOX_MAX,
} from '../../../js/stage/canyon/canyon_shape.js';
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

const out = new Float64Array(BOX_MAX * 6);

test('noise range and repeatability', () => {
  const rnd = lcg(12345);
  for (let n = 0; n < 1000; n++) {
    const a = (rnd() - 0.5) * 2000, b = (rnd() - 0.5) * 2000;
    const v1 = noise(a), v2 = noise(a, b);
    check(v1 >= 0 && v1 <= 1, `1D out of range at ${a}: ${v1}`);
    check(v2 >= 0 && v2 <= 1, `2D out of range at ${a},${b}: ${v2}`);
    check(noise(a) === v1 && noise(a, b) === v2, `not repeatable at ${a},${b}`);
  }
});

test('arc length round trip', () => {
  const rnd = lcg(222);
  let worst = 0;
  for (let n = 0; n < 2000; n++) {
    const z = -14500 * rnd();
    worst = Math.max(worst, Math.abs(zOfS(sOfZ(z)) - z));
  }
  console.log(`  worst round trip error=${worst.toExponential(3)} m`);
  check(worst <= 1e-6, `error ${worst}`);
  check(sOfZ(500) === -500, `sOfZ(500)=${sOfZ(500)}`);
  let prev = sOfZ(100);
  for (let z = 99; z >= -15000; z -= 1) {
    const s = sOfZ(z);
    check(s > prev, `not increasing at z=${z}`);
    prev = s;
  }
});

test('continuity of width, wallH, rimAt', () => {
  for (const [name, f] of [['width', width], ['wallH', wallH], ['rimAt', rimAt]]) {
    let worst = 0, worstBasin = 0;
    for (let i = 0; i < 30000; i++) {
      const s = i * 0.5;
      const d = Math.abs(f(s + 0.5) - f(s)) * 2;
      const basin = name === 'width' && s >= 8990 && s <= 9610;
      if (basin) worstBasin = Math.max(worstBasin, d); else worst = Math.max(worst, d);
      check(d <= (basin ? 4 : 1.5), `${name} step ${d} at s=${s}`);
    }
    const extra = name === 'width' ? `, basin opening ${worstBasin.toFixed(4)}` : '';
    console.log(`  ${name} largest step=${worst.toFixed(4)} per m${extra}`);
  }
});

test('clear corridor', () => {
  const rnd = lcg(444);
  let most = 0, inside = 0, first = '';
  for (let n = 0; n < 3000; n++) {
    const s = 12500 * rnd(), z = zOfS(s);
    const x = cx(z) + (rnd() * 2 - 1) * (width(s) / 2 - 25);
    const lo = canyonFloor(s) + 15, y = lo + (rimAt(s) - lo) * rnd();
    const count = wallBoxesAt(x, z, out);
    most = Math.max(most, count);
    for (let i = 0; i < count * 6; i += 6) {
      if (x > out[i] && y > out[i + 1] && z > out[i + 2] && x < out[i + 3] && y < out[i + 4] && z < out[i + 5]) {
        inside++;
        if (!first) first = `s=${s.toFixed(1)} x=${x.toFixed(1)} y=${y.toFixed(1)}`;
      }
    }
  }
  console.log(`  largest box count=${most}`);
  check(inside === 0, `${inside} points inside a box, first ${first}`);
  check(most <= 182, `box count ${most}`);
});

test('wall faces', () => {
  const rnd = lcg(555);
  let worstOut = 0, worstIn = 0, holes = 0;
  for (let n = 0; n < 2000; n++) {
    const s = 12400 * rnd(), z = zOfS(s);
    const t = (wallH(s) - 1) * rnd();
    const side = rnd() < 0.5 ? -1 : 1;
    const sx = cx(z) + side * halfBase(s, t);
    const y = canyonFloor(sOfZ(Math.floor(z / 8) * 8 + 4)) + t;
    const count = wallBoxesAt(sx, z, out);
    let best = Infinity;
    for (let i = 0; i < count * 6; i += 6) {
      if (y < out[i + 1] || y > out[i + 4] || z < out[i + 2] || z > out[i + 5]) continue;
      if (side > 0 ? !(out[i] < sx + 60) : !(out[i + 3] > sx - 60)) continue;
      const face = side > 0 ? out[i] : out[i + 3];
      best = Math.min(best, Math.abs(face - sx));
    }
    if (best === Infinity) { holes++; continue; }
    if (s >= 8950 && s <= 9650) worstIn = Math.max(worstIn, best);
    else worstOut = Math.max(worstOut, best);
  }
  console.log(`  worst face error outside s 8950..9650=${worstOut.toFixed(3)} m, inside=${worstIn.toFixed(3)} m, holes=${holes}`);
  check(holes === 0, `${holes} holes`);
  check(worstOut <= 6, `outside ${worstOut}`);
  check(worstIn <= 9, `inside ${worstIn}`);
});

test('floor', () => {
  for (let s = 0; s <= 15000; s += 7.3) {
    const f = canyonFloor(s);
    if (s < 9000) check(f >= 40 && f <= 46, `floor ${f} at s=${s}`);
    if (s > 9600) check(f === 40, `floor ${f} at s=${s}`);
  }
  for (let s = 0; s <= 12000; s += 11.7) {
    const z = zOfS(s);
    check(floorAt(cx(z), z) === canyonFloor(sOfZ(z)), `centreline differs at s=${s}`);
    const f = floorAt(cx(z) + width(s) / 2 + 200, z);
    check(f >= rimAt(s) - 1e-9 && f <= rimAt(s) + 6 + 1e-9, `rim ${f} at s=${s}`);
  }
});

test('open air near the walls is above the ground', () => {
  // Added by Claude: 3 m inside the open wall face, at every height of the wall, the ground must be below the point.
  let bad = 0, worst = 0;
  for (let s = 0; s < 12400; s += 10) {
    const z = zOfS(s), H = wallH(s), fl = canyonFloor(s);
    for (let t = 0; t < H; t += 5) {
      for (const side of [1, -1]) {
        const x = cx(z) + side * (halfOpen(s, t) - 3), g = floorAt(x, z);
        if (g > fl + t + 1e-9) { bad++; worst = Math.max(worst, g - fl - t); }
      }
    }
  }
  console.log(`  points under the ground=${bad}, worst=${worst.toFixed(2)} m`);
  check(bad === 0, `${bad} open-air points are under the ground`);
});

test('port hook', () => {
  const plain = floorAt(360, -11200);
  setPortGround(() => 0, -200, -11400, 200, -11000);
  try {
    check(floorAt(0, -11200) === 0, `inside ${floorAt(0, -11200)}`);
    check(Math.abs(floorAt(360, -11200) - plain) <= 1e-9, 'changed outside the blend');
    let prev = floorAt(200, -11200);
    for (let x = 201; x <= 400; x++) {
      const f = floorAt(x, -11200);
      check(Math.abs(f - prev) <= 2, `step ${f - prev} at x=${x}`);
      prev = f;
    }
  } finally {
    setPortGround(null, 0, 0, 0, 0);
  }
});

test('icefall', () => {
  const z1 = zOfS(12700), z2 = zOfS(14000);
  check(floorAt(cx(z1), z1) === 40, `at 12700: ${floorAt(cx(z1), z1)}`);
  check(floorAt(cx(z2), z2) >= 740, `at 14000: ${floorAt(cx(z2), z2)}`);
});

test('no allocation and speed', () => {
  let sink = 0;
  const floor = (n) => { for (let i = 0; i < n; i++) sink += floorAt((i % 401) - 200, -(i % 14000)); };
  const dist = (n) => { for (let i = 0; i < n; i++) sink += wallDist((i % 401) - 200, 40 + (i % 220), -(i % 14000)); };
  const boxes = (n) => { for (let i = 0; i < n; i++) sink += wallBoxesAt(0, -(i % 14000), out); };
  floor(20000); dist(20000); boxes(20000); // warm up
  if (global.gc) global.gc();
  const before = process.memoryUsage().heapUsed;
  let t0 = performance.now(); floor(100000); const a = performance.now() - t0;
  t0 = performance.now(); dist(100000); const b = performance.now() - t0;
  t0 = performance.now(); boxes(100000); const c = performance.now() - t0;
  if (global.gc) global.gc();
  const grown = process.memoryUsage().heapUsed - before;
  console.log(`  100000 calls: floorAt ${a.toFixed(1)} ms, wallDist ${b.toFixed(1)} ms, wallBoxesAt ${c.toFixed(1)} ms, heap change ${(grown / 1048576).toFixed(3)} MB`);
  check(Number.isFinite(sink), 'bad sum');
  check(grown < 2 * 1048576, `heap grew by ${grown} bytes`);
});

test('determinism', () => {
  const gridSum = () => {
    let sum = 0;
    for (let i = 0; i < 41; i++) {
      for (let j = 0; j < 41; j++) sum += floorAt(-1000 + i * 50, 1000 - j * 375);
    }
    return sum;
  };
  const a = gridSum(), b = gridSum();
  console.log(`  floorAt grid sum=${a}`);
  check(a === b, `${a} !== ${b}`);
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
