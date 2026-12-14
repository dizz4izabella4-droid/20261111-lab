// Visual enhancement flags & quality-tier helper for stage shared visual kit (G38).
// Every enhancement in roman/js/stage/*.js checks its flag here.
// Setting all flags to false restores the exact pre-G38 look.

import { IS_PHONE, PHONE_TUNE, LEVELS, loadQuality } from '../quality.js';

export const LOOK = {
  skyAtmoScatter: true,     // stage_sky.js: horizon scatter belt, solar aureole, 2nd cirrus veil, layered ridgeline
  fogAerialDepth: true,     // stage_fog.js: dual-lobe Mie sun in-scatter & subtle altitude aerial tint
  terrainDetailShade: true, // stage_terrain.js: distance-gated triplanar normal perturbation & ORM cavity AO
  fxSoftAtlas: true,        // stage_fx.js: richer procedural 4x4 soft-sprite atlas
  fxBurstFireGlow: true,    // stage_fx.js: explosion shockwave ring, HDR embers, smooth birth/growth
  fxMotionStreaks: true,    // stage_fx.js: wind-aligned streaks, wrap-box edge fade, sparkle shimmer
  fxHeatHazeEdge: true,     // stage_fx.js: edge-tapered convection heat shimmer with warm mirage tint (PC only)
  rockDetailLook: true,     // stage_rocks.js: baked vertex crevice AO + procedural 3D micro-detail & rim light
  dustDepthLook: true,      // stage_dust.js: wrap-box soft fade, sunlit dust tint, dual-layer dust sheets
  outlineScanLook: true,    // stage_outline.js: animated tactical scanline pulse & crisp snap-in ping
  texFallbackDetail: true,  // stage_tex.js: tileable multi-octave procedural col/nrm/orm fallback textures
};

/**
 * Resolve quality tier using roman/js/quality.js without adding new tiers.
 * Safe in headless Node tests (where `location` / `matchMedia` are absent).
 *
 * @param {object} [opts] - caller options ({ pc, phone, quality })
 * @returns {{ tier: 'high'|'mid'|'low'|'min', phone: boolean, low: boolean, rich: boolean, lite: boolean }}
 */
export function getLookTier(opts) {
  const explicitPhone = !!(opts && (opts.phone === true || opts.pc === false));
  const explicitPC = !!(opts && opts.pc === true && opts.phone !== true);
  const phone = explicitPhone || (!explicitPC && (IS_PHONE || PHONE_TUNE));

  let tier = null;
  if (opts && typeof opts.quality === 'string' && LEVELS[opts.quality]) {
    tier = opts.quality;
  } else if (typeof location !== 'undefined' && typeof URLSearchParams !== 'undefined') {
    try {
      const q = loadQuality();
      if (LEVELS[q]) tier = q;
    } catch {
      // ignore in restricted environments
    }
  }
  if (!tier) {
    tier = phone ? 'mid' : 'high';
  }

  const low = tier === 'low' || tier === 'min';
  const rich = !phone && tier === 'high';
  const lite = phone || low || tier === 'mid';
  return { tier, phone, low, rich, lite };
}

/**
 * Convenience helper:
 *   0 = disabled (flag is false, or pcOnly on phone/low/min)
 *   1 = lighter version (phone, mid, low, min)
 *   2 = full PC M4 quality (high tier, !phone)
 */
export function lookLevel(flagName, opts, pcOnly = false) {
  if (!LOOK[flagName]) return 0;
  const t = getLookTier(opts);
  if (t.rich) return 2;
  if (pcOnly && (t.phone || t.low)) return 0;
  return 1;
}
