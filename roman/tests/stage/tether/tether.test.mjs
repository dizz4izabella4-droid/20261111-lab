// Node verification tests for Orbital Elevator (`tether`) stage (G20).
// Uses real `three` and lightweight fakes. Prints PASS/FAIL lines and ALL_PASSED=true|false.

import * as THREE from 'three';
import { build } from '../../../js/stage/tether/tether_dest.js';
import { altKm } from '../../../js/stage/tether/tether_game.js';

const PLAYER_R = 6.5;

function makeFakeCtx(ThreeNS, opts = {}) {
  const base = new ThreeNS.Vector3(0, 0, 360000);
  const said = [];
  const spaceState = { alt: 400, tintColor: 0, tintK: 0, dim: 0 };
  const surfaceState = {
    on: false,
    point: new ThreeNS.Vector3(),
    normal: new ThreeNS.Vector3(0, 1, 0),
    vel: new ThreeNS.Vector3(),
  };
  const boxes = [];
  const movers = [];
  let ended = null;
  let maxHitDmg = 0;

  const player = {
    pos: new ThreeNS.Vector3(700, 350, 1200).add(base),
    vel: new ThreeNS.Vector3(),
    quat: new ThreeNS.Quaternion(),
    form: opts.form || 'cruise',
    xf: null,
  };
  const wing = [
    { pos: new ThreeNS.Vector3(650, 350, 1250).add(base), vel: new ThreeNS.Vector3() },
    { pos: new ThreeNS.Vector3(750, 350, 1250).add(base), vel: new ThreeNS.Vector3() },
  ];
  const camera = {
    position: player.pos.clone(),
    quaternion: new ThreeNS.Quaternion(),
  };

  let gameRef = null;

  const ctx = {
    THREE: ThreeNS,
    scene: new ThreeNS.Scene(),
    stageScene: null,
    camera,
    player,
    wing,
    pc: opts.pc !== false,
    phone: opts.pc === false,
    base,
    dev: { on: false, phase: null },
    say(trigger) {
      said.push({ key: trigger, phase: gameRef ? gameRef.phaseN : -1 });
    },
    talking() {
      return false;
    },
    push(_ax, _ay, _az) {},
    surface(point, normal, vel) {
      if (!point) {
        surfaceState.on = false;
        return;
      }
      surfaceState.on = true;
      surfaceState.point.copy(point);
      surfaceState.normal.copy(normal);
      if (vel) surfaceState.vel.copy(vel);
      else surfaceState.vel.set(0, 0, 0);
    },
    space: {
      altitude(km) {
        spaceState.alt = km;
      },
      tint(color, k = 1) {
        spaceState.tintColor = color;
        spaceState.tintK = k;
      },
      dim(k = 0) {
        spaceState.dim = k;
      },
    },
    addBoxes(list) {
      for (let i = 0; i < list.length; i++) boxes.push(list[i]);
    },
    removeBoxes(list) {
      for (let i = 0; i < list.length; i++) {
        const idx = boxes.indexOf(list[i]);
        if (idx >= 0) boxes.splice(idx, 1);
      }
    },
    mover(name, mBoxes) {
      const m = {
        name,
        boxes: mBoxes,
        vel: new ThreeNS.Vector3(),
        move(dx, dy, dz) {
          for (let i = 0; i < mBoxes.length; i++) {
            const b = mBoxes[i];
            b[0] += dx; b[1] += dy; b[2] += dz;
            b[3] += dx; b[4] += dy; b[5] += dz;
          }
        },
      };
      movers.push(m);
      return m;
    },
    holdWing(_i, _goal, _look, _moverName) {},
    wingShot(_i, _from, _to) {},
    rinSnipe(target) {
      if (gameRef && target && target.alive) gameRef.kill(target);
    },
    marker: { set() {}, clear() {} },
    bar: { set() {}, clear() {} },
    hitPlayer(dmg) {
      if (dmg > maxHitDmg) maxHitDmg = dmg;
    },
    explode() {},
    shake() {},
    end(kind = 'clear') {
      ended = kind;
    },
    // Test helpers
    _attachGame(g) {
      gameRef = g;
    },
    _said: said,
    _spaceState: spaceState,
    _surfaceState: surfaceState,
    _getEnded: () => ended,
    _getMaxHitDmg: () => maxHitDmg,
  };

  return ctx;
}

const results = [];
async function runTest(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.log(`FAIL ${name}: ${err && err.message ? err.message : String(err)}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

// (1) altKm gives 400 at y 0, 250 at y -6000, 100 at y -12000 and below
await runTest('1_altKm', async () => {
  assert(Math.abs(altKm(0) - 400) < 1e-6, `expected 400 at y=0, got ${altKm(0)}`);
  assert(Math.abs(altKm(-6000) - 250) < 1e-6, `expected 250 at y=-6000, got ${altKm(-6000)}`);
  assert(Math.abs(altKm(-12000) - 100) < 1e-6, `expected 100 at y=-12000, got ${altKm(-12000)}`);
  assert(Math.abs(altKm(-15000) - 100) < 1e-6, `expected 100 at y=-15000, got ${altKm(-15000)}`);
});

// (2) Shield turning at most 0.8 rad/s: after 1 s with target 180 deg away it has turned 0.8 rad (within 0.01)
await runTest('2_shield_turn_rate', async () => {
  const dest = await build(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE);
  const game = dest.game(ctx);
  ctx._attachGame(game);
  game.start();
  game.jump(2);

  const c0 = dest.parts.cutters[0];
  c0.s = 0; // facing +Z
  // Place player 180 deg behind cutter 0 (in -Z), keep Haru far away (>300 m)
  ctx.player.pos.set(0, c0.y, 13 - 200).add(ctx.base);
  ctx.wing[0].pos.set(1000, c0.y, 1000).add(ctx.base);

  const dt = 1 / 60;
  for (let i = 0; i < 60; i++) game.update(dt);

  const turned = Math.abs(c0.s);
  assert(Math.abs(turned - 0.8) <= 0.01, `expected turned ~0.8 rad, got ${turned}`);
  game.dispose();
});

// (3) Beam from inside shield arc does not damage vent; from outside it does; thick laser on shield turns it by PI/2
await runTest('3_shield_arc_and_spin', async () => {
  const dest = await build(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE);
  const game = dest.game(ctx);
  ctx._attachGame(game);
  game.start();
  game.jump(2);

  const c0 = dest.parts.cutters[0];
  c0.s = 0; // shield facing +Z
  const hp0 = c0.hp;

  // Thin beam from inside arc (+Z looking -Z) -> blocked, no damage
  const pFront = new THREE.Vector3(0, c0.y, 13 + 180);
  const dFront = new THREE.Vector3(0, 0, -1);
  game.beam(pFront, dFront, 400, 12, true);
  assert(c0.hp === hp0, `expected vent hp unchanged (${hp0}), got ${c0.hp}`);

  // Thick laser on shield -> turns s by PI/2, no vent damage
  game.beam(pFront, dFront, 400, 12, false);
  assert(c0.hp === hp0, `expected thick laser on shield not to damage vent, got ${c0.hp}`);
  assert(Math.abs(c0.s - Math.PI / 2) < 1e-4, `expected s = PI/2, got ${c0.s}`);

  // Beam from outside arc (-Z looking +Z) -> damages vent
  c0.s = 0;
  const pBack = new THREE.Vector3(0, c0.y, 13 - 180);
  const dBack = new THREE.Vector3(0, 0, 1);
  game.beam(pBack, dBack, 400, 12, true);
  assert(c0.hp < hp0, `expected vent damaged from behind, hp=${c0.hp}`);

  game.dispose();
});

// (4) Car with no bolts down reaches -260 m/s and stops at bumpers (car_bumper once);
//     with 4 bolts down at y -8000 it stops before -10500 (car_stop once)
await runTest('4_car_physics', async () => {
  // Case A: no bolts down
  {
    const dest = await build(THREE, { pc: true });
    const ctx = makeFakeCtx(THREE);
    const game = dest.game(ctx);
    ctx._attachGame(game);
    game.start();
    game.jump(3);

    let minVy = 0;
    const dt = 1 / 60;
    for (let i = 0; i < 60 * 35; i++) {
      game.update(dt);
      if (game._carVy < minVy) minVy = game._carVy;
      if (game._carStopped) break;
    }
    const bumperCount = ctx._said.filter((x) => x.key === 'car_bumper').length;
    assert(minVy <= -259.9, `expected car to reach -260 m/s, got ${minVy}`);
    assert(game._carStopped && Math.abs(game._carY - (-11810)) < 1e-3, `expected stop at -11810, got ${game._carY}`);
    assert(bumperCount === 1, `expected car_bumper once, got ${bumperCount}`);
    game.dispose();
  }

  // Case B: 4 bolts destroyed at y = -8000
  {
    const dest = await build(THREE, { pc: true });
    const ctx = makeFakeCtx(THREE);
    const game = dest.game(ctx);
    ctx._attachGame(game);
    game.start();
    game.jump(3);

    let brokeBolts = false;
    const dt = 1 / 60;
    for (let i = 0; i < 60 * 30; i++) {
      game.update(dt);
      if (!brokeBolts && game._carY <= -8000) {
        brokeBolts = true;
        for (const b of dest.parts.car.bolts) game.kill(b);
      }
      if (game._carStopped) break;
    }
    const stopCount = ctx._said.filter((x) => x.key === 'car_stop').length;
    assert(game._carStopped, 'expected car to stop with 4 bolts down');
    assert(game._carY > -10500, `expected car stop above -10500, got ${game._carY}`);
    assert(stopCount === 1, `expected car_stop once, got ${stopCount}`);
    game.dispose();
  }
});

// (5) Fake MS player on ribbon face stays on it for 30 s with ctx.surface normal (0, 0, 1) and does not drift off
await runTest('5_ribbon_standing', async () => {
  const dest = await build(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE, { form: 'ms' });
  const game = dest.game(ctx);
  ctx._attachGame(game);
  game.start();
  game.jump(2);

  // Place MS player on +Z ribbon face at y = -3000
  const startX = 0;
  const startY = -3000;
  const startZ = 1 + PLAYER_R + 1.5;
  ctx.player.pos.set(startX, startY, startZ).add(ctx.base);

  const dt = 1 / 60;
  for (let i = 0; i < 60 * 30; i++) {
    game.update(dt);
    assert(ctx._surfaceState.on, `surface dropped at frame ${i}`);
    assert(
      Math.abs(ctx._surfaceState.normal.x) < 1e-5 &&
      Math.abs(ctx._surfaceState.normal.y) < 1e-5 &&
      Math.abs(ctx._surfaceState.normal.z - 1) < 1e-5,
      `expected normal (0,0,1), got (${ctx._surfaceState.normal.x},${ctx._surfaceState.normal.y},${ctx._surfaceState.normal.z})`,
    );
    // Simulate host snapping player to reported surface (main.js:1776)
    ctx.player.pos
      .copy(ctx._surfaceState.point)
      .addScaledVector(ctx._surfaceState.normal, PLAYER_R + 1.5)
      .add(ctx.base)
      .addScaledVector(ctx._surfaceState.vel, dt);
  }
  const finalLocal = ctx.player.pos.clone().sub(ctx.base);
  assert(Math.abs(finalLocal.z - startZ) < 1e-3, `player drifted in Z: ${finalLocal.z}`);
  assert(Math.abs(finalLocal.y - startY) < 1e-3, `player drifted in Y: ${finalLocal.y}`);
  game.dispose();
});

// (6) Drill: 4 clamps destroyed opens core within 5 s; only thick laser hits core; after core_hit it falls and drill_burn once
await runTest('6_drill_boss', async () => {
  const dest = await build(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE);
  const game = dest.game(ctx);
  ctx._attachGame(game);
  game.start();
  game.jump(5);

  for (let i = 0; i < 4; i++) {
    game.kill(dest.parts.drill.clamps[i]);
  }
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 5; i++) game.update(dt);
  assert(game._coreOpen, 'expected core to open within 5 s after 4 clamps destroyed');

  const corePos = game._updateCoreLocal().clone();
  const origin = corePos.clone().add(new THREE.Vector3(0, 0, 150));
  const dir = new THREE.Vector3(0, 0, -1);

  // Thin laser must NOT hit core
  const thinHits = game.beam(origin, dir, 300, 12, true);
  assert(thinHits === 0 && !game._drillFalling, 'thin laser should not hit core');

  // Thick laser hits core
  const thickHits = game.beam(origin, dir, 300, 18, false);
  assert(thickHits >= 1 && game._drillFalling, 'thick laser should hit open core and start fall');

  const yBefore = dest.parts.drill.root.position.y;
  for (let i = 0; i < 60 * 4; i++) game.update(dt);
  assert(dest.parts.drill.root.position.y < yBefore - 50, 'drill should fall after core_hit');

  const burnCount = ctx._said.filter((x) => x.key === 'drill_burn').length;
  assert(burnCount === 1, `expected drill_burn once, got ${burnCount}`);
  game.dispose();
});

// (7) Phase machine goes 0 to 6 with scripted fake player, each trigger key said in right phase with exact counts
await runTest('7_phase_machine_full_run', async () => {
  const dest = await build(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE);
  const game = dest.game(ctx);
  ctx._attachGame(game);
  game.start();

  const dt = 1 / 60;
  const stepSec = (sec) => {
    const n = Math.round(sec / dt);
    let last = 'run';
    for (let i = 0; i < n; i++) last = game.update(dt);
    return last;
  };

  // Phase 0 -> 1 (6 s)
  stepSec(6.2);
  assert(game.phaseN === 1, `expected phase 1, got ${game.phaseN}`);

  // Phase 1: wait 2.2 s for rin_snipe, then clear wave 1 & wave 2
  stepSec(2.2);
  for (const u of game._wave1.units) if (u.alive) game.kill(u);
  stepSec(0.2); // spawns wave 2
  for (const u of game._wave2.units) if (u.alive) game.kill(u);
  stepSec(0.2);
  assert(game.phaseN === 2, `expected phase 2, got ${game.phaseN}`);

  // Phase 2: stand on ribbon once, spin shield once, descend past 350/300/250 km and destroy cutters 0..2
  ctx.player.form = 'ms';
  ctx.player.pos.set(0, -2300, 9.0).add(ctx.base);
  stepSec(0.2);
  ctx.player.form = 'cruise';
  for (let i = 0; i < 3; i++) {
    const c = dest.parts.cutters[i];
    ctx.player.pos.set(120, c.y, 13 + 120).add(ctx.base);
    stepSec(0.3);
    if (i === 0) {
      // Trigger shield_spin once with thick laser on front
      const sx = Math.sin(c.s);
      const sz = Math.cos(c.s);
      const pFront = new THREE.Vector3(c.localPos.x + sx * 120, c.y, c.localPos.z + sz * 120);
      const dFront = new THREE.Vector3(-sx, 0, -sz);
      game.beam(pFront, dFront, 300, 12, false);
    }
    // Destroy from behind
    const bx = -Math.sin(c.s);
    const bz = -Math.cos(c.s);
    const pBack = new THREE.Vector3(c.localPos.x + bx * 120, c.y, c.localPos.z + bz * 120);
    const dBack = new THREE.Vector3(-bx, 0, -bz);
    game.beam(pBack, dBack, 300, 14, false);
    stepSec(0.1);
  }
  assert(game.phaseN === 3, `expected phase 3, got ${game.phaseN}`);

  // Phase 3: let car fall briefly, destroy 4 bolts -> car_stop -> phase 4
  ctx.player.pos.set(100, -7000, 120).add(ctx.base);
  stepSec(1.0);
  for (const b of dest.parts.car.bolts) game.kill(b);
  stepSec(2.0);
  assert(game.phaseN === 4, `expected phase 4, got ${game.phaseN}`);

  // Phase 4: descend past 200/150 km and -9000 (glow_seen), destroy cutters 3..4
  for (let i = 3; i < 5; i++) {
    const c = dest.parts.cutters[i];
    ctx.player.pos.set(0, c.y, 150).add(ctx.base);
    stepSec(0.2);
    const bx = -Math.sin(c.s);
    const bz = -Math.cos(c.s);
    const pBack = new THREE.Vector3(c.localPos.x + bx * 120, c.y, c.localPos.z + bz * 120);
    const dBack = new THREE.Vector3(-bx, 0, -bz);
    game.beam(pBack, dBack, 300, 14, false);
    stepSec(0.1);
  }
  assert(game.phaseN === 5, `expected phase 5, got ${game.phaseN}`);

  // Phase 5: approach drill, destroy 4 clamps, wait for core_open, thick laser core_hit, wait for drill_burn + 10 s
  ctx.player.pos.set(0, -11600, 400).add(ctx.base);
  stepSec(0.2);
  for (let i = 0; i < 4; i++) game.kill(dest.parts.drill.clamps[i]);
  stepSec(3.5);
  assert(game._coreOpen, 'expected core_open in phase 5');
  const cp = game._updateCoreLocal().clone();
  game.beam(cp.clone().add(new THREE.Vector3(0, 0, 160)), new THREE.Vector3(0, 0, -1), 300, 20, false);
  stepSec(13.5);
  assert(game.phaseN === 6, `expected phase 6, got ${game.phaseN}`);

  // Phase 6: wait 8.2 s for finish & 'done'
  const res = stepSec(8.2);
  assert(res === 'done', `expected 'done' in phase 6, got ${res}`);
  assert(ctx._getEnded() === 'clear', `expected ctx.end('clear'), got ${ctx._getEnded()}`);

  const count = (k) => ctx._said.filter((x) => x.key === k).length;
  const phasesOf = (k) => ctx._said.filter((x) => x.key === k).map((x) => x.phase);

  assert(count('start') === 1 && phasesOf('start')[0] === 0, 'start');
  assert(count('mio_scan') === 1 && phasesOf('mio_scan')[0] === 0, 'mio_scan');
  assert(count('swarm') === 1 && phasesOf('swarm')[0] === 1, 'swarm');
  assert(count('rin_snipe') === 1 && phasesOf('rin_snipe')[0] === 1, 'rin_snipe');
  assert(count('station_clear') === 1 && phasesOf('station_clear')[0] === 1, 'station_clear');
  assert(count('go_down') === 1 && phasesOf('go_down')[0] === 2, 'go_down');
  assert(count('cutter_seen') === 1 && phasesOf('cutter_seen')[0] === 2, 'cutter_seen');
  assert(count('shield_turn') === 1 && phasesOf('shield_turn')[0] === 2, 'shield_turn');
  assert(count('shield_spin') === 1 && phasesOf('shield_spin')[0] === 2, 'shield_spin');
  assert(count('ribbon_stand') === 1 && phasesOf('ribbon_stand')[0] === 2, 'ribbon_stand');
  assert(count('cutter_down') === 5, `expected cutter_down x5, got ${count('cutter_down')}`);
  assert(count('alt_call') === 5, `expected alt_call x5, got ${count('alt_call')}`);
  assert(count('car_loose') === 1 && phasesOf('car_loose')[0] === 3, 'car_loose');
  assert(count('bolt_hit') === 1 && phasesOf('bolt_hit')[0] === 3, 'bolt_hit');
  assert((count('car_stop') + count('car_bumper')) === 1, 'expected car_stop OR car_bumper, not both');
  assert(count('glow_seen') === 1 && phasesOf('glow_seen')[0] === 4, 'glow_seen');
  assert(count('drill_seen') === 1 && phasesOf('drill_seen')[0] === 5, 'drill_seen');
  assert(count('clamp_off') === 2 && phasesOf('clamp_off').every((p) => p === 5), `expected clamp_off x2 in phase 5, got ${count('clamp_off')}`);
  assert(count('core_open') === 1 && phasesOf('core_open')[0] === 5, 'core_open');
  assert(count('core_hit') === 1 && phasesOf('core_hit')[0] === 5, 'core_hit');
  assert(count('drill_burn') === 1 && phasesOf('drill_burn')[0] === 5, 'drill_burn');
  assert(count('finish') === 1 && phasesOf('finish')[0] === 6, 'finish');
  assert(ctx._getMaxHitDmg() === 0, `expected 0 damage to player, got ${ctx._getMaxHitDmg()}`);

  game.dispose();
});

// (8) Rin's targets never include brake bolts, clamps or cutters
await runTest('8_rin_targets_filter', async () => {
  const dest = await build(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE);
  const game = dest.game(ctx);
  ctx._attachGame(game);
  game.start();

  const rf = game.rinFoes;
  assert(rf.length > 0, 'expected rinFoes to include swarm units');
  for (let i = 0; i < rf.length; i++) {
    const f = rf[i];
    assert(
      f.kind !== 'brake_bolt' && f.kind !== 'clamp' && f.kind !== 'cutter' && f.kind !== 'turret',
      `forbidden target in rinFoes: ${f.kind}`,
    );
  }
  game.dispose();
});

// (9) 600 frames of game.update allocate nothing per frame
await runTest('9_zero_per_frame_alloc', async () => {
  let counting = false;
  let allocs = 0;

  const TrackedTHREE = {
    ...THREE,
    Vector3: class extends THREE.Vector3 {
      constructor(...args) {
        if (counting) allocs++;
        super(...args);
      }
    },
    Matrix4: class extends THREE.Matrix4 {
      constructor(...args) {
        if (counting) allocs++;
        super(...args);
      }
    },
    Quaternion: class extends THREE.Quaternion {
      constructor(...args) {
        if (counting) allocs++;
        super(...args);
      }
    },
  };

  const dest = await build(TrackedTHREE, { pc: true });
  const ctx = makeFakeCtx(TrackedTHREE);
  const game = dest.game(ctx);
  ctx._attachGame(game);
  game.start();
  game.jump(2);

  // Warmup
  for (let i = 0; i < 30; i++) game.update(1 / 60);

  counting = true;
  for (let i = 0; i < 600; i++) {
    game.update(1 / 60);
  }
  counting = false;

  assert(allocs === 0, `expected 0 Vector3/Matrix4/Quaternion allocations over 600 frames, got ${allocs}`);
  game.dispose();
});

const allPassed = results.every((r) => r.ok);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
