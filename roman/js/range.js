import * as THREE from 'three';

// 飛行テスト場: 距離感と操縦感を確かめるための、グリッド付きの単純な構造物群。
// 1マス=10m、太い線=100m。座標は「コース上の距離 s（m）」で配置し、-Z 方向へ伸びる。
// 衝突は全て軸平行の箱（AABB）との球判定なので、見た目と当たりが一致する。

export const RANGE_Z0 = -4000;       // コース開始点（母艦から離すため）
const CELL = 100;                    // テクスチャ1枚 = 100m
const SLAB = 210, SLAB_Y = 160;      // 回廊の外殻（外側へ抜けられないよう厚くする）

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function gridTextures() {
  const N = 1024, step = N / 10;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d')]; };
  const [cc, c] = mk(), [ec, e] = mk();
  c.fillStyle = '#161c24'; c.fillRect(0, 0, N, N);
  e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  // faint noise so large flat faces still show motion parallax
  const r = mulberry32(7);
  for (let i = 0; i < 2600; i++) { const v = 20 + (r() * 22 | 0); c.fillStyle = `rgb(${v},${v + 4},${v + 10})`; c.fillRect(r() * N, r() * N, 3 + r() * 14, 3 + r() * 14); }
  const line = (ctx, col, w, pos, wrap) => { ctx.fillStyle = col; ctx.fillRect(pos - w / 2, 0, w, N); ctx.fillRect(0, pos - w / 2, N, w); if (wrap) { ctx.fillRect(N - w / 2, 0, w / 2, N); ctx.fillRect(0, N - w / 2, N, w / 2); } };
  for (let i = 1; i < 10; i++) line(e, i === 5 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.26)', i === 5 ? 3 : 2, i * step);
  for (let i = 1; i < 10; i++) line(c, '#2c3846', 2, i * step);
  line(e, '#fff', 9, 0, true);        // 100m 線（タイル境界）
  line(c, '#4a5d73', 9, 0, true);
  const map = new THREE.CanvasTexture(cc), em = new THREE.CanvasTexture(ec);
  for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
  return { map, em };
}

function boxMesh(b, mat) {
  const w = b[3] - b[0], h = b[4] - b[1], d = b[5] - b[2];
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // px nx py ny pz nz
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / CELL, uv.getY(k) * dims[f][1] / CELL); }
  const m = new THREE.Mesh(g, mat);
  m.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// [Claude追記 2026-12-09] 箱庭の F4（グリッド柄に切り替え）で使う、テスト場と同じ柄の材質（1つを共有）
let _gridMat = null;
export function gridMaterial() {
  if (_gridMat) return _gridMat;
  const { map, em } = gridTextures();
  return (_gridMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map, emissiveMap: em, emissive: new THREE.Color(0x28c0ff), emissiveIntensity: 1.0, roughness: 0.85, metalness: 0.1 }));
}

export class Range {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.boxes = [];   // { b:[x0,y0,z0,x1,y1,z1], graze }
    this.gates = [];
    const { map, em } = gridTextures();
    const mat = (color, k) => new THREE.MeshStandardMaterial({ color: 0xffffff, map, emissiveMap: em, emissive: new THREE.Color(color), emissiveIntensity: k, roughness: 0.85, metalness: 0.1 });
    const mCorr = mat(0x28c0ff, 1.0), mPil = mat(0xff8a28, 0.9), mEnd = mat(0xc8d4e8, 0.7);
    const Z = (s) => RANGE_Z0 - s;
    const add = (b, m, graze) => { this.boxes.push({ b, graze }); this.group.add(boxMesh(b, m)); };

    // ---- 1) 回廊: 幅が段階的に狭くなる（広 → 中 → 狭）。壁との距離感と、狭所の通過感を見る
    const tube = (s0, s1, hw, hh) => {
      const z0 = Z(s0), z1 = Z(s1);
      add([-SLAB, -SLAB_Y, z1, -hw, SLAB_Y, z0], mCorr, false);
      add([hw, -SLAB_Y, z1, SLAB, SLAB_Y, z0], mCorr, false);
      add([-hw, -SLAB_Y, z1, hw, -hh, z0], mCorr, false);
      add([-hw, hh, z1, hw, SLAB_Y, z0], mCorr, false);
    };
    this.sections = [[200, 1400, 130, 100], [1400, 2400, 75, 60], [2400, 3200, 40, 35]];
    for (const s of this.sections) tube(...s);

    // ---- 2) 柱の林: 1400m × 1120m に縦柱。隙間を縫って抜ける
    const r = mulberry32(2026);
    this.pillarCount = 0;
    for (let row = 0; row < 11; row++) for (let col = 0; col < 9; col++) {
      const s = 3500 + row * 140 + (r() - 0.5) * 70, x = -560 + col * 140 + (r() - 0.5) * 70;
      const w = 30 + r() * 30, d = 30 + r() * 30;
      add([x - w / 2, -600, Z(s) - d / 2, x + w / 2, 600, Z(s) + d / 2], mPil, true); this.pillarCount++;
    }

    // ---- 3) ゲート列: 12枚。開口90m角、少しずつ左右上下にずれる
    const ho = 45, bt = 22, gd = 22;
    for (let i = 0; i < 12; i++) {
      const s = 5400 + i * 250, cx = 90 * Math.sin(i * 0.8), cy = 60 * Math.sin(i * 0.55 + 1), zc = Z(s);
      const gm = mat(0xff30c8, 1.9);
      const z0 = zc - gd / 2, z1 = zc + gd / 2;
      add([cx - ho - bt, cy + ho, z0, cx + ho + bt, cy + ho + bt, z1], gm, true);
      add([cx - ho - bt, cy - ho - bt, z0, cx + ho + bt, cy - ho, z1], gm, true);
      add([cx - ho - bt, cy - ho, z0, cx - ho, cy + ho, z1], gm, true);
      add([cx + ho, cy - ho, z0, cx + ho + bt, cy + ho, z1], gm, true);
      this.gates.push({ z: zc, cx, cy, ho, mat: gm, passed: false });
    }
    // ---- 4) 終端壁
    add([-700, -700, Z(8900), 700, 700, Z(8820)], mEnd, false);
    this.passed = 0;
  }

  resetGates() { this.passed = 0; for (const g of this.gates) { g.passed = false; g.mat.emissive.set(0xff30c8); g.mat.emissiveIntensity = 1.9; } }

  /** 前フレームの位置 → 現在位置でゲート面を通過したか。新規通過数を返す */
  checkGates(prev, cur) {
    let n = 0;
    for (const g of this.gates) {
      if (g.passed || !((prev.z - g.z) * (cur.z - g.z) <= 0) || prev.z === cur.z) continue;
      const t = (g.z - prev.z) / (cur.z - prev.z);
      const x = prev.x + (cur.x - prev.x) * t, y = prev.y + (cur.y - prev.y) * t;
      if (Math.abs(x - g.cx) < g.ho && Math.abs(y - g.cy) < g.ho) { g.passed = true; g.mat.emissive.set(0x30ff80); this.passed++; n++; }
    }
    return n;
  }

  /** 点 p から箱 b までの最近接点を out に入れ、距離を返す。内部なら 0 */
  static closest(b, p, out) {
    out.set(Math.min(Math.max(p.x, b[0]), b[3]), Math.min(Math.max(p.y, b[1]), b[4]), Math.min(Math.max(p.z, b[2]), b[5]));
    return out.distanceTo(p);
  }
}
