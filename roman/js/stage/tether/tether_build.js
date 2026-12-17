// Thin backward-compatibility re-export for legacy imports of tether_build.js (G35).
// Delegates static world to tether_world.js, actor meshes to tether_actors_mesh.js,
// and position constants to tether_config.js.

import { CONFIG } from './tether_config.js';
import { buildWorld } from './tether_world.js';
import { buildActorMeshes } from './tether_actors_mesh.js';

export const NODE_YS = CONFIG.structures.nodeYs;
export const CUTTER_YS = CONFIG.cutters.ys;
export const CAR_START_Y = CONFIG.car.startY;
export const TERMINAL_Y = CONFIG.structures.terminalY;
export const BUMPER_Y = CONFIG.structures.bumperY;
export const DRILL_Y = CONFIG.drill.y;
export const CLAMP_Y = CONFIG.drill.clampY;
export const CLAMP_R = CONFIG.drill.clampR;

export function buildTether(THREE, pc = true) {
  const world = buildWorld(THREE, pc ? 'pc' : 'phone');
  const actorMeshes = buildActorMeshes(THREE, { pc });

  world.group.add(actorMeshes.car.group);
  for (let i = 0; i < actorMeshes.cutters.length; i++) {
    world.group.add(actorMeshes.cutters[i].group);
  }
  world.group.add(actorMeshes.drill.root);

  return {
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
}
