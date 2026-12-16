// 巨大構造物コース: structures.js(Gemini製+当たり判定修正)を、飛行テスト場(Range)と同じ口で使えるようにする
import * as THREE from 'three';
import { buildStructure as buildA } from './structures.js';
import { buildStructure as buildB, STRUCTURE_NAMES as NAMES_B } from './structures_b.js';
import { buildStructure as buildC, STRUCTURE_NAMES as NAMES_C } from './structures_c.js';
import { buildStructure as buildD, STRUCTURE_NAMES as NAMES_D } from './structures_d.js';
import { buildStructure as buildE, STRUCTURE_NAMES as NAMES_E } from './structures_e.js';
import { buildStructure as buildG, STRUCTURE_NAMES as NAMES_G } from './structures_g.js';   // [Claude 2026-12-09] 指示書11 着陸できる巨大隕石3種（Gemini製）
import { buildStructure as buildX, STRUCTURE_NAMES as NAMES_X } from './structures_x.js';
import { buildStructure as buildJ, STRUCTURE_NAMES as NAMES_J } from './structures_j.js';   // [Claude 2026-12-11] 指示書29 旧施設跡・採掘跡・組立工場の外観（Gemini製。静的な背景のみ）
import { buildStructure as buildI, STRUCTURE_NAMES as NAMES_I } from './structures_i.js';   // [Claude 2026-12-11] 指示書27 敵の前線母艦（Gemini製。ミッション01の標的）
import { buildStructure as buildK, STRUCTURE_NAMES as NAMES_K } from './structures_k.js';   // [Claude 2026-12-11] 指示書39 軌道照射砲（Gemini製。初回任務の標的）
import { buildStructure as buildH, STRUCTURE_NAMES as NAMES_H } from './structures_h.js';   // [Claude 2026-12-10] 指示書26 人工惑星（Gemini製）   // [Claude 2026-12-09] 使い回しの構造物
const buildStructure = (n) => (NAMES_K.includes(n) ? buildK(n) : NAMES_J.includes(n) ? buildJ(n) : NAMES_I.includes(n) ? buildI(n) : NAMES_H.includes(n) ? buildH(n) : NAMES_X.includes(n) ? buildX(n) : NAMES_G.includes(n) ? buildG(n) : NAMES_E.includes(n) ? buildE(n) : NAMES_D.includes(n) ? buildD(n) : NAMES_C.includes(n) ? buildC(n) : NAMES_B.includes(n) ? buildB(n) : buildA(n));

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
  // [Claude 2026-12-10] 人工惑星（structures_h.js）。6つは同じ座標で重ねて1つの惑星になる
  pl_core:   { label: '人工惑星（本体）' },
  pl_trench: { label: '人工惑星' },
  pl_city:   { label: '人工惑星：街' },
  pl_port:   { label: '人工惑星：港' },
  pl_spires: { label: '人工惑星：尖塔' },
  pl_array:  { label: '人工惑星：アンテナ林' },
  tgt_relay: { label: '中継施設' },
  ruin_outpost: { label: '旧施設跡' },   // [Claude 2026-12-11] structures_j.js（見た目だけ。ゲームの進行には使わない）
  ruin_mine: { label: '採掘跡' },
  ruin_foundry: { label: '組立工場' },
  enemy_carrier: { label: '敵の前線母艦' },   // [Claude 2026-12-11] structures_i.js
  orbital_cannon: { label: '軌道照射砲' },     // [Claude 2026-12-11] structures_k.js（初回任務だけに出す）
};

export class StructureCourse {
  constructor(scene, name) {
    const r = buildStructure(name);
    this.name = name; this.label = COURSES[name].label;
    this.group = r.group; scene.add(this.group);
    // 細い物（柱・板・枠）はニアミス判定の対象にする
    this.boxes = r.boxes.map(({ b, core }) => (core ? { b, graze: Math.min(b[3] - b[0], b[4] - b[1], b[5] - b[2]) <= 30, core: true } : { b, graze: Math.min(b[3] - b[0], b[4] - b[1], b[5] - b[2]) <= 30 }));   // [2026-12-11] core（核）の印を残す（初回任務）
    if (r.muzzle) this.muzzle = r.muzzle; if (r.emitters) this.emitters = r.emitters;   // [2026-12-11] 軌道照射砲：砲口と防衛射撃の出る点
    this.gates = []; this.passed = 0;
    this.spawn = new THREE.Vector3(...r.spawn); this.bounds = r.bounds;
    // 機体は -Z が前。出発点が -Z 側にある構造物は +Z へ向ける
    this.yaw = (this.spawn.z < -1 && name !== 'colony') ? Math.PI : 0;
    if (NAMES_C.includes(name) || NAMES_D.includes(name) || NAMES_E.includes(name) || NAMES_G.includes(name) || NAMES_H.includes(name) || NAMES_I.includes(name) || NAMES_J.includes(name) || NAMES_K.includes(name)) this._tileBoxUV(100);
    this.pads = r.pads || null;   // [Claude 2026-12-09] 着陸面（structures_g）。着陸の動きはまだ無い
    this._applyTextures(name);
    // [Claude 2026-12-11] 敵母艦のコア（core:true の箱＝無地の明るい材質）を橙に光らせる。見た目だけ。ミッション側で明滅させてよい
    if (name === 'enemy_carrier' || name === 'orbital_cannon') this.group.traverse(o => { if (o.isMesh && o.material && o.material.color.getHex() === 0xd1d5db) {
      o.material.color.set(0xffc080); o.material.map = null; o.material.emissive = new THREE.Color(0xff6a1a); o.material.emissiveMap = null; o.material.emissiveIntensity = 1.1; o.material.needsUpdate = true; } });
    if (this.pads) this._padDecals();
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
      trench:  { 0x9ca3af: 'trench_concrete', 0xb4bac4: 'trench_concrete', 0x6b7280: 'armor' },
      colony:  { 0xb4bac4: 'ivy_wall',   0x9ca3af: 'colony_hull', 0x6b7280: 'rock' },
      reactor: { 0x9ca3af: 'pipes',      0x6b7280: 'reactor_wall' },
      solar:   { 0xd1d5db: 'solar',      0x6b7280: 'metal_dark' },
      colony_wings: { 0xb4bac4: 'ivy_wall', 0x9ca3af: 'colony_hull', 0x6b7280: 'rock', 0xd1d5db: 'solar', 0x7c8594: 'metal_dark' },
      wheel:   { 0x9ca3af: 'station_panel', 0xd1d5db: 'solar', 0xb4bac4: 'ivy_wall', 0x7c8594: 'metal_dark' },
      rings:   { 0x9ca3af: 'ring_metal' },
      carrier: { 0x8a919c: 'carrier_hull', 0xb8bec7: 'carrier_deck', 0x9ca3af: 'metal_dark', 0x6b7280: 'metal_dark' },
      asteroids: { '*': 'asteroid_rock' },
      station: { 0x9ca3af: 'station_panel', 0x7c8594: 'station_truss', 0xb4bcc8: 'station_truss', 0x6b7280: 'solar', 0xd1d5db: 'station_panel' },
      hangar:  { 0x7c8594: 'metal_dark', 0x6b7280: 'hangar_plates',   // [2026-12-16] 床：ambientCG MetalPlates016B（CC0）。元は hangar_floor
                0x9ca3af: 'metal_dark', 0xd1d5db: 'armor', 0xb4bcc8: 'armor' },
      lattice: { 0x9ca3af: 'lattice_steel', 0xb4bcc8: 'lattice_steel', 0x7c8594: 'lattice_steel', 0xd1d5db: 'lattice_steel' },
      buoy:    { 0x9ca3af: 'antenna_white', 0x7c8594: 'metal_dark', 0xb4bcc8: 'buoy_orange', 0x6b7280: 'solar', 0xd1d5db: 'antenna_white' },
      depot:   { 0x9ca3af: 'fuel_tank', 0x7c8594: 'metal_dark', 0xb4bcc8: 'depot_container_blue', 0x6b7280: 'deck', 0xd1d5db: 'fuel_tank' },
      cargo:   { 0x7c8594: 'metal_dark', 0x9ca3af: 'depot_container_blue', 0xb4bcc8: 'deck' },
      rockfield: { '*': 'asteroid_rock' },
      // [Claude 2026-12-09] 指示書12の実写テクスチャ（Gemini製）。暗・中・明の3色に3種の岩肌を割り当てて、まだらにする
      rock_slab:   { 0x6b7280: 'rock_basalt', 0x7c8594: 'rock_crater', 0x9ca3af: 'rock_weathered', '*': 'rock_crater' },
      rock_canyon: { 0x6b7280: 'rock_basalt', 0x7c8594: 'rock_crater', 0x9ca3af: 'rock_weathered', '*': 'rock_crater' },
      rock_tunnel: { 0x6b7280: 'rock_basalt', 0x7c8594: 'rock_crater', 0x9ca3af: 'rock_weathered', '*': 'rock_crater' },
      // [Claude 2026-12-11] 敵母艦：艦体の3色だけ画像にする。コア(0xd1d5db)は無地のまま明るく残す
      // [Claude 2026-12-11] 指示書29の3施設：既存の画像を割り当て。最明色(0xd1d5db)の小さな目印だけ無地で残す
      // [Claude 2026-12-11] 指示書30の8枚。最明色(0xd1d5db)の小さな目印だけ無地で残す
      ruin_outpost: { 0x6b7280: 'ruin_outpost_plate', 0x7c8594: 'ruin_outpost_wall', 0x9ca3af: 'ruin_outpost_slab', 0xb4bcc8: 'ruin_outpost_wall' },
      ruin_mine:    { 0x6b7280: 'ruin_mine_rock', 0x7c8594: 'ruin_mine_steel', 0x9ca3af: 'ruin_mine_gravel', 0xb4bcc8: 'ruin_mine_rock' },
      ruin_foundry: { 0x6b7280: 'ruin_foundry_rail', 0x7c8594: 'ruin_foundry_panel', 0x9ca3af: 'ruin_foundry_panel', 0xb4bcc8: 'ruin_foundry_rail' },
      orbital_cannon: { 0x6b7280: 'cannon_hull', 0x7c8594: 'cannon_truss', 0x9ca3af: 'cannon_radiator' },   // [Claude 2026-12-11] 指示書40。核(0xd1d5db)は無地で光らせる
      enemy_carrier: { 0x6b7280: 'enemy_hull_dark', 0x7c8594: 'enemy_hull_plate', 0x9ca3af: 'enemy_hull_mark' },   // [Claude 2026-12-11] 指示書28
      // [Claude 2026-12-11] 指示書28：人工惑星。色ごとの意味づけは無いので、部品ごとに質感を決める
      pl_core:   { 0x7c8594: 'pl_surface', 0x9ca3af: 'pl_surface', 0xb4bcc8: 'pl_surface' },
      pl_city:   { 0x7c8594: 'pl_city_facade', 0x9ca3af: 'pl_city_facade', 0xb4bcc8: 'pl_city_facade', 0xd1d5db: 'pl_spire_metal', 0x6b7280: 'pl_surface' },
      pl_trench: { 0x6b7280: 'pl_trench_wall', 0x7c8594: 'pl_trench_wall', 0x9ca3af: 'pl_trench_wall', 0xb4bcc8: 'pl_trench_wall' },
      pl_port:   { 0x6b7280: 'pl_port_deck', 0x7c8594: 'pl_port_deck', 0x9ca3af: 'pl_surface', 0xb4bcc8: 'pl_surface', 0xd1d5db: 'pl_spire_metal' },
      pl_spires: { 0x7c8594: 'pl_spire_metal', 0x9ca3af: 'pl_spire_metal', 0xb4bcc8: 'pl_spire_metal', 0x6b7280: 'pl_spire_metal' },
      pl_array:  { 0x6b7280: 'pl_spire_metal', 0x7c8594: 'pl_spire_metal', 0x9ca3af: 'pl_spire_metal' },
      shards:  { 0x6b7280: 'armor', 0x7c8594: 'metal_dark', 0x9ca3af: 'metal_dark', 0xb4bcc8: 'armor' },
      panels:  { 0xb4bcc8: 'solar', 0xd1d5db: 'solar', 0x9ca3af: 'metal_dark', 0x7c8594: 'metal_dark' },
      wreck:   { 0x7b828e: 'armor', 0x8a919c: 'armor', 0x9ca3af: 'metal_dark', 0x6b7280: 'metal_dark', '*': 'armor' },
    }[name] || {};
    // 白っぽく飛びやすい組み合わせだけ少し暗くする
    const DIM = { buoyantenna_white: 0xb8b8b8, depotfuel_tank: 0xc4c4c4, hangarhangar_floor: 0xd8d8d8, hangarhangar_plates: 0xd8d8d8, stationstation_panel: 0xb4b4b4, wheelstation_panel: 0xb4b4b4, carriercarrier_hull: 0xc4c4c4, colonycolony_hull: 0xd0d0d0, colony_wingscolony_hull: 0xd0d0d0, wheelarmor: 0x8c8c8c, colony_wingsarmor: 0x7a7a7a, ringsarmor: 0x8c8c8c, trencharmor: 0xa0a0a0, carrierarmor: 0x6a6a6a, wreckarmor: 0x777777, shardsarmor: 0x777777, buoyarmor: 0x8c8c8c, depotarmor: 0x8c8c8c, depotdeck: 0x9a9a9a, cargoarmor: 0x8c8c8c, cargodeck: 0x9a9a9a, carrierdeck: 0x9a9a9a, stationarmor: 0x7c7c7c, hangararmor: 0x8c8c8c, latticemetal_dark: 0xb0b0b0, latticearmor: 0x8c8c8c };
    // 画像1枚の大きさの倍率（1 = 100m）。風化岩はひびが大きく、遠くで繰り返しが目立つので 200m にする
    const TILE = { rock_weathered: 0.5,
      // [2026-12-09] 指示書16（Gemini）の8枚：1枚 約12〜16m（画像の大きさ指定は 8〜16m）
      station_panel: 8, asteroid_rock: 3, carrier_deck: 10, hangar_floor: 12, hangar_plates: 12, antenna_white: 25, buoy_orange: 25, fuel_tank: 25, depot_container_blue: 20, station_truss: 8, reactor_wall: 8, ring_metal: 6, colony_hull: 8, trench_concrete: 8, lattice_steel: 8, carrier_hull: 8,
      // [2026-12-11] 指示書28（Gemini）の8枚。巨大な面が多いので、1枚を 12〜30m に広げる
      enemy_hull_dark: 6, enemy_hull_plate: 6, enemy_hull_mark: 4, pl_surface: 4, pl_city_facade: 8, pl_trench_wall: 6, pl_port_deck: 8, pl_spire_metal: 10,
      // [2026-12-11] 指示書30（Gemini）の8枚
      ruin_outpost_plate: 8, ruin_outpost_wall: 8, ruin_outpost_slab: 8, ruin_mine_rock: 8, ruin_mine_steel: 8, ruin_mine_gravel: 12, ruin_foundry_panel: 8, ruin_foundry_rail: 8,
      cannon_hull: 6, cannon_truss: 6, cannon_radiator: 8 };
    const loader = new THREE.TextureLoader();
    const cache = {};
    const tex = (n) => cache[n] || (cache[n] = (() => {
      const t = loader.load('textures/tex_' + n + '.webp');
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      if (TILE[n]) t.repeat.set(TILE[n], TILE[n]);
      return t; })());
    this._tex = tex;
    // [2026-12-16] 凹凸（法線）画像がある模様だけ normalMap も貼る。繰り返しは模様と同じ
    const NRM = { hangar_plates: 'hangar_plates_n' };
    const texN = (n) => cache[n] || (cache[n] = (() => {
      const t = loader.load('textures/tex_' + n + '.webp');
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      const k = Object.keys(NRM).find(x => NRM[x] === n); if (k && TILE[k]) t.repeat.set(TILE[k], TILE[k]);
      return t; })());
    // [Claude追記] panels：YZ向きの板とアンカー箱が同じ色(0x9ca3af)なので、薄い板だけ別材質にして太陽光パネル柄の色(0xb4bcc8)へ振り分ける
    if (name === 'panels') this.group.traverse(o => { const q = o.geometry && o.geometry.parameters;
      if (o.isMesh && q && Math.min(q.width, q.height, q.depth) <= 6) { o.material = o.material.clone(); o.material.color.set(0xb4bcc8); } });
    const seen = new Set(); let panelInst = null;
    this.group.traverse(o => { const m = o.material; if (!m || seen.has(m)) return; seen.add(m);
      const key = MAP[m.color.getHex()] || MAP['*'];
      if (key) { m.map = tex(key); m.color.set(DIM[name + key] || 0xffffff); if (key === 'solar') panelInst = o; if (NRM[key] && m.normalScale) { m.normalMap = texN(NRM[key]); m.normalScale.set(0.8, 0.8); } }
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
  // [Claude 2026-12-09] 着陸面に、平らな岩棚の画像（tex_pad_ledge）を貼った薄い板を重ねる。見た目だけ（当たり判定は元の箱）。
  // 面から 0.25m 浮かせる。destruct.js の対応付けでは、その面の箱の部品として扱われ、箱が壊れると一緒に消える
  _padDecals() {
    const map = this._tex('pad_ledge');
    const mat = new THREE.MeshStandardMaterial({ map, color: 0xffffff, roughness: 0.95, metalness: 0,
      emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const p of this.pads) {
      const n = new THREE.Vector3(...p.n), g = new THREE.PlaneGeometry(p.w, p.d);
      const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * p.w / 100, U.getY(i) * p.d / 100);
      const m = new THREE.Mesh(g, mat);
      // PlaneGeometry は XY 面・+Z 向き。w・d は「n の軸を除いた2軸を x→y→z の順」なので、その2軸に合わせて向ける
      const ax = Math.abs(n.x) ? ['y', 'z'] : Math.abs(n.y) ? ['x', 'z'] : ['x', 'y'];
      const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(); e1[ax[0]] = 1; e2[ax[1]] = 1;
      const e3 = new THREE.Vector3().crossVectors(e1, e2); if (e3.dot(n) < 0) e2.negate();
      m.matrix.makeBasis(e1, e2, new THREE.Vector3().crossVectors(e1, e2));
      m.matrix.setPosition(new THREE.Vector3(...p.c).addScaledVector(n, 0.25));
      m.matrixAutoUpdate = false; m.receiveShadow = true; m.name = 'padDecal';
      this.group.add(m);
    }
  }
  resetGates() {}
  checkGates() { return false; }
}
