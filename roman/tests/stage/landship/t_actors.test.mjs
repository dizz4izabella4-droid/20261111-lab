// Run: node roman/tests/stage/landship/t_actors.test.mjs
// Layer 3 (actors) unit test: runs without flow or StageHost.

import * as THREE from 'three';
import { LandshipActors } from '../../../js/stage/landship/landship_actors.js';
import { buildShip, DRIVES, PARTS } from '../../../js/stage/landship/landship_actors_ship.js';
import { CONFIG } from '../../../js/stage/landship/landship_config.js';
import { makeMaterials } from '../../../js/stage/landship/landship_world_materials.js';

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

function makeActors() {
  const mats = makeMaterials(THREE, {}, true, null);
  const ship = buildShip(THREE, mats, { pc: true });
  const scene = new THREE.Scene();
  scene.add(ship.group);
  const actors = new LandshipActors(THREE, {
    ship,
    base: new THREE.Vector3(240000, 0, 0),
    stageScene: scene,
    pc: true,
  });
  return { mats, ship, actors };
}

test('buildShip exposes expected parts and counts', () => {
  const { mats, ship, actors } = makeActors();
  check(PARTS.length > 30, `parts=${PARTS.length}`);
  check(DRIVES.length === 4, `drives=${DRIVES.length}`);
  check(ship.tracks.length === 6, `tracks=${ship.tracks.length}`);
  check(ship.turrets.length === 8, `turrets=${ship.turrets.length}`);
  check(ship.covers.length === 4 && ship.hubs.length === 4, 'covers/hubs');
  check(ship.stacks.length === 3 && ship.valves.length === 3, 'stacks/valves');
  actors.dispose();
  ship.dispose();
  mats.dispose();
});

test('stepShip translates shipBoxes in place and updates groundAt', () => {
  const { mats, ship, actors } = makeActors();
  const x0 = actors.shipX;
  const b0 = actors.shipBoxes[0].slice();
  actors.stepShip(1.0);
  check(Math.abs((actors.shipX - x0) - CONFIG.ship.v0) < 1e-6, 'shipX advance');
  check(Math.abs((actors.shipBoxes[0][0] - b0[0]) - CONFIG.ship.v0) < 1e-6, 'box shifted');

  const deck = actors.groundAt(actors.shipX, 35, actors.shipY);
  const below = actors.groundAt(actors.shipX, 35, actors.shipY - 5);
  check(deck === actors.shipY && below === null, `groundAt deck=${deck} below=${below}`);
  actors.dispose();
  ship.dispose();
  mats.dispose();
});

test('cover break exposes hub into rinFoes; hub loss reduces speed', () => {
  const { mats, ship, actors } = makeActors();
  const forbidden = new Set(['turret', 'cover', 'valve', 'core']);
  check(actors.rinFoes.every((f) => !forbidden.has(f.kind)), 'forbidden in rinFoes initially');
  check(!actors.rinFoes.includes(actors.hubs[0]), 'hub0 must not be in rinFoes before cover breaks');

  actors.kill(actors.covers[0]);
  check(actors.hubs[0].exposed === true, 'hub0 not exposed');
  check(actors.rinFoes.includes(actors.hubs[0]), 'hub0 missing from rinFoes after cover break');
  check(actors.events.includes('hub_exposed') && actors.events.includes('cover_broken'), 'missing cover/hub events');

  actors.kill(actors.hubs[0], true);
  actors.stepShip(1 / 60);
  check(Math.abs(actors.v - CONFIG.ship.v0 * 0.8) < 1e-6, `v after 1 hub=${actors.v}`);
  check(actors.events.includes('hub_destroyed_rin'), 'missing hub_destroyed_rin event');
  actors.dispose();
  ship.dispose();
  mats.dispose();
});

test('valve recess blocks steep beam and allows deck-level beam', () => {
  const { mats, ship, actors } = makeActors();
  const v = actors.valves[0];
  const face = v.model.face;
  const vp = v.localPos.clone();
  const elev = 25 * Math.PI / 180;
  const highOrigin = new THREE.Vector3(vp.x, vp.y + Math.sin(elev) * 80, vp.z + face * Math.cos(elev) * 80);
  const highDir = vp.clone().sub(highOrigin).normalize();
  check(actors.beam(highOrigin, highDir, 200, 0.2, true, 1 / 60) === 0 && v.alive, 'steep beam was not blocked');

  const deckOrigin = new THREE.Vector3(vp.x, vp.y, vp.z + face * 45);
  const deckDir = vp.clone().sub(deckOrigin).normalize();
  check(actors.beam(deckOrigin, deckDir, 100, 0.2, false, 1 / 60) >= 1 && !v.alive, 'deck beam missed valve');
  check(actors.valvesDown === 1 && actors.events.includes('valve_destroyed'), 'valve state/event');
  actors.dispose();
  ship.dispose();
  mats.dispose();
});

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
