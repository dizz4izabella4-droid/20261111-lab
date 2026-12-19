// Run: node roman/tests/stage/landship/t_world.test.mjs
// Layer 2 (world) unit test: shape, materials, and static world builder without actors or flow.

import * as THREE from 'three';
import { CONFIG } from '../../../js/stage/landship/landship_config.js';
import { buildWorld, getPerfPoints } from '../../../js/stage/landship/landship_world.js';
import { makeMaterials } from '../../../js/stage/landship/landship_world_materials.js';
import { duneH, groundH, pathH, rockTop, ROCKS, SHIP_X0, WRECKS } from '../../../js/stage/landship/landship_world_shape.js';

let allPassed = true;

async function test(name, fn) {
  try {
    await fn();
    console.log(`PASS | ${name}`);
  } catch (e) {
    allPassed = false;
    console.log(`FAIL | ${name} — ${e.message}`);
  }
}

function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

await test('world shape functions are consistent and deterministic', () => {
  check(groundH(SHIP_X0, 0) === pathH(SHIP_X0), 'corridor centre must equal pathH');
  const h = duneH(1234, -567);
  check(Number.isFinite(h) && h >= 0 && h <= 53, `duneH out of range: ${h}`);
  check(rockTop(ROCKS[0]) === groundH(ROCKS[0].x, ROCKS[0].z) + ROCKS[0].h, 'rockTop formula');
  check(WRECKS.length === CONFIG.wrecks.length, 'wrecks count');
});

await test('makeMaterials builds PC and phone material sets cleanly', () => {
  const pcMats = makeMaterials(THREE, {}, true, null);
  check(pcMats.sand && pcMats.steel && pcMats.paint && pcMats.brass, 'missing pc core mats');
  check(pcMats.glow && pcMats.glow.hub && pcMats.glow.lamp && pcMats.glow.bridge, 'missing glow mats');
  check(Array.isArray(pcMats.storm) && pcMats.storm.length === 3, 'storm layer count');
  pcMats.dispose();

  const phoneMats = makeMaterials(THREE, {}, false, null);
  check(phoneMats.treadTex.image.width === 128, `phone tread size=${phoneMats.treadTex.image.width}`);
  phoneMats.dispose();
});

await test('buildWorld builds static desert world, boxes, furrows, and perf points', async () => {
  const world = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
  check(world.stage && world.mats && world.group, 'missing stage/mats/group');
  check(Array.isArray(world.boxes) && world.boxes.length >= WRECKS.length + ROCKS.length, `boxes=${world.boxes.length}`);
  check(world.perfPoints.length === 6, `perfPoints=${world.perfPoints.length}`);
  check(getPerfPoints().length === 6, 'getPerfPoints count');

  // Advancing furrows moves geometry without throwing
  world.furrows.advance(SHIP_X0 + 100);
  world.dispose();
});

await test('buildWorld builds phone tier with blob shadow and no heat haze', async () => {
  const world = await buildWorld(THREE, { pc: false, phone: true, renderer: null });
  check(world.blobShadow !== null, 'expected blobShadow on phone');
  check(world.heatHaze === null, 'expected no heatHaze on phone');
  world.dispose();
});

await test('[2026-12-18] ふだんは風の筋 1/3・濃さ半分・霧 0.55 倍、砂嵐の盛りは今まで通り', async () => {
  const { TIER } = await import('../../../js/stage/landship/landship_config.js');
  const { SANDSTORM } = await import('../../../js/stage/canyon/canyon_blizzard.js');
  const world = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
  const st = world.stage, ws = world.windStreaks, ss = world.sandstorm, fogD = st.fogU.density;
  const cam = new THREE.PerspectiveCamera(70, 1, 1, 16000); cam.position.set(-8800, 60, 2500);
  const base = new THREE.Vector3();
  const near = (a, b, e) => Math.abs(a - b) <= e;
  check(near(fogD.value, TIER.pc.fogDensity * 0.55, 1e-9), `fog ${fogD.value}`);
  for (let i = 0; i < 30; i++) st.update(1 / 30, cam, base, 720);   // 1 秒：砂嵐の前
  const op0 = CONFIG.world.fx.windStreaks.opacity;
  check(ss.amount === 0 && near(ws.count, Math.round(ws.max / 3), 1) && near(ss.su.value, op0 * 0.5, 1e-6), `calm count=${ws.count}/${ws.max} op=${ss.su.value}`);
  let peak = false;
  for (let i = 0; i < 30 * 80 && !peak; i++) { st.update(1 / 30, cam, base, 720); if (ss.amount >= 0.999) peak = true; }
  st.update(1 / 30, cam, base, 720);
  check(peak && ws.count === ws.max && near(ss.su.value, Math.min(1, op0 * SANDSTORM.streakMul), 1e-3) && near(fogD.value, TIER.pc.fogDensity * SANDSTORM.fogMulPc, 1e-7), `storm count=${ws.count} op=${ss.su.value} fog=${fogD.value}`);
  world.dispose();
});

await test('[2026-12-19] 診断：?diagcam=1 で地面のカメラが毎回同じ所、?sanddbg=rough1 で粗さだけ 1', async () => {
  const { DIAG_CAM } = await import('../../../js/stage/landship/landship_world.js');
  const { groundH: gH } = await import('../../../js/stage/landship/landship_world_shape.js');
  globalThis.location = { search: '?dest=landship&diagcam=1&sanddbg=nonrm,norip,rough1', hostname: 'localhost' };
  try {
    const world = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
    const st = world.stage;
    const base = new THREE.Vector3(0, 0, -480000);
    const camA = new THREE.PerspectiveCamera(72, 2.23, 1, 16000); camA.position.set(123, 456, -480789); camA.rotation.set(0.3, 1.2, 0.1);
    st.update(1 / 30, camA, base, 560);
    const p1 = st.cam.position.clone(), q1 = st.cam.quaternion.clone();
    camA.position.set(-5000, 900, -477000); camA.rotation.set(-0.2, -2, 0.4);
    st.update(1 / 30, camA, base, 560);
    const same = st.cam.position.distanceTo(p1) < 1e-6 && Math.abs(st.cam.quaternion.dot(q1)) > 0.999999;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(st.cam.quaternion);
    const agl = st.cam.position.y - gH(st.cam.position.x, st.cam.position.z);
    check(same && Math.abs(st.cam.position.x - DIAG_CAM.x) < 1e-6 && Math.abs(st.cam.position.z - DIAG_CAM.z) < 1e-6 && Math.abs(agl - DIAG_CAM.agl) < 1e-6 && fwd.x > 0.99 && st.cam.fov === 72,
      `pos=${st.cam.position.toArray().map((v) => v.toFixed(1))} fwd=${fwd.toArray().map((v) => v.toFixed(2))}`);
    const tu = world.mats.sand.userData.terrainUniforms;
    check(tu.uRoughOne.value === 1 && tu.uNrmGain.value === 0 && tu.uRipGain.value === 0 && tu.uFlat.value === 0, 'rough1 + nonrm + norip, colour unchanged');
    world.dispose();
  } finally { delete globalThis.location; }
});

await test('[2026-12-19] 診断：t3（色・揺らぎ・くぼみを固定、凹凸と照りはそのまま）・noshadow・lod', async () => {
  globalThis.location = { search: '?dest=landship&diagcam=1&sanddbg=t3,noshadow,lod', hostname: 'localhost' };
  try {
    const world = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
    const tu = world.mats.sand.userData.terrainUniforms;
    check(tu.uColFlat.value === 1 && tu.uNoMacro.value === 1 && tu.uNoAO.value === 1 && tu.uNrmGain.value === 1 && tu.uRipGain.value === 1 && tu.uRoughOne.value === 0 && tu.uFlat.value === 0, 't3 only colour terms');
    check(world.clipmap.meshes.every((m) => !m.receiveShadow) && world.clipmap.uniforms.uClipTint.value === 1, 'noshadow + lod');
    world.dispose();
  } finally { delete globalThis.location; }
  const w2 = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
  const t2 = w2.mats.sand.userData.terrainUniforms;
  check(t2.uColFlat.value === 0 && t2.uNoMacro.value === 0 && t2.uNoAO.value === 0 && w2.clipmap.uniforms.uClipTint.value === 0 && w2.clipmap.meshes.every((m) => m.receiveShadow), 'defaults unchanged');
  w2.dispose();
});

await test('[2026-12-19] 直しの候補：fixw（色の重みの向き）・fixn（＋ライティングの向き）、既定は 0', async () => {
  for (const [q, w, n] of [['fixw', 1, 1], ['fixn', 1, 1], ['', 1, 1]]) {   // [2026-12-19] 直しが既定になった
    globalThis.location = { search: `?dest=landship&diagcam=1&sanddbg=${q}`, hostname: 'localhost' };
    try {
      const world = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
      check(world.mats.sand.userData.terrainUniforms.uWNFix.value === w && world.clipmap.uniforms.uNrmFix.value === n, `${q || 'default'}`);
      world.dispose();
    } finally { delete globalThis.location; }
  }
  // 数値の確かめ：段の伸ばし（c,1,c）をかけた向き（今まで）と逆転置（直し）
  const n = new THREE.Vector3(-0.05, 1, 0.02).normalize(), c = 64;
  const M = new THREE.Matrix3().set(c, 0, 0, 0, 1, 0, 0, 0, c);
  const old = n.clone().applyMatrix3(M).normalize();
  const objN = new THREE.Vector3(n.x * c, n.y, n.z * c).normalize();
  const fixed = objN.clone().applyMatrix3(M.clone().invert().transpose()).normalize();
  check(1 - old.y > 0.5 && fixed.distanceTo(n) < 1e-6, `old slope=${(1 - old.y).toFixed(3)} fixed=${fixed.toArray().map((v) => v.toFixed(3))}`);
});

await test('[2026-12-19] 診断：?diagcam=2（砂丘の斜面）・3（低空の逆光）も毎回同じ所', async () => {
  const { DIAG_CAMS } = await import('../../../js/stage/landship/landship_world.js');
  const { groundH: gH } = await import('../../../js/stage/landship/landship_world_shape.js');
  for (const k of [2, 3]) {
    globalThis.location = { search: `?dest=landship&diagcam=${k}`, hostname: 'localhost' };
    try {
      const world = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
      const cam = new THREE.PerspectiveCamera(72, 2.23, 1, 16000); cam.position.set(1, 2, 3);
      world.stage.update(1 / 30, cam, null, 560);
      const c = world.stage.cam, D = DIAG_CAMS[k];
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion);
      const yaw = Math.atan2(-fwd.x, -fwd.z) * 180 / Math.PI;
      check(Math.abs(c.position.x - D.x) < 1e-6 && Math.abs(c.position.z - D.z) < 1e-6 && Math.abs(c.position.y - gH(D.x, D.z) - D.agl) < 1e-6 && Math.abs(((yaw - D.yawDeg + 540) % 360) - 180) < 0.01, `cam${k} yaw=${yaw.toFixed(1)}`);
      world.dispose();
    } finally { delete globalThis.location; }
  }
  // 2 は本物の斜面を見る：視線の先 200〜900m に高低差 20m 以上
  const D2 = DIAG_CAMS[2]; const hs = []; for (let d = 200; d <= 900; d += 50) hs.push(gH(D2.x - d, D2.z));
  check(Math.max(...hs) - Math.min(...hs) > 20, `relief=${(Math.max(...hs) - Math.min(...hs)).toFixed(1)}`);
});

await test('[2026-12-19] 奥行きの案：d1（傾き 0.12）・d3（1〜2km の明暗）は fixn と重ねて使える、既定は不変', async () => {
  const { DESERT_D1_SLOPE0 } = await import('../../../js/stage/landship/landship_world.js');
  globalThis.location = { search: '?dest=landship&diagcam=2&sanddbg=fixn,d1,d3', hostname: 'localhost' };
  try {
    const world = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
    const tu = world.mats.sand.userData.terrainUniforms;
    check(tu.uSlope0.value === DESERT_D1_SLOPE0 && tu.uMacro2.value === 1 && tu.uWNFix.value === 1 && world.clipmap.uniforms.uNrmFix.value === 1, 'fixn+d1+d3');
    world.dispose();
  } finally { delete globalThis.location; }
  const w2 = await buildWorld(THREE, { pc: true, phone: false, renderer: null });
  const t2 = w2.mats.sand.userData.terrainUniforms;
  check(Math.abs(t2.uSlope0.value - CONFIG.world.materials.packedSlope0) < 1e-9 && t2.uMacro2.value === 0, `default slope0=${t2.uSlope0.value}`);
  w2.dispose();
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
