// Run: node roman/tests/stage/ocean/ocean_math.test.mjs   (node --expose-gc also works)
import {
  FLOOR, BANK, CIRCLE_C, CIRCLE_R, CARRIER_V, SPAWN, BARRIER, EMITTERS, EMITTER_TOP, SUN_DIR,
  floorPush, carrierPose, dirToWorld, toWorld, toLocal, insideBarrier, rayBarrier,
  louvreK, fanOpen, nextOpenIn, louvreBar, carrierPushOut, missileLosesSun,
} from '../../../js/stage/ocean/ocean_math.js';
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
function near(a, b, eps, msg) { check(Math.abs(a - b) <= eps, `${msg}: ${a} != ${b}`); }

// fixed simple LCG (not Math.random)
let seed = 12345;
function rnd() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

const DEG = Math.PI / 180;
const NOSINK = { lost: 0, sinceLast: 0, since4: 0 };
const vec = (x = 0, y = 0, z = 0) => ({ x, y, z });
const pose = () => ({ pos: vec(), quat: { x: 0, y: 0, z: 0, w: 1 }, vel: vec() });
const poseAt = (t, sink) => { const o = pose(); carrierPose(t, sink, o); return o; };
const len = (v) => Math.hypot(v.x, v.y, v.z);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const unit = (v) => { const l = len(v); return vec(v.x / l, v.y / l, v.z / l); };

test('floor push', () => {
  for (const [y, want] of [[700, 0], [600, 0], [500, 20], [FLOOR, 40], [300, 40]]) {
    near(floorPush(y), want, 1e-9, `floorPush(${y})`);
  }
});

test('start pose', () => {
  const o = poseAt(0, NOSINK);
  const dist = len(vec(o.pos.x - SPAWN.x, o.pos.y - SPAWN.y, o.pos.z - SPAWN.z));
  const approach = dot(unit(vec(o.vel.x, 0, o.vel.z)), unit(vec(SPAWN.x - o.pos.x, 0, SPAWN.z - o.pos.z)));
  console.log(`  distance=${dist.toFixed(3)} m, approach dot=${approach.toFixed(4)}`);
  near(dist, 7000, 1, 'distance');
  check(approach > 0.95, `approach ${approach}`);
});

test('pose basis at t = 0', () => {
  const o = poseAt(0, NOSINK);
  const q = o.quat;
  near(Math.hypot(q.x, q.y, q.z, q.w), 1, 1e-9, '|quat|');
  const f = dirToWorld(o, vec(0, 0, -1), vec());
  near(f.x, o.vel.x / CARRIER_V, 1e-9, 'fwd x');
  near(f.y, o.vel.y / CARRIER_V, 1e-9, 'fwd y');
  near(f.z, o.vel.z / CARRIER_V, 1e-9, 'fwd z');
  const r = dirToWorld(o, vec(1, 0, 0), vec());
  near(r.y, -Math.sin(BANK), 1e-9, 'right y');
  const inward = dot(unit(vec(r.x, 0, r.z)), unit(vec(CIRCLE_C.x - o.pos.x, 0, CIRCLE_C.z - o.pos.z)));
  check(inward > 0.99, `right does not point to the centre: ${inward}`);
  const lap = poseAt(2 * Math.PI * CIRCLE_R / CARRIER_V, NOSINK);
  check(len(vec(lap.pos.x - o.pos.x, lap.pos.y - o.pos.y, lap.pos.z - o.pos.z)) <= 0.01, 'lap does not close');
});

test('round trip 1000 times', () => {
  let worst = 0;
  const w = vec(), back = vec();
  for (let k = 0; k < 1000; k++) {
    const lost = Math.floor(rnd() * 7);
    const t = rnd() * 1200;
    const sink = { lost, sinceLast: rnd() * 5, since4: lost >= 4 ? rnd() * 200 : 0 };
    const p = vec((rnd() * 2 - 1) * 2000, (rnd() * 2 - 1) * 2000, (rnd() * 2 - 1) * 2000);
    const o = poseAt(t, sink);
    toLocal(o, toWorld(o, p, w), back);
    worst = Math.max(worst, Math.abs(back.x - p.x), Math.abs(back.y - p.y), Math.abs(back.z - p.z));
  }
  console.log(`  largest error=${worst.toExponential(2)} m`);
  check(worst <= 1e-6, `error ${worst}`);
});

test('sinking', () => {
  const y0 = poseAt(0, NOSINK).pos.y;
  const at = (lost, sinceLast, since4) => poseAt(0, { lost, sinceLast, since4 });
  near(at(1, 0, 0).pos.y, y0, 1e-9, '{1,0,0}');
  near(at(1, 3, 0).pos.y, y0 - 40, 1e-9, '{1,3,0}');
  near(at(2, 1.5, 0).pos.y, y0 - 60, 1e-9, '{2,1.5,0}');
  near(dirToWorld(at(2, 3, 0), vec(1, 0, 0), vec()).y, -Math.sin(7 * DEG), 1e-9, '{2,3,0} list');
  const a = at(4, 3, 3);
  near(dirToWorld(a, vec(0, 0, -1), vec()).y, -Math.sin(8 * DEG) * Math.cos(11 * DEG), 1e-9, '{4,3,3} bow');
  near(a.pos.y, y0 - 184, 1e-9, '{4,3,3} y');
  near(a.vel.y, -8, 1e-9, '{4,3,3} vy');
  const b = at(4, 3, 1000);
  near(b.pos.y, y0 - 1060, 1e-9, '{4,3,1000} y');
  near(b.vel.y, 0, 1e-9, '{4,3,1000} vy');
});

test('barrier', () => {
  for (const e of EMITTERS) check(insideBarrier(vec(e.x, e.y + EMITTER_TOP, e.z)), 'emitter top outside');
  const shellError = (o, d, t) => Math.abs(Math.hypot(
    (o.x + d.x * t) / BARRIER.a, (o.y + d.y * t) / BARRIER.b, (o.z + d.z * t) / BARRIER.c) - 1) * 720;
  let worst = 0;
  for (let k = 0; k < 200;) {
    const e = EMITTERS[k % 4];
    const th = rnd() * 2 * Math.PI, ph = (rnd() - 0.3) * 1.4, D = 900 + rnd() * 1500;
    const o = vec(e.x + D * Math.cos(ph) * Math.cos(th), e.y + D * Math.sin(ph), e.z + D * Math.cos(ph) * Math.sin(th));
    if (insideBarrier(o)) continue;
    const to = vec(e.x - o.x, e.y - o.y, e.z - o.z);
    const L = len(to), d = unit(to);
    const t = rayBarrier(o, d, L);
    check(t < L, `beam ${k} not clipped`);
    worst = Math.max(worst, shellError(o, d, t));
    k++;
  }
  console.log(`  200 beams, largest shell error=${worst.toExponential(2)} m`);
  check(worst <= 1, `shell error ${worst}`);

  const o = vec(0, 120, 200), e = EMITTERS[0];
  const to = vec(e.x - o.x, e.y - o.y, e.z - o.z);
  const L = len(to);
  check(rayBarrier(o, unit(to), L) === L, 'inside beam to an emitter was clipped');
  const side = vec(1, 0, 0);
  const t = rayBarrier(o, side, 1000);
  check(t < 1000, 'inside beam going out not clipped');
  check(shellError(o, side, t) <= 1, 'inside beam does not end on the shell');
});

test('louvres', () => {
  let openK = 0, openF = 0;
  for (let n = 0; n < 12000; n++) {
    const t = n * 0.001;
    if (louvreK(0, t) > 0) openK += 0.001;
    if (fanOpen(0, t)) openF += 0.001;
  }
  near(openK, 4, 0.01, 'time with k > 0');
  near(openF, 3.5, 0.01, 'time open');
  const starts = [0, 10, 8, 6, 4, 2];
  for (let i = 0; i < 6; i++) {
    let first = 0;
    for (let n = 1; n <= 12000; n++) {
      const t = n * 0.001;
      check(!(fanOpen(i, t) && louvreK(i, t) === 0), `fan ${i} open while shut at ${t}`);
      if (first === 0 && louvreK(i, t) > 0 && louvreK(i, t - 0.001) === 0) first = t;
    }
    near(first, starts[i], 0.01, `first opening of fan ${i}`);
  }
  near(nextOpenIn(0, 1 << 5), 2, 1e-9, 'nextOpenIn');
  near(louvreBar(0, 63), 1, 1e-9, 'bar, all alive');
  check(louvreBar(0, 0) === 0, 'bar, none alive');
});

test('sun', () => {
  near(len(SUN_DIR), 1, 1e-5, '|SUN_DIR|');
  near(Math.asin(SUN_DIR.y) / DEG, 58, 0.05, 'elevation');
  const o = poseAt(0, NOSINK);
  const h = unit(vec(o.pos.x - SPAWN.x, 0, o.pos.z - SPAWN.z));
  const right = vec(-h.z, 0, h.x);
  check(dot(SUN_DIR, right) > 0.3, `sun is not on the right: ${dot(SUN_DIR, right)}`);
  const s = SUN_DIR;
  const cross = (a, b) => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const u = unit(cross(s, vec(1, 0, 0))), v = cross(s, u);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    // direction to tilt towards, perpendicular to the sun
    const w = vec(u.x * Math.cos(a) + v.x * Math.sin(a), u.y * Math.cos(a) + v.y * Math.sin(a), u.z * Math.cos(a) + v.z * Math.sin(a));
    const turned = (deg) => {
      const c = Math.cos(deg * DEG), n = Math.sin(deg * DEG);
      return vec(s.x * c + w.x * n, s.y * c + w.y * n, s.z * c + w.z * n);
    };
    check(missileLosesSun(turned(11)), `11 deg keeps lock (${k})`);
    check(!missileLosesSun(turned(13)), `13 deg loses lock (${k})`);
  }
});

test('push-out on 40 approach paths', () => {
  const n = vec();
  let bad = 0, frames = 0;
  for (let path = 0; path < 40; path++) {
    const th = rnd() * 2 * Math.PI, ph = (rnd() - 0.5) * 2;
    const p = vec(1500 * Math.cos(ph) * Math.cos(th), 450 * Math.sin(ph), 1500 * Math.cos(ph) * Math.sin(th));
    const g = vec((rnd() * 2 - 1) * 150, (rnd() * 2 - 1) * 100, (rnd() * 2 - 1) * 550);
    for (let f = 0; f < 400; f++) {
      const dx = g.x - p.x, dy = g.y - p.y, dz = g.z - p.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 5) { p.x += dx / d * 5; p.y += dy / d * 5; p.z += dz / d * 5; }
      for (let k = 0; k < 3; k++) {
        const depth = carrierPushOut(p, 6, n);
        if (depth <= 0) break;
        p.x += n.x * depth; p.y += n.y * depth; p.z += n.z * depth;
      }
      if (carrierPushOut(p, 6, n) > 0.01) bad++;
      frames++;
    }
  }
  console.log(`  frames=${frames} bad=${bad}`);
  check(bad === 0, `${bad} bad frames`);
});

test('collision follows the visible hull', () => {
  // Visible hull (design 70 section 2): half-width 190 for |z| <= 250, straight to 50 at |z| = 600;
  // deck 80 for |z| <= 450, straight to 50 at the tips; belly -80. Tower x +-35, z 310..390, up to 240.
  const hw = (z) => { const a = Math.abs(z); return a <= 250 ? 190 : 190 - 140 * (a - 250) / 350; };
  const top = (z) => { const a = Math.abs(z); return a <= 450 ? 80 : 80 - 30 * (a - 450) / 150; };
  const n = vec(), R = 6, M = 25;
  let wall = 0, hole = 0;
  for (let z = -600; z <= 600; z += 2.5) {
    for (const y of [-70, -20, 0, 30]) {
      for (const s of [-1, 1]) {
        if (carrierPushOut(vec(s * (hw(z) + R + M), y, z), R, n) > 0) wall++;
        const xi = hw(z) - M;
        if (xi > 0 && Math.abs(z) <= 590 && carrierPushOut(vec(s * xi, y, z), R, n) <= 0) hole++;
      }
    }
    if (z < 290 || z > 410) { if (carrierPushOut(vec(0, top(z) + R + M, z), R, n) > 0) wall++; }
  }
  for (const s of [-1, 1]) if (carrierPushOut(vec(0, 0, s * (600 + R + M)), R, n) > 0) wall++;
  console.log(`  invisible walls=${wall} holes=${hole}`);
  check(wall === 0 && hole === 0, `walls ${wall}, holes ${hole}`);
});

test('no allocation and speed', () => {
  const o = pose(), p = vec(), out = vec(), n = vec();
  const from = vec(900, 300, 1200), dir = unit(vec(-900, -200, -800));
  let sink = 0;
  carrierPose(0, NOSINK, o);
  const jobs = [
    ['carrierPose', (i) => { carrierPose(i * 0.01, NOSINK, o); sink += o.pos.x; }],
    ['toLocal', (i) => { p.x = i % 977; p.y = 2000 + i % 331; p.z = i % 613; toLocal(o, p, out); sink += out.x; }],
    ['rayBarrier', (i) => { from.x = 600 + i % 700; sink += rayBarrier(from, dir, 3000); }],
    ['carrierPushOut', (i) => { p.x = i % 401 - 200; p.y = i % 199 - 99; p.z = i % 1301 - 650; sink += carrierPushOut(p, 6, n); }],
  ];
  const run = (fn, count) => { for (let i = 0; i < count; i++) fn(i); };
  for (const [, fn] of jobs) run(fn, 20000); // warm up
  if (global.gc) global.gc();
  const before = process.memoryUsage().heapUsed;
  const times = [];
  for (const [name, fn] of jobs) {
    const t0 = performance.now();
    run(fn, 100000);
    times.push(`${name} ${(performance.now() - t0).toFixed(1)} ms`);
  }
  if (global.gc) global.gc();
  const grown = process.memoryUsage().heapUsed - before;
  console.log(`  ${times.join(', ')}, heap change ${(grown / 1048576).toFixed(3)} MB`);
  check(Number.isFinite(sink), 'bad sum');
  check(grown <= 2 * 1048576, `heap grew by ${grown} bytes`);
});

test('determinism', () => {
  const total = () => {
    const o = pose();
    let sum = 0;
    for (let t = 0; t <= 600; t++) {
      carrierPose(t, NOSINK, o);
      sum += o.pos.x + o.pos.y + o.pos.z + o.quat.x + o.quat.y + o.quat.z + o.quat.w;
    }
    return sum;
  };
  const a = total(), b = total();
  console.log(`  pose sum=${a}`);
  check(a === b, `${a} !== ${b}`);
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
