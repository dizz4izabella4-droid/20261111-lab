import { IS_PHONE, PHONE_TUNE, loadQuality } from './quality.js';

// Visual detail toggles for roman/js/flier.js (G40 cruise-form stealth fighter).
// Mirrors models_look.js so PC ('high'), Lite ('mid' or phone), and 'low'/'min'
// stay within their respective draw-call and triangle budgets while always
// building the core silhouette.
export const FLIER_LOOK = {
  materialPBR: true,
  surfaceDetail: true,
  emissiveStrips: true,
  plumeDetail: true,
};

export const LOOK = FLIER_LOOK;

function readQualityTier() {
  try {
    if (typeof location !== 'undefined') return loadQuality();
  } catch (e) { /* headless / non-browser fallback */ }
  return 'high';
}

/**
 * Returns the visual detail tier for a given FLIER_LOOK flag:
 * - 'off'  : flag is false, or quality tier is 'low' / 'min' (lite geometry without small details)
 * - 'lite' : phone (IS_PHONE / PHONE_TUNE) or non-phone 'mid' tier (lightweight version)
 * - 'pc'   : non-phone 'high' tier (full PC quality)
 */
export function flierLookMode(key) {
  if (!FLIER_LOOK[key]) return 'off';
  const tier = readQualityTier();
  if (tier === 'low' || tier === 'min') return 'off';
  if (IS_PHONE || PHONE_TUNE || tier !== 'high') return 'lite';
  return 'pc';
}

export const lookMode = flierLookMode;
