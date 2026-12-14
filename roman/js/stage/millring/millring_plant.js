// millring_plant.js — Thin backward-compatible re-export shim (see millring_config.js & millring_world_plant.js).

import { CONFIG } from './millring_config.js';

export const R_IN = CONFIG.ring.rIn;
export const R_OUT = CONFIG.ring.rOut;
export const HALF_Z = CONFIG.ring.halfZ;
export const SEG_COUNT = CONFIG.ring.segCount;
export const SEG_ANGLE = CONFIG.ring.segAngle;
export const OMEGA0 = CONFIG.ring.omega0;

export const DRIVE_ANGLES = CONFIG.drives.angles;
export const SPOKE_ANGLES = CONFIG.spokes.angles;

export const RAIL_Z0 = CONFIG.rail.z0;
export const RAIL_Z1 = CONFIG.rail.z1;
export const COIL_COUNT = CONFIG.rail.coilCount;
export const COIL_STEP = CONFIG.rail.coilStep;
export const CORE_Z = CONFIG.rail.coreZ;
export const SHUTTER_Z = CONFIG.rail.shutterZ;

export { buildPlant } from './millring_world_plant.js';
