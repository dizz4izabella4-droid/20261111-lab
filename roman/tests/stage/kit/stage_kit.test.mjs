// Node ES module test suite for TASK G14 ground stage shared kit.
// Covers all 9 checks required by 67_gemini_order_G14_stage_kit.md Step 12.

import * as THREE from 'three';
import { Clipmap } from '../../../js/stage/stage_terrain.js';
import { makeFogUniforms, fogFactorCPU, fogColorCPU, applyStageFog } from '../../../js/stage/stage_fog.js';
import { StageHost } from '../../../js/stage/stage_host.js';
import { build as buildTestStage, testHeightFn } from '../../../js/stage/stage_test.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

function makeFakeDeps(overrides = {}) {
  const player = {
    pos: new THREE.Vector3(0, 140, 300),
    vel: new THREE.Vector3(0, 0, -60),
    quat: new THREE.Quaternion(),
    form: 'ms',
    boosting: false,
  };
  const wing = [
    { pos: new THREE.Vector3(-40, 140, 330), quat: new THREE.Quaternion() },
    { pos: new THREE.Vector3(40, 140, 330), quat: new THREE.Quaternion() },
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
  const S = { pPrev: player.pos.clone() };
  return {
    THREE,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(72, 16 / 9, 0.5, 14000),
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
    hitPlayer() {},
    mlog() {},
    devMode: () => false,
    pc: true,
    phone: false,
    S,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Test 1: Clipmap height at 200 random points equals testHeightFn within 0.5 m
// ---------------------------------------------------------------------------
function test1_clipmapHeight() {
  const clipmap = new Clipmap(THREE, testHeightFn, {
    size: 12000,
    res: 2048,
    levels: 6,
    cell: 2,
    pc: true,
  });
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let maxErr = 0;
  for (let i = 0; i < 200; i++) {
    const x = (rand() - 0.5) * 9000;
    const z = (rand() - 0.5) * 9000;
    const hMap = clipmap.heightAt(x, z);
    const hRef = testHeightFn(x, z);
    const err = Math.abs(hMap - hRef);
    if (err > maxErr) maxErr = err;
  }
  clipmap.dispose();
  report('1. Clipmap heightAt within 0.5m (200 pts)', maxErr <= 0.5, `maxErr=${maxErr.toFixed(4)}m`);
}

// ---------------------------------------------------------------------------
// Test 2: applyStageFog compiles into MeshStandardMaterial & CPU matches GLSL
// ---------------------------------------------------------------------------
function test2_stageFog() {
  const fogU = makeFogUniforms(THREE, {
    color: 0xC8DDEE,
    sunColor: 0xFDEFDA,
    sunDir: new THREE.Vector3(0.55, 0.48, -0.68).normalize(),
    density: 0.00018,
    heightFalloff: 0.0014,
    baseY: 10,
    inscatter: 0.55,
  });
  const mat = new THREE.MeshStandardMaterial({ color: 0x7a8088 });
  applyStageFog(mat, fogU);

  const mockShader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <worldpos_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main() {\n#include <fog_fragment>\n}',
  };
  mat.onBeforeCompile(mockShader);

  const compiledOk = mockShader.uniforms.uStageFogColor === fogU.fogColor
    && mockShader.uniforms.uStageFogDensity === fogU.density
    && mockShader.vertexShader.includes('vStageWP')
    && mockShader.fragmentShader.includes('uStageFogColor')
    && mockShader.fragmentShader.includes('uStageFogDensity');

  // Verify CPU helpers match the exact analytic GLSL formula at 5 distances
  const dists = [50, 400, 1500, 4000, 9000];
  const camY = 140;
  const pY = 40;
  const rho = fogU.density.value;
  const h = fogU.heightFalloff.value;
  const baseY = fogU.baseY.value;
  let maxFacErr = 0;
  for (let i = 0; i < dists.length; i++) {
    const d = dists[i];
    const dy = pY - camY;
    const opt = d * rho * (Math.exp(-h * (camY - baseY)) - Math.exp(-h * (pY - baseY))) / (h * dy);
    const expected = Math.max(0, Math.min(1, 1 - Math.exp(-Math.max(0, opt))));
    const actual = fogFactorCPU(d, camY, pY, fogU);
    maxFacErr = Math.max(maxFacErr, Math.abs(actual - expected));
  }

  const viewDir = new THREE.Vector3(0.4, 0.3, -0.86).normalize();
  const colOut = new THREE.Color();
  fogColorCPU(viewDir, fogU, colOut);
  const sunAmt = Math.pow(Math.max(0, viewDir.dot(fogU.sunDir.value)), 8) * fogU.inscatter.value;
  const expectedCol = fogU.fogColor.value.clone().lerp(fogU.sunColor.value, Math.min(1, sunAmt));
  const colErr = Math.max(
    Math.abs(colOut.r - expectedCol.r),
    Math.abs(colOut.g - expectedCol.g),
    Math.abs(colOut.b - expectedCol.b),
  );

  mat.dispose();
  report(
    '2. applyStageFog hook + CPU/GLSL match (5 dists)',
    compiledOk && maxFacErr < 1e-6 && colErr < 1e-6,
    `compiled=${compiledOk} facErr=${maxFacErr.toExponential(1)} colErr=${colErr.toExponential(1)}`,
  );
}

// ---------------------------------------------------------------------------
// Test 3: mover.move shifts every box and part.bb in place (zero array alloc)
// ---------------------------------------------------------------------------
function test3_moverInPlace() {
  const deps = makeFakeDeps();
  const host = new StageHost(deps, { id: 'mover_test', base: new THREE.Vector3(0, 0, 0) });
  const boxes = [
    [0, 0, 0, 100, 20, 60],
    [10, 20, -10, 40, 45, 10],
  ];
  const mv = host.ctx.mover('deck', boxes);
  const b0Ref = boxes[0];
  const b1Ref = boxes[1];
  const bbRef = mv.part.bb;
  const bbBefore = bbRef.slice();

  mv.move(25, -5, 12);

  const sameRefs = mv.boxes[0] === b0Ref && mv.boxes[1] === b1Ref && mv.part.bb === bbRef;
  const b0Ok = b0Ref[0] === 25 && b0Ref[1] === -5 && b0Ref[2] === 12
    && b0Ref[3] === 125 && b0Ref[4] === 15 && b0Ref[5] === 72;
  const b1Ok = b1Ref[0] === 35 && b1Ref[1] === 15 && b1Ref[2] === 2
    && b1Ref[3] === 65 && b1Ref[4] === 40 && b1Ref[5] === 22;
  const bbOk = bbRef[0] === bbBefore[0] + 25 && bbRef[1] === bbBefore[1] - 5 && bbRef[2] === bbBefore[2] + 12
    && bbRef[3] === bbBefore[3] + 25 && bbRef[4] === bbBefore[4] - 5 && bbRef[5] === bbBefore[5] + 12;

  host.dispose();
  report('3. mover.move shifts boxes & part.bb in place', sameRefs && b0Ok && b1Ok && bbOk, `sameRefs=${sameRefs}`);
}

// ---------------------------------------------------------------------------
// Test 4: carry moves grounded MS player and leaves cruise / boosting untouched
// ---------------------------------------------------------------------------
function test4_moverCarry() {
  const deps = makeFakeDeps();
  const host = new StageHost(deps, { id: 'carry_test', base: new THREE.Vector3(0, 0, 0) });
  const mv = host.ctx.mover('ship', [[0, 0, 0, 200, 40, 60]]);

  // Grounded MS player -> carried
  deps.player.pos.set(50, 48, 30);
  deps.S.pPrev.copy(deps.player.pos);
  deps.player.form = 'ms';
  deps.player.boosting = false;
  host.surface = 'ship';
  mv.move(10, 2, -4);
  const msMoved = deps.player.pos.x === 60 && deps.player.pos.y === 50 && deps.player.pos.z === 26
    && deps.S.pPrev.x === 60 && deps.S.pPrev.y === 50 && deps.S.pPrev.z === 26;

  // Cruise player -> untouched
  deps.player.form = 'cruise';
  mv.move(10, 2, -4);
  const cruiseUntouched = deps.player.pos.x === 60 && deps.player.pos.y === 50 && deps.player.pos.z === 26;

  // Boosting MS player -> untouched
  deps.player.form = 'ms';
  deps.player.boosting = true;
  mv.move(10, 2, -4);
  const boostUntouched = deps.player.pos.x === 60 && deps.player.pos.y === 50 && deps.player.pos.z === 26;

  host.dispose();
  report(
    '4. carry moves grounded MS, ignores cruise/boost',
    msMoved && cruiseUntouched && boostUntouched,
    `ms=${msMoved} cruise=${cruiseUntouched} boost=${boostUntouched}`,
  );
}

// ---------------------------------------------------------------------------
// Test 5: StageHost runs stagetest through Phase 0 -> Phase 1 -> 'done'
// ---------------------------------------------------------------------------
async function test5_stageHostLifecycle() {
  const base = new THREE.Vector3(0, 0, -240000);
  const built = await buildTestStage(THREE, { pc: true, stress: 0, renderer: null });
  const deps = makeFakeDeps();
  deps.player.pos.set(built.spawn[0], built.spawn[1], built.spawn[2]).add(base);
  deps.S.pPrev.copy(deps.player.pos);

  const host = new StageHost(deps, { id: 'stagetest', base, ...built });
  host.start();
  const p0 = host.game.phase === 0;

  // Move player within 350m of tower at (300, h+120, -400)
  const hTower = testHeightFn(300, -400);
  deps.player.pos.set(300, hTower + 120, -350).add(base);
  host.update(1 / 60);
  const p1 = host.game.phase === 1;

  // Destroy all gun pods
  for (let i = 0; i < host.foes.length; i++) {
    if (host.foes[i].kind === 'gunpod') host.kill(host.foes[i]);
  }
  const status = host.update(1 / 60);
  const doneOk = status === 'done' && host.done === true;

  host.dispose();
  report('5. StageHost stagetest Phase 0 -> Phase 1 -> done', p0 && p1 && doneOk, `p0=${p0} p1=${p1} status=${status}`);
}

// ---------------------------------------------------------------------------
// Test 6: say() queues each trigger once per run
// ---------------------------------------------------------------------------
function test6_sayOnce() {
  const deps = makeFakeDeps();
  const host = new StageHost(deps, {
    id: 'radio_test',
    base: new THREE.Vector3(0, 0, 0),
    lines: [{ trigger: 'start', s: 'MIO', ja: 'テスト', en: 'test' }],
  });
  const first = host.ctx.say('start');
  const second = host.ctx.say('start');
  const third = host.ctx.say('other_key');
  const ok = first === true && second === false && third === true && deps.radio.calls.length === 1;
  host.dispose();
  report('6. say() queues each trigger once per run', ok, `calls=${deps.radio.calls.length}`);
}

// ---------------------------------------------------------------------------
// Test 7: Step-down turns off all 5 steps in exact 60 §8.2 order on PC
// ---------------------------------------------------------------------------
function test7_stepDownOrder() {
  const expected = ['heat_haze_off', 'particles_half', 'shadow_1024', 'far_075', 'dpr_125'];
  const deps = makeFakeDeps({ pc: true, phone: false });
  const mockStage = {
    cam: { far: 14000 },
    heatHaze: true,
    shadowSize: 2048,
    far: 14000,
    setHeatHaze(v) { this.heatHaze = !!v; },
    setShadowSize(s) { this.shadowSize = s; },
    setFar(f) { this.far = f; },
  };
  const stepLog = [];
  const host = new StageHost(deps, {
    id: 'stepdown_test',
    base: new THREE.Vector3(0, 0, 0),
    stage: mockStage,
    game: {
      start() {},
      update() { return 'run'; },
      onStepDown(_i, name) { stepLog.push(name); },
      dispose() {},
    },
  });

  // Drive sustained 22ms frames (>18ms threshold) across 5 steps * (3s sustain + 5s cooldown)
  for (let i = 0; i < 240; i++) {
    host.recordFrame(22.0, 0.25);
  }

  const orderOk = host.stepsOff.length === expected.length
    && expected.every((name, idx) => host.stepsOff[idx] === name);
  const effectsOk = mockStage.heatHaze === false
    && mockStage.shadowSize === 1024
    && Math.abs(mockStage.far - 14000 * 0.75) < 1e-3
    && deps.renderer.getPixelRatio() === 1.25;

  host.dispose();
  report(
    '7. PC step-down order (5 steps per 60 §8.2)',
    orderOk && effectsOk,
    `steps=[${host.stepsOff.join(',')}]`,
  );
}

// [2026-12-19] Test 7b: ?nostep=1 keeps every quality step on (measurement) and counts slow frames
function test7b_noStep() {
  const hadLoc = 'location' in globalThis; const oldLoc = globalThis.location;
  globalThis.location = { search: '?perf=1&nostep=1' };
  const deps = makeFakeDeps({ pc: true, phone: false });
  const mockStage = { cam: { far: 14000 }, setHeatHaze() {}, setShadowSize() {}, setFar() {} };
  const host = new StageHost(deps, { id: 'nostep_test', base: new THREE.Vector3(0, 0, 0), stage: mockStage,
    game: { start() {}, update() { return 'run'; }, onStepDown() {}, dispose() {} } });
  for (let i = 0; i < 240; i++) host.recordFrame(22.0, 0.25);
  const ok = host.stepsOff.length === 0 && host._perfSlow === 240 && host._perfFrames === 240;
  host.dispose();
  if (hadLoc) globalThis.location = oldLoc; else delete globalThis.location;
  report('7b. ?nostep=1: no step-down, slow frames counted', ok, `steps=${host.stepsOff.length} slow=${host._perfSlow}/${host._perfFrames}`);
}

// ---------------------------------------------------------------------------
// Test 8: Stress levels 0, 2, 4 produce expected particle and foe counts
// ---------------------------------------------------------------------------
async function test8_stressLevels() {
  const b0 = await buildTestStage(THREE, { pc: false, stress: 0, renderer: null });
  const b2 = await buildTestStage(THREE, { pc: true, stress: 2, renderer: null });
  const b4 = await buildTestStage(THREE, { pc: true, stress: 4, renderer: null });

  const s0 = b0.stats();
  const s2 = b2.stats();
  const s4 = b4.stats();

  const particleOk = s0.particlesMax <= 1200
    && s2.particlesMax <= 6000
    && s4.particlesMax > 6000
    && s0.particlesMax < s2.particlesMax
    && s2.particlesMax < s4.particlesMax;

  const foeOk = s0.foesTotal < s2.foesTotal && s2.foesTotal < s4.foesTotal;

  b0.stage.dispose();
  b2.stage.dispose();
  b4.stage.dispose();

  report(
    '8. Stress levels 0 / 2 / 4 particle & foe budgets',
    particleOk && foeOk,
    `particles=[${s0.particlesMax},${s2.particlesMax},${s4.particlesMax}] foes=[${s0.foesTotal},${s2.foesTotal},${s4.foesTotal}]`,
  );
}

// ---------------------------------------------------------------------------
// Test 9: 600 frames of host.update(1/60) < 100ms & stable array references
// ---------------------------------------------------------------------------
async function test9_perfHotLoop() {
  const base = new THREE.Vector3(0, 0, -240000);
  const built = await buildTestStage(THREE, { pc: true, stress: 2, renderer: null });
  const deps = makeFakeDeps();
  deps.player.pos.set(built.spawn[0], built.spawn[1], built.spawn[2]).add(base);
  deps.S.pPrev.copy(deps.player.pos);

  const host = new StageHost(deps, { id: 'stagetest', base, ...built });
  host.start();

  // Warmup
  for (let i = 0; i < 10; i++) host.update(1 / 60);

  const foesRef = host.foes;
  const rinRef = host.rinFoes;
  let refStable = true;

  const t0 = performance.now();
  for (let i = 0; i < 600; i++) {
    host.update(1 / 60);
    if (host.foes !== foesRef || host.rinFoes !== rinRef) refStable = false;
  }
  const elapsedMs = performance.now() - t0;

  host.dispose();
  report(
    '9. 600 frames host.update(1/60) < 100ms & stable refs',
    elapsedMs < 100 && refStable,
    `elapsed=${elapsedMs.toFixed(2)}ms refStable=${refStable}`,
  );
}

async function main() {
  test1_clipmapHeight();
  test2_stageFog();
  test3_moverInPlace();
  test4_moverCarry();
  await test5_stageHostLifecycle();
  test6_sayOnce();
  test7_stepDownOrder();
  test7b_noStep();
  await test8_stressLevels();
  await test9_perfHotLoop();
  console.log(`ALL_PASSED=${allPassed}`);
}

main().catch((err) => {
  console.error(err);
  console.log('ALL_PASSED=false');
  process.exitCode = 1;
});
