// Run: node roman/tests/stage/landship/t_cine.test.mjs
// Layer 4 (cine) unit test: tests scan flash and breakup sequence with fake ship and fake ctx.

import * as THREE from 'three';
import { createCine } from '../../../js/stage/landship/landship_cine.js';
import { CONFIG } from '../../../js/stage/landship/landship_config.js';

let allPassed = true;

function test(name, fn) {
  try {
    fn();
    console.log(`PASS | ${name}`);
  } catch (e) {
    allPassed = false;
    console.log(`FAIL | ${name} — ${e.message}`);
  }
}

function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

function makeFakeShip() {
  let lastScan = 0;
  return {
    group: new THREE.Group(),
    bowGroup: new THREE.Group(),
    sternGroup: new THREE.Group(),
    towerGroup: new THREE.Group(),
    get lastScan() { return lastScan; },
    setScanFlash(v) { lastScan = v; },
    getBreakupWreckBoxes(sx, sy) {
      return [
        [sx - 360, sy - 110, -115, sx, sy + 10, 115],
        [sx - 325, sy, -48, sx - 195, sy + 165, 48],
        [sx, sy - 140, -110, sx + 355, sy - 24, 110],
      ];
    },
  };
}

function makeFakeCtx() {
  const said = [];
  const added = [];
  const removed = [];
  let explodes = 0;
  let shakes = 0;
  let hits = 0;
  return {
    pc: true,
    stageScene: new THREE.Scene(),
    said,
    added,
    removed,
    get explodes() { return explodes; },
    get shakes() { return shakes; },
    get hits() { return hits; },
    say(k) { said.push(k); },
    explode() { explodes++; },
    shake() { shakes++; },
    hitPlayer() { hits++; },
    addBoxes(b) { added.push(b); },
    removeBoxes(b) { removed.push(b); },
  };
}

test('scan flash starts at 1.0 and decays to 0 over scanDur', () => {
  const ship = makeFakeShip();
  const ctx = makeFakeCtx();
  const cine = createCine(THREE, ship, ctx, {});

  check(!cine.busy && !cine.scanActive, 'initially idle');
  cine.play('scan');
  check(cine.scanActive && ship.lastScan === 1.0, `scan start=${ship.lastScan}`);

  cine.updateScan(CONFIG.cine.scanDur * 0.5);
  check(ship.lastScan > 0.4 && ship.lastScan < 0.6, `mid scan=${ship.lastScan}`);

  cine.updateScan(CONFIG.cine.scanDur);
  check(!cine.scanActive && ship.lastScan === 0, `end scan=${ship.lastScan}`);
  cine.dispose();
});

test('breakup splits at 6s, finishes at 20s, swaps boxes, and never hits player', () => {
  const ship = makeFakeShip();
  const ctx = makeFakeCtx();
  const shipBoxes = [[-10, -10, -10, 10, 10, 10]];
  let splitNotified = false;
  const cine = createCine(THREE, ship, ctx, {
    shipBoxes,
    onSplit: () => { splitNotified = true; },
  });

  cine.play('breakup', -1000, 130);
  check(cine.busy && !cine.breakupDone, 'busy after play(breakup)');

  // Step to 5.5 s (before split)
  for (let i = 0; i < 55; i++) cine.updateBreakup(0.1);
  check(!splitNotified && !cine.breakup.splitDone, 'split happened too early');
  check(ctx.explodes > 0 && ctx.shakes > 0, 'chain explosions missing');

  // Step past 6.0 s split
  for (let i = 0; i < 10; i++) cine.updateBreakup(0.1);
  check(splitNotified && cine.breakup.splitDone, 'split did not happen at 6s');
  check(shipBoxes.length === 0 && ctx.removed.length === 1 && ctx.added.length === 1, 'box swap failed');

  // Step past 20.0 s finish
  for (let i = 0; i < 140; i++) cine.updateBreakup(0.1);
  check(cine.breakupDone && !cine.busy, 'breakup not done at 20s');
  check(ctx.said.includes('finish'), 'missing finish trigger');
  check(ctx.hits === 0, `hitPlayer called ${ctx.hits} times`);
  check(ship.bowGroup.position.y < -25 && ship.bowGroup.rotation.z < 0, 'bow sink/pitch missing');

  cine.reset();
  check(!cine.busy && !cine.breakupDone && ship.bowGroup.position.y === 0, 'reset failed');
  cine.dispose();
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
