// Desert shape of the "landship" stage (ORBITAL). Pure functions, seeded and repeatable.
// Layer 2 (world): imports only config.
// Stage-local metres: X = ship's direction of travel, Y = up, Z = across.

import { CONFIG } from './landship_config.js';

const N = CONFIG.noise;
const D = CONFIG.desert;

// ---- Step 1: noise ----
export const SEED = CONFIG.seed;

function fract(v) { return v - Math.floor(v); }

export function hash1(i) {
  return fract(Math.sin(i * N.h1Mul + SEED * N.h1SeedMul) * N.hashAmp);
}

export function hash2(i, j) {
  return fract(Math.sin(i * N.h1Mul + j * N.h1SeedMul + SEED * N.h2SeedMul) * N.hashAmp);
}

export function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (N.smoothA - 2 * t);
}

// Value noise in [0, 1]. 1D when b is undefined, else 2D.
export function noise(a, b) {
  if (b === undefined) {
    const i = Math.floor(a);
    const f = a - i;
    const u = f * f * (N.smoothA - 2 * f);
    return hash1(i) + (hash1(i + 1) - hash1(i)) * u;
  }
  const i = Math.floor(a), j = Math.floor(b);
  const fx = a - i, fy = b - j;
  const ux = fx * fx * (N.smoothA - 2 * fx), uy = fy * fy * (N.smoothA - 2 * fy);
  const h00 = hash2(i, j), h10 = hash2(i + 1, j);
  const h01 = hash2(i, j + 1), h11 = hash2(i + 1, j + 1);
  const lo = h00 + (h10 - h00) * ux;
  const hi = h01 + (h11 - h01) * ux;
  return lo + (hi - lo) * uy;
}

// ---- Step 2: constants ----
export const SHIP_X0 = CONFIG.ship.x0;
export const SHIP_X1 = CONFIG.ship.x1;
export const V0 = CONFIG.ship.v0;
export const DECK_Y_ABOVE = CONFIG.ship.deckYAbove;
export const PATH_W = D.pathW;

// ---- Step 3: dunes ----
export function swell(x, z) {
  return D.swellAmp * (0.5 + 0.5 * Math.sin(2 * Math.PI * (x + D.swellWarpAmp * noise(z / D.swellWarpScale)) / D.swellWave));
}

// Crest spacing 330 m on average; the warp term bends it to about 275..420 m.
export function dunes(x, z) {
  const p = fract((x + D.duneWarp1Amp * noise(x / D.duneWarp1ScaleX, z / D.duneWarp1ScaleZ) + D.duneWarp2Amp * noise(z / D.duneWarp2ScaleZ)) / D.duneWave);
  const shape = p < D.duneCrestFrac ? smoothstep(0, D.duneCrestFrac, p) : 1 - smoothstep(D.duneCrestFrac, 1, p);
  return D.duneAmp * shape;
}

export function duneH(x, z) { return swell(x, z) + dunes(x, z); }

// ---- Step 4: track path height ----
function buildPathTable() {
  let t = new Float64Array(D.pathN);
  let next = new Float64Array(D.pathN);

  // mean of duneH along z = 0 over +-600 m (25 samples)
  for (let k = 0; k < D.pathN; k++) {
    const x = D.pathXMin + k * D.pathStep;
    let sum = 0;
    for (let s = 0; s < D.pathAvgSamples; s++) {
      sum += duneH(x - D.pathAvgHalfSpan + s * D.pathAvgStep, 0);
    }
    t[k] = sum / D.pathAvgSamples;
  }

  // 3 passes of a 5-tap box filter (ends use only existing entries)
  for (let pass = 0; pass < D.pathFilterPasses; pass++) {
    for (let k = 0; k < D.pathN; k++) {
      let sum = 0, n = 0;
      for (let m = k - D.pathFilterRadius; m <= k + D.pathFilterRadius; m++) {
        if (m >= 0 && m < D.pathN) { sum += t[m]; n++; }
      }
      next[k] = sum / n;
    }
    const swap = t; t = next; next = swap;
  }

  // slope limit: forward, then backward
  for (let k = 1; k < D.pathN; k++) {
    t[k] = Math.min(t[k - 1] + D.pathMaxRise, Math.max(t[k - 1] - D.pathMaxRise, t[k]));
  }
  for (let k = D.pathN - 2; k >= 0; k--) {
    t[k] = Math.min(t[k + 1] + D.pathMaxRise, Math.max(t[k + 1] - D.pathMaxRise, t[k]));
  }
  return t;
}

const PATH_T = buildPathTable(); // built once, at module load

export function pathH(x) {
  const cx = Math.min(D.pathXMax, Math.max(D.pathXMin, x));
  const u = (cx - D.pathXMin) / D.pathStep;
  const k = Math.min(D.pathN - 2, Math.floor(u));
  return PATH_T[k] + (PATH_T[k + 1] - PATH_T[k]) * (u - k);
}

// ---- Step 5: ground ----
export function groundH(x, z) {
  const k = smoothstep(PATH_W / 2, PATH_W / 2 + D.pathBlendWidth, Math.abs(z));
  return pathH(x) + (duneH(x, z) - pathH(x)) * k;
}

// ---- Step 6: fixed placements ----
export const STORM = CONFIG.storm;
export const WRECKS = CONFIG.wrecks;
export const ROCKS = CONFIG.rocks;

// ---- Step 7 ----
export function rockTop(r) { return groundH(r.x, r.z) + r.h; }
