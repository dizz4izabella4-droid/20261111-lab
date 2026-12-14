// Orbital Elevator space stage (`tether`) destination module (G20).
// Contract: roman/docs/relay/60_stage_common.md §4, 73_space_stage_common.md, 78_stage_tether_design.md.

import { buildTether } from './tether_build.js';
import { TetherGame } from './tether_game.js';

export const SPAWN_POS = Object.freeze([700, 350, 1200]);

// Yaw convention from roman/js/dest/arcgate04.js and main.js:615:
// forward = (-sin(yaw), 0, -cos(yaw)).
// From (700, 350, 1200) toward station centre (0, 150, 0): dx = -700, dz = -1200 -> atan2(700, 1200).
export const SPAWN_YAW = Math.atan2(700, 1200);

export const PERF_POINTS = Object.freeze([
  { name: 'T1_station_and_ribbon', pos: [700, 350, 1200], look: [0, 150, 0] },
  { name: 'T2_cutter_and_shield', pos: [60, -4200, 160], look: [0, -4300, 13] },
  { name: 'T3_standing_on_ribbon', pos: [0, -6100, 8], look: [0, -7000, 0] },
  { name: 'T4_car_falling', pos: [-110, -9000, 90], look: [0, -9000, 0] },
  { name: 'T5_anchor_drill', pos: [0, -11700, 350], look: [0, -11960, 0] },
  { name: 'T6_drill_burning', pos: [0, -11500, 200], look: [0, -13500, 0] },
]);

/**
 * Build the `tether` space stage destination.
 * @param {object} THREE
 * @param {object} [opts] - { pc, phone, lite, renderer }
 */
export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const parts = buildTether(THREE, pc);

  return {
    group: parts.group,
    boxes: [],
    spawn: [SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]],
    yaw: SPAWN_YAW,
    ground: () => null,
    gravity: 0,
    space: true,
    radius: 16000,
    exit: null,
    wingFollow: true,
    keep: true,
    parts,
    game: (ctx) => new TetherGame(ctx, parts),
    perfPoints: PERF_POINTS,
  };
}
