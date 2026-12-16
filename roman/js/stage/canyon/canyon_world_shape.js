// Layer 2 (world): Ice canyon shape of the "canyon" stage (WHITE VEIN).
// Pure functions, seeded and repeatable. Reads all numbers from canyon_config.js.

import { CONFIG } from './canyon_config.js';

const NC = CONFIG.noise;
const CO = CONFIG.coords;
const SH = CONFIG.shape;
const CL = SH.centreline;
const AT = SH.arcTable;
const WD = SH.width;
const WH = SH.wallH;
const FL = SH.floor;
const OH = SH.overhang;
const CK = SH.crack;
const WL = SH.wall;
const IF = SH.icefall;
const WB = SH.wallBoxes;

// ---- Step 1: noise ----
export const SEED = CONFIG.seed;

function fract(v) { return v - Math.floor(v); }

export function hash1(i) {
  return fract(Math.sin(i * NC.hash1Mul + SEED * NC.hash1SeedMul) * NC.hashScale);
}

export function hash2(i, j) {
  return fract(Math.sin(i * NC.hash2MulI + j * NC.hash2MulJ + SEED * NC.hash2SeedMul) * NC.hashScale);
}

export function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (NC.smoothA - 2 * t);
}

// Value noise in [0, 1]. 1D when b is undefined, else 2D.
export function noise(a, b) {
  if (b === undefined) {
    const i = Math.floor(a);
    const f = a - i;
    const u = f * f * (NC.smoothA - 2 * f);
    return hash1(i) + (hash1(i + 1) - hash1(i)) * u;
  }
  const i = Math.floor(a), j = Math.floor(b);
  const fx = a - i, fy = b - j;
  const ux = fx * fx * (NC.smoothA - 2 * fx), uy = fy * fy * (NC.smoothA - 2 * fy);
  const h00 = hash2(i, j), h10 = hash2(i + 1, j);
  const h01 = hash2(i, j + 1), h11 = hash2(i + 1, j + 1);
  const lo = h00 + (h10 - h00) * ux;
  const hi = h01 + (h11 - h01) * ux;
  return lo + (hi - lo) * uy;
}

// ---- Step 2: constants ----
export const S_END = CO.sEnd;
export const RIM = CO.rim;
export const PORT_Z = CO.portZ;
export const FINISH_Z = CO.finishZ;
export const FLOOR_Y = CO.floorY;
export const Z_END = CO.zEnd;

// ---- Step 3: centreline and arc length ----
export function cx(z) {
  return CL.amp1 * Math.sin(z / CL.period1) + CL.amp2 * Math.sin(z / CL.period2 + CL.phase2);
}

const ST_N = AT.count;
const ST = new Float64Array(ST_N); // arc length at z = -step * i
for (let i = 1; i < ST_N; i++) {
  const z = -AT.step * i;
  ST[i] = ST[i - 1] + Math.hypot(AT.step, cx(z) - cx(z + AT.step));
}

export function sOfZ(z) {
  if (z >= 0) return -z;
  const u = -z / AT.step;
  if (u >= AT.lastIdx) return ST[AT.lastIdx] + (u - AT.lastIdx) * AT.step;
  const k = Math.floor(u);
  return ST[k] + (ST[k + 1] - ST[k]) * (u - k);
}

export function zOfS(s) {
  if (s <= 0) return -s;
  if (s >= ST[AT.lastIdx]) return Z_END - (s - ST[AT.lastIdx]);
  let lo = 0, hi = AT.lastIdx; // ST[lo] <= s < ST[hi]
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ST[mid] <= s) lo = mid; else hi = mid;
  }
  return -AT.step * (lo + (s - ST[lo]) / (ST[lo + 1] - ST[lo]));
}

// ---- Step 4: width, wall height, rim, floor ----
export function width(s) {
  if (s < 0) return 0;
  if (s < WD.sMouthEnd) return WD.wMouthStart + WD.wMouthDelta * s / WD.sMouthEnd;
  if (s < WD.sS1End) {
    const w1 = WD.wS1Base + WD.wS1Amp * Math.sin(s / WD.wS1Period);
    const a = WD.wS1BlendStart + (w1 - WD.wS1BlendStart) * smoothstep(WD.sS1BlendIn0, WD.sS1BlendIn1, s);
    return a + (WD.wS2Start - a) * smoothstep(WD.sS1BlendOut0, WD.sS1BlendOut1, s);
  }
  if (s < WD.sS2NarrowEnd) return WD.wS2Start + (WD.wS2Narrow - WD.wS2Start) * (s - WD.sS1End) / WD.sS2NarrowSpan;
  if (s < WD.sS2HoldEnd) return WD.wS2Narrow;
  if (s < WD.sS2End) return WD.wS2Narrow + WD.wS2WidenDelta * (s - WD.sS2HoldEnd) / WD.sS2WidenSpan;
  if (s < WD.sS3End) {
    const w3 = WD.wS3Base + WD.wS3Amp * (0.5 + 0.5 * Math.sin(s / WD.wS3Period));
    return WD.wS3Base + (w3 - WD.wS3Base) * smoothstep(WD.sS2End, WD.sS3BlendIn1, s);
  }
  if (s < WD.sBasinEnd) {
    const w9 = WD.wS3Base + WD.wS3Amp * (0.5 + 0.5 * Math.sin(WD.sS3End / WD.wS3Period));
    return w9 + (WD.wBasin - w9) * smoothstep(WD.sS3End, WD.sBasinEnd, s);
  }
  return WD.wBasin;
}

export function wallH(s) {
  if (s < WH.sLowEnd) return WH.hLow;
  if (s < WH.sBasinStart) return WH.hLow + WH.hStep * smoothstep(WH.sLowEnd, WH.sStepEnd, s);
  return Math.max(WH.hBasinMin, WH.hBasinStart - WH.hBasinDrop * (s - WH.sBasinStart) / WH.sBasinDropSpan);
}

export function rimAt(s) { return s < 0 ? RIM : FLOOR_Y + wallH(s); }

export function canyonFloor(s) {
  return FLOOR_Y + FL.driftAmp * noise(s / FL.driftScale) * (1 - smoothstep(FL.sFlatStart, FL.sFlatEnd, s));
}

// ---- Step 5: wall profile (t = height above the canyon floor) ----
export function overhang(s, t) {
  const k = Math.floor(s / OH.segLen);
  const hk = OH.hBase + OH.hSpan * hash1(k);
  const dk = OH.dBase + OH.dSpan * hash1(k + OH.seedOffset);
  return dk * Math.max(0, 1 - Math.abs(t - hk) / OH.halfHeight);
}

export function overhangH(s) { return OH.hBase + OH.hSpan * hash1(Math.floor(s / OH.segLen)); }

export function crack(s) {
  const c = Math.floor(s / CK.segLen);
  const center = c * CK.segLen + CK.pad + CK.span * hash1(c + CK.seedOffset);
  return Math.abs(s - center) < CK.halfWidth ? CK.depth : 0;
}

const TAN3 = Math.tan(WL.leanDeg * Math.PI / WL.degPerHalfTurn);

export function halfBase(s, t) {
  return width(s) / 2 + (t > WL.leanStartT ? (t - WL.leanStartT) * TAN3 : 0)
    + WL.noiseAmp * noise(s / WL.noiseScaleS, t / WL.noiseScaleT);
}

export function halfOpen(s, t) {
  return Math.max(width(s) / 2 - WL.minInset, halfBase(s, t) - overhang(s, t)) - crack(s);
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
  if (s < IF.sStart) return 0;
  const u = Math.min(1, (s - IF.sStart) / IF.sSpan);
  const e = smoothstep(0, IF.edgeBlend, u);
  return IF.maxH * smoothstep(0, 1, u) + e * (
    IF.noise1Amp * noise(lx / IF.noise1Scale, lz / IF.noise1Scale)
    + IF.noise2Amp * noise(lx / IF.noise2Scale, lz / IF.noise2Scale)
    + IF.ridgeAmp * Math.max(0, noise(lx / IF.ridgeScale, lz / IF.ridgeScale) - IF.ridgeThreshold)
  );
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
    f = RIM + FL.rimNoiseAmp * noise(lx / FL.rimNoiseScale, lz / FL.rimNoiseScale);
  } else {
    const d = Math.abs(lx - cx(lz));
    const edge = width(s) / 2 + Math.max(0, wallH(s) - WL.leanStartT) * TAN3 + WL.noiseAmp;
    f = d < edge ? canyonFloor(s) : rimAt(s) + FL.rimNoiseAmp * noise(lx / FL.rimNoiseScale, lz / FL.rimNoiseScale);
  }
  if (PORT_FN) {
    const dx = Math.max(PX0 - lx, 0, lx - PX1);
    const dz = Math.max(PZ0 - lz, 0, lz - PZ1);
    const dist = Math.hypot(dx, dz);
    if (dist < FL.portBlendDist) {
      const p = PORT_FN(lx, lz);
      f = p + (f - p) * smoothstep(0, FL.portBlendDist, dist);
    }
  }
  const ice = icefallH(lx, lz);
  return ice > 0 ? Math.max(f, FLOOR_Y + ice) : f;
}

// [2026-12-14] 壁の帯（壁・谷底・縁のリップを1枚で描く wall segments）が覆う範囲か。
//   雪原（Clipmap）の粗い網目は幅の狭い谷を表せず、谷の上に雪の面を張って壁を埋めてしまう（白い雪原に壁がリボンのように浮く）。
//   この範囲では雪原を描かない（canyon_world.js が雪原の材質で discard する）。pad は縁のリップ（rimLipWidth 20m）の内側に収める
export function wallStripCovers(lx, lz, pad = 0) {
  const s = sOfZ(lz);
  if (s < 0 || s > WALL_S_END) return false;
  const edge = width(s) / 2 + Math.max(0, wallH(s) - WL.leanStartT) * TAN3 + WL.noiseAmp;
  return Math.abs(lx - cx(lz)) < edge + pad;
}
const WALL_S_END = CONFIG.world.segments.count * CONFIG.world.segments.len;
export { WALL_S_END };

// [2026-12-16] 雪原（Clipmap）に焼く高さ。本人「万里の長城みたいに雪原の上に回廊ができてる」「透明になったり」「遠景の壁も飛び出したり」。
//   雪原は 24km を 1024 点（スマホ 512 点）で焼いた粗い面なので、floorAt（谷底 y≈40 を含む）をそのまま焼くと、
//   谷の両脇の雪が谷底へ向かって大きく沈み（遠くほど網目が粗く沈みも広い）、縁のリップと壁の上端が雪より上に突き出していた。
//   壁の帯が覆う範囲（谷の中は雪原の材質で捨てる）では、谷底の代わりに縁の高さ（rimAt＋縁の凹凸）を焼き、雪原を谷の縁まで平らに保つ。
//   当たり判定・地面の高さは floorAt のまま。壁の帯の終わり（谷が盆地へ開く所）の手前 PLATEAU_TAPER m は元の floorAt に戻す（白い坂が谷をふさがないように）。
const PLATEAU_TAPER = 150;
export function plateauAt(lx, lz) {
  const s = sOfZ(lz);
  if (s >= 0 && s < WALL_S_END - PLATEAU_TAPER && wallStripCovers(lx, lz, 0)) {
    return rimAt(s) + FL.rimNoiseAmp * noise(lx / FL.rimNoiseScale, lz / FL.rimNoiseScale);
  }
  return floorAt(lx, lz);
}

// ---- Step 9: wall collision boxes ----
export const BOX_MAX = WB.boxMax;

const CELLS = Math.ceil(-Z_END / WB.cellStep) + 1;
const FACE = new Float64Array(CELLS * WB.stride); // per cell: 0..11 bands, 14..15 ledge

function buildFaces() {
  for (let ci = 0; ci < CELLS; ci++) {
    const za = -WB.cellStep * (ci + 1);
    const sm = sOfZ(za + WB.halfCell);
    const H = wallH(sm);
    for (let b = 0; WB.bandH * b < H; b++) {
      const t0 = WB.bandH * b, t1 = Math.min(H, t0 + WB.bandH);
      let rMin = Infinity, rMax = -Infinity, lMin = Infinity, lMax = -Infinity;
      for (let m = 0; m <= WB.sampleZSteps; m++) {
        const z = za + WB.sampleZStep * m;
        const s = sOfZ(z);
        for (let n = 0; ; n++) {
          let t = t0 + WB.sampleTStep * n;
          const last = t >= t1 - WB.eps;
          if (last) t = t1;
          const h = halfBase(s, t);
          const r = cx(z) + h, l = cx(z) - h;
          rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
          lMin = Math.min(lMin, l); lMax = Math.max(lMax, l);
          if (last) break;
        }
      }
      FACE[ci * WB.stride + 2 * b] = (rMin + rMax) / 2;
      FACE[ci * WB.stride + 2 * b + 1] = (lMin + lMax) / 2;
    }
    const hk = overhangH(sm);
    let rMin = Infinity, rMax = -Infinity, lMin = Infinity, lMax = -Infinity;
    for (let m = 0; m <= WB.sampleZSteps; m++) {
      const z = za + WB.sampleZStep * m;
      const s = sOfZ(z);
      for (let n = 0; n <= WB.ledgeSteps; n++) {
        const t = hk - WB.ledgeHalfH + WB.ledgeStep * n;
        const h = Math.max(width(s) / 2 - WL.minInset, halfBase(s, t) - overhang(s, t));
        const r = cx(z) + h, l = cx(z) - h;
        rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
        lMin = Math.min(lMin, l); lMax = Math.max(lMax, l);
      }
    }
    FACE[ci * WB.stride + WB.ledgeSlotR] = (rMin + rMax) / 2;
    FACE[ci * WB.stride + WB.ledgeSlotL] = (lMin + lMax) / 2;
  }
}
buildFaces(); // built once, at module load

function putBox(out, n, x0, y0, z0, x1, y1, z1) {
  const i = n * WB.boxFloats;
  out[i] = x0; out[i + 1] = y0; out[i + 2] = z0;
  out[i + 3] = x1; out[i + 4] = y1; out[i + 5] = z1;
}

// lx is part of the interface; the boxes depend on lz only.
export function wallBoxesAt(lx, lz, out) {
  let n = 0;
  const z0 = Math.floor(lz / WB.cellStep) * WB.cellStep;
  for (let c = -WB.cellRange; c <= WB.cellRange; c++) {
    const za = z0 + WB.cellStep * c, zb = za + WB.cellStep;
    if (za + WB.halfCell > 0) continue;
    const ci = -za / WB.cellStep - 1;
    if (ci >= CELLS) continue;
    const sm = sOfZ(za + WB.halfCell);
    const H = wallH(sm), fl = canyonFloor(sm);
    for (let b = 0; WB.bandH * b < H; b++) {
      const t0 = WB.bandH * b, t1 = Math.min(H, t0 + WB.bandH);
      const fr = FACE[ci * WB.stride + 2 * b], fL = FACE[ci * WB.stride + 2 * b + 1];
      const ya = t0 === 0 ? fl - WB.floorPad : fl + t0, yb = fl + t1;
      if (n + 2 > BOX_MAX) return n;
      putBox(out, n++, fr, ya, za, fr + WB.boxDepth, yb, zb);
      putBox(out, n++, fL - WB.boxDepth, ya, za, fL, yb, zb);
    }
    const hk = overhangH(sm);
    if (hk + WB.ledgeHalfH <= H) {
      const fr = FACE[ci * WB.stride + WB.ledgeSlotR], fL = FACE[ci * WB.stride + WB.ledgeSlotL];
      if (n + 2 > BOX_MAX) return n;
      putBox(out, n++, fr, fl + hk - WB.ledgeHalfH, za, fr + WB.boxDepth, fl + hk + WB.ledgeHalfH, zb);
      putBox(out, n++, fL - WB.boxDepth, fl + hk - WB.ledgeHalfH, za, fL, fl + hk + WB.ledgeHalfH, zb);
    }
  }
  return n;
}
