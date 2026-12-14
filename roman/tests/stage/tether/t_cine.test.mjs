// Layer 5 unit tests: tether_cine.js (G35).
// Tests mio_scan busy timer, atmosphere altitude/glow tint, and phase-6 up_chase timing.

import * as THREE from 'three';
import { TetherCine } from '../../../js/stage/tether/tether_cine.js';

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

await runTest('1_mio_scan_busy_lifecycle', async () => {
  const cine = new TetherCine(THREE, {});
  cine.init();
  assert(!cine.busy, 'not busy initially');

  const dummy = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  cine.play('mio_scan', [dummy]);
  assert(cine.busy, 'busy right after mio_scan');

  for (let i = 0; i < 60 * 2; i++) cine.update(1 / 60);
  assert(cine.busy, 'still busy at 2 s');

  for (let i = 0; i < 60 * 2; i++) cine.update(1 / 60);
  assert(!cine.busy, 'idle after 4 s (> 3 s scan)');
  cine.dispose();
});

await runTest('2_up_chase_progress_and_endReady', async () => {
  const cine = new TetherCine(THREE, {});
  cine.init();
  assert(cine.upChase === -1, 'upChase is -1 before play');

  cine.play('up_chase');
  assert(cine.busy && cine.upChase === 0 && !cine.endReady, 'up_chase started');

  for (let i = 0; i < 60 * 3; i++) cine.update(1 / 60);
  assert(Math.abs(cine.upChase - 0.5) < 0.02, `expected upChase ~0.5 at 3 s, got ${cine.upChase}`);
  assert(cine.busy && !cine.endReady, 'not ready at 3 s');

  for (let i = 0; i < 60 * 5.2; i++) cine.update(1 / 60);
  assert(cine.upChase === 1, `expected upChase=1 at 8.2 s, got ${cine.upChase}`);
  assert(cine.endReady && !cine.busy, 'expected endReady=true and busy=false at 8.2 s');

  cine.reset(false);
  assert(cine.upChase === -1 && !cine.endReady && !cine.busy, 'reset clears up_chase');
  cine.dispose();
});

await runTest('3_atmosphere_altitude_and_glow_tint', async () => {
  const state = { alt: 0, color: 0, k: 0 };
  const cine = new TetherCine(THREE, {
    space: {
      altitude(km) { state.alt = km; },
      tint(col, k) { state.color = col; state.k = k; },
    },
  });
  cine.init();
  assert(state.alt === 400 && state.k === 0, 'init sets 400 km and 0 tint');

  cine.updateAtmosphere(-6000, 250);
  assert(state.alt === 250 && state.k === 0, 'above -9000 has 0 glow');

  cine.updateAtmosphere(-12000, 100);
  assert(state.alt === 100 && state.color === 0x9FD0FF && Math.abs(state.k - 0.25) < 1e-6, 'at -12000 glow is 0.25');
  cine.dispose();
});

const allPassed = results.every((r) => r.ok);
console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
