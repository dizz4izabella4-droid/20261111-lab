// millring_belt.js — Thin backward-compatible re-export shim (see millring_config.js & millring_world_belt.js).

import { CONFIG } from './millring_config.js';

export const SPAWN_POS = CONFIG.spawn.pos;
export const BELT_MIN_R = CONFIG.belt.minR;
export const BELT_MAX_R = CONFIG.belt.maxR;
export const BELT_MAX_Y = CONFIG.belt.maxY;
export const SLUG_LANE_CLEAR = CONFIG.belt.slugLaneClear;
export const SPAWN_LINE_CLEAR = CONFIG.belt.spawnLineClear;

export {
  mulberry32,
  distPointToSegment,
  distPointToSlugLane,
  isValidRockPos,
  buildBelt,
} from './millring_world_belt.js';
