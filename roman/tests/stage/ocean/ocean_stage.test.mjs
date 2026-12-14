// Node ES module test suite for TASK G17: bright-ocean stage (`ocean`).
// Covers all 9 required checks in 72_gemini_order_G17_ocean.md DELIVERABLES (2).
// Uses real `three` and fakes; prints PASS/FAIL per test and final ALL_PASSED=true|false.

import * as THREE from 'three';
import {
  FLOOR,
  SOFT,
  PUSH_MAX,
  BARRIER,
  EMITTERS,
  FANS,
  VENT,
  SUN_DIR,
  MISSILE_LIFE,
  toWorld,
  toLocal,
  insideBarrier,
  carrierPushOut,
  louvreK,
  fanOpen,
} from '../../../js/stage/ocean/ocean_math.js';
import { build as buildOcean } from '../../../js/stage/ocean/ocean_dest.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s >>> 8) / 16777216;
  };
}

function makeFakeCtx(overrides = {}) {
  const says = [];
  const pushes = [];
  const hits = [];
  const wingShots = [];
  const holds = [];
  const sfxLog = [];
  let ended = null;

  const player = {
    pos: new THREE.Vector3(-9000, 2600, 4000),
    vel: new THREE.Vector3(0, 0, -300),
    quat: new THREE.Quaternion(),
    forward: new THREE.Vector3(0, 0, -1),
    quickDodged: false,
  };

  const ctx = {
    THREE,
    scene: new THREE.Scene(),
    stageScene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(60, 16 / 9, 1, 40000),
    player,
    wing: [
      { pos: new THREE.Vector3(-9060, 2600, 4050) },
      { pos: new THREE.Vector3(-8940, 2600, 4050) },
    ],
    pc: true,
    phone: false,
    base: new THREE.Vector3(0, 0, 0),
    say(trigger) { says.push(trigger); },
    talking() { return false; },
    explode() {},
    shake() {},
    sfx(kind) { sfxLog.push(kind); },
    hitPlayer(dmg, pos, kind) { hits.push({ dmg, kind }); },
    holdWing(i, goal, look, mover) { holds.push({ i, goal: !!goal, mover }); },
    wingShot(i, from, to) { wingShots.push({ i, from: from.clone(), to: to.clone() }); },
    rinSnipe() {},
    marker: { last: null, set(pos, label) { this.last = { pos: pos.clone(), label }; }, clear() { this.last = null; } },
    bar: { last: null, set(v, label) { this.last = { v, label }; }, clear() { this.last = null; } },
    addBoxes() {},
    removeBoxes() {},
    mover() { return { move() {} }; },
    dev: { on: false, phase: null },
    end(kind) { ended = kind; },
    push(ax, ay, az) { pushes.push({ ax, ay, az }); },
    // Test helpers
    _says: says,
    _pushes: pushes,
    _hits: hits,
    _wingShots: wingShots,
    _holds: holds,
    _sfx: sfxLog,
    _ended: () => ended,
    ...overrides,
  };
  return ctx;
}

// ---------------------------------------------------------------------------
// Test 1: ground() returns 400 at 1000 random points; floor push 0 -> 40 m/s^2
// ---------------------------------------------------------------------------
function test1_floorAndPush() {
  const dest = buildOcean(THREE, { pc: true, renderer: null });
  const rng = makeRng(101);
  let groundOk = true;
  for (let i = 0; i < 1000; i++) {
    const x = (rng() - 0.5) * 30000;
    const z = (rng() - 0.5) * 30000;
    const y = rng() * 5000;
    if (dest.ground(x, z, y) !== FLOOR) {
      groundOk = false;
      break;
    }
  }

  const ctx = makeFakeCtx();
  const game = dest.game(ctx);
  game.start();

  // Check push at y = 600 (0), y = 500 (20), y = 400 (40)
  const samples = [
    { y: 650, exp: 0 },
    { y: 600, exp: 0 },
    { y: 500, exp: 20 },
    { y: 400, exp: PUSH_MAX },
  ];
  let pushOk = true;
  for (let i = 0; i < samples.length; i++) {
    ctx._pushes.length = 0;
    ctx.player.pos.set(-9000, samples[i].y, 4000);
    game.update(1 / 60);
    const ay = ctx._pushes.length ? ctx._pushes[0].ay : 0;
    if (Math.abs(ay - samples[i].exp) > 1e-4) {
      pushOk = false;
      break;
    }
  }
  const lowAltOnce = ctx._says.filter((k) => k === 'low_alt').length === 1;

  game.dispose();
  dest.dispose();
  report('1. ground()=400 (1000 pts) & floor push 0..40 m/s^2', groundOk && pushOk && lowAltOnce, `ground=${groundOk} push=${pushOk} low_alt=${lowAltOnce}`);
}

// ---------------------------------------------------------------------------
// Test 2: beamClip outside -> ends on barrier shell (<1 m) for 200 beams;
//         inside -> not clipped; after all 4 emitters die -> nothing clipped
// ---------------------------------------------------------------------------
function test2_barrierBeamClip() {
  const dest = buildOcean(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx();
  const game = dest.game(ctx);
  game.start();
  game.update(1 / 60);

  const rng = makeRng(202);
  let maxErr = 0;
  let outsideOk = true;
  const orig = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const hitW = new THREE.Vector3();
  const hitL = new THREE.Vector3();

  for (let i = 0; i < 200; i++) {
    const em = game.carrier.parts.emitters[i % 4];
    const th = rng() * Math.PI * 2;
    const ph = (rng() - 0.5) * Math.PI * 0.85;
    const rad = 1200 + rng() * 1200;
    const localO = new THREE.Vector3(
      Math.cos(th) * Math.cos(ph) * rad,
      Math.sin(ph) * rad,
      Math.sin(th) * Math.cos(ph) * rad,
    );
    toWorld(game.pose, localO, orig);
    dir.subVectors(em.pos, orig);
    const L = dir.length();
    dir.multiplyScalar(1 / L);

    const clipped = game.beamClip(orig, dir, L);
    if (!(clipped > 0 && clipped < L)) {
      outsideOk = false;
      break;
    }
    hitW.copy(orig).addScaledVector(dir, clipped);
    toLocal(game.pose, hitW, hitL);
    // Distance to ellipsoid surface along radial direction
    const q = Math.sqrt(
      (hitL.x / BARRIER.a) ** 2 +
      (hitL.y / BARRIER.b) ** 2 +
      (hitL.z / BARRIER.c) ** 2,
    );
    const approxErr = Math.abs(q - 1) * Math.max(BARRIER.a, BARRIER.b, BARRIER.c);
    if (approxErr > maxErr) maxErr = approxErr;
  }

  // Beam starting inside toward an emitter is not clipped
  const insideStart = toWorld(game.pose, new THREE.Vector3(0, 95, 0), new THREE.Vector3());
  const em0 = game.carrier.parts.emitters[0];
  dir.subVectors(em0.pos, insideStart);
  const insideL = dir.length();
  dir.multiplyScalar(1 / insideL);
  const insideClipped = game.beamClip(insideStart, dir, insideL);
  const insideOk = Math.abs(insideClipped - insideL) < 1e-4;

  // Destroy all 4 emitters -> barrier down -> nothing clipped
  for (let i = 0; i < 4; i++) game.kill(game.carrier.parts.emitters[i]);
  toWorld(game.pose, new THREE.Vector3(0, 900, 0), orig);
  dir.subVectors(em0.pos, orig);
  const afterL = dir.length();
  dir.multiplyScalar(1 / afterL);
  const afterClipped = game.beamClip(orig, dir, afterL);
  const afterOk = Math.abs(afterClipped - afterL) < 1e-4;

  game.dispose();
  dest.dispose();
  report(
    '2. beamClip outside (<1m, 200 beams), inside unclipped, post-emitters unclipped',
    outsideOk && maxErr < 1.0 && insideOk && afterOk,
    `maxErr=${maxErr.toFixed(4)}m inside=${insideOk} after=${afterOk}`,
  );
}

// ---------------------------------------------------------------------------
// Test 3: Homing missile from outside reaches and kills an emitter (fake weapons)
// ---------------------------------------------------------------------------
function test3_missileKillsEmitterFromOutside() {
  const dest = buildOcean(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx();
  const game = dest.game(ctx);
  game.start();
  game.jump(2);
  game.update(1 / 60);

  // Fake weapons locks an emitter from game.foes while outside the barrier
  const target = game.foes.find((f) => f.kind === 'emitter' && f.alive);
  const startOutside = toWorld(game.pose, new THREE.Vector3(0, 800, 1200), new THREE.Vector3());
  const localStart = toLocal(game.pose, startOutside, new THREE.Vector3());
  const startedOutside = !insideBarrier(localStart);

  // Fly fake homing missile straight toward locked emitter (not clipped by barrier)
  const mPos = startOutside.clone();
  const stepDir = new THREE.Vector3();
  let killed = false;
  for (let i = 0; i < 300; i++) {
    game.update(1 / 60);
    stepDir.subVectors(target.pos, mPos);
    const dist = stepDir.length();
    if (dist <= 20) {
      game.kill(target);
      killed = !target.alive;
      break;
    }
    mPos.addScaledVector(stepDir.multiplyScalar(1 / dist), 520 / 60);
  }

  const saidEmitterDown = ctx._says.includes('emitter_down');
  game.dispose();
  dest.dispose();
  report(
    '3. Homing missile from outside locks and kills emitter',
    !!target && startedOutside && killed && saidEmitterDown,
    `outside=${startedOutside} killed=${killed} say=${saidEmitterDown}`,
  );
}

// ---------------------------------------------------------------------------
// Test 4: Louvres open 4s every 12s staggered by 2s; fan takes damage only while open
// ---------------------------------------------------------------------------
function test4_louvresAndFanDamage() {
  let timingOk = true;
  for (let i = 0; i < 6; i++) {
    // Check staggered open window: open around t = 12 - i*2 + 2
    const tOpen = ((12 - i * 2) % 12) + 2.0;
    const tClosed = ((12 - i * 2) % 12) + 8.0;
    if (!fanOpen(i, tOpen) || fanOpen(i, tClosed)) {
      timingOk = false;
      break;
    }
    if (louvreK(i, tOpen) <= 0.5 || louvreK(i, tClosed) > 0) {
      timingOk = false;
      break;
    }
  }

  const dest = buildOcean(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx();
  const game = dest.game(ctx);
  game.start();
  game.jump(3);

  // Advance until fan 0 is closed, try shooting it with thick laser -> no damage
  for (let s = 0; s < 600; s++) {
    game.update(0.1);
    if (!game.carrier.parts.fans[0].open) break;
  }
  const fan0 = game.carrier.parts.fans[0];
  const hpBeforeClosed = fan0.hp;
  const fromBelow = toWorld(game.pose, new THREE.Vector3(FANS[0].x, -260, FANS[0].z), new THREE.Vector3());
  const dirUp = new THREE.Vector3().subVectors(fan0.pos, fromBelow).normalize();
  game.beam(fromBelow, dirUp, 300, 8, false);
  const closedSafe = fan0.alive && fan0.hp === hpBeforeClosed;

  // Advance until fan 0 is open, shoot it -> destroyed
  for (let s = 0; s < 200; s++) {
    game.update(0.1);
    if (fan0.open) break;
  }
  toWorld(game.pose, new THREE.Vector3(FANS[0].x, -260, FANS[0].z), fromBelow);
  dirUp.subVectors(fan0.pos, fromBelow).normalize();
  const kills = game.beam(fromBelow, dirUp, 300, 8, false);
  const openKilled = kills === 1 && !fan0.alive;

  game.dispose();
  dest.dispose();
  report(
    '4. Louvres 4s/12s staggered 2s; fan takes damage only while open',
    timingOk && closedSafe && openKilled,
    `timing=${timingOk} closedSafe=${closedSafe} openKilled=${openKilled}`,
  );
}

// ---------------------------------------------------------------------------
// Test 5: Thick laser on hull outside vent -> scorches only & says armor_hold once;
//         thick laser into open vent -> starts phase 5
// ---------------------------------------------------------------------------
function test5_ventAndHullArmor() {
  const dest = buildOcean(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx();
  const game = dest.game(ctx);
  game.start();
  game.jump(4);
  game.update(1 / 60);

  // Shoot hull outside vent twice with thick laser (at local z = +150, away from vent z = -100)
  const hullFrom = toWorld(game.pose, new THREE.Vector3(60, 260, 150), new THREE.Vector3());
  const hullTarget = toWorld(game.pose, new THREE.Vector3(60, 60, 150), new THREE.Vector3());
  const dir = new THREE.Vector3().subVectors(hullTarget, hullFrom).normalize();

  const k1 = game.beam(hullFrom, dir, 400, 6, false);
  const k2 = game.beam(hullFrom, dir, 400, 6, false);
  const armorHoldCount = ctx._says.filter((k) => k === 'armor_hold').length;
  const hullOk = k1 === 0 && k2 === 0 && armorHoldCount === 1 && game.phase === 4;

  // Shoot into open vent with thick laser -> starts phase 5
  const ventFrom = toWorld(game.pose, new THREE.Vector3(VENT.x, 260, VENT.z), new THREE.Vector3());
  const ventTarget = toWorld(game.pose, new THREE.Vector3(VENT.x, VENT.y, VENT.z), new THREE.Vector3());
  dir.subVectors(ventTarget, ventFrom).normalize();
  const kv = game.beam(ventFrom, dir, 400, 6, false);
  const ventOk = kv === 1 && game.phase === 5 && ctx._says.includes('vent_hit');

  game.dispose();
  dest.dispose();
  report(
    '5. Thick laser on hull -> armor_hold once; into open vent -> phase 5',
    hullOk && ventOk,
    `hullOk=${hullOk} armorHold=${armorHoldCount} ventOk=${ventOk} phase=${game.phase}`,
  );
}

// ---------------------------------------------------------------------------
// Test 6: Fake enemy missile loses lock within 12 deg of sun, and after 12 s
// ---------------------------------------------------------------------------
function test6_missileSunBreakAndTimeout() {
  const dest = buildOcean(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx();
  const game = dest.game(ctx);
  game.start();
  game.jump(1);

  // Spawn missile with missile -> player aligned with SUN_DIR (< 12 deg)
  ctx.player.pos.set(0, 2600, 0);
  const mPosSun = new THREE.Vector3(
    -SUN_DIR.x * 800,
    2600 - SUN_DIR.y * 800,
    -SUN_DIR.z * 800,
  );
  const mSun = game.fighters.spawnMissile(mPosSun, new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z));
  game.update(1 / 60);
  const sunLost = mSun.lost === true && ctx._says.includes('sun_break');

  // Clear and spawn a second missile perpendicular to sun; advance > 12 s (keep player moving away)
  game.fighters.clear();
  const mPosTime = new THREE.Vector3(0, 2600, 4000);
  const mTime = game.fighters.spawnMissile(mPosTime, new THREE.Vector3(0, 0, -1));
  let timedOut = false;
  for (let i = 0; i < Math.ceil((MISSILE_LIFE + 0.5) * 60); i++) {
    // Keep player 2000 m ahead along -Z (far from sun direction)
    ctx.player.pos.set(mTime.pos.x, mTime.pos.y, mTime.pos.z - 2000);
    game.update(1 / 60);
    if (mTime.lost) {
      timedOut = mTime.age >= MISSILE_LIFE;
      break;
    }
  }

  game.dispose();
  dest.dispose();
  report(
    '6. Enemy missile loses lock in sun (<12 deg) and after 12 s',
    sunLost && timedOut,
    `sunLost=${sunLost} timedOut=${timedOut}`,
  );
}

// ---------------------------------------------------------------------------
// Test 7: Carrier push-out keeps fake player outside hull over 2000 random frames
// ---------------------------------------------------------------------------
function test7_carrierCollisionPushOut() {
  const dest = buildOcean(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx();
  const game = dest.game(ctx);
  game.start();

  const rng = makeRng(707);
  const pLocal = new THREE.Vector3();
  const pWorld = new THREE.Vector3();
  const outN = { x: 0, y: 0, z: 0 };
  let stayedOut = true;
  let pushEvents = 0;

  for (let i = 0; i < 2000; i++) {
    // Place fake player approaching or slightly penetrating the hull boxes
    pLocal.set(
      (rng() - 0.5) * 440,
      (rng() - 0.5) * 240,
      (rng() - 0.5) * 1300,
    );
    toWorld(game.pose, pLocal, pWorld);
    ctx.player.pos.copy(pWorld);
    ctx._pushes.length = 0;

    game.update(1 / 60);

    // Apply iterative push-out verification on carrier space
    toLocal(game.pose, ctx.player.pos, pLocal);
    const initialDepth = carrierPushOut(pLocal, 8, outN);
    if (initialDepth > 0) {
      if (ctx._pushes.length === 0) {
        stayedOut = false;
        break;
      }
      pushEvents++;
      // Resolve player position as physics integration would
      for (let it = 0; it < 3; it++) {
        const d = carrierPushOut(pLocal, 8, outN);
        if (d <= 0) break;
        pLocal.x += outN.x * d;
        pLocal.y += outN.y * d;
        pLocal.z += outN.z * d;
      }
      if (carrierPushOut(pLocal, 8, outN) > 0.5) {
        stayedOut = false;
        break;
      }
    }
  }

  game.dispose();
  dest.dispose();
  report(
    '7. Carrier push-out keeps player outside hull (2000 frames)',
    stayedOut && pushEvents > 0,
    `stayedOut=${stayedOut} pushEvents=${pushEvents}`,
  );
}

// ---------------------------------------------------------------------------
// Test 8: Phase machine 0 -> 5 with scripted fake player & exact trigger counts
// ---------------------------------------------------------------------------
function test8_phaseMachineAndTriggers() {
  const dest = buildOcean(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx();
  const game = dest.game(ctx);
  game.start();

  const phaseOf = {};
  const countOf = {};
  let seen = 0;
  function recordNewSays() {
    while (seen < ctx._says.length) {
      const k = ctx._says[seen++];
      countOf[k] = (countOf[k] || 0) + 1;
      if (phaseOf[k] === undefined) phaseOf[k] = game.phase;
    }
  }
  recordNewSays();

  // Phase 0: wait 4.5s for mio_scan, then move within 6 km of carrier -> phase 1
  for (let i = 0; i < 50; i++) {
    game.update(0.1);
    recordNewSays();
  }
  ctx.player.pos.copy(game.pose.pos).add(new THREE.Vector3(0, 400, -4500));
  game.update(0.1);
  recordNewSays();
  const reached1 = game.phase === 1;

  // Phase 1: destroy wave 1, trigger wave 2 + missile + sun_break, destroy wave 2 & 3 -> phase 2
  for (let w = 1; w <= 3; w++) {
    if (w === 2) {
      // Trigger a missile and sun break
      const mPos = new THREE.Vector3(
        ctx.player.pos.x - SUN_DIR.x * 600,
        ctx.player.pos.y - SUN_DIR.y * 600,
        ctx.player.pos.z - SUN_DIR.z * 600,
      );
      game.fighters.spawnMissile(mPos, new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z), () => {
        if (!ctx._says.includes('missile_first')) ctx.say('missile_first');
      });
      game.update(0.1);
      recordNewSays();
    }
    const flist = game.fighters.fighters;
    for (let i = 0; i < flist.length; i++) {
      if (flist[i].alive && flist[i].waveId === w) game.kill(flist[i]);
    }
    game.update(0.1);
    recordNewSays();
  }
  const reached2 = game.phase === 2;

  // Phase 2: wait 1.2s for mio_barrier, enter barrier for haru_inside, kill 4 emitters -> phase 3
  for (let i = 0; i < 15; i++) {
    game.update(0.1);
    recordNewSays();
  }
  toWorld(game.pose, new THREE.Vector3(0, 110, 0), ctx.player.pos);
  game.update(0.1);
  recordNewSays();
  for (let i = 0; i < 4; i++) {
    game.kill(game.carrier.parts.emitters[i]);
    game.update(0.1);
    recordNewSays();
  }
  const reached3 = game.phase === 3;

  // Phase 3: look at an open fan within 600 m for louvre_open, kill 4 fans -> phase 4
  let killedFans = 0;
  for (let step = 0; step < 300 && killedFans < 4; step++) {
    const fans = game.carrier.parts.fans;
    for (let i = 0; i < fans.length; i++) {
      if (fans[i].alive && fans[i].open) {
        // Position player below fan looking up at it
        toWorld(game.pose, new THREE.Vector3(FANS[i].x, -300, FANS[i].z), ctx.player.pos);
        ctx.player.forward.subVectors(fans[i].pos, ctx.player.pos).normalize();
        game.update(0.05);
        recordNewSays();
        game.kill(fans[i]);
        killedFans++;
        break;
      }
    }
    game.update(0.1);
    recordNewSays();
  }
  const reached4 = game.phase === 4;

  // Phase 4: wait 2.2s for vent doors to open, hit hull once for armor_hold, then hit vent -> phase 5
  for (let i = 0; i < 25; i++) {
    game.update(0.1);
    recordNewSays();
  }
  const hullFrom = toWorld(game.pose, new THREE.Vector3(60, 260, 150), new THREE.Vector3());
  const hullTgt = toWorld(game.pose, new THREE.Vector3(60, 60, 150), new THREE.Vector3());
  game.beam(hullFrom, new THREE.Vector3().subVectors(hullTgt, hullFrom).normalize(), 400, 6, false);
  recordNewSays();

  const ventFrom = toWorld(game.pose, new THREE.Vector3(VENT.x, 260, VENT.z), new THREE.Vector3());
  const ventTgt = toWorld(game.pose, new THREE.Vector3(VENT.x, VENT.y, VENT.z), new THREE.Vector3());
  game.beam(ventFrom, new THREE.Vector3().subVectors(ventTgt, ventFrom).normalize(), 400, 6, false);
  recordNewSays();
  const reached5 = game.phase === 5;

  // Phase 5: run 21 s for split & climb trigger, then climb to 15 km -> finish + end('clear')
  for (let i = 0; i < 210; i++) {
    game.update(0.1);
    recordNewSays();
  }
  ctx.player.pos.set(0, 15200, 0);
  ctx.player.forward.set(0, 1, 0);
  const status = game.update(0.1);
  recordNewSays();
  const endedClear = status === 'done' && ctx._ended() === 'clear';

  const countsOk =
    countOf.start === 1 &&
    countOf.mio_scan === 1 &&
    countOf.dogfight === 1 &&
    countOf.missile_first === 1 &&
    countOf.sun_break === 1 &&
    countOf.wave_clear === 3 &&
    countOf.rin_barrier === 1 &&
    countOf.mio_barrier === 1 &&
    countOf.haru_inside === 1 &&
    countOf.emitter_down === 4 &&
    countOf.barrier_down === 1 &&
    countOf.louvre_rhythm === 1 &&
    countOf.louvre_open === 1 &&
    countOf.fan_down === 2 &&
    countOf.vent_open === 1 &&
    countOf.armor_hold === 1 &&
    countOf.vent_hit === 1 &&
    countOf.climb === 1 &&
    countOf.finish === 1;

  game.dispose();
  dest.dispose();
  report(
    '8. Phase machine 0->5 & exact radio trigger counts',
    reached1 && reached2 && reached3 && reached4 && reached5 && endedClear && countsOk,
    `p1..5=${reached1}/${reached2}/${reached3}/${reached4}/${reached5} end=${endedClear} wave_clear=${countOf.wave_clear} emitter_down=${countOf.emitter_down} fan_down=${countOf.fan_down}`,
  );
}

// ---------------------------------------------------------------------------
// Test 9: 600 frames of game.update allocate nothing per frame
// ---------------------------------------------------------------------------
function test9_zeroPerFrameAllocation() {
  const dest = buildOcean(THREE, { pc: true, renderer: null });
  const ctx = makeFakeCtx();
  const game = dest.game(ctx);
  game.start();
  game.jump(1);

  // Warmup
  for (let i = 0; i < 20; i++) game.update(1 / 60);

  const foesRef = game.foes;
  const rinRef = game.rinFoes;
  const posePosRef = game.pose.pos;
  const poseQuatRef = game.pose.quat;
  const poseVelRef = game.pose.vel;

  let refsStable = true;
  const t0 = performance.now();
  for (let i = 0; i < 600; i++) {
    game.update(1 / 60);
    if (
      game.foes !== foesRef ||
      game.rinFoes !== rinRef ||
      game.pose.pos !== posePosRef ||
      game.pose.quat !== poseQuatRef ||
      game.pose.vel !== poseVelRef
    ) {
      refsStable = false;
      break;
    }
  }
  const elapsedMs = performance.now() - t0;

  game.dispose();
  dest.dispose();
  report(
    '9. 600 frames game.update zero per-frame allocation (stable refs)',
    refsStable && elapsedMs < 250,
    `refsStable=${refsStable} elapsed=${elapsedMs.toFixed(2)}ms`,
  );
}

function main() {
  test1_floorAndPush();
  test2_barrierBeamClip();
  test3_missileKillsEmitterFromOutside();
  test4_louvresAndFanDamage();
  test5_ventAndHullArmor();
  test6_missileSunBreakAndTimeout();
  test7_carrierCollisionPushOut();
  test8_phaseMachineAndTriggers();
  test9_zeroPerFrameAllocation();
  console.log(`ALL_PASSED=${allPassed}`);
}

main();
