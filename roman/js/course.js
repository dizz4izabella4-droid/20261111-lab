// 巨大構造物コース: structures.js(Gemini製+当たり判定修正)を、飛行テスト場(Range)と同じ口で使えるようにする
import * as THREE from 'three';
import { buildStructure as buildA } from './structures.js';
import { buildStructure as buildB, STRUCTURE_NAMES as NAMES_B } from './structures_b.js';
import { buildStructure as buildC, STRUCTURE_NAMES as NAMES_C } from './structures_c.js';
import { buildStructure as buildD, STRUCTURE_NAMES as NAMES_D } from './structures_d.js';
import { buildStructure as buildE, STRUCTURE_NAMES as NAMES_E } from './structures_e.js';
import { buildStructure as buildG, STRUCTURE_NAMES as NAMES_G } from './structures_g.js';   // [Claude 2026-12-09] 指示書11 着陸できる巨大隕石3種（Gemini製）
import { buildStructure as buildX, STRUCTURE_NAMES as NAMES_X } from './structures_x.js';   // [Claude 2026-12-09] 使い回しの構造物
const buildStructure = (n) => (NAMES_X.includes(n) ? buildX(n) : NAMES_G.includes(n) ? buildG(n) : NAMES_E.includes(n) ? buildE(n) : NAMES_D.includes(n) ? buildD(n) : NAMES_C.includes(n) ? buildC(n) : NAMES_B.includes(n) ? buildB(n) : buildA(n));

export const COURSES = {
  hakoniwa: { label: '箱庭（試作）' },   // [Claude追記 2026-12-09] 全部を1つの空間に並べる（hakoniwa.js）
  trench:  { label: 'トレンチ' },
  colony:  { label: 'コロニー内部' },
  colony_wings: { label: 'コロニー（太陽電池翼）' },   // [2026-12-09] パネル畑の部品を翼に再利用
  reactor: { label: '反応炉通路' },
  // solar（太陽光パネル畑）は没。部品は colony_wings の翼に再利用 [2026-12-09]
  wheel:   { label: '車輪ステーション' },
  rings:   { label: 'リング群' },
  carrier: { label: '母艦アルバトロス' },
  asteroids: { label: '小惑星帯' },
  wreck:   { label: '艦隊の残骸' },
  station: { label: '宇宙ステーション' },
  hangar:  { label: '母艦の格納庫' },
  lattice: { label: '立体格子の檻' },
  buoy:    { label: '中継ブイ' },
  depot:   { label: '補給基地' },
  cargo:   { label: '漂う貨物' },
  rockfield: { label: '隕石群' },
  shards:  { label: '破片群' },
  panels:  { label: '古いパネル群' },
  rock_slab:   { label: '平たい巨岩' },     // [Claude 2026-12-09] structures_g.js
  rock_canyon: { label: '割れ目の巨岩' },
  rock_tunnel: { label: 'トンネルの巨岩' },
};

export class StructureCourse {
  constructor(scene, name) {
    const r = buildStructure(name);
    this.name = name; this.label = COURSES[name].label;
    this.group = r.group; scene.add(this.group);
    // 細い物（柱・板・枠）はニアミス判定の対象にする
    this.boxes = r.boxes.map(({ b }) => ({ b, graze: Math.min(b[3] - b[0], b[4] - b[1], b[5] - b[2]) <= 30 }));
    this.gates = []; this.passed = 0;
    this.spawn = new THREE.Vector3(...r.spawn); this.bounds = r.bounds;
    // 機体は -Z が前。出発点が -Z 側にある構造物は +Z へ向ける
    this.yaw = (this.spawn.z < -1 && name !== 'colony') ? Math.PI : 0;
    if (NAMES_C.includes(name) || NAMES_D.includes(name) || NAMES_E.includes(name) || NAMES_G.includes(name)) this._tileBoxUV(100);
    this.pads = r.pads || null;   // [Claude 2026-12-09] 着陸面（structures_g）。着陸の動きはまだ無い
    this._applyTextures(name);
  }
  // [Claude追記] structures_c の箱は面ごとに UV が 0〜1 なので、画像が巨大な面に1枚だけ伸びる。ワールド寸法 tile(m) ごとに繰り返す UV に直す
  _tileBoxUV(tile) {
    const done = new Set();
    this.group.traverse(o => { const g = o.geometry; if (!o.isMesh || done.has(g)) return; done.add(g);
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i));
        const x = P.getX(i) / tile, y = P.getY(i) / tile, z = P.getZ(i) / tile;
        if (ax >= ay && ax >= az) U.setXY(i, z, y); else if (ay >= az) U.setXY(i, x, z); else U.setXY(i, x, y);
      }
      U.needsUpdate = true; });
  }
  _applyTextures(name) {
    // 構造物ごと・材質(色)ごとに画像を割り当てる。タイルは structures.js 側のUVで 100m/繰り返し
    const MAP = {
      trench:  { 0x9ca3af: 'metal_dark', 0xb4bac4: 'metal_dark', 0x6b7280: 'armor' },
      colony:  { 0xb4bac4: 'ivy_wall',   0x9ca3af: 'armor',      0x6b7280: 'rock' },
      reactor: { 0x9ca3af: 'pipes',      0x6b7280: 'metal_dark' },
      solar:   { 0xd1d5db: 'solar',      0x6b7280: 'metal_dark' },
      colony_wings: { 0xb4bac4: 'ivy_wall', 0x9ca3af: 'armor', 0x6b7280: 'rock', 0xd1d5db: 'solar', 0x7c8594: 'metal_dark' },
      wheel:   { 0x9ca3af: 'armor', 0xd1d5db: 'solar', 0xb4bac4: 'ivy_wall', 0x7c8594: 'metal_dark' },
      rings:   { 0x9ca3af: 'armor' },
      carrier: { 0x8a919c: 'armor', 0xb8bec7: 'deck', 0x9ca3af: 'metal_dark', 0x6b7280: 'metal_dark' },
      asteroids: { '*': 'rock' },
      station: { 0x9ca3af: 'armor', 0x7c8594: 'metal_dark', 0xb4bcc8: 'metal_dark', 0x6b7280: 'solar', 0xd1d5db: 'armor' },
      hangar:  { 0x7c8594: 'metal_dark', 0x6b7280: 'deck', 0x9ca3af: 'metal_dark', 0xd1d5db: 'armor', 0xb4bcc8: 'armor' },
      lattice: { 0x9ca3af: 'metal_dark', 0xb4bcc8: 'metal_dark', 0x7c8594: 'metal_dark', 0xd1d5db: 'armor' },
      buoy:    { 0x9ca3af: 'armor', 0x7c8594: 'metal_dark', 0xb4bcc8: 'metal_dark', 0x6b7280: 'solar', 0xd1d5db: 'armor' },
      depot:   { 0x9ca3af: 'armor', 0x7c8594: 'metal_dark', 0xb4bcc8: 'metal_dark', 0x6b7280: 'deck', 0xd1d5db: 'armor' },
      cargo:   { 0x7c8594: 'metal_dark', 0x9ca3af: 'armor', 0xb4bcc8: 'deck' },
      rockfield: { '*': 'rock' },
      rock_slab: { '*': 'rock' }, rock_canyon: { '*': 'rock' }, rock_tunnel: { '*': 'rock' },
      shards:  { 0x6b7280: 'armor', 0x7c8594: 'metal_dark', 0x9ca3af: 'metal_dark', 0xb4bcc8: 'armor' },
      panels:  { 0xb4bcc8: 'solar', 0xd1d5db: 'solar', 0x9ca3af: 'metal_dark', 0x7c8594: 'metal_dark' },
      wreck:   { 0x7b828e: 'armor', 0x8a919c: 'armor', 0x9ca3af: 'metal_dark', 0x6b7280: 'metal_dark', '*': 'armor' },
    }[name] || {};
    // 白っぽく飛びやすい組み合わせだけ少し暗くする
    const DIM = { wheelarmor: 0x8c8c8c, colony_wingsarmor: 0x7a7a7a, ringsarmor: 0x8c8c8c, trencharmor: 0xa0a0a0, carrierarmor: 0x6a6a6a, wreckarmor: 0x777777, shardsarmor: 0x777777, buoyarmor: 0x8c8c8c, depotarmor: 0x8c8c8c, depotdeck: 0x9a9a9a, cargoarmor: 0x8c8c8c, cargodeck: 0x9a9a9a, carrierdeck: 0x9a9a9a, stationarmor: 0x7c7c7c, hangararmor: 0x8c8c8c, latticemetal_dark: 0xb0b0b0, latticearmor: 0x8c8c8c };
    const loader = new THREE.TextureLoader();
    const cache = {};
    const tex = (n) => cache[n] || (cache[n] = (() => {
      const t = loader.load('textures/tex_' + n + '.webp');
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })());
    // [Claude追記] panels：YZ向きの板とアンカー箱が同じ色(0x9ca3af)なので、薄い板だけ別材質にして太陽光パネル柄の色(0xb4bcc8)へ振り分ける
    if (name === 'panels') this.group.traverse(o => { const q = o.geometry && o.geometry.parameters;
      if (o.isMesh && q && Math.min(q.width, q.height, q.depth) <= 6) { o.material = o.material.clone(); o.material.color.set(0xb4bcc8); } });
    const seen = new Set(); let panelInst = null;
    this.group.traverse(o => { const m = o.material; if (!m || seen.has(m)) return; seen.add(m);
      const key = MAP[m.color.getHex()] || MAP['*'];
      if (key) { m.map = tex(key); m.color.set(DIM[name + key] || 0xffffff); if (key === 'solar') panelInst = o; }
      // 内部は太陽光が届かないので、画像そのものを弱く自己発光させて見えるようにする
      m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.35 * (m.color.r || 1);   // 暗くした材質は自己発光も同じ比率で下げる
      if (key === 'pipes') { m.emissiveMap = tex('pipes_emissive'); m.emissiveIntensity = 1.0; }
      m.needsUpdate = true; });
    // 太陽光パネル：一部を「壊れた版」に差し替える（見た目だけ。当たり判定は同じ）
    if (name === 'solar' && panelInst && panelInst.isInstancedMesh) {
      const idx = []; for (let i = 0; i < panelInst.count; i++) if ((i * 7 + 3) % 4 === 0) idx.push(i);
      const bm = panelInst.material.clone(); bm.map = tex('solar_broken'); bm.emissiveMap = bm.map; bm.needsUpdate = true;
      const br = new THREE.InstancedMesh(panelInst.geometry, bm, idx.length);
      const mat = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
      idx.forEach((i, j) => { panelInst.getMatrixAt(i, mat); br.setMatrixAt(j, mat); panelInst.setMatrixAt(i, zero); });
      panelInst.instanceMatrix.needsUpdate = true; br.instanceMatrix.needsUpdate = true;
      this.group.add(br);
    }
  }
  resetGates() {}
  checkGates() { return false; }
}
