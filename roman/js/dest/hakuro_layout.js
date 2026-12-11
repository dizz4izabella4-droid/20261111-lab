// [2026-12-11] ノラ（Opus）案「ハクロ氷精製港」の配置データ（原本 src/layout.js をそのまま移した。最後の書き出しだけ ES モジュール向けに変えた）
const _root = {};
// ハクロ氷精製港 — 配置データ（モデル・当たり判定・航路・SVGの共通元）
// 単位 m。X=東（航路方向）、Y=上、Z=南(+)/北(-)。原点は溝の底の中央。
(function (root) {
  'use strict';

  // ---------- 決定的なノイズ ----------
  function hash(ix, iz) {
    let h = (ix * 374761393 + iz * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
  }
  function fbm(x, z) {
    let s = 0, a = 0.5, f = 1;
    for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; }
    return s / 0.9375; // 0..1
  }
  const sstep = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // 段丘（地層）：平らな棚と急な段差
  function strata(p, step) {
    const s = p / step, fl = Math.floor(s), f = s - fl;
    return (fl + sstep(0.62, 1.0, f)) * step;
  }

  // ---------- 主要寸法 ----------
  const L = {
    surfaceY: 40,
    trench: { x0: -400, x1: 400, halfW: 64, wallJitter: 5, rampX1: 520 },
    iceFace: { x0: -480, x1: -400, h: 60 },
    building: { x0: -270, x1: 270 },
    plinth: { z0: -96, z1: -60, h: 24, bayW: 28, bayH: 16, bayDepth: 30, bays: [-231, -165, -99, -33, 33, 99, 165, 231] },
    hood: { zFront: -56 },
    band: { z0: -96, z1: -70, y0: 24, y1: 44, winY0: 30, winY1: 36 },
    deck2: { z0: -104, z1: -96, y: 44 },
    vaults: [
      { name: '居住ヴォールト', x: -160, hw: 36, rise: 42, z0: -204, z1: -104, y0: 44, kind: 'habitat' },
      { name: '精製ヴォールト', x: 0, hw: 44, rise: 54, z0: -204, z1: -104, y0: 44, kind: 'refinery' },
      { name: '温室ヴォールト', x: 160, hw: 36, rise: 42, z0: -204, z1: -104, y0: 44, kind: 'greenhouse' },
    ],
    portals: { xs: [-250, -150, -50, 50, 150, 250], legZ: 54, legX: 12, legZd: 10, flareZ: 18, flareH: 10,
               beamY0: 72, beamY1: 86, beamHalfZ: 62, beamX: 10, braceZ: 36, braceY: 56 },
    runway: { z: 54, y0: 86, y1: 96, x0: -260, x1: 260 },
    iceBlock: { x0: -62, x1: -38, y0: 20, y1: 46, z0: 12, z1: 36 },
    trolley: { x0: -56, x1: -44, y0: 66, y1: 72, z0: 16, z1: 32 },
    fins: [-264, -132, 0, 132, 264],
    tube: { x: 330, halfW: 6, y0: 58, y1: 70, z0: -110, z1: 158, piers: [{ z: -56, y0: 0 }, { z: 56, y0: 0 }, { z: 104, y0: 40 }, { z: 140, y0: 40 }] },
    tower: { x: 330, z: 170, r: 12, y0: 40, y1: 170 },
    tanks: [{ x: 250, z: 140 }, { x: 250, z: 200 }, { x: 410, z: 140 }, { x: 410, z: 200 }].map(t => ({ ...t, y: 62, r: 15 })),
    tanker: { x0: 385, x1: 399, y0: 103, y1: 117, z0: 138, z1: 202 },
    shipEnvelopeR: 12,
    // 採氷面の前に転がる切り出し済み氷塊（中心x, z, 半径）
    chunks: [[-392, -30, 7], [-384, 8, 5], [-376, 34, 8], [-366, -12, 4], [-358, 22, 5], [-390, 42, 4.5], [-372, -42, 6], [-352, -36, 3.5]],
  };

  // ---------- 地形の高さ ----------
  function northH(x, z) {
    const d = -60 - z; // 基壇前面（Z=-60）からの距離
    const n1 = fbm(x * 0.011 + 11, z * 0.011 - 7), n2 = fbm(x * 0.07 + 3, z * 0.07 + 9);
    // 建物域の外：段丘状の崖
    const pOut = 40 + 55 * sstep(4, 44, d) + 55 * sstep(44, 170, d) + 35 * sstep(170, 270, d);
    const outH = strata(pOut + (n1 - 0.5) * 16, 17) + (n2 - 0.5) * 2.5;
    // 建物域：基壇の下0 → デッキ2の岩棚44 → ヴォールト床44／ヴォールト間64 → 背後は低い岩棚(約72)から崖へ
    let inH;
    if (d < 36) inH = 0;
    else if (d < 44) inH = 44;
    else if (d < 144) {
      inH = strata(64 + (n1 - 0.5) * 8, 9) + (n2 - 0.5) * 2;
      for (const v of L.vaults) {
        const m = 1 - sstep(v.hw - 1, v.hw + 2, Math.abs(x - v.x));
        inH = lerp(inH, 44, m);
      }
    } else {
      const p = 72 + 113 * sstep(175, 330, d);
      inH = strata(p + (n1 - 0.5) * 16, 18) + (n2 - 0.5) * 2.5;
    }
    const mIn = 1 - sstep(L.building.x1 - 2, L.building.x1 + 8, Math.abs(x));
    return lerp(outH, inH, mIn);
  }
  const craters = [[-250, 190, 55, 10], [80, 250, 38, 7], [-470, 250, 48, 8], [610, 180, 60, 10], [-90, 140, 22, 4], [170, 320, 30, 5]];
  function craterH(x, z) {
    let h = 0;
    for (const [cx, cz, r, dep] of craters) {
      const d = Math.hypot(x - cx, z - cz) / r;
      if (d < 1) h -= dep * (1 - d * d);
      h += dep * 0.25 * Math.exp(-(((d - 1) / 0.16) ** 2));
    }
    return h;
  }
  function southH(x, z) {
    const n = fbm(x * 0.025 - 3, z * 0.025 + 5);
    const keep = sstep(200, 225, x) * (1 - sstep(435, 460, x)) * sstep(95, 115, z) * (1 - sstep(225, 245, z)); // 係留塔まわりは平ら
    let h = L.surfaceY + ((n - 0.5) * 3 + (fbm(x * 0.006 + 40, z * 0.006) - 0.5) * 8 + craterH(x, z)) * (1 - keep);
    // 西の氷の尾根
    const ridge = sstep(-520, -480, x) * (1 - sstep(-402, -398, x)) * (1 - sstep(80, 140, Math.abs(z)));
    h = lerp(h, L.iceFace.h + (n - 0.5) * 6, ridge);
    return h;
  }
  function trenchFloor(x, z) {
    const n = fbm(x * 0.05, z * 0.05);
    if (x < L.trench.x0) {
      return lerp(L.surfaceY, L.iceFace.h, sstep(-525, -480, x)) + (n - 0.5) * 5;
    }
    if (x < L.trench.x1) return (n - 0.5) * 0.8;
    if (x < L.trench.rampX1) return L.surfaceY * (x - L.trench.x1) / (L.trench.rampX1 - L.trench.x1) + (n - 0.5) * 0.8;
    return L.surfaceY + (n - 0.5) * 3;
  }
  function H(x, z) {
    const az = Math.abs(z);
    const hw = L.trench.halfW + L.trench.wallJitter * fbm(x * 0.02 + (z < 0 ? 50 : 90), 0.5);
    const inZ = 1 - sstep(hw - 1.5, hw + 2.5, az);
    // 溝の西端（氷壁）は X=-400 で切り立つ
    let inner = trenchFloor(x, z);
    if (x > L.trench.x0 - 4 && x < L.trench.x0 + 4) {
      const t = sstep(L.trench.x0 - 2, L.trench.x0 + 2, x);
      inner = lerp(L.iceFace.h + (fbm(x * 0.05, z * 0.05) - 0.5) * 5, (fbm(x * 0.05, z * 0.05) - 0.5) * 0.8, t);
    }
    const outer = z < 0 ? northH(x, z) : southH(x, z);
    return lerp(outer, inner, inZ);
  }

  // ---------- 当たり判定 ----------
  function colliders() {
    const C = [];
    const box = (name, x0, x1, y0, y1, z0, z1) => C.push({ type: 'box', name, min: [x0, y0, z0], max: [x1, y1, z1] });
    const P = L.portals;
    P.xs.forEach((xc, i) => {
      const n = '門' + (i + 1);
      for (const s of [-1, 1]) {
        const zc = s * P.legZ;
        box(n + (s < 0 ? '北脚' : '南脚'), xc - P.legX / 2, xc + P.legX / 2, 0, P.beamY0, zc - P.legZd / 2, zc + P.legZd / 2);
        box(n + (s < 0 ? '北脚裾' : '南脚裾'), xc - P.legX / 2, xc + P.legX / 2, 0, P.flareH, zc - P.flareZ / 2, zc + P.flareZ / 2);
        const zi = s * (P.legZ - P.legZd / 2), zb = s * P.braceZ;
        box(n + (s < 0 ? '北方杖' : '南方杖'), xc - 4, xc + 4, P.braceY, P.beamY0, Math.min(zi, zb), Math.max(zi, zb));
      }
      box(n + '梁', xc - P.beamX / 2, xc + P.beamX / 2, P.beamY0, P.beamY1, -P.beamHalfZ, P.beamHalfZ);
    });
    for (const s of [-1, 1]) box(s < 0 ? '北走行トラス' : '南走行トラス', L.runway.x0, L.runway.x1, L.runway.y0, L.runway.y1 + 1.2, s * L.runway.z - 4, s * L.runway.z + 4);
    const ib = L.iceBlock; box('吊り氷塊', ib.x0, ib.x1, ib.y0, ib.y1, ib.z0, ib.z1);
    const tr = L.trolley; box('トロリー', tr.x0, tr.x1, tr.y0, tr.y1, tr.z0, tr.z1);
    box('吊りワイヤー', -53, -47, ib.y1, tr.y0, 21, 27);
    box('基壇（格納口・フード含む）', L.building.x0, L.building.x1, 0, L.plinth.h, L.plinth.z0, L.hood.zFront);
    box('帯状棟', L.building.x0, L.building.x1, L.band.y0, L.band.y1 + 1.5, L.band.z0, L.band.z1 + 3);
    L.fins.forEach((x, i) => box('放熱板' + (i + 1), x - 3.5, x + 3.5, 0, 34, -60, -50));
    L.vaults.forEach(v => box(v.name, v.x - v.hw - 3, v.x + v.hw + 3, v.y0, v.y0 + v.rise + 3, v.z0, v.z1 + 3));
    const t = L.tube;
    box('連絡チューブ', t.x - t.halfW - 1, t.x + t.halfW + 1, t.y0, t.y1 + 1, t.z0, t.z1);
    box('チューブ北駅', t.x - 12, t.x + 12, 52, 76, -122, -100);
    t.piers.forEach((p, i) => {
      box('チューブ橋脚' + (i + 1), t.x - 3, t.x + 3, p.y0, t.y0, p.z - 3, p.z + 3);
      box('チューブ橋脚頭' + (i + 1), t.x - 9, t.x + 9, t.y0 - 12, t.y0, p.z - 3, p.z + 3);
    });
    const tw = L.tower;
    box('係留塔', tw.x - tw.r - 6, tw.x + tw.r + 6, tw.y0, tw.y1 + 14, tw.z - tw.r - 6, tw.z + tw.r + 6);
    for (const a of towerArms()) box('係留腕', a.min[0], a.max[0], a.min[1], a.max[1], a.min[2], a.max[2]);
    const tk = L.tanker; box('民間タンカー', tk.x0, tk.x1, tk.y0, tk.y1, tk.z0, tk.z1);
    L.chunks.forEach((k, i) => C.push({ type: 'sphere', name: '床の氷塊' + (i + 1), c: [k[0], k[2] * 0.8, k[1]], r: k[2] }));
    L.tanks.forEach((k, i) => C.push({ type: 'sphere', name: '球形タンク' + (i + 1), c: [k.x, k.y, k.z], r: k.r + 0.5 }));
    return C;
  }
  function towerArms() {
    const tw = L.tower, out = [];
    const arms = [{ y: 110, ang: 0 }, { y: 110, ang: 120 }, { y: 140, ang: 240 }];
    for (const a of arms) {
      const r = a.ang * Math.PI / 180, len = 40;
      const xa = tw.x + Math.cos(r) * tw.r, za = tw.z + Math.sin(r) * tw.r;
      const xb = tw.x + Math.cos(r) * (tw.r + len), zb = tw.z + Math.sin(r) * (tw.r + len);
      out.push({ ang: a.ang, y: a.y, a: [xa, za], b: [xb, zb],
        min: [Math.min(xa, xb) - 3, a.y - 3, Math.min(za, zb) - 3], max: [Math.max(xa, xb) + 3, a.y + 3, Math.max(za, zb) + 3] });
    }
    return out;
  }

  // ---------- 航路 ----------
  const route = [
    [-620, 130, 0], [-430, 95, -5], [-330, 42, 0], [-250, 32, 0], [-150, 30, -10], [-50, 30, -24],
    [50, 30, -8], [150, 28, 8], [250, 28, 0], [330, 26, 0], [440, 52, 0], [620, 135, -20],
  ];
  const routeLabels = ['P0 進入', 'P1 氷壁越え', 'P2 降下', 'P3 門1', 'P4 門2', 'P5 門3', 'P6 門4', 'P7 門5', 'P8 門6', 'P9 チューブ下', 'P10 斜路', 'P11 離脱'];
  // 中心型 Catmull-Rom（端点は複製）
  function routePoint(u) {
    const n = route.length - 1;
    const s = Math.min(n - 1e-9, Math.max(0, u * n));
    const i = Math.floor(s), t = s - i;
    const p0 = route[Math.max(0, i - 1)], p1 = route[i], p2 = route[i + 1], p3 = route[Math.min(n, i + 2)];
    const out = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      out[k] = 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
    }
    return out;
  }
  function routeSamples(step) {
    // 弧長でほぼ等間隔にサンプル
    const dense = [];
    for (let i = 0; i <= 4000; i++) dense.push(routePoint(i / 4000));
    const out = [dense[0]]; let acc = 0, len = 0;
    for (let i = 1; i < dense.length; i++) {
      const a = dense[i - 1], b = dense[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      acc += d; len += d;
      if (acc >= step) { out.push(b); acc = 0; }
    }
    return { pts: out, length: len };
  }

  const API = { L, H, fbm, sstep, lerp, colliders, towerArms, route, routeLabels, routePoint, routeSamples };
  root.HAKURO = API;
})(_root);

export default _root.HAKURO;
