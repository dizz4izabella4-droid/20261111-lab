// Glue: Destination module for Orbital Elevator (`tether`) space stage (G35).
// Contract: roman/docs/relay/60_stage_common.md §4, 73_space_stage_common.md, 78_stage_tether_design.md.
// Preserves exact exported names, signatures, and return shape.

import { CONFIG } from './tether_config.js';
import { buildWorld } from './tether_world.js';
import { buildActorMeshes } from './tether_actors_mesh.js';
import { TetherGame } from './tether_game.js';
import { applySurfaceDetail } from '../stage_surface.js';   // [2026-12-17] 鋼材の細かい凹みと艶のムラ
import { addNavLights } from '../stage_navlights.js';   // [2026-12-17] G47 航空灯
import { addWeldSparks } from '../stage_weld.js';   // [2026-12-17] G47 溶接の火花
import { addCarbonWeave } from '../stage_weave.js';   // [2026-12-17] G47 H6 リボンの炭素テープの織り目

export const SPAWN_POS = CONFIG.spawn.pos;
export const SPAWN_YAW = CONFIG.spawn.yaw;
export const PERF_POINTS = CONFIG.perfPoints;

/**
 * Build the `tether` space stage destination.
 * @param {object} THREE
 * @param {object} [opts] - { pc, phone, lite, renderer }
 */
export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const world = buildWorld(THREE, pc ? 'pc' : 'phone');
  const actorMeshes = buildActorMeshes(THREE, { pc });

  world.group.add(actorMeshes.car.group);
  for (let i = 0; i < actorMeshes.cutters.length; i++) {
    world.group.add(actorMeshes.cutters[i].group);
  }
  world.group.add(actorMeshes.drill.root);
  applySurfaceDetail(THREE, world.group, { phone: !pc });   // [2026-12-17] 作業車・カッター・ドリルも含めて
  addCarbonWeave(THREE, world.group, { phone: !pc });   // [2026-12-17] G47 H6（G46 T2）
  addNavLights(THREE, world.group, { phone: !pc, size: 3, gap: 90 });   // [2026-12-17] G47：基地の上に赤い明滅、端に舷灯とストロボ（G46 T1）
  addWeldSparks(THREE, world.group, { phone: !pc, size: 8, count: 4, gap: 80, scale: 2.5 });   // [2026-12-17] G47：基地の上で溶接の火花（G46 T1）

  const parts = {
    group: world.group,
    staticBoxes: world.staticBoxes,
    car: actorMeshes.car,
    cutters: actorMeshes.cutters,
    drill: actorMeshes.drill,
    lamps: world.lamps,
    sections: world.sections,
    texBytes: world.texBytes,
    staticDrawCallsMax: world.staticDrawCallsMax,
    pc: world.pc,
    dispose() {
      world.dispose();
      actorMeshes.dispose();
    },
  };

  return {
    group: parts.group,
    boxes: [],
    spawn: [SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]],
    yaw: SPAWN_YAW,
    ground: () => null,
    gravity: CONFIG.stage.gravity,
    space: CONFIG.stage.space,
    radius: CONFIG.stage.radius,
    exit: null,
    wingFollow: true,
    keep: true,
    parts,
    game: (ctx) => new TetherGame(ctx, parts),
    perfPoints: PERF_POINTS,
  };
}
