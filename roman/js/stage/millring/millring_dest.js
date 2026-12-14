// millring_dest.js — Destination module for the mining ring space stage (`millring`, G19).
// Follows 60_stage_common.md §4, 73_space_stage_common.md §2, and 75_stage_millring_design.md §1, §10.

import { buildPlant, R_IN, CORE_Z } from './millring_plant.js';
import { buildBelt, SPAWN_POS } from './millring_belt.js';
import { MillringGame } from './millring_game.js';

// Forward is (-sin(yaw), 0, -cos(yaw)) in main.js:603.
// From spawn (2600, 300, 7600) facing origin (0, 0, 0) along (-2600, 0, -7600):
// yaw = atan2(2600, 7600) ≈ +0.3296 rad.
export const SPAWN_YAW = Math.atan2(SPAWN_POS[0], SPAWN_POS[2]);

// 6 measurement points matching 75_stage_millring_design.md §10 (art M1–M6)
export const PERF_POINTS = Object.freeze([
  // 1. Establishing shot from spawn looking at the ring (M1)
  { pos: [2600, 300, 7600], look: [0, 0, 0] },
  // 2. Inside the belt looking at a big rock with the ring behind (M2)
  { pos: [1500, 100, 4200], look: [0, 0, 0] },
  // 3. At the spoke gap, 200 m from a passing spoke (M3)
  { pos: [650, 650, 260], look: [0, 0, 0] },
  // 4. Standing on pad 1 looking along the floor curving up into the sky (M4)
  { pos: [R_IN - 22, -50, 0], look: [R_IN - 220, 620, 0] },
  // 5. Inside the rail at z = 1200 looking toward the core (M5)
  { pos: [0, 0, 1200], look: [0, 0, CORE_Z] },
  // 6. Outside a side gap during the chain explosions (M6)
  { pos: [240, 60, 1080], look: [0, 0, 1000] },
]);

/**
 * Build the `millring` destination module.
 */
export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const seed = opts.seed ?? 4401;

  const group = new THREE.Group();
  group.name = 'millring_dest_group';

  const plant = buildPlant(THREE, pc);
  const belt = buildBelt(THREE, pc, seed);
  group.add(plant.ringFrame, belt.group);

  // Subtle rim / key light matching space lighting when viewed standalone
  const sunLight = new THREE.DirectionalLight(0xFFF3E0, 2.4);
  sunLight.position.set(5500, 4200, -7200);
  const fillLight = new THREE.HemisphereLight(0x6688aa, 0x221d1a, 0.45);
  group.add(sunLight, fillLight);

  let activeGame = null;

  return {
    group,
    boxes: [],
    spawn: [SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]],
    yaw: SPAWN_YAW,
    ground: () => null,
    gravity: 0,
    space: true,
    radius: 9000,
    exit: null,
    wingFollow: true,
    keep: true,
    stage: null,
    plant,
    belt,
    perfPoints: PERF_POINTS,
    game(ctx) {
      activeGame = new MillringGame(ctx, plant, belt);
      return activeGame;
    },
    stats() {
      let plantTris = 0;
      for (let i = 0; i < plant.meshes.length; i++) {
        const m = plant.meshes[i];
        const geo = m.geometry;
        const idx = geo.index;
        const per = idx ? idx.count / 3 : geo.attributes.position.count / 3;
        const inst = m.isInstancedMesh ? m.count : 1;
        plantTris += per * inst;
      }
      let rockCalls = 0;
      let rockTris = 0;
      if (belt.rocks && belt.rocks._meshes) {
        for (let i = 0; i < belt.rocks._meshes.length; i++) {
          const m = belt.rocks._meshes[i];
          if (m.count > 0) {
            rockCalls++;
            const idx = m.geometry.index;
            const per = idx ? idx.count / 3 : m.geometry.attributes.position.count / 3;
            rockTris += per * m.count;
          }
        }
      }
      const plantCalls = plant.meshes.length;
      const fxCalls = 1 + 1 + 2; // dust + rock burst + slugs/streaks
      const foeCalls = activeGame ? 5 : 0; // bolts + turrets + flak + active swarm
      const outlineCalls = activeGame && activeGame.outline.active ? activeGame.outline.visibleCount : 0;
      const calls = plantCalls + rockCalls + fxCalls + foeCalls + outlineCalls;
      const tris = Math.round(plantTris + rockTris + (pc ? 1600 : 400) * 2);
      const texBytes = (pc ? 512 * 512 : 256 * 256) * 4 + (pc ? 128 * 128 : 64 * 64) * 4;
      return {
        calls,
        plantCalls,
        rockCalls,
        tris,
        texMB: Number((texBytes / (1024 * 1024)).toFixed(2)),
        colliderShapes: activeGame ? activeGame.collider.shapeCount : 0,
        rocksCount: belt.rocks.count,
      };
    },
    dispose() {
      if (activeGame) activeGame.dispose();
      plant.dispose();
      belt.dispose();
    },
  };
}
