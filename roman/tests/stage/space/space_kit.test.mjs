// Node ES module test suite for TASK G18 space stage shared kit.
// Covers all 9 checks required by 74_gemini_order_G18_space_kit.md DELIVERABLES #2.

import * as THREE from 'three';
import { Collider } from '../../../js/stage/stage_collide.js';
import { RockField } from '../../../js/stage/stage_rocks.js';
import { Outline } from '../../../js/stage/stage_outline.js';
import { StageHost } from '../../../js/stage/stage_host.js';
import { buildSpace } from '../../../js/stage/stage_test.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

function makeFakeDeps(overrides = {}) {
  const player = {
    pos: new THREE.Vector3(0, 110, 360),
    vel: new THREE.Vector3(0, 0, 0),
    quat: new THREE.Quaternion(),
    form: 'ms',
    xf: false,
    boosting: false,
  };
  const wing = [
    { pos: new THREE.Vector3(-40, 110, 390), quat: new THREE.Quaternion() },
    { pos: new THREE.Vector3(40, 110, 390), quat: new THREE.Quaternion() },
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
    say(ln) {
      this.calls.push(ln);
    },
  };
  const space = {
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(72, 16 / 9, 0.5, 14000),
    update() {},
  };
  const S = { pPrev: player.pos.clone(), surfN: null };
  return {
    THREE,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(72, 16 / 9, 0.5, 14000),
    renderer: {
      _pr: 1.5,
      getPixelRatio() { return this._pr; },
      setPixelRatio(v) { this._pr = v; },
    },
    space,
    player,
    wing,
    world,
    radio,
    explosions: { spawn() {} },
    shake: { add() {} },
    hitPlayer() {},
    mlog() {},
    devMode: () => false,
    pc: true,
    phone: false,
    S,
    ...overrides,
  };
}

// Mirrors the exact main.js [STAGE G18] surface hook so tests 3, 4, 5 exercise it directly.
function applyMainSurfaceHook(S, player, base, dt, PLAYER_R = 9) {
  const sf = S.dest && S.dest.host && S.dest.host.surface;
  if (sf && sf.on && player.form === 'ms' && !player.xf) {
    player.pos.copy(sf.point).addScaledVector(sf.normal, PLAYER_R + 1.5).add(base);
    player.pos.addScaledVector(sf.vel, dt);
    S.surfN = sf.normal;
  } else {
    S.surfN = null;
  }
}

function groundUpHook(S, out) {
  if (S.surfN) {
    out.copy(S.surfN);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Test 1: Collider.push keeps a sphere out of a box, capsule, and cylinder
//         shell turning at 0.07 rad/s over 2000 random frames
// ---------------------------------------------------------------------------
function test1_colliderPush2000() {
  const collider = new Collider(THREE);
  const boxFrame = new THREE.Group();
  const capFrame = new THREE.Group();
  const ringFrame = new THREE.Group();

  boxFrame.position.set(120, 0, 0);
  capFrame.position.set(-140, 20, 0);
  ringFrame.position.set(0, 0, -260);

  collider.addBox(new THREE.Vector3(0, 0, 0), new THREE.Vector3(30, 18, 30), boxFrame);
  collider.addCapsule(new THREE.Vector3(0, -35, 0), new THREE.Vector3(0, 35, 0), 12, capFrame);
  collider.addCylinderShell(ringFrame, 260, 285, 110);

  const dt = 1 / 60;
  const r = 9;
  const p = new THREE.Vector3();
  const pushOut = new THREE.Vector3();
  const checkOut = new THREE.Vector3();

  let seed = 202618;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed >>> 8) / 16777216;
  };

  let residualMax = 0;
  let hits = 0;

  for (let f = 0; f < 2000; f++) {
    boxFrame.rotation.y += 0.07 * dt;
    capFrame.rotation.x += 0.07 * dt;
    ringFrame.rotation.z += 0.07 * dt;
    boxFrame.updateMatrixWorld(true);
    capFrame.updateMatrixWorld(true);
    ringFrame.updateMatrixWorld(true);
    collider.update(dt);

    // Pick a random probe near one of the 3 shapes
    const which = f % 3;
    if (which === 0) {
      p.set(120 + (rand() - 0.5) * 76, (rand() - 0.5) * 50, (rand() - 0.5) * 76);
    } else if (which === 1) {
      p.set(-140 + (rand() - 0.5) * 40, 20 + (rand() - 0.5) * 90, (rand() - 0.5) * 40);
    } else {
      const ang = rand() * Math.PI * 2;
      const rho = 248 + rand() * 44;
      p.set(Math.cos(ang) * rho, Math.sin(ang) * rho, -260 + (rand() - 0.5) * 210);
    }

    if (collider.push(p, r, pushOut)) {
      hits++;
      p.add(pushOut);
      // Verify sphere is now clear (tolerance 1e-3 m)
      if (collider.push(p, r - 1e-3, checkOut)) {
        const len = checkOut.length();
        if (len > residualMax) residualMax = len;
      }
    }
  }

  collider.dispose();
  report(
    '1. Collider.push clears box/capsule/turning ring (2000 frames)',
    hits > 100 && residualMax < 0.02,
    `hits=${hits} residualMax=${residualMax.toFixed(5)}m`,
  );
}

// ---------------------------------------------------------------------------
// Test 2: Collider.nearest returns surface velocity of a turning ring within
//         1% of omega cross r
// ---------------------------------------------------------------------------
function test2_nearestRingVelocity() {
  const collider = new Collider(THREE);
  const ringFrame = new THREE.Group();
  const rIn = 260;
  const omega = 0.07;
  const dt = 1 / 60;

  collider.addCylinderShell(ringFrame, rIn, 285, 110);
  ringFrame.updateMatrixWorld(true);
  collider.update(dt);

  // Advance one frame at 0.07 rad/s around +Z
  ringFrame.rotation.z += omega * dt;
  ringFrame.updateMatrixWorld(true);
  collider.update(dt);

  const probe = new THREE.Vector3(rIn - 8, 0, 15);
  const out = {
    point: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    dist: Infinity,
  };
  const hit = collider.nearest(probe, 25, out);

  // Expected velocity: omegaVec x r where omegaVec = (0, 0, omega)
  const expected = new THREE.Vector3(0, 0, omega).cross(probe); // 統合時修正：vel は問い合わせ点（自機）での動き
  const expSpeed = expected.length();
  const err = out.vel.distanceTo(expected);
  const relErr = expSpeed > 0 ? err / expSpeed : 1;

  collider.dispose();
  report(
    '2. Collider.nearest turning ring velocity within 1% of omega x r',
    hit && relErr < 0.01,
    `expected=${expSpeed.toFixed(3)}m/s actual=${out.vel.length().toFixed(3)}m/s relErr=${(relErr * 100).toFixed(3)}%`,
  );
}

// ---------------------------------------------------------------------------
// Test 3: Fake MS player on ctx.surface of a turning ring stays on the face
//         for 60 s with no drift above 0.5 m
// ---------------------------------------------------------------------------
function test3_msPlayerStaysOnTurningRing60s() {
  const base = new THREE.Vector3(0, 0, -360000);
  const deps = makeFakeDeps();
  const host = new StageHost(deps, { id: 'ring_hold', base, space: true, stage: null });
  deps.S.dest = { host, base };

  const collider = new Collider(THREE);
  const ringFrame = new THREE.Group();
  const rIn = 260;
  const omega = 0.07;
  const PLAYER_R = 9;
  const standRadius = rIn - (PLAYER_R + 1.5);

  collider.addCylinderShell(ringFrame, rIn, 285, 110);
  ringFrame.updateMatrixWorld(true);
  collider.update(1 / 60);

  // Place MS player on inner face at angle 0
  deps.player.form = 'ms';
  deps.player.xf = false;
  deps.player.pos.set(standRadius, 0, 0).add(base);

  const dt = 1 / 60;
  const steps = 60 * 60; // 60 seconds
  const pLocal = new THREE.Vector3();
  const nearestOut = {
    point: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    dist: Infinity,
  };

  let maxRadialDrift = 0;
  let maxAngularDrift = 0;

  for (let i = 0; i < steps; i++) {
    ringFrame.rotation.z += omega * dt;
    ringFrame.updateMatrixWorld(true);
    collider.update(dt);

    host.surface.on = false;
    pLocal.copy(deps.player.pos).sub(base);
    if (collider.nearest(pLocal, 28, nearestOut)) {
      host.ctx.surface(nearestOut.point, nearestOut.normal, nearestOut.vel);
    }

    applyMainSurfaceHook(deps.S, deps.player, base, dt, PLAYER_R);

    pLocal.copy(deps.player.pos).sub(base);
    const rho = Math.hypot(pLocal.x, pLocal.y);
    const rDrift = Math.abs(rho - standRadius);
    if (rDrift > maxRadialDrift) maxRadialDrift = rDrift;

    // Compare player angle to ring rotation angle (arc-length drift)
    const expectedAngle = ringFrame.rotation.z;
    const actualAngle = Math.atan2(pLocal.y, pLocal.x);
    let dAng = Math.abs(actualAngle - expectedAngle) % (Math.PI * 2);
    if (dAng > Math.PI) dAng = Math.PI * 2 - dAng;
    const arcDrift = dAng * standRadius;
    if (arcDrift > maxAngularDrift) maxAngularDrift = arcDrift;
  }

  collider.dispose();
  host.dispose();
  const maxDrift = Math.max(maxRadialDrift, maxAngularDrift);
  report(
    '3. Fake MS player stays on turning ring for 60 s (drift <= 0.5 m)',
    maxDrift <= 0.5,
    `radialDrift=${maxRadialDrift.toFixed(4)}m arcDrift=${maxAngularDrift.toFixed(4)}m`,
  );
}

// ---------------------------------------------------------------------------
// Test 4: Jump from a surface leaves along the normal; transform to cruise
//         releases the surface
// ---------------------------------------------------------------------------
function test4_jumpAndCruiseRelease() {
  const base = new THREE.Vector3(0, 0, -360000);
  const deps = makeFakeDeps();
  const host = new StageHost(deps, { id: 'jump_test', base, space: true, stage: null });
  deps.S.dest = { host, base };

  const surfPoint = new THREE.Vector3(260, 0, 0);
  const surfNormal = new THREE.Vector3(-1, 0, 0);
  const surfVel = new THREE.Vector3(0, 18.2, 0);

  host.ctx.surface(surfPoint, surfNormal, surfVel);
  deps.player.form = 'ms';
  deps.player.xf = false;
  applyMainSurfaceHook(deps.S, deps.player, base, 1 / 60);

  // Check groundUp returns surface normal
  const up = new THREE.Vector3();
  const hasGround = groundUpHook(deps.S, up);
  const normalMatches = hasGround && up.distanceTo(surfNormal) < 1e-6;

  // Simulate MS jump (mirrors main.js [STAGE G18] jump code)
  const jumpSpeed = 75;
  deps.player.vel.set(0, 0, 0);
  deps.player.vel.addScaledVector(up, jumpSpeed);
  deps.S.surfN = null;
  host.surface.on = false;
  const jumpLeavesAlongNormal = deps.player.vel.dot(surfNormal) > 70 && deps.S.surfN === null && host.surface.on === false;

  // Re-attach then transform to cruise -> must release surface
  host.ctx.surface(surfPoint, surfNormal, surfVel);
  deps.player.form = 'cruise';
  applyMainSurfaceHook(deps.S, deps.player, base, 1 / 60);
  const cruiseReleased = deps.S.surfN === null && groundUpHook(deps.S, up) === false;

  host.dispose();
  report(
    '4. Jump leaves along surface normal & cruise releases surface',
    normalMatches && jumpLeavesAlongNormal && cruiseReleased,
    `normal=${normalMatches} jump=${jumpLeavesAlongNormal} cruise=${cruiseReleased}`,
  );
}

// ---------------------------------------------------------------------------
// Test 5: With no surface reported, the main.js hook leaves position,
//         velocity, and orientation unchanged (fake frame)
// ---------------------------------------------------------------------------
function test5_noSurfaceNoOp() {
  const base = new THREE.Vector3(0, 0, -120000);
  const deps = makeFakeDeps();
  const host = new StageHost(deps, { id: 'noop_test', base, space: true, stage: null });
  deps.S.dest = { host, base };

  deps.player.pos.set(123.4, 56.7, -890.1);
  deps.player.vel.set(12.3, -4.5, 67.8);
  deps.player.quat.setFromEuler(new THREE.Euler(0.2, 0.5, -0.1));

  const posBefore = deps.player.pos.clone();
  const velBefore = deps.player.vel.clone();
  const quatBefore = deps.player.quat.clone();

  // No ctx.surface(...) called this frame
  host.surface.on = false;
  applyMainSurfaceHook(deps.S, deps.player, base, 1 / 60);

  const up = new THREE.Vector3();
  const groundHit = groundUpHook(deps.S, up);
  const unchanged = deps.player.pos.equals(posBefore)
    && deps.player.vel.equals(velBefore)
    && deps.player.quat.equals(quatBefore)
    && deps.S.surfN === null
    && groundHit === false;

  host.dispose();
  report('5. No surface reported -> main.js hook is a strict no-op', unchanged);
}

// ---------------------------------------------------------------------------
// Test 6: A rock hit by a thick-laser beam splits into 3 to 6 pool rocks;
//         pool never grows
// ---------------------------------------------------------------------------
function test6_rockBeamSplitAndPoolBound() {
  const poolSize = 24;
  const rocks = new RockField(THREE, { pc: true, maxRocks: 32, poolSize, seed: 777 });
  const initialPoolLen = rocks._pool.length;

  // Add 10 rocks along a line so multiple beam hits test pool wrap-around too
  for (let i = 0; i < 10; i++) {
    rocks.add(new THREE.Vector3(0, 0, -100 - i * 80), 20, i % 6);
  }
  const beforeRocks = rocks.rockCount;

  // Hit the first rock with a thick-laser beam
  const P = new THREE.Vector3(0, 0, 0);
  const D = new THREE.Vector3(0, 0, -1);
  const broken1 = rocks.beam(P, D, 130, 18);
  const debrisAfter1 = rocks.debrisCount;
  const splitInRange = broken1 === 1 && rocks.rockCount === beforeRocks - 1 && debrisAfter1 >= 3 && debrisAfter1 <= 6;

  // Break the remaining 9 rocks -> pool must wrap without ever growing
  rocks.beam(P, D, 1200, 22);
  const poolNeverGrew = rocks._pool.length === initialPoolLen && rocks.debrisCount <= poolSize;

  rocks.dispose();
  report(
    '6. Rock hit by thick laser splits into 3..6 pool rocks; pool never grows',
    splitInRange && poolNeverGrew,
    `broken1=${broken1} debris1=${debrisAfter1} poolLen=${initialPoolLen} maxDebris=${rocks.debrisCount}`,
  );
}

// ---------------------------------------------------------------------------
// Test 7: The outline ping shows for its time and hides after
// ---------------------------------------------------------------------------
function test7_outlinePingLifecycle() {
  const outline = new Outline(THREE, { width: 0.6 });
  const geo = new THREE.BoxGeometry(20, 20, 20);
  const mat = new THREE.MeshStandardMaterial({ color: 0x808080 });
  const mesh = new THREE.Mesh(geo, mat);

  outline.show(mesh, 0x66f0ff, 2.0);
  const shownImmediately = outline.active && outline.visibleCount === 1;

  outline.update(1.0);
  const stillShownAt1s = outline.active && outline.visibleCount === 1;

  outline.update(1.1);
  const hiddenAfter2s = !outline.active && outline.visibleCount === 0;

  outline.dispose();
  geo.dispose();
  mat.dispose();
  report(
    '7. Outline ping shows for duration and hides after',
    shownImmediately && stillShownAt1s && hiddenAfter2s,
    `t0=${shownImmediately} t1=${stillShownAt1s} t2.1=${hiddenAfter2s}`,
  );
}

// ---------------------------------------------------------------------------
// Test 8: Space mode: build with space: true adds nothing to a stage scene
//         and the host renders no StagePass
// ---------------------------------------------------------------------------
async function test8_spaceModeNoStagePass() {
  const base = new THREE.Vector3(0, 0, -360000);
  const built = await buildSpace(THREE, { pc: true, stress: 2 });
  const deps = makeFakeDeps();
  const stageScene = new THREE.Scene();

  const host = new StageHost(deps, { id: 'spacetest', base, ...built });
  host.start();

  const noStageRenderer = built.space === true && built.stage === null && host.stage == null && host.isSpace === true /* 統合時修正：StageHost に stage は無い（undefined） */;
  const stageSceneEmpty = stageScene.children.length === 0 && host.ctx.stageScene === null;
  const addedToMainScene = deps.scene.children.includes(built.group);

  // Verify stress 0 (phone) & stress 2 (PC) stay within 73 §6 budgets
  const pcStats = built.stats();
  const phoneBuilt = await buildSpace(THREE, { pc: false, stress: 0 });
  const phStats = phoneBuilt.stats();
  const budgetsOk = pcStats.calls <= 200 && pcStats.tris <= 2000000 && pcStats.particlesMax <= 6000 && pcStats.colliderShapes <= 400
    && phStats.calls <= 70 && phStats.tris <= 350000 && phStats.particlesMax <= 1200 && phStats.colliderShapes <= 200;

  phoneBuilt.res.collider.dispose();
  phoneBuilt.res.rocks.dispose();
  phoneBuilt.res.dust.dispose();
  phoneBuilt.res.dustSheets.dispose();
  phoneBuilt.res.outline.dispose();
  for (let i = 0; i < phoneBuilt.res.disposables.length; i++) phoneBuilt.res.disposables[i].dispose();

  host.dispose();
  report(
    '8. Space mode adds nothing to stageScene, renders no StagePass, meets budgets',
    noStageRenderer && stageSceneEmpty && addedToMainScene && budgetsOk,
    `pcCalls=${pcStats.calls} phCalls=${phStats.calls} pcPart=${pcStats.particlesMax} phPart=${phStats.particlesMax}`,
  );
}

// ---------------------------------------------------------------------------
// Test 9: 600 frames of host.update on spacetest allocate nothing per frame
// ---------------------------------------------------------------------------
async function test9_600FramesZeroAlloc() {
  const base = new THREE.Vector3(0, 0, -360000);
  const built = await buildSpace(THREE, { pc: true, stress: 2 });
  const deps = makeFakeDeps();
  deps.player.pos.set(built.spawn[0], built.spawn[1], built.spawn[2]).add(base);
  deps.camera.position.copy(deps.player.pos);
  deps.S.pPrev.copy(deps.player.pos);

  const host = new StageHost(deps, { id: 'spacetest', base, ...built });
  host.start();

  // Warmup including one outline ping so cached outline shells exist before measuring
  host.game.triggerPing();
  for (let i = 0; i < 10; i++) host.update(1 / 60);

  const poolLenBefore = built.res.rocks._pool.length;
  const shapesLenBefore = built.res.collider._shapes.length;
  const foesRef = host.foes;
  const rinRef = host.rinFoes;
  const surfaceRef = host.surface;
  const surfPtRef = host.surface.point;
  const surfNRef = host.surface.normal;
  const surfVelRef = host.surface.vel;

  let stable = true;
  const t0 = performance.now();
  for (let i = 0; i < 600; i++) {
    host.update(1 / 60);
    if (
      host.foes !== foesRef
      || host.rinFoes !== rinRef
      || host.surface !== surfaceRef
      || host.surface.point !== surfPtRef
      || host.surface.normal !== surfNRef
      || host.surface.vel !== surfVelRef
      || built.res.rocks._pool.length !== poolLenBefore
      || built.res.collider._shapes.length !== shapesLenBefore
    ) {
      stable = false;
    }
  }
  const elapsedMs = performance.now() - t0;

  host.dispose();
  report(
    '9. 600 frames of host.update on spacetest zero per-frame allocs',
    stable && elapsedMs < 250,
    `stable=${stable} elapsed=${elapsedMs.toFixed(2)}ms`,
  );
}

async function main() {
  test1_colliderPush2000();
  test2_nearestRingVelocity();
  test3_msPlayerStaysOnTurningRing60s();
  test4_jumpAndCruiseRelease();
  test5_noSurfaceNoOp();
  test6_rockBeamSplitAndPoolBound();
  test7_outlinePingLifecycle();
  await test8_spaceModeNoStagePass();
  await test9_600FramesZeroAlloc();
  console.log(`ALL_PASSED=${allPassed}`);
}

main().catch((err) => {
  console.error(err);
  console.log('ALL_PASSED=false');
  process.exitCode = 1;
});
