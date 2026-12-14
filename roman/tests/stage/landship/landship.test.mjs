// Node ES module test suite for TASK G16 Landship stage (IRON TIDE).
// Covers all 9 required checks (1)-(9) from 69_gemini_order_G16_landship.md.

import * as THREE from 'three';
import { StageHost } from '../../../js/stage/stage_host.js';
import { DECK_Y_ABOVE, pathH, SHIP_X0, V0 } from '../../../js/stage/landship/desert_shape.js';
import { build as buildLandship } from '../../../js/stage/landship/landship_dest.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

function makeFakeDeps(overrides = {}) {
  const player = {
    pos: new THREE.Vector3(-8800, 450, 2500),
    vel: new THREE.Vector3(280, 0, 0),
    quat: new THREE.Quaternion(),
    form: 'cruise',
    boosting: false,
    grounded: false,
  };
  const wing = [
    {
      pos: new THREE.Vector3(-8840, 450, 2460),
      quat: new THREE.Quaternion(),
      acroCalls: 0,
      startAcro() { this.acroCalls++; },
    },
    {
      pos: new THREE.Vector3(-8840, 450, 2540),
      quat: new THREE.Quaternion(),
    },
  ];
  const world = {
    parts: [],
    updateCalls: 0,
    addPart(name, own) {
      const part = { name, own, bb: null, active: true };
      this.parts.push(part);
      return part;
    },
    update() {
      this.updateCalls++;
    },
  };
  const radio = {
    calls: [],
    showing: false,
    talking() { return this.showing; },
    say(ln) { this.calls.push(ln); },
  };
  const hits = [];
  const S = { pPrev: player.pos.clone() };
  return {
    THREE,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(65, 16 / 9, 1, 16000),
    renderer: {
      _pr: 1.5,
      getPixelRatio() { return this._pr; },
      setPixelRatio(v) { this._pr = v; },
    },
    player,
    wing,
    world,
    radio,
    explosions: { spawn() {} },
    shake: { add() {} },
    hitPlayer(dmg, pos, kind) { hits.push({ dmg, pos: pos ? [pos.x, pos.y, pos.z] : null, kind }); }, // 統合時修正：試験の記録係が clone すると試験9がゲーム側の割り当てと数えてしまう
    hits,
    mlog() {},
    devMode: () => false,
    pc: true,
    phone: false,
    S,
    ...overrides,
  };
}

async function createHarness(depOverrides = {}, pc = true) {
  const base = new THREE.Vector3(240000, 0, 0);
  const built = await buildLandship(THREE, { pc, phone: !pc, renderer: null });
  const deps = makeFakeDeps(depOverrides);
  deps.player.pos.copy(built.spawn).add(base);
  deps.S.pPrev.copy(deps.player.pos);
  const host = new StageHost(deps, { id: 'landship', base, ...built });
  host.start();
  return { base, built, deps, host, game: host.game };
}

// ---------------------------------------------------------------------------
// Test (1): Ship mover keeps every box axis-aligned and shifted by exactly
//           v * dt per frame over 1000 frames (no drift beyond 1 mm)
// ---------------------------------------------------------------------------
async function test1_moverPrecision() {
  const { built, host, game } = await createHarness();
  const dt = 1 / 60;
  const initX0 = game.shipX;
  const initY0 = game.shipY;
  const initBoxes = game.shipBoxes.map((b) => b.slice());

  let maxDrift = 0;
  let allAxisAligned = true;

  for (let f = 0; f < 1000; f++) {
    game.update(dt);
    const expectedDx = game.shipX - initX0;
    const expectedDy = game.shipY - initY0;
    for (let i = 0; i < game.shipBoxes.length; i++) {
      const b = game.shipBoxes[i];
      const b0 = initBoxes[i];
      if (!(b[0] < b[3] && b[1] < b[4] && b[2] < b[5])) allAxisAligned = false;
      const e0 = Math.abs((b[0] - b0[0]) - expectedDx);
      const e1 = Math.abs((b[3] - b0[3]) - expectedDx);
      const e2 = Math.abs((b[1] - b0[1]) - expectedDy);
      const e3 = Math.abs((b[4] - b0[4]) - expectedDy);
      const e4 = Math.abs(b[2] - b0[2]);
      const e5 = Math.abs(b[5] - b0[5]);
      const err = Math.max(e0, e1, e2, e3, e4, e5);
      if (err > maxDrift) maxDrift = err;
    }
  }

  const expectedTotalX = V0 * dt * 1000;
  const totalMoveErr = Math.abs((game.shipX - initX0) - expectedTotalX);
  const ok = allAxisAligned && maxDrift <= 0.001 && totalMoveErr <= 0.001;

  host.dispose();
  built.dispose();
  report(
    '1. Ship mover 1000 frames axis-aligned & drift <= 1mm',
    ok,
    `maxDrift=${(maxDrift * 1000).toFixed(4)}mm totalErr=${(totalMoveErr * 1000).toFixed(4)}mm`,
  );
}

// ---------------------------------------------------------------------------
// Test (2): Grounded MS player on deck stays at same deck-relative position
//           over 600 frames; cruise player is not carried
// ---------------------------------------------------------------------------
async function test2_deckCarry() {
  const { base, built, deps, host, game } = await createHarness();
  const dt = 1 / 60;

  // Grounded MS player standing on deck at ship-local (-40, 2, 20)
  const relX = -40;
  const relY = 2;
  const relZ = 20;
  deps.player.form = 'ms';
  deps.player.boosting = false;
  deps.player.pos.set(base.x + game.shipX + relX, base.y + game.shipY + relY, base.z + relZ);
  deps.S.pPrev.copy(deps.player.pos);

  let maxRelErr = 0;
  for (let f = 0; f < 600; f++) {
    // Host queries groundAt each frame to set _lastSurface = 'ship'
    host.groundAt(deps.player.pos.x - base.x, deps.player.pos.z - base.z, deps.player.pos.y - base.y);
    host.update(dt);
    const curRelX = (deps.player.pos.x - base.x) - game.shipX;
    const curRelY = (deps.player.pos.y - base.y) - game.shipY;
    const curRelZ = (deps.player.pos.z - base.z);
    const err = Math.max(Math.abs(curRelX - relX), Math.abs(curRelY - relY), Math.abs(curRelZ - relZ));
    if (err > maxRelErr) maxRelErr = err;
  }

  // Cruise player must NOT be carried
  deps.player.form = 'cruise';
  const cruiseStart = deps.player.pos.clone();
  for (let f = 0; f < 60; f++) {
    host.groundAt(deps.player.pos.x - base.x, deps.player.pos.z - base.z, deps.player.pos.y - base.y);
    host.update(dt);
  }
  const cruiseMoved = deps.player.pos.distanceTo(cruiseStart);

  const ok = maxRelErr < 0.01 && cruiseMoved < 1e-6;
  host.dispose();
  built.dispose();
  report(
    '2. Grounded MS carried 600 frames; cruise not carried',
    ok,
    `msRelErr=${maxRelErr.toFixed(5)}m cruiseMoved=${cruiseMoved.toFixed(6)}m`,
  );
}

// ---------------------------------------------------------------------------
// Test (3): groundAt returns deck top only when ly >= deck top - 4 and null below
// ---------------------------------------------------------------------------
async function test3_groundAtThreshold() {
  const { built, host, game } = await createHarness();
  const lx = game.shipX;
  const lz = 35; // clear of turrets and stacks
  const deckTop = game.shipY;

  const atDeck = game.groundAt(lx, lz, deckTop);
  const atMinus39 = game.groundAt(lx, lz, deckTop - 3.9);
  const atMinus41 = game.groundAt(lx, lz, deckTop - 4.1);
  const farBelow = game.groundAt(lx, lz, deckTop - 50);
  const outside = game.groundAt(lx + 500, lz, deckTop + 10);

  const ok = atDeck === deckTop
    && atMinus39 === deckTop
    && atMinus41 === null
    && farBelow === null
    && outside === null;

  host.dispose();
  built.dispose();
  report(
    '3. groundAt returns deck top >= deckTop-4 and null below',
    ok,
    `atDeck=${atDeck} minus3.9=${atMinus39} minus4.1=${atMinus41}`,
  );
}

// ---------------------------------------------------------------------------
// Test (4): Valves cannot be hit from > 15 deg elevation (recess blocks it),
//           and CAN be hit from deck level
// ---------------------------------------------------------------------------
async function test4_valveRecess() {
  const { built, host, game } = await createHarness();
  game.jump(3);

  const valve = game.valves[0]; // stack 0 at x = -180, recess faces -Z
  const face = valve.model.face; // -1
  const vPos = valve.localPos.clone();

  // Beam from 25 deg elevation aimed straight at valve centre -> MUST be blocked by recess roof
  const elev25 = 25 * Math.PI / 180;
  const dist = 80;
  const highOrigin = new THREE.Vector3(
    vPos.x,
    vPos.y + Math.sin(elev25) * dist,
    vPos.z + face * Math.cos(elev25) * dist,
  );
  const highDir = vPos.clone().sub(highOrigin).normalize();
  const hpBefore = valve.hp;
  const highKills = game.beam(highOrigin, highDir, 200, 0.2, true);
  const highBlocked = highKills === 0 && valve.hp === hpBefore && valve.alive;

  // Beam from deck level (0 deg elevation) aimed straight into recess -> MUST damage & destroy
  const deckOrigin = new THREE.Vector3(vPos.x, vPos.y, vPos.z + face * 45);
  const deckDir = vPos.clone().sub(deckOrigin).normalize();
  const deckKills = game.beam(deckOrigin, deckDir, 100, 0.2, false);
  const deckHit = deckKills >= 1 && !valve.alive;

  const ok = highBlocked && deckHit;
  host.dispose();
  built.dispose();
  report(
    '4. Valve blocked from >15 deg elevation, hit from deck level',
    ok,
    `highBlocked=${highBlocked} deckHit=${deckHit}`,
  );
}

// ---------------------------------------------------------------------------
// Test (5): Covers then hubs: hub in rinFoes ONLY after cover breaks;
//           turrets, covers, valves, and core are NEVER in rinFoes
// ---------------------------------------------------------------------------
async function test5_rinFoesRules() {
  const { built, host, game } = await createHarness();
  game.jump(2);

  const forbiddenKinds = new Set(['turret', 'cover', 'valve', 'core']);
  const checkForbidden = () => game.rinFoes.every((f) => !forbiddenKinds.has(f.kind));

  const hub0 = game.hubs[0];
  const cover0 = game.covers[0];
  const notBeforeBreak = !game.rinFoes.includes(hub0) && checkForbidden();

  // Break cover 0 -> hub 0 must immediately appear in rinFoes
  game.kill(cover0);
  const inAfterBreak = game.rinFoes.includes(hub0) && checkForbidden();

  // Verify phase 3 and phase 4 also never put valves or core into rinFoes
  game.jump(3);
  const okP3 = checkForbidden();
  game.jump(4);
  const okP4 = checkForbidden();

  const ok = notBeforeBreak && inAfterBreak && okP3 && okP4;
  host.dispose();
  built.dispose();
  report(
    '5. Hub joins rinFoes only after cover breaks; turrets/covers/valves/core excluded',
    ok,
    `before=${notBeforeBreak} after=${inAfterBreak} p3=${okP3} p4=${okP4}`,
  );
}

// ---------------------------------------------------------------------------
// Test (6): Speed after each hub is x0.8, after 4 is 25% of V0
// ---------------------------------------------------------------------------
async function test6_hubSpeedCurve() {
  const { built, host, game } = await createHarness();
  game.jump(2);
  game.update(1 / 60);
  const speeds = [game.v];

  for (let i = 0; i < 4; i++) {
    game.kill(game.covers[i]);
    game.kill(game.hubs[i]);
    game.update(1 / 60);
    speeds.push(game.v);
  }

  const expected = [V0, V0 * 0.8, V0 * 0.64, V0 * 0.512, V0 * 0.25];
  let maxErr = 0;
  for (let i = 0; i < expected.length; i++) {
    maxErr = Math.max(maxErr, Math.abs(speeds[i] - expected[i]));
  }

  const ok = maxErr < 1e-6;
  host.dispose();
  built.dispose();
  report(
    '6. Speed x0.8 per hub, 25% after 4 hubs',
    ok,
    `speeds=[${speeds.map((s) => s.toFixed(2)).join(',')}]`,
  );
}

// ---------------------------------------------------------------------------
// Test (7): Phase machine goes 0 -> 6 with scripted fake player,
//           trigger keys said in the right phases
// ---------------------------------------------------------------------------
async function test7_phaseMachineAndRadio() {
  const { base, built, deps, host, game } = await createHarness();
  const dt = 1 / 60;

  // Record every ctx.say call along with the phase when it fired
  const origSay = host.ctx.say;
  const log = [];
  host.ctx.say = (key) => {
    log.push({ key, phase: game.phase });
    return origSay(key);
  };
  // Note: start() already called 'start' in phase 0; capture that from host._said
  if (host._said.has('start')) log.push({ key: 'start', phase: 0 });

  // Phase 0 -> 1: fly within 2500 m (and < 1500 m for ship_seen)
  deps.player.pos.set(base.x + game.shipX - 1200, base.y + game.shipY + 180, base.z + 400);
  host.update(dt);
  const p1Ok = game.phase === 1;

  // Phase 1 -> 2: destroy 5 turrets
  for (let i = 0; i < 5; i++) game.kill(game.turrets[i]);
  host.update(dt);
  const p2Ok = game.phase === 2;

  // Phase 2 -> 3: break 4 covers and destroy 4 hubs (mix player & Rin)
  for (let i = 0; i < 4; i++) {
    game.kill(game.covers[i]);
    game.kill(game.hubs[i]);
  }
  host.update(dt);
  const p3Ok = game.phase === 3;

  // Land on deck in MS form for 'deck_landed'
  deps.player.form = 'ms';
  deps.player.boosting = false;
  deps.player.pos.set(base.x + game.shipX - 50, base.y + game.shipY + 4, base.z + 30);
  host.update(dt);

  // Phase 3 -> 4: destroy 3 valves and wait 4.2 s for ship speed to ease to 0
  for (let i = 0; i < 3; i++) game.kill(game.valves[i]);
  for (let f = 0; f < 260; f++) host.update(dt);
  const p4Ok = game.phase === 4 && game.v === 0;

  // Phase 4 -> 5: destroy bow core
  game.kill(game.core);
  host.update(dt);
  const p5Ok = game.phase === 5;

  // Phase 5 -> 6: run breakup for 20.5 s with talking() === false
  deps.radio.showing = false;
  for (let f = 0; f < 1260; f++) {
    if (game.phase === 6) break;
    host.update(dt);
  }
  const p6Ok = game.phase === 6 && host.done === true;

  const keys = log.map((e) => e.key);
  const required = [
    'start', 'mio_scan', 'ship_seen', 'turrets_awake', 'haru_decoy',
    'hub_exposed', 'player_hub', 'tracks_down', 'deck_order',
    'deck_landed', 'stack_down', 'ship_stops', 'core_open', 'breakup', 'finish',
  ];
  const allRequiredPresent = required.every((k) => keys.includes(k));
  const stackDownCount = keys.filter((k) => k === 'stack_down').length;
  const ok = p1Ok && p2Ok && p3Ok && p4Ok && p5Ok && p6Ok && allRequiredPresent && stackDownCount === 3;

  host.dispose();
  built.dispose();
  report(
    '7. Phase machine 0 -> 6 & radio triggers',
    ok,
    `phases=[${p1Ok},${p2Ok},${p3Ok},${p4Ok},${p5Ok},${p6Ok}] stackDown=${stackDownCount} keys=${keys.length}`,
  );
}

// ---------------------------------------------------------------------------
// Test (8): Breakup removes all ship boxes, adds static wreck boxes,
//           and never calls hitPlayer with damage
// ---------------------------------------------------------------------------
async function test8_breakupBoxesAndNoDamage() {
  const { built, deps, host, game } = await createHarness();
  let removedRef = null;
  let addedRef = null;
  const origRemove = host.ctx.removeBoxes;
  const origAdd = host.ctx.addBoxes;
  host.ctx.removeBoxes = (list) => { removedRef = list; return origRemove(list); };
  host.ctx.addBoxes = (list) => { addedRef = list; return origAdd(list); };

  const shipBoxesRef = game.shipBoxes;
  deps.hits.length = 0;
  game.jump(5);

  const dt = 1 / 60;
  for (let f = 0; f < 1260; f++) {
    game.update(dt);
    if (game.breakup.done) break;
  }

  const removedShip = removedRef === shipBoxesRef && shipBoxesRef.length === 0;
  const addedWrecks = Array.isArray(addedRef) && addedRef.length === 3;
  const zeroHits = deps.hits.length === 0;
  const ok = removedShip && addedWrecks && zeroHits && game.breakup.done;

  host.dispose();
  built.dispose();
  report(
    '8. Breakup swaps ship boxes -> wreck boxes & zero hitPlayer',
    ok,
    `removed=${removedShip} added=${addedWrecks} hits=${deps.hits.length}`,
  );
}

// ---------------------------------------------------------------------------
// Test (9): 600 frames of game.update during phase 1 allocate nothing per frame
// ---------------------------------------------------------------------------
async function test9_zeroPerFrameAlloc() {
  const { base, built, deps, host, game } = await createHarness();
  game.jump(1);
  deps.player.pos.set(base.x + game.shipX - 900, base.y + game.shipY + 160, base.z - 350);

  // Warmup
  for (let i = 0; i < 15; i++) game.update(1 / 60);

  const foesRef = game.foes;
  const rinRef = game.rinFoes;
  const shipBox0Ref = game.shipBoxes[0];

  // Track Vector3 allocations via prototype clone/constructor wrapper check
  let cloneCount = 0;
  const origClone = THREE.Vector3.prototype.clone;
  THREE.Vector3.prototype.clone = function () {
    cloneCount++;
    return origClone.call(this);
  };

  let stableRefs = true;
  const t0 = performance.now();
  try {
    for (let i = 0; i < 600; i++) {
      game.update(1 / 60);
      if (game.foes !== foesRef || game.rinFoes !== rinRef || game.shipBoxes[0] !== shipBox0Ref) {
        stableRefs = false;
      }
    }
  } finally {
    THREE.Vector3.prototype.clone = origClone;
  }
  const elapsedMs = performance.now() - t0;

  const ok = stableRefs && cloneCount === 0 && elapsedMs < 120;
  host.dispose();
  built.dispose();
  report(
    '9. 600 frames phase 1 zero per-frame allocations',
    ok,
    `stableRefs=${stableRefs} vecClones=${cloneCount} elapsed=${elapsedMs.toFixed(2)}ms`,
  );
}

async function main() {
  await test1_moverPrecision();
  await test2_deckCarry();
  await test3_groundAtThreshold();
  await test4_valveRecess();
  await test5_rinFoesRules();
  await test6_hubSpeedCurve();
  await test7_phaseMachineAndRadio();
  await test8_breakupBoxesAndNoDamage();
  await test9_zeroPerFrameAlloc();
  console.log(`ALL_PASSED=${allPassed}`);
}

main().catch((err) => {
  console.error(err);
  console.log('ALL_PASSED=false');
  process.exitCode = 1;
});
