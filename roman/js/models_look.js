import { IS_PHONE, PHONE_TUNE, loadQuality } from './quality.js';

// Visual upgrade toggles for roman/js/models.js (TASK G39).
// Set any flag to false to disable that enhancement; with every flag false,
// models.js produces the exact original geometry, materials, and lighting.
export const LOOK = {
  carrierDeckDetails: true,
  carrierSuperstructure: true,
  carrierEnginePlume: true,
  carrierHullArmor: true,
  carrierLightAtmosphere: true,
  fighterMaterialPBR: true,
  fighterPanelDetail: true,
  fighterAfterburner: true,
  hulkInteriorDetail: true,
  hulkEmergencyGlow: true,
};

function readQualityTier() {
  try {
    if (typeof location !== 'undefined') return loadQuality();
  } catch (e) { /* headless / non-browser fallback */ }
  return 'high';
}

/**
 * Returns the visual detail tier for a given LOOK flag:
 * - 'off'  : flag is false, or quality tier is 'low' / 'min' (exact original look)
 * - 'lite' : phone (IS_PHONE / PHONE_TUNE) or non-phone 'mid' tier (lightweight version)
 * - 'pc'   : non-phone 'high' tier (full M4 PC quality)
 */
export function lookMode(key) {
  if (!LOOK[key]) return 'off';
  const tier = readQualityTier();
  if (tier === 'low' || tier === 'min') return 'off';
  if (IS_PHONE || PHONE_TUNE || tier !== 'high') return 'lite';
  return 'pc';
}
