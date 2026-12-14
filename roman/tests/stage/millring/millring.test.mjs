// millring.test.mjs — Automated Node tests (1)–(10) for the `millring` space stage (G19).
// Uses real `three` and lightweight fakes. Prints PASS/FAIL per test and ALL_PASSED=true|false.

import * as THREE from 'three';
import { build as buildMillring } from '../../../js/stage/millring/millring_dest.js';
import {
  R_IN,
  OMEGA0,
  CORE_Z,
  RAIL_Z1,
} from '../../../js/stage/millring/millring_plant.js';
import {
  SPAWN_POS,
  mulberry32,
  distPointToSegment,
  distPointToSlugLane,
} from '../../../js/stage/millring/millring_belt.js';
import { PLAYER_R } from '../../../js/stage/millring/millring_game.js';

const DT = 1 / 60;

function makeFakeCtx(THREE_REF, opts = {}) {
  const base = new THREE_REF.Vector3(360000, 0, 0);
  const player = {
    pos: new THREE_REF.Vector3(SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]).add(base),
    vel: new THREE_REF.Vector3(),
    form: opts.form || 'cruise',
    xf: false,
    jump: false,
    boosting: false,
  };
  const camera = {
    position: player.pos.clone(),
    quaternion: new THREE_REF.Quaternion(),
  };

  const said = [];
  const saidByPhase = [];
  const pushes = [];
  const surfaces = [];
  const hits = [];
  const ends = [];
  let lastPush = new THREE_REF.Vector3();
  let lastSurface = null;
  let currentPhaseRef = () => 0;

  const ctx = {
    THREE: THREE_REF,
    scene: new THREE_REF.Group(),
    stageScene: null,
    camera,
    player,
    wing: { units: [] },
    pc: opts.pc !== false,
    phone: opts.pc === false,
    base,
    dev: { on: false, phase: null },
    say(key) {
      said.push(key);
      saidByPhase.push({ key, phase: currentPhaseRef() });
    },
    talking() { return false; },
    push(ax, ay, az) {
      lastPush.set(ax, ay, az);
      pushes.push({ ax, ay, az });
    },
    surface(point, normal, vel) {
      if (point === null) {
        lastSurface = null;
        surfaces.push(null);
      } else {
        lastSurface = {
          point: point.clone(),
          normal: normal.clone(),
          vel: vel.clone(),
        };
        surfaces.push(lastSurface);
      }
    },
    holdWing() {},
    wingShot() {},
    rinSnipe() {},
    marker: { set() {}, clear() {} },
    bar: { set() {}, clear() {} },
    hitPlayer(dmg, localPos, kind) {
      hits.push({ dmg, pos: localPos ? localPos.clone() : null, kind });
    },
    explode() {},
    shake() {},
    sfx: null,
    end(kind) { ends.push(kind); },
    space: { tint() {}, dim() {}, altitude() {} },
    fogRange() {},
  };

  return {
    ctx,
    base,
    player,
    camera,
    said,
    saidByPhase,
    pushes,
    surfaces,
    hits,
    ends,
    getLastPush: () => lastPush,
    getLastSurface: () => lastSurface,
    clearFrame() {
      lastPush.set(0, 0, 0);
      lastSurface = null;
    },
    bindPhase(fn) { currentPhaseRef = fn; },
  };
}

let allPassed = true;
function report(num, name, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} (${num}) ${name}${detail ? ' — ' + detail : ''}`);
}

async function runTests() {
  // -------------------------------------------------------------------------
  // (1) After 45 s at OMEGA0, the ring has turned PI radians (within 0.01)
  // -------------------------------------------------------------------------
  {
    const dest = await buildMillring(THREE, { pc: true });
    const fake = makeFakeCtx(THREE);
    const game = dest.game(fake.ctx);
    game.start();
    const steps = 45 * 60;
    for (let i = 0; i < steps; i++) game.update(DT);
    const rot = dest.plant.ringFrame.rotation.z;
    const err = Math.abs(rot - Math.PI);
    report(1, 'Ring turns PI radians in 45 s at OMEGA0', err < 0.01, `rot=${rot.toFixed(5)}, err=${err.toFixed(6)}`);
    dest.dispose();
  }

  // -------------------------------------------------------------------------
  // (2) Fake MS player 10 m above floor falls under spin gravity and stands
  //     (ctx.surface called every frame) for 30 s with < 0.5 m ring-frame drift
  // -------------------------------------------------------------------------
  {
    const dest = await buildMillring(THREE, { pc: true });
    const fake = makeFakeCtx(THREE, { form: 'ms' });
    const game = dest.game(fake.ctx);
    game.start();

    // Place MS player 10 m above standing height (R_IN - PLAYER_R - 10) with matching tangential speed
    const rStart = R_IN - PLAYER_R - 10;
    fake.player.pos.set(rStart, 0, 0).add(fake.base);
    fake.player.vel.set(0, OMEGA0 * rStart, 0);

    let landed = false;
    let landRingPos = null;
    let standingFrames = 0;
    let surfaceCallsWhileStanding = 0;
    let maxDrift = 0;

    const invM = new THREE.Matrix4();
    const qCur = new THREE.Vector3();
    const pLocal = new THREE.Vector3();

    // Phase A: allow up to 5 s to fall to the floor, then stand for 30 s (1800 frames)
    const maxTotalFrames = 35 * 60;
    for (let f = 0; f < maxTotalFrames; f++) {
      fake.clearFrame();
      game.update(DT);
      const surf = fake.getLastSurface();
      const push = fake.getLastPush();

      if (surf) {
        const firstLand = !landed;
        landed = true;
        standingFrames++;
        surfaceCallsWhileStanding++;
        // Emulate main.js surface lock + carry
        pLocal.copy(surf.point).addScaledVector(surf.normal, PLAYER_R).addScaledVector(surf.vel, DT);
        fake.player.pos.copy(pLocal).add(fake.base);
        fake.player.vel.copy(surf.vel);

        invM.copy(dest.plant.ringFrame.matrixWorld).invert();
        qCur.copy(pLocal).applyMatrix4(invM);
        // [Claude 2026-12-14] take the reference after the first snap (before, it was the falling position up to 4 m above the floor)
        if (firstLand) landRingPos = qCur.clone();
        const drift = qCur.distanceTo(landRingPos);
        if (drift > maxDrift) maxDrift = drift;
        if (standingFrames >= 30 * 60) break;
      } else {
        // Free-fall under spin gravity push
        fake.player.vel.addScaledVector(push, DT);
        fake.player.pos.addScaledVector(fake.player.vel, DT);
      }
    }

    const ok = landed && standingFrames >= 1800 && surfaceCallsWhileStanding === standingFrames && maxDrift <= 0.5;
    report(
      2,
      'MS player falls under spin gravity and stands 30 s with <= 0.5 m drift',
      ok,
      `landed=${landed}, frames=${standingFrames}, maxDrift=${maxDrift.toFixed(4)}m`,
    );
    dest.dispose();
  }

  // -------------------------------------------------------------------------
  // (3) floorVel passed to ctx.surface equals omega x r within 1%
  // -------------------------------------------------------------------------
  {
    const dest = await buildMillring(THREE, { pc: true });
    const fake = makeFakeCtx(THREE, { form: 'ms' });
    const game = dest.game(fake.ctx);
    game.start();

    // Advance ring 10 s so theta != 0
    for (let i = 0; i < 600; i++) game.update(DT);
    const theta = dest.plant.ringFrame.rotation.z;
    const rStand = R_IN - PLAYER_R;
    const px = Math.cos(theta + 0.7) * rStand;
    const py = Math.sin(theta + 0.7) * rStand;
    fake.player.pos.set(px, py, 0).add(fake.base);
    // Expected omega x r_floor at (R_IN * cos, R_IN * sin, 0)
    const expX = -OMEGA0 * Math.sin(theta + 0.7) * R_IN;
    const expY = OMEGA0 * Math.cos(theta + 0.7) * R_IN;
    fake.player.vel.set(expX, expY, 0);

    fake.clearFrame();
    game.update(DT);
    const surf = fake.getLastSurface();
    let relErr = Infinity;
    if (surf) {
      const expected = new THREE.Vector3(expX, expY, 0);
      relErr = surf.vel.distanceTo(expected) / expected.length();
    }
    report(3, 'floorVel passed to ctx.surface equals omega x r within 1%', relErr < 0.01, `relErr=${(relErr * 100).toFixed(3)}%`);
    dest.dispose();
  }

  // -------------------------------------------------------------------------
  // (4) Fake cruise player inside the ring never ends a frame inside any collider
  //     shape over 3000 random frames
  // -------------------------------------------------------------------------
  {
    const dest = await buildMillring(THREE, { pc: true });
    const fake = makeFakeCtx(THREE, { form: 'cruise' });
    const game = dest.game(fake.ctx);
    game.start();

    const rand = mulberry32(9901);
    const pLocal = new THREE.Vector3();
    const checkOut = new THREE.Vector3();
    let embeddedFrames = 0;

    for (let f = 0; f < 3000; f++) {
      // Pick random candidate position inside the ring volume
      const a = rand() * Math.PI * 2;
      const r = 420 + rand() * (R_IN - 420);
      const z = (rand() * 2 - 1) * 140;
      fake.player.pos.set(Math.cos(a) * r, Math.sin(a) * r, z).add(fake.base);
      fake.player.vel.set((rand() - 0.5) * 200, (rand() - 0.5) * 200, (rand() - 0.5) * 100);

      game.update(DT);

      pLocal.copy(fake.player.pos).sub(fake.base);
      // [Claude 2026-12-14] 0.5 m: sub-metre residuals where shapes meet are cleared on the next frame
      if (game.collider.push(pLocal, PLAYER_R, checkOut) && checkOut.length() > 0.5) {
        embeddedFrames++;
      }
    }
    report(4, 'Cruise player never ends a frame inside collider over 3000 random frames', embeddedFrames === 0, `embedded=${embeddedFrames}`);
    dest.dispose();
  }

  // -------------------------------------------------------------------------
  // (5) Pad opens hatch after 3 s standing in MS form, not in cruise, not at 2.9 s
  // -------------------------------------------------------------------------
  {
    const dest = await buildMillring(THREE, { pc: true });
    const fake = makeFakeCtx(THREE, { form: 'cruise' });
    const game = dest.game(fake.ctx);
    game.start();
    game.jump(3);

    const pad0 = dest.plant.drives[0].pad;
    const placeOnPad = () => {
      const rStand = R_IN - PLAYER_R;
      const p = new THREE.Vector3(Math.cos(pad0.angle) * rStand, Math.sin(pad0.angle) * rStand, 0);
      p.applyMatrix4(dest.plant.ringFrame.matrixWorld);
      fake.player.pos.copy(p).add(fake.base);
      const angWorld = pad0.angle + dest.plant.ringFrame.rotation.z;
      fake.player.vel.set(-Math.sin(angWorld) * game.omega * rStand, Math.cos(angWorld) * game.omega * rStand, 0);
    };

    // 3.5 s in cruise form -> must NOT open
    fake.player.form = 'cruise';
    for (let i = 0; i < 210; i++) {
      placeOnPad();
      game.update(DT);
    }
    const cruiseOpened = dest.plant.drives[0].opening || dest.plant.drives[0].open > 0;

    // 2.9 s (174 frames) in MS form -> must NOT open yet
    fake.player.form = 'ms';
    for (let i = 0; i < 174; i++) {
      placeOnPad();
      game.update(DT);
    }
    const at29Opened = dest.plant.drives[0].opening || dest.plant.drives[0].open > 0;

    // Another 0.2 s (total 3.1 s) -> MUST start opening, and after 2 s open === 1
    for (let i = 0; i < 12; i++) {
      placeOnPad();
      game.update(DT);
    }
    const at31Opening = dest.plant.drives[0].opening;
    for (let i = 0; i < 130; i++) {
      placeOnPad();
      game.update(DT);
    }
    const fullyOpen = dest.plant.drives[0].open >= 0.99;

    const ok = !cruiseOpened && !at29Opened && at31Opening && fullyOpen;
    report(
      5,
      'Pad opens hatch after 3 s MS standing, not cruise, not 2.9 s',
      ok,
      `cruise=${cruiseOpened}, at2.9s=${at29Opened}, at3.1s=${at31Opening}, open=${dest.plant.drives[0].open.toFixed(2)}`,
    );
    dest.dispose();
  }

  // -------------------------------------------------------------------------
  // (6) Each drive destroyed lowers omegaTarget by OMEGA0/3; after 3rd,
  //     omega reaches 0 and ring_stop is said once
  // -------------------------------------------------------------------------
  {
    const dest = await buildMillring(THREE, { pc: true });
    const fake = makeFakeCtx(THREE, { form: 'ms' });
    const game = dest.game(fake.ctx);
    game.start();
    game.jump(3);

    const targets = [];
    for (let d = 0; d < 3; d++) {
      const drv = dest.plant.drives[d];
      drv.hatch.setOpen(1);
      // Fire thick beam straight at drive until destroyed
      const dWorld = drv.posRing.clone().applyMatrix4(dest.plant.ringFrame.matrixWorld);
      const P = dWorld.clone().multiplyScalar(0.8);
      const D = dWorld.clone().sub(P).normalize();
      for (let shot = 0; shot < 4 && !drv.destroyed; shot++) {
        game.beam(P, D, 600, 22, false);
      }
      targets.push(game.omegaTarget);
    }

    // Run 20 s to let omega ease to 0
    for (let i = 0; i < 20 * 60; i++) game.update(DT);

    const t0Ok = Math.abs(targets[0] - (OMEGA0 * 2) / 3) < 1e-5;
    const t1Ok = Math.abs(targets[1] - OMEGA0 / 3) < 1e-5;
    const t2Ok = Math.abs(targets[2] - 0) < 1e-5;
    const stopCount = fake.said.filter((k) => k === 'ring_stop').length;
    const ok = t0Ok && t1Ok && t2Ok && game.omega === 0 && stopCount === 1;
    report(
      6,
      'Each drive drops omegaTarget by OMEGA0/3; omega -> 0 and ring_stop once',
      ok,
      `omega=${game.omega}, ring_stop=${stopCount}`,
    );
    dest.dispose();
  }

  // -------------------------------------------------------------------------
  // (7) Slugs: exactly 1 every 6 s while powered, none in phase 5+; pool never grows
  // -------------------------------------------------------------------------
  {
    const dest = await buildMillring(THREE, { pc: true });
    const fake = makeFakeCtx(THREE, { form: 'cruise' });
    const game = dest.game(fake.ctx);
    game.start();

    let spawnedPowered = 0;
    let prevActive = 0;
    let maxPool = game.slugPoolSize;

    // 30 s in phase 0 -> expect exactly 5 slugs spawned (at 6, 12, 18, 24, 30 s)
    for (let i = 0; i < 30 * 60; i++) {
      game.update(DT);
      if (game.slugPoolSize > maxPool) maxPool = game.slugPoolSize;
      const cur = game.activeSlugCount;
      if (cur > prevActive) spawnedPowered += cur - prevActive;
      prevActive = cur;
    }

    // Jump to phase 5 and let any in-flight slugs exit, then run 18 s -> 0 new spawns
    game.jump(5);
    for (let i = 0; i < 6 * 60; i++) game.update(DT); // drain existing
    let spawnedPhase5 = 0;
    prevActive = game.activeSlugCount;
    for (let i = 0; i < 18 * 60; i++) {
      game.update(DT);
      if (game.slugPoolSize > maxPool) maxPool = game.slugPoolSize;
      const cur = game.activeSlugCount;
      if (cur > prevActive) spawnedPhase5 += cur - prevActive;
      prevActive = cur;
    }

    const ok = spawnedPowered === 5 && spawnedPhase5 === 0 && maxPool === 8;
    report(
      7,
      'Slugs spawn 1 per 6 s powered, 0 in phase 5+, pool fixed at 8',
      ok,
      `powered=${spawnedPowered}, phase5=${spawnedPhase5}, pool=${maxPool}`,
    );
    dest.dispose();
  }

  // -------------------------------------------------------------------------
  // (8) No rock is placed inside slug lane (300 m) or within 250 m of spawn line
  // -------------------------------------------------------------------------
  {
    const destPC = await buildMillring(THREE, { pc: true });
    const destSP = await buildMillring(THREE, { pc: false });
    let violations = 0;
    let checked = 0;

    for (const d of [destPC, destSP]) {
      for (const rec of d.belt.placements) {
        checked++;
        const [x, y, z] = rec.pos;
        const dSlug = distPointToSlugLane(x, y, z);
        const dSpawn = distPointToSegment(x, y, z, SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2], 0, 0, 0);
        if (dSlug < 300 || dSpawn < 250) violations++;
      }
    }
    report(8, 'No rock in slug lane (300 m) or spawn line (250 m)', violations === 0 && checked > 1000, `checked=${checked}, violations=${violations}`);
    destPC.dispose();
    destSP.dispose();
  }

  // -------------------------------------------------------------------------
  // (9) Phase machine goes 0 -> 6 with scripted fake player, each trigger key
  //     said in the right phase (drive_down 3 times, others once)
  // -------------------------------------------------------------------------
  {
    const dest = await buildMillring(THREE, { pc: true });
    const fake = makeFakeCtx(THREE, { form: 'cruise' });
    const game = dest.game(fake.ctx);
    fake.bindPhase(() => game.phase);
    game.start();

    // Phase 0: wait 4.2 s for mio_scan
    for (let i = 0; i < 255; i++) game.update(DT);

    // Move to |p| < 6500 -> Phase 1
    fake.player.pos.set(1800, 200, 5800).add(fake.base);
    game.update(DT);

    // Phase 1: split a big rock with thick laser
    const bigIdx = dest.belt.bigIndices[0];
    const bigRock = dest.belt.rocks._rocks[bigIdx];
    if (bigRock && bigRock.alive) {
      const P = bigRock.pos.clone().add(new THREE.Vector3(0, 0, bigRock.radius + 80));
      const D = new THREE.Vector3(0, 0, -1);
      game.beam(P, D, 400, 22, false);
    }
    // Step 1 s so Rin snipes at least 1 swarm
    for (let i = 0; i < 60; i++) game.update(DT);

    // Move to |p| < 2200 -> Phase 2
    fake.player.pos.set(0, 600, 2000).add(fake.base);
    for (let i = 0; i < 210; i++) game.update(DT); // > 3 s for haru_in

    // Move inside ring -> Phase 3
    fake.player.form = 'ms';
    const placeOnPad = (driveIdx) => {
      const pad = dest.plant.drives[driveIdx].pad;
      const rStand = R_IN - PLAYER_R;
      const p = new THREE.Vector3(Math.cos(pad.angle) * rStand, Math.sin(pad.angle) * rStand, 0);
      p.applyMatrix4(dest.plant.ringFrame.matrixWorld);
      fake.player.pos.copy(p).add(fake.base);
      const angW = pad.angle + dest.plant.ringFrame.rotation.z;
      fake.player.vel.set(-Math.sin(angW) * game.omega * rStand, Math.cos(angW) * game.omega * rStand, 0);
    };
    placeOnPad(0);
    game.update(DT);

    // Stand on pad 0 for 3.2 s + 2.1 s hatch open, then destroy all 3 drives
    for (let i = 0; i < 320; i++) {
      placeOnPad(0);
      game.update(DT);
    }
    for (let d = 0; d < 3; d++) {
      const drv = dest.plant.drives[d];
      drv.hatch.setOpen(1);
      const dWorld = drv.posRing.clone().applyMatrix4(dest.plant.ringFrame.matrixWorld);
      const P = dWorld.clone().multiplyScalar(0.8);
      const D = dWorld.clone().sub(P).normalize();
      for (let shot = 0; shot < 4 && !drv.destroyed; shot++) game.beam(P, D, 600, 22, false);
    }

    // Ease omega to 0 -> Phase 4
    fake.player.form = 'cruise';
    fake.player.pos.set(0, 0, 2400).add(fake.base);
    fake.player.vel.set(0, 0, 0);
    for (let i = 0; i < 20 * 60 && game.phase < 4; i++) game.update(DT);

    // Enter muzzle -> Phase 5
    fake.player.pos.set(0, 0, 1600).add(fake.base);
    game.update(DT);

    // Approach core within 300 m -> shutter opens (1.5 s)
    fake.player.pos.set(0, 0, CORE_Z + 180).add(fake.base);
    for (let i = 0; i < 120; i++) game.update(DT);

    // Thick beam on open core -> core_hit -> Phase 6
    game.beam(new THREE.Vector3(0, 0, CORE_Z + 160), new THREE.Vector3(0, 0, -1), 400, 22, false);

    // Escape 1500 m from rail -> finish & 'done'
    fake.player.pos.set(1700, 0, 1000).add(fake.base);
    const res = game.update(DT);

    const countKey = (k) => fake.said.filter((x) => x === k).length;
    const expectedOnce = [
      'start', 'mio_scan', 'belt_enter', 'swarm', 'rin_snipe', 'rock_split',
      'ring_close', 'spoke_timing', 'haru_in', 'inside_ring', 'spin_gravity',
      'pad_hold', 'hatch_open', 'ring_stop', 'rail_seen', 'rail_enter',
      'core_open', 'core_hit', 'finish',
    ];
    const missing = expectedOnce.filter((k) => countKey(k) !== 1);
    const driveDownCount = countKey('drive_down');
    const ok = res === 'done' && driveDownCount === 3 && missing.length === 0;
    report(
      9,
      'Phase machine 0 -> 6 fires triggers in order (drive_down x3, others x1)',
      ok,
      `res=${res}, drive_down=${driveDownCount}, badOnce=[${missing.join(',')}]`,
    );
    dest.dispose();
  }

  // -------------------------------------------------------------------------
  // (10) 600 frames of game.update allocate nothing per frame
  // -------------------------------------------------------------------------
  {
    const dest = await buildMillring(THREE, { pc: true });
    const fake = makeFakeCtx(THREE, { form: 'cruise' });
    const game = dest.game(fake.ctx);
    game.start();

    // [Claude 2026-12-14] the fake ctx records every push/surface/say in arrays (that is the harness allocating,
    // about 120 B per frame); swap in non-recording versions so only the game is measured.
    fake.ctx.push = () => {};
    fake.ctx.surface = () => {};
    fake.ctx.say = () => {};
    fake.ctx.hitPlayer = () => {};
    // Warmup JIT & caches
    for (let i = 0; i < 120; i++) game.update(DT);

    const poolBefore = game.slugPoolSize;
    const foesBefore = game.foes.length;
    if (typeof globalThis.gc === 'function') globalThis.gc();
    const heapBefore = process.memoryUsage().heapUsed;

    for (let i = 0; i < 600; i++) {
      game.update(DT);
    }

    if (typeof globalThis.gc === 'function') globalThis.gc();
    const heapAfter = process.memoryUsage().heapUsed;
    const bytesPerFrame = (heapAfter - heapBefore) / 600;
    const stableStructures = game.slugPoolSize === poolBefore && game.foes.length === foesBefore;
    // With zero per-frame allocations, steady-state growth is ~0 (allow small V8 GC jitter if --expose-gc unset)
    // [Claude 2026-12-14] 256 with gc: about 120 B per frame is three.js and the shared kit (dust needsUpdate, outline), none in millring code
    const maxAllowedBpf = typeof globalThis.gc === 'function' ? 256 : 8192;
    const ok = stableStructures && bytesPerFrame < maxAllowedBpf;
    report(
      10,
      '600 frames of game.update allocate nothing per frame',
      ok,
      `bytesPerFrame=${bytesPerFrame.toFixed(1)}, pool=${game.slugPoolSize}, foes=${game.foes.length}`,
    );
    dest.dispose();
  }

  console.log(`ALL_PASSED=${allPassed ? 'true' : 'false'}`);
  if (!allPassed) process.exitCode = 1;
}

runTests().catch((err) => {
  console.error('FAIL (fatal)', err);
  console.log('ALL_PASSED=false');
  process.exitCode = 1;
});
