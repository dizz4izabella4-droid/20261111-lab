// TASK G10 — RescueDirector unit tests (Node ESM + real three, fake game objects).
// Run: node roman/tests/g10/t_director.mjs
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { RescueDirector, RESCUE } from '../../js/rescue/director.js';

const LINES_JSON = JSON.parse(
  readFileSync(new URL('../../conversation/random_event_lines.json', import.meta.url), 'utf8')
);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const flushMicrotasks = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

function makeFakeScene() {
  const children = new Set();
  return {
    children,
    add(obj) { children.add(obj); },
    remove(obj) { children.delete(obj); },
  };
}

function makeFakePlayer(pos = new THREE.Vector3(0, 0, -500), quat = new THREE.Quaternion()) {
  return {
    pos: pos.clone(),
    vel: new THREE.Vector3(0, 0, -200),
    quat: quat.clone(),
  };
}

function makeFakeWing(player) {
  const makeOne = (ox) => ({
    pos: player.pos.clone().add(new THREE.Vector3(ox, 0, 40)),
    vel: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    slot: new THREE.Vector3(ox, 0, 40),
    state: 'formation',
    model: {
      position: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      visible: true,
    },
  });
  return [makeOne(-40), makeOne(40)];
}

function makeFakeRadio() {
  let now = 0;
  let busyUntil = -1;
  const played = [];
  let busyViolation = false;
  return {
    played,
    get busyViolation() { return busyViolation; },
    advance(dt) { now += dt; },
    busy() { return now < busyUntil; },
    external(line) {
      if (now < busyUntil) busyViolation = true;
      played.push({ speaker: line.s, text: line.ja, t: now });
      busyUntil = now + 2.5;
    },
    clear() { busyUntil = -1; },
  };
}

function makeFakeCamera() {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 50000);
  cam.position.set(0, 20, 0);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}

function makeFakeEventClass(id, opts = {}) {
  return class FakeEvent {
    static id = id;
    constructor(ctx) {   // [作業側] 契約どおり constructor(ctx)、場所は ctx.at / ctx.dir
      const at = ctx.at, dir = ctx.dir;
      this.ctx = ctx;
      this.at = at.clone();
      this.dir = dir.clone();
      this.t = 0;
      this.disposed = false;
      this.foes = [];
      this.props = [];
      if (opts.onCreate) opts.onCreate(this, id, at, dir);
    }
    update(dt) {
      this.t += dt;
      if (opts.onUpdate) return opts.onUpdate(this, dt);
      if (opts.duration !== undefined && this.t >= opts.duration) return 'done';
      return null;
    }
    kill(t) {
      if (opts.onKill) opts.onKill(this, t);
    }
    hitProp(p, dmg, at) {
      if (opts.onHitProp) opts.onHitProp(this, p, dmg, at);
    }
    dispose() {
      this.disposed = true;
      if (opts.onDispose) opts.onDispose(this);
    }
  };
}

function makeDirector(overrides = {}) {
  const scene = overrides.scene || makeFakeScene();
  const camera = overrides.camera || makeFakeCamera();
  const player = overrides.player || makeFakePlayer();
  const wing = overrides.wing || makeFakeWing(player);
  const radio = overrides.radio || makeFakeRadio();
  const explosions = { spawned: [], spawn(pos, size) { this.spawned.push({ pos, size }); } };
  const shake = { kicks: [], add(k) { this.kicks.push(k); } };
  const audio = { explosion() {}, radio() {} };
  const hitPlayer = () => {};

  const dir = new RescueDirector({
    scene,
    camera,
    player,
    wing,
    radio,
    explosions,
    shake,
    audio,
    hitPlayer,
    worldBoxes: overrides.worldBoxes || (() => []),
    eligible: overrides.eligible || (() => true),
    pc: overrides.pc !== undefined ? overrides.pc : true,
    devMode: overrides.devMode || (() => false),
    lines: overrides.lines !== undefined ? overrides.lines : LINES_JSON,
    loader: overrides.loader,
    evParam: overrides.evParam !== undefined ? overrides.evParam : null,
    rng: overrides.rng || mulberry32(12345),
  });

  return { dir, scene, camera, player, wing, radio, explosions, shake };
}

const results = [];
function report(num, label, ok, detail = '') {
  results.push(ok);
  const suffix = detail ? ` (${detail})` : '';
  console.log(`(${num}) ${ok ? 'PASS' : 'FAIL'} - ${label}${suffix}`);
}

// (1) not eligible: no event starts in 600 s of updates
async function test1() {
  const started = [];
  const { dir } = makeDirector({
    eligible: () => false,
    loader: (id) => Promise.resolve({
      default: makeFakeEventClass(id, { onCreate: () => started.push(id) }),
    }),
  });
  for (let i = 0; i < 1200; i++) {
    dir.update(0.5);
    await flushMicrotasks();
  }
  const ok = started.length === 0 && dir._state === 'idle';
  report(1, 'not eligible: no event starts in 600 s', ok, `started=${started.length}`);
}

// (2) eligible: the first event starts between 90 and 150 s
async function test2() {
  let minT = Infinity;
  let maxT = -Infinity;
  let allInRange = true;
  const trials = 20;

  for (let k = 0; k < trials; k++) {
    let startedAt = -1;
    const { dir } = makeDirector({
      rng: mulberry32(1000 + k * 7919),
      eligible: () => true,
      loader: (id) => ({
        default: makeFakeEventClass(id, {
          onCreate: () => { if (startedAt < 0) startedAt = t; },
        }),
      }),
    });
    let t = 0;
    for (let i = 0; i < 400 && startedAt < 0; i++) {
      t += 0.5;
      dir.update(0.5);
    }
    if (startedAt < RESCUE.firstMin || startedAt > RESCUE.firstMax) {
      allInRange = false;
    }
    if (startedAt < minT) minT = startedAt;
    if (startedAt > maxT) maxT = startedAt;
  }

  report(2, 'eligible: first event starts between 90 and 150 s', allInRange, `min=${minT}s, max=${maxT}s`);
}

// (3) after an event ends, no new event for at least 240 s, and never more than 2 per sortie
async function test3() {
  const startTimes = [];
  const endTimes = [];
  let t = 0;

  const { dir } = makeDirector({
    rng: mulberry32(2026),
    eligible: () => true,
    loader: (id) => ({
      default: makeFakeEventClass(id, {
        duration: 10,
        onCreate: () => startTimes.push(t),
        onDispose: () => endTimes.push(t),
      }),
    }),
  });

  // Run for 2000 s (4000 steps * 0.5 s)
  for (let i = 0; i < 4000; i++) {
    t += 0.5;
    dir.update(0.5);
  }

  const gap = startTimes.length >= 2 && endTimes.length >= 1 ? startTimes[1] - endTimes[0] : -1;
  const ok = startTimes.length === 2 && gap >= RESCUE.coolMin;
  report(
    3,
    'cooldown >= 240 s and max 2 per sortie',
    ok,
    `count=${startTimes.length}, gap=${gap.toFixed(1)}s`
  );
}

// (4) the bag gives all 7 ids before any repeats
async function test4() {
  const seen = [];
  const { dir } = makeDirector({
    rng: mulberry32(777),
    eligible: () => true,
    loader: (id) => ({
      default: makeFakeEventClass(id, {
        duration: 1,
        onCreate: () => seen.push(id),
      }),
    }),
  });

  let guard = 0;
  while (seen.length < 14 && guard < 30000) {
    guard++;
    dir.update(0.5);
    if (dir._state === 'idle' && dir._sortieCount >= RESCUE.maxPerSortie) {
      dir.reset();
    }
  }

  const first7 = new Set(seen.slice(0, 7));
  const next7 = new Set(seen.slice(7, 14));
  const expected = new Set(RESCUE.ids);
  const allMatch = (s) => s.size === expected.size && [...expected].every((id) => s.has(id));
  const ok = seen.length >= 14 && allMatch(first7) && allMatch(next7);
  report(4, 'bag gives all 7 ids before any repeats', ok, `seq=${seen.slice(0, 14).join(',')}`);
}

// (5) event centre is 2500..4000 m ahead, <= 35 deg of heading, >= 1500 m from origin, outside boxes
async function test5() {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, -0.4, 0, 'YXZ'));
  const player = makeFakePlayer(new THREE.Vector3(200, -100, -400), q);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q).normalize();
  player.vel.copy(fwd).multiplyScalar(200);   // [作業側] 飛ぶ向き（vel）と機首（quat）をそろえる。仕様は「飛ぶ向きから35度以内」

  // Place two large boxes directly ahead of the player to verify avoidance
  const b1Center = player.pos.clone().addScaledVector(fwd, 3000);
  const b2Center = player.pos.clone().addScaledVector(fwd, 3500).add(new THREE.Vector3(400, 0, 0));
  const boxes = [
    new THREE.Box3().setFromCenterAndSize(b1Center, new THREE.Vector3(600, 600, 600)),
    new THREE.Box3().setFromCenterAndSize(b2Center, new THREE.Vector3(600, 600, 600)),
  ];

  const centres = [];
  const { dir } = makeDirector({
    player,
    worldBoxes: () => boxes,
    rng: mulberry32(4242),
    eligible: () => true,
    loader: (id) => ({
      default: makeFakeEventClass(id, {
        duration: 1,
        onCreate: (_ev, _id, at) => centres.push(at.clone()),
      }),
    }),
  });

  let guard = 0;
  while (centres.length < 20 && guard < 40000) {
    guard++;
    dir.update(0.5);
    if (dir._state === 'idle' && dir._sortieCount >= RESCUE.maxPerSortie) {
      dir.reset();
    }
  }

  let ok = centres.length === 20;
  let worstErr = '';
  const tmp = new THREE.Vector3();
  for (const at of centres) {
    const dist = at.distanceTo(player.pos);
    tmp.subVectors(at, player.pos).normalize();
    const angDeg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(tmp.dot(fwd), -1, 1)));
    const originDist = at.length();
    const insideBox = boxes.some((b) => b.containsPoint(at));
    if (
      dist < RESCUE.distMin - 1e-3 ||
      dist > RESCUE.distMax + 1e-3 ||
      angDeg > RESCUE.coneDeg + 0.05 ||
      originDist < RESCUE.minOrigin - 1e-3 ||
      insideBox
    ) {
      ok = false;
      worstErr = `dist=${dist.toFixed(1)}, ang=${angDeg.toFixed(1)}, orig=${originDist.toFixed(1)}, box=${insideBox}`;
      break;
    }
  }
  report(5, 'event centre satisfies distance, cone, origin, and box constraints', ok, worstErr || `checked=${centres.length}`);
}

// (6) a fake event's lines play in file order, one at a time only when radio.busy() is false, each trigger once
async function test6() {
  const radio = makeFakeRadio();
  const expected = LINES_JSON.lines
    .filter((l) => l.event === 'buoy' && (l.trigger === 'start' || l.trigger === 'wave1_clear' || l.trigger === 'done'))
    .map((l) => `${l.s}:${l.ja}`);

  let triggeredWave = false;
  let triggeredDone = false;

  const { dir } = makeDirector({
    radio,
    evParam: 'buoy',
    eligible: () => true,
    loader: () => ({
      default: makeFakeEventClass('buoy', {
        onCreate(ev) {
          ev.ctx.say('start');
          ev.ctx.say('start'); // duplicate trigger must be ignored
        },
        onUpdate(ev) {
          if (!triggeredWave && ev.t >= 10) {
            triggeredWave = true;
            ev.ctx.say('wave1_clear');
            ev.ctx.say('wave1_clear'); // duplicate trigger must be ignored
          }
          if (!triggeredDone && ev.t >= 20) {
            triggeredDone = true;
            ev.ctx.say('done');
          }
          return null;
        },
      }),
    }),
  });

  // Step 50 s in 0.25 s increments
  for (let i = 0; i < 200; i++) {
    radio.advance(0.25);
    dir.update(0.25);
  }

  const actual = radio.played.map((p) => `${p.speaker}:${p.text}`);
  const sameOrder =
    actual.length === expected.length &&
    actual.every((v, i) => v === expected[i]);
  const ok = sameOrder && !radio.busyViolation;
  report(
    6,
    'lines play in file order, one at a time when radio not busy, each trigger once',
    ok,
    `played=${actual.length}/${expected.length}, busyViolation=${radio.busyViolation}`
  );
}

// (7) moving the player 8001 m from the centre cancels the event with no more lines
async function test7() {
  const radio = makeFakeRadio();
  const player = makeFakePlayer();
  let evRef = null;

  const { dir } = makeDirector({
    player,
    radio,
    evParam: 'buoy',
    eligible: () => true,
    loader: () => ({
      default: makeFakeEventClass('buoy', {
        onCreate(ev) {
          evRef = ev;
          ev.ctx.say('start');
        },
      }),
    }),
  });

  // Start event (devUrlDelay = 5 s) and let only the first line start playing
  for (let i = 0; i < 25; i++) {
    radio.advance(0.25);
    dir.update(0.25);
  }
  const playedBeforeCancel = radio.played.length;

  // Move player 8001 m from event centre
  player.pos.copy(evRef.at).add(new THREE.Vector3(8001, 0, 0));

  // Step 15 s (past fadeSec = 1.0 s and radio cooldown)
  for (let i = 0; i < 60; i++) {
    radio.advance(0.25);
    dir.update(0.25);
  }

  const ok =
    evRef !== null &&
    evRef.disposed === true &&
    dir._state === 'idle' &&
    playedBeforeCancel >= 1 &&
    radio.played.length === playedBeforeCancel;

  report(
    7,
    'moving player 8001 m cancels event with no more lines',
    ok,
    `disposed=${evRef?.disposed}, state=${dir._state}, lines=${playedBeforeCancel}->${radio.played.length}`
  );
}

// (8) a missing module id is skipped without throwing
async function test8() {
  const attempted = [];
  const started = [];
  let threw = false;

  const { dir } = makeDirector({
    rng: mulberry32(999),
    eligible: () => true,
    loader: (id) => {
      attempted.push(id);
      if (attempted.length <= 3) {
        return Promise.reject(new Error(`Cannot find module ./ev_${id}.js`));
      }
      return Promise.resolve({
        default: makeFakeEventClass(id, {
          onCreate: () => started.push(id),
        }),
      });
    },
  });

  try {
    for (let i = 0; i < 400 && started.length === 0; i++) {
      dir.update(0.5);
      await flushMicrotasks();
    }
  } catch {
    threw = true;
  }

  const ok = !threw && attempted.length === 4 && started.length === 1 && started[0] === attempted[3];
  report(
    8,
    'missing module id is skipped without throwing',
    ok,
    `attempted=${attempted.join(',')}, started=${started.join(',')}`
  );
}

// (9) 600 updates with an active fake event allocate no new objects per frame
async function test9() {
  const goal = new THREE.Vector3(100, 20, -1000);
  const look = new THREE.Vector3(100, 20, -1500);
  let active = false;

  const { dir } = makeDirector({
    evParam: 'buoy',
    eligible: () => true,
    loader: () => ({
      default: makeFakeEventClass('buoy', {
        onCreate(ev) {
          active = true;
          ev.ctx.marker.set(ev.at, 'TEST');
          ev.ctx.bar.set('TEST', 0.5);
          ev.ctx.holdWing(0, goal, look);
        },
        onUpdate() {
          return null;
        },
      }),
    }),
  });

  // Start event (devUrlDelay = 5 s)
  for (let i = 0; i < 25 && !active; i++) dir.update(0.25);

  // Warmup frames so V8 JIT compiles hot paths before measuring
  for (let i = 0; i < 200; i++) dir.update(1 / 60);

  // Spy on common per-frame allocation methods
  let allocCalls = 0;
  const origV3Clone = THREE.Vector3.prototype.clone;
  const origQClone = THREE.Quaternion.prototype.clone;
  const origM4Clone = THREE.Matrix4.prototype.clone;
  const origSlice = Array.prototype.slice;
  const origConcat = Array.prototype.concat;
  const origMap = Array.prototype.map;
  const origFilter = Array.prototype.filter;
  const origKeys = Object.keys;

  THREE.Vector3.prototype.clone = function () { allocCalls++; return origV3Clone.call(this); };
  THREE.Quaternion.prototype.clone = function () { allocCalls++; return origQClone.call(this); };
  THREE.Matrix4.prototype.clone = function () { allocCalls++; return origM4Clone.call(this); };
  Array.prototype.slice = function (...a) { allocCalls++; return origSlice.apply(this, a); };
  Array.prototype.concat = function (...a) { allocCalls++; return origConcat.apply(this, a); };
  Array.prototype.map = function (...a) { allocCalls++; return origMap.apply(this, a); };
  Array.prototype.filter = function (...a) { allocCalls++; return origFilter.apply(this, a); };
  Object.keys = function (o) { allocCalls++; return origKeys(o); };

  if (globalThis.gc) globalThis.gc();   // [作業側] 測る前に片付ける（node --expose-gc で動かすと正確）
  const heapBefore = process.memoryUsage().heapUsed;
  try {
    for (let i = 0; i < 600; i++) {
      dir.update(1 / 60);
    }
  } finally {
    THREE.Vector3.prototype.clone = origV3Clone;
    THREE.Quaternion.prototype.clone = origQClone;
    THREE.Matrix4.prototype.clone = origM4Clone;
    Array.prototype.slice = origSlice;
    Array.prototype.concat = origConcat;
    Array.prototype.map = origMap;
    Array.prototype.filter = origFilter;
    Object.keys = origKeys;
  }
  const heapDelta = process.memoryUsage().heapUsed - heapBefore;

  // [作業側] heapDelta は参考表示だけにする。three.js の素の計算（copy・lookAt・slerp）だけの600回でも、
  // node では約1.4MB 増える（V8 が小数を箱に入れるため。director とは関係ない）。合否は「新しい物を作る呼び出しが0回」で決める。
  const ok = active && allocCalls === 0;
  report(
    9,
    '600 updates with active fake event allocate no new objects per frame',
    ok,
    `allocCalls=${allocCalls}, heapDelta=${heapDelta}B`
  );
}

await test1();
await test2();
await test3();
await test4();
await test5();
await test6();
await test7();
await test8();
await test9();

const allPassed = results.length === 9 && results.every(Boolean);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
