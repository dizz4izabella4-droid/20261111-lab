// Desert shape of the "landship" stage (ORBITAL). Pure functions, seeded and repeatable.
// Stage-local metres: X = ship's direction of travel, Y = up, Z = across.

// ---- Step 1: noise ----
export const SEED = 6201;

function fract(v) { return v - Math.floor(v); }

export function hash1(i) { return fract(Math.sin(i * 127.1 + SEED * 311.7) * 43758.5453); }

export function hash2(i, j) { return fract(Math.sin(i * 127.1 + j * 311.7 + SEED * 74.7) * 43758.5453); }

export function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Value noise in [0, 1]. 1D when b is undefined, else 2D.
export function noise(a, b) {
  if (b === undefined) {
    const i = Math.floor(a);
    const f = a - i;
    const u = f * f * (3 - 2 * f);
    return hash1(i) + (hash1(i + 1) - hash1(i)) * u;
  }
  const i = Math.floor(a), j = Math.floor(b);
  const fx = a - i, fy = b - j;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const h00 = hash2(i, j), h10 = hash2(i + 1, j);
  const h01 = hash2(i, j + 1), h11 = hash2(i + 1, j + 1);
  const lo = h00 + (h10 - h00) * ux;
  const hi = h01 + (h11 - h01) * ux;
  return lo + (hi - lo) * uy;
}

// ---- Step 2: constants ----
export const SHIP_X0 = -5200, SHIP_X1 = 6000, V0 = 30, DECK_Y_ABOVE = 110, PATH_W = 300;

// ---- Step 3: dunes ----
export function swell(x, z) {
  return 35 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (x + 40 * noise(z / 900)) / 1800));
}

// Crest spacing 330 m on average; the warp term bends it to about 275..420 m
// (|d noise / dx| <= 1.5 / 1500, so the local spacing stays between 330/1.28 and 330/0.72).
export function dunes(x, z) {
  const p = fract((x + 280 * noise(x / 1500, z / 2000) + 60 * noise(z / 500)) / 330);
  const shape = p < 0.75 ? smoothstep(0, 0.75, p) : 1 - smoothstep(0.75, 1, p);
  return 18 * shape;
}

export function duneH(x, z) { return swell(x, z) + dunes(x, z); }

// ---- Step 4: track path height ----
const PATH_X_MIN = -9000, PATH_X_MAX = 9000, PATH_STEP = 10, PATH_N = 1801;
const PATH_MAX_RISE = 0.2; // 2 percent over one 10 m step

function buildPathTable() {
  let t = new Float64Array(PATH_N);
  let next = new Float64Array(PATH_N);

  // mean of duneH along z = 0 over +-600 m (25 samples)
  for (let k = 0; k < PATH_N; k++) {
    const x = PATH_X_MIN + k * PATH_STEP;
    let sum = 0;
    for (let s = 0; s < 25; s++) sum += duneH(x - 600 + s * 50, 0);
    t[k] = sum / 25;
  }

  // 3 passes of a 5-tap box filter (ends use only existing entries)
  for (let pass = 0; pass < 3; pass++) {
    for (let k = 0; k < PATH_N; k++) {
      let sum = 0, n = 0;
      for (let m = k - 2; m <= k + 2; m++) {
        if (m >= 0 && m < PATH_N) { sum += t[m]; n++; }
      }
      next[k] = sum / n;
    }
    const swap = t; t = next; next = swap;
  }

  // slope limit: forward, then backward
  for (let k = 1; k < PATH_N; k++) {
    t[k] = Math.min(t[k - 1] + PATH_MAX_RISE, Math.max(t[k - 1] - PATH_MAX_RISE, t[k]));
  }
  for (let k = PATH_N - 2; k >= 0; k--) {
    t[k] = Math.min(t[k + 1] + PATH_MAX_RISE, Math.max(t[k + 1] - PATH_MAX_RISE, t[k]));
  }
  return t;
}

const PATH_T = buildPathTable(); // built once, at module load

export function pathH(x) {
  const cx = Math.min(PATH_X_MAX, Math.max(PATH_X_MIN, x));
  const u = (cx - PATH_X_MIN) / PATH_STEP;
  const k = Math.min(PATH_N - 2, Math.floor(u));
  return PATH_T[k] + (PATH_T[k + 1] - PATH_T[k]) * (u - k);
}

// ---- Step 5: ground ----
export function groundH(x, z) {
  const k = smoothstep(PATH_W / 2, PATH_W / 2 + 200, Math.abs(z));
  return pathH(x) + (duneH(x, z) - pathH(x)) * k;
}

// ---- Step 6: fixed placements ----
export const STORM = Object.freeze({ z: -6000, h: 1200, w: 30000 });

// yaw and tilt in degrees
export const WRECKS = Object.freeze([
  { x: -4000, z: 1450, yaw: 37, tilt: 14, len: 185 },
  { x: -2720, z: -620, yaw: 212, tilt: 22, len: 132 },
  { x: -1180, z: 2310, yaw: 118, tilt: 9, len: 244 },
  { x: 310, z: -1760, yaw: 301, tilt: 17, len: 160 },
  { x: 2140, z: 880, yaw: 76, tilt: 25, len: 121 },
  { x: 3870, z: -2440, yaw: 164, tilt: 11, len: 228 },
  { x: 5500, z: 1130, yaw: 339, tilt: 19, len: 203 },
].map((o) => Object.freeze(o)));

// The first three sit in front of measurement point 1, the next three in front of point 6.
export const ROCKS = Object.freeze([
  { x: -8608, z: 2360, w: 32, h: 21, yaw: 20, seed: 243 },
  { x: -8397, z: 2736, w: 58, h: 10, yaw: 151, seed: 4568 },
  { x: -8242, z: 2434, w: 60, h: 24, yaw: 130, seed: 9105 },
  { x: -5388, z: -3198, w: 39, h: 9, yaw: 33, seed: 9573 },
  { x: -5016, z: -3348, w: 75, h: 12, yaw: 174, seed: 1019 },
  { x: -5287, z: -3538, w: 48, h: 8, yaw: 99, seed: 6935 },
  { x: 6730, z: 8144, w: 72, h: 14, yaw: 157, seed: 6253 },
  { x: 8505, z: -8634, w: 58, h: 16, yaw: 160, seed: 3970 },
  { x: 7582, z: -1532, w: 76, h: 13, yaw: 161, seed: 3354 },
  { x: -812, z: 4200, w: 64, h: 14, yaw: 283, seed: 5106 },
  { x: -749, z: -6708, w: 76, h: 22, yaw: 165, seed: 2753 },
  { x: 3465, z: 1751, w: 70, h: 13, yaw: 180, seed: 8222 },
  { x: 4375, z: -5084, w: 26, h: 23, yaw: 216, seed: 5972 },
  { x: -6260, z: 8656, w: 58, h: 18, yaw: 157, seed: 5818 },
  { x: 2317, z: 7621, w: 33, h: 23, yaw: 12, seed: 6113 },
  { x: -1337, z: 319, w: 42, h: 18, yaw: 272, seed: 8612 },
  { x: 8269, z: 3701, w: 45, h: 19, yaw: 233, seed: 2175 },
  { x: -4203, z: -7321, w: 42, h: 13, yaw: 240, seed: 7916 },
  { x: -8482, z: -6207, w: 51, h: 9, yaw: 313, seed: 3676 },
  { x: 1187, z: -3152, w: 75, h: 21, yaw: 148, seed: 715 },
  { x: 4349, z: -8383, w: 26, h: 16, yaw: 1, seed: 2317 },
  { x: -5194, z: 5399, w: 44, h: 23, yaw: 332, seed: 9920 },
  { x: 7305, z: -5868, w: 46, h: 12, yaw: 314, seed: 8860 },
  { x: -1927, z: 7861, w: 35, h: 9, yaw: 67, seed: 1465 },
  { x: 4193, z: 5911, w: 79, h: 10, yaw: 79, seed: 6338 },
  { x: -8296, z: -2936, w: 32, h: 23, yaw: 289, seed: 8877 },
  { x: 5221, z: -290, w: 29, h: 20, yaw: 300, seed: 8350 },
  { x: 925, z: -317, w: 45, h: 16, yaw: 227, seed: 6207 },
  { x: -6293, z: 2112, w: 38, h: 24, yaw: 189, seed: 9505 },
  { x: 2537, z: -6494, w: 52, h: 7, yaw: 193, seed: 7743 },
].map((o) => Object.freeze(o)));

// ---- Step 7 ----
export function rockTop(r) { return groundH(r.x, r.z) + r.h; }
