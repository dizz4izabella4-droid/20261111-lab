// millring_dest.js — Glue (destination module) for the mining ring space stage (`millring`).
// Keeps identical exported names and signatures for main.js, warp.js, and StageHost.

import { CONFIG, TIER } from './millring_config.js';
import { buildWorld } from './millring_world.js';
import { MillringGame } from './millring_game.js';
import { applySurfaceDetail } from '../stage_surface.js';   // [2026-12-17] 鋼材の細かい凹みと艶のムラ
import { addNavLights } from '../stage_navlights.js';   // [2026-12-17] G47 航空灯
import { addWeldSparks } from '../stage_weld.js';   // [2026-12-17] G47 溶接の火花

export const SPAWN_YAW = CONFIG.spawn.yaw;
export const PERF_POINTS = CONFIG.perfPoints;

/**
 * Build the `millring` destination module.
 */
export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const seed = opts.seed ?? CONFIG.dest.seed;
  const tier = pc ? TIER.pc : TIER.phone;

  const world = buildWorld(THREE, { pc, seed });
  applySurfaceDetail(THREE, world.group, { phone: !pc });   // [2026-12-17]
  addNavLights(THREE, world.group, { phone: !pc, size: 12, gap: 1700 });   // [2026-12-17] G47：一番高い所に赤い明滅、端に白いストロボ（G46 M1・M2）
  addWeldSparks(THREE, world.group, { phone: !pc, size: 40, count: 6, gap: 900, minSize: 20, scale: 10 });   // [2026-12-17] G47：リングの上で溶接の火花（G46 M2）
  const { group, plant, belt } = world;
  let activeGame = null;
  const sp = CONFIG.spawn.pos;
  const stCfg = CONFIG.stats;

  return {
    group,
    boxes: [],
    spawn: [sp[0], sp[1], sp[2]],
    yaw: SPAWN_YAW,
    ground: () => null,
    gravity: CONFIG.dest.gravity,
    space: CONFIG.dest.space,
    radius: CONFIG.dest.radius,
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
      const fxCalls = stCfg.fxCalls;
      const foeCalls = activeGame ? stCfg.foeCallsActive : 0;
      const outlineCalls = activeGame && activeGame.outline.active ? activeGame.outline.visibleCount : 0;
      const calls = plantCalls + rockCalls + fxCalls + foeCalls + outlineCalls;
      const tris = Math.round(plantTris + rockTris + tier.dustMax * stCfg.dustTrisPerParticle);
      const texBytes =
        (tier.texMainSize * tier.texMainSize + tier.texAuxSize * tier.texAuxSize) * stCfg.bytesPerTexel;
      return {
        calls,
        plantCalls,
        rockCalls,
        tris,
        texMB: Number((texBytes / stCfg.bytesPerMB).toFixed(stCfg.texMBDecimals)),
        colliderShapes: activeGame ? activeGame.collider.shapeCount : 0,
        rocksCount: belt.rocks.count,
      };
    },
    dispose() {
      if (activeGame) activeGame.dispose();
      world.dispose();
    },
  };
}
