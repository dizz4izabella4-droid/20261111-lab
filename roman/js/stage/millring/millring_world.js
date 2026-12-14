// millring_world.js — Layer 2 (world) entry point for `millring`.
// Assembles static plant, asteroid belt, space dust, and standalone lighting.

import { CONFIG } from './millring_config.js';
import { buildPlant } from './millring_world_plant.js';
import {
  mulberry32,
  distPointToSegment,
  distPointToSlugLane,
  isValidRockPos,
  buildBelt,
} from './millring_world_belt.js';

export {
  buildPlant,
  buildBelt,
  mulberry32,
  distPointToSegment,
  distPointToSlugLane,
  isValidRockPos,
};

/**
 * Build the static world for `millring`: plant, asteroid belt, dust, and lighting.
 * Accepts `tier` as boolean (`pc`), string (`'pc'|'phone'`), or options object `{ pc, phone, seed }`.
 */
export function buildWorld(THREE, tier = true) {
  let pc = true;
  let seed = CONFIG.dest.seed;

  if (typeof tier === 'boolean') {
    pc = tier;
  } else if (typeof tier === 'string') {
    pc = tier !== 'phone';
  } else if (tier && typeof tier === 'object') {
    pc = tier.pc != null ? !!tier.pc : !tier.phone;
    if (tier.seed != null) seed = tier.seed;
  }

  const group = new THREE.Group();
  group.name = 'millring_dest_group';

  const plant = buildPlant(THREE, pc);
  const belt = buildBelt(THREE, pc, seed);
  group.add(plant.ringFrame, belt.group);

  const L = CONFIG.lights;
  const sunLight = new THREE.DirectionalLight(L.sunColor, L.sunIntensity);
  sunLight.position.set(L.sunPos[0], L.sunPos[1], L.sunPos[2]);
  const fillLight = new THREE.HemisphereLight(L.fillSky, L.fillGround, L.fillIntensity);
  group.add(sunLight, fillLight);

  return {
    group,
    plant,
    belt,
    sunLight,
    fillLight,
    dispose() {
      plant.dispose();
      belt.dispose();
    },
  };
}
