// Ice canyon shape of the "canyon" stage (ORBITAL). Pure functions, seeded and repeatable.
// Stage-local metres: Z = along the canyon (flight toward -Z), X = across, Y = up.
// s = arc length along the centreline, s = 0 at z = 0.

// ---- Step 1: noise ----
export const SEED = 6101;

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
export const S_END = 12500, RIM = 260, PORT_Z = -11200, FINISH_Z = -11900, FLOOR_Y = 40, Z_END = -14500;

// ---- Step 3: centreline and arc length ----
export function cx(z) { return 380 * Math.sin(z / 1700) + 160 * Math.sin(z / 530 + 1.3); }

const ST_N = 2901;
const ST = new Float64Array(ST_N); // arc length at z = -5 * i
for (let i = 1; i < ST_N; i++) {
  const z = -5 * i;
  ST[i] = ST[i - 1] + Math.hypot(5, cx(z) - cx(z + 5));
}

export function sOfZ(z) {
  if (z >= 0) return -z;
  const u = -z / 5;
  if (u >= 2900) return ST[2900] + (u - 2900) * 5;
  const k = Math.floor(u);
  return ST[k] + (ST[k + 1] - ST[k]) * (u - k);
}

export function zOfS(s) {
  if (s <= 0) return -s;
  if (s >= ST[2900]) return -14500 - (s - ST[2900]);
  let lo = 0, hi = 2900; // ST[lo] <= s < ST[hi]
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ST[mid] <= s) lo = mid; else hi = mid;
  }
  return -5 * (lo + (s - ST[lo]) / (ST[lo + 1] - ST[lo]));
}

// ---- Step 4: width, wall height, rim, floor ----
export function width(s) {
  if (s < 0) return 0;
  if (s < 300) return 60 + 240 * s / 300;
  if (s < 3000) {
    const w1 = 330 + 70 * Math.sin(s / 400);
    const a = 300 + (w1 - 300) * smoothstep(300, 400, s);
    return a + (280 - a) * smoothstep(2800, 3000, s);
  }
  if (s < 4200) return 280 + (120 - 280) * (s - 3000) / 1200;
  if (s < 5200) return 120;
  if (s < 6000) return 120 + 100 * (s - 5200) / 800;
  if (s < 9000) {
    const w3 = 220 + 40 * (0.5 + 0.5 * Math.sin(s / 600));
    return 220 + (w3 - 220) * smoothstep(6000, 6200, s);
  }
  if (s < 9600) {
    const w9 = 220 + 40 * (0.5 + 0.5 * Math.sin(9000 / 600));
    return w9 + (1600 - w9) * smoothstep(9000, 9600, s);
  }
  return 1600;
}

export function wallH(s) {
  if (s < 6000) return 220;
  if (s < 9600) return 220 + 20 * smoothstep(6000, 6200, s);
  return Math.max(60, 240 - 180 * (s - 9600) / 2900);
}

export function rimAt(s) { return s < 0 ? RIM : FLOOR_Y + wallH(s); }

export function canyonFloor(s) {
  return FLOOR_Y + 6 * noise(s / 90) * (1 - smoothstep(9000, 9600, s));
}

// ---- Step 5: wall profile (t = height above the canyon floor) ----
export function overhang(s, t) {
  const k = Math.floor(s / 200);
  const hk = 60 + 140 * hash1(k);
  const dk = 5 + 20 * hash1(k + 0.5);
  return dk * Math.max(0, 1 - Math.abs(t - hk) / 12);
}

export function overhangH(s) { return 60 + 140 * hash1(Math.floor(s / 200)); }

export function crack(s) {
  const c = Math.floor(s / 60);
  const center = c * 60 + 10 + 40 * hash1(c + 0.25);
  return Math.abs(s - center) < 1.5 ? -2 : 0;
}

const TAN3 = Math.tan(3 * Math.PI / 180);

export function halfBase(s, t) {
  return width(s) / 2 + (t > 150 ? (t - 150) * TAN3 : 0) + 8 * noise(s / 40, t / 30);
}

export function halfOpen(s, t) {
  return Math.max(width(s) / 2 - 18, halfBase(s, t) - overhang(s, t)) - crack(s);
}

export function wallDist(lx, ly, lz) {
  const s = sOfZ(lz);
  if (s < 0) return ly <= RIM ? 1 : -1;
  const t = ly - canyonFloor(s);
  return Math.abs(lx - cx(lz)) - halfOpen(s, t);
}

// ---- Step 6: glacier icefall ----
export function icefallH(lx, lz) {
  const s = sOfZ(lz);
  if (s < 12800) return 0;
  const u = Math.min(1, (s - 12800) / 1200);
  const e = smoothstep(0, 0.15, u);
  return 700 * smoothstep(0, 1, u) + e * (60 * noise(lx / 90, lz / 90) + 25 * noise(lx / 25, lz / 25)
    + 80 * Math.max(0, noise(lx / 60, lz / 60) - 0.3));
}

// ---- Step 7: port hook ----
let PORT_FN = null;
let PX0 = 0, PZ0 = 0, PX1 = 0, PZ1 = 0;

export function setPortGround(fn, x0, z0, x1, z1) {
  PORT_FN = fn;
  PX0 = x0; PZ0 = z0; PX1 = x1; PZ1 = z1;
}

// ---- Step 8: floor ----
export function floorAt(lx, lz) {
  const s = sOfZ(lz);
  let f;
  if (s < 0) {
    f = RIM + 6 * noise(lx / 120, lz / 120);
  } else {
    const d = Math.abs(lx - cx(lz));
    // The rim starts beyond the widest wall face (the walls lean out above 150 m and their noise adds up to 8 m);
    // between the faces and this edge the wall boxes are the collision, so the ground stays at the canyon floor.
    const edge = width(s) / 2 + Math.max(0, wallH(s) - 150) * TAN3 + 8;
    f = d < edge ? canyonFloor(s) : rimAt(s) + 6 * noise(lx / 120, lz / 120);
  }
  if (PORT_FN) {
    const dx = Math.max(PX0 - lx, 0, lx - PX1);
    const dz = Math.max(PZ0 - lz, 0, lz - PZ1);
    const dist = Math.hypot(dx, dz);
    if (dist < 150) {
      const p = PORT_FN(lx, lz);
      f = p + (f - p) * smoothstep(0, 150, dist);
    }
  }
  const ice = icefallH(lx, lz);
  return ice > 0 ? Math.max(f, FLOOR_Y + ice) : f;
}

// ---- Step 9: wall collision boxes ----
export const BOX_MAX = 192;

const CELLS = Math.ceil(-Z_END / 8) + 1;
const FACE = new Float64Array(CELLS * 16); // per cell: 0..11 bands, 14..15 ledge

function buildFaces() {
  for (let ci = 0; ci < CELLS; ci++) {
    const za = -8 * (ci + 1);
    const sm = sOfZ(za + 4);
    const H = wallH(sm);
    for (let b = 0; 40 * b < H; b++) {
      const t0 = 40 * b, t1 = Math.min(H, t0 + 40);
      let rMin = Infinity, rMax = -Infinity, lMin = Infinity, lMax = -Infinity;
      for (let m = 0; m <= 4; m++) {
        const z = za + 2 * m;
        const s = sOfZ(z);
        for (let n = 0; ; n++) {
          let t = t0 + 5 * n;
          const last = t >= t1 - 1e-9;
          if (last) t = t1;
          const h = halfBase(s, t);
          const r = cx(z) + h, l = cx(z) - h;
          rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
          lMin = Math.min(lMin, l); lMax = Math.max(lMax, l);
          if (last) break;
        }
      }
      FACE[ci * 16 + 2 * b] = (rMin + rMax) / 2;
      FACE[ci * 16 + 2 * b + 1] = (lMin + lMax) / 2;
    }
    const hk = overhangH(sm);
    let rMin = Infinity, rMax = -Infinity, lMin = Infinity, lMax = -Infinity;
    for (let m = 0; m <= 4; m++) {
      const z = za + 2 * m;
      const s = sOfZ(z);
      for (let n = 0; n <= 4; n++) {
        const t = hk - 8 + 4 * n;
        const h = Math.max(width(s) / 2 - 18, halfBase(s, t) - overhang(s, t));
        const r = cx(z) + h, l = cx(z) - h;
        rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
        lMin = Math.min(lMin, l); lMax = Math.max(lMax, l);
      }
    }
    FACE[ci * 16 + 14] = (rMin + rMax) / 2;
    FACE[ci * 16 + 15] = (lMin + lMax) / 2;
  }
}
buildFaces(); // built once, at module load

function putBox(out, n, x0, y0, z0, x1, y1, z1) {
  const i = n * 6;
  out[i] = x0; out[i + 1] = y0; out[i + 2] = z0;
  out[i + 3] = x1; out[i + 4] = y1; out[i + 5] = z1;
}

// lx is part of the interface; the boxes depend on lz only.
export function wallBoxesAt(lx, lz, out) {
  let n = 0;
  const z0 = Math.floor(lz / 8) * 8;
  for (let c = -6; c <= 6; c++) {
    const za = z0 + 8 * c, zb = za + 8;
    if (za + 4 > 0) continue;
    const ci = -za / 8 - 1;
    if (ci >= CELLS) continue;
    const sm = sOfZ(za + 4);
    const H = wallH(sm), fl = canyonFloor(sm);
    for (let b = 0; 40 * b < H; b++) {
      const t0 = 40 * b, t1 = Math.min(H, t0 + 40);
      const fr = FACE[ci * 16 + 2 * b], fL = FACE[ci * 16 + 2 * b + 1];
      const ya = t0 === 0 ? fl - 10 : fl + t0, yb = fl + t1;
      if (n + 2 > BOX_MAX) return n;
      putBox(out, n++, fr, ya, za, fr + 60, yb, zb);
      putBox(out, n++, fL - 60, ya, za, fL, yb, zb);
    }
    const hk = overhangH(sm);
    if (hk + 8 <= H) {
      const fr = FACE[ci * 16 + 14], fL = FACE[ci * 16 + 15];
      if (n + 2 > BOX_MAX) return n;
      putBox(out, n++, fr, fl + hk - 8, za, fr + 60, fl + hk + 8, zb);
      putBox(out, n++, fL - 60, fl + hk - 8, za, fL, fl + hk + 8, zb);
    }
  }
  return n;
}
