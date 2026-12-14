// Layer 4 (cine) unit test for "canyon" (WHITE VEIN).
// Tests staged moments, Hakuro emissive tinting, busy timer, and FX scaling standalone.
// Run: node roman/tests/stage/canyon/t_cine.test.mjs

import * as THREE from 'three';
import { CONFIG, TIER } from '../../../js/stage/canyon/canyon_config.js';
import { CanyonCine } from '../../../js/stage/canyon/canyon_cine.js';

let allPassed = true;

function report(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) allPassed = false;
  console.log(`${status} | ${name}${detail ? ` — ${detail}` : ''}`);
}

function makeFakeCine(pc = true) {
  const mat1 = new THREE.MeshStandardMaterial({ emissive: 0x00ff88 });
  const mat2 = new THREE.MeshStandardMaterial({ emissive: 0xffaa00 });
  const hakuroGroup = new THREE.Group();
  hakuroGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat1));
  hakuroGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat2));

  const bursts = [];
  const shakes = [];
  const explodes = [];
  const scales = { sparkles: 1, curtains: 1 };

  const fx = {
    streaks: { alive: 10, max: 600, update() {}, dispose() {} },
    curtains: { alive: 20, max: 960, setScale(s) { scales.curtains = s; }, update() {}, dispose() {} },
    burst: { alive: 5, max: 800, emit(pos, kind, count, scale) { bursts.push({ pos, kind, count, scale }); }, update() {}, dispose() {} },
    sparkles: { alive: 3, max: 300, setScale(s) { scales.sparkles = s; }, update() {}, dispose() {} },
    blob: { update() {}, dispose() {} },
  };
  const ctx = {
    shake(k) { shakes.push(k); },
    explode(pos, r) { explodes.push({ pos, r }); },
  };

  const cine = new CanyonCine({ THREE, fx, hakuro: { group: hakuroGroup }, ctx, pc });
  return { cine, mat1, mat2, bursts, shakes, explodes, scales };
}

// 1. Hakuro emissive tint & restore
{
  const f = makeFakeCine(true);
  f.cine.play('port_occupy');
  const tinted = f.mat1.emissive.getHex() === CONFIG.palette.hakuroRedTint
    && f.mat2.emissive.getHex() === CONFIG.palette.hakuroRedTint;
  f.cine.play('port_clear');
  const restored = f.mat1.emissive.getHex() === 0x00ff88 && f.mat2.emissive.getHex() === 0xffaa00;
  f.cine.dispose();
  report('port_occupy tints Hakuro emissives red and port_clear restores them', tinted && restored);
}

// 2. Named moments emit expected bursts, shakes, and explosions (PC vs Phone)
{
  const fPc = makeFakeCine(true);
  const fPh = makeFakeCine(false);
  const p = new THREE.Vector3(10, 20, 30);
  fPc.cine.play('arch_break', p);
  fPc.cine.play('foe_kill', p);
  fPh.cine.play('arch_break', p);
  const ok = fPc.bursts[0].count === TIER.pc.archBurstCount
    && fPh.bursts[0].count === TIER.phone.archBurstCount
    && fPc.shakes.length === 1
    && fPc.explodes.length === 1;
  fPc.cine.dispose();
  fPh.cine.dispose();
  report('play(name, pos) routes bursts/shakes/explodes with tier counts', ok);
}

// 3. gate_open sets busy for 2.0s and onStepDown(1) halves particle scales
{
  const f = makeFakeCine(true);
  f.cine.play('gate_open');
  const busyStart = f.cine.busy;
  f.cine.update(1.0, new THREE.Vector3(), new THREE.Vector3(), null, new THREE.Vector3(), () => 40);
  const busyMid = f.cine.busy;
  f.cine.update(1.1, new THREE.Vector3(), new THREE.Vector3(), null, new THREE.Vector3(), () => 40);
  const busyEnd = f.cine.busy;

  f.cine.onStepDown(1);
  const scaled = f.scales.sparkles === 0.5 && f.scales.curtains === 0.5;
  const countsOk = f.cine.particleCount() === 38 && f.cine.maxParticles() === 2660;
  f.cine.dispose();
  report('gate_open busy lifecycle, onStepDown(1), and particle counters', busyStart && busyMid && !busyEnd && scaled && countsOk);
}

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
