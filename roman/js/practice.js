// [2026-12-11] 自由飛行の練習用の構造物（本人の依頼：最初のシミュレーター＝飛行テスト場を思わせる、単純な形）
// ・連続する円形リング（ring）／コース状の溝（trench）／グリッド付きの構造物（門の列 gates・柱の林 pillars・枠の立方体 frame・段の塔 tower）。
// ・置き場所は乱数だが、シードを固定しているので毎回同じ（画質の段階によっても変わらない）。
// ・名所（LAYOUT）・ほかの練習構造物・ワープの輪・母艦のまわり・人工惑星と、外形どうし MARGIN 以上あける（重なりなし）。
// ・通り抜けの余裕：リングの穴は半径45m以上、門は開口100m以上、溝は幅100m×高さ80m以上（自機の半径は6.5m）。
// ・軽さ：1つのまとまり（cluster）につき、箱は InstancedMesh 1つ、リングは InstancedMesh 1つ（描画命令2回）。影は落とさない。
//   当たり判定は名所と同じく、自機から3.5km以内のまとまりだけ（hakoniwa.js）。最軽量では6kmより遠いまとまりを隠す。
// ・hakoniwa.js の addPart で、名所と同じ「部品」として足す（レーザーで壊れ、再出撃で戻る。初回任務の間は隠す）。
import * as THREE from 'three';
import { gridMaterial } from './range.js';
import { rng } from './util.js';

export const PRACTICE_SEED = 20261211;
const COUNT0 = 32;           // まとまりの数（o.count で変えられる）
const MARGIN0 = 450;         // ほかの物との外形の間隔（m。o.margin で変えられる）
const R_MIN0 = 2600, R_MAX0 = 13600;   // 原点（母艦）からの水平距離
const Y_MAX0 = 2400;

// ---- 材質：テスト場と同じグリッド柄を、ワールド座標で貼る（InstancedMesh の箱を伸ばしても柄が伸びない）
const _mats = new Map();
function gridMat(color, k) {
  const key = color + ':' + k; if (_mats.has(key)) return _mats.get(key);
  const base = gridMaterial();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: base.map, emissiveMap: base.emissiveMap, emissive: new THREE.Color(color), emissiveIntensity: k, roughness: 0.85, metalness: 0.1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vPW; varying vec3 vNW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 pw = vec4(transformed, 1.0); vec3 nw = objectNormal;
      #ifdef USE_INSTANCING
        pw = instanceMatrix * pw; nw = mat3(instanceMatrix) * nw;
      #endif
      vPW = (modelMatrix * pw).xyz; vNW = mat3(modelMatrix) * nw;`);
    sh.fragmentShader = 'varying vec3 vPW; varying vec3 vNW;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `vec3 an = abs(vNW); vec2 wuv = (an.x > an.y && an.x > an.z ? vPW.zy : (an.y > an.z ? vPW.xz : vPW.xy)) / 100.0;
        diffuseColor *= texture2D(map, wuv);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= texture2D(emissiveMap, wuv).rgb;');
  };
  m.customProgramCacheKey = () => 'practiceGrid';
  _mats.set(key, m); return m;
}
const ringMats = new Map();
function ringMat(color) {
  if (!ringMats.has(color)) ringMats.set(color, new THREE.MeshStandardMaterial({ color: 0x1a2230, emissive: new THREE.Color(color), emissiveIntensity: 1.7, roughness: 0.6, metalness: 0.2 }));
  return ringMats.get(color);
}
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const TUBE = 0.075;   // リングの太さ（半径に対する比）
const unitTorus = new THREE.TorusGeometry(1, TUBE, 6, 40);

/** 1つのまとまり（StructureCourse と同じ形：boxes・group・label・spawn・yaw） */
class Cluster {
  constructor(kind, label, color) {
    this.kind = kind; this.label = label; this.color = color;
    this.boxes = []; this.rings = []; this.group = new THREE.Group(); this.group.name = 'practice_' + kind;
    this.spawn = new THREE.Vector3(); this.yaw = 0;
  }
  box(x0, y0, z0, x1, y1, z1, graze = false) { this.boxes.push({ b: [x0, y0, z0, x1, y1, z1], graze }); }
  /** 円形リング：中心 c、半径 R（太さの中心）、面の向き axis（'z'＝Z方向に抜ける／'x'） */
  ring(c, R, axis) {
    const t = R * TUBE + 1.5, N = 28;
    this.rings.push({ c, R, axis });
    for (let k = 0; k < N; k++) {
      const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
      const u0 = Math.cos(a0) * R, v0 = Math.sin(a0) * R, u1 = Math.cos(a1) * R, v1 = Math.sin(a1) * R;
      const ulo = Math.min(u0, u1) - t, uhi = Math.max(u0, u1) + t, vlo = Math.min(v0, v1) - t, vhi = Math.max(v0, v1) + t;
      if (axis === 'z') this.box(c[0] + ulo, c[1] + vlo, c[2] - t, c[0] + uhi, c[1] + vhi, c[2] + t, true);
      else this.box(c[0] - t, c[1] + vlo, c[2] + ulo, c[0] + t, c[1] + vhi, c[2] + uhi, true);
    }
  }
  /** 見た目を作る（箱は boxes の先頭 boxCount 個、リングは rings） */
  build(boxColor) {
    if (this.boxCount) {
      const list = this.boxes.slice(0, this.boxCount);
      const im = new THREE.InstancedMesh(unitBox, gridMat(boxColor, 1.0), list.length), m = new THREE.Matrix4();
      list.forEach(({ b }, i) => { m.makeScale(b[3] - b[0], b[4] - b[1], b[5] - b[2]).setPosition((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2); im.setMatrixAt(i, m); });
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; this.group.add(im);
    }
    if (this.rings.length) {
      const im = new THREE.InstancedMesh(unitTorus, ringMat(this.color), this.rings.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
      const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), qz = new THREE.Quaternion();
      this.rings.forEach((r, i) => { m.compose(p.set(...r.c), r.axis === 'x' ? qx : qz, s.setScalar(r.R)); im.setMatrixAt(i, m); });
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; this.group.add(im);
    }
    return this;
  }
}

// ---- 形（ローカル座標。進む向きは −Z。あとで 90°単位で回して置く）
function makeRingChain(r) {
  const c = new Cluster('ring', '練習リング', [0xff40c8, 0x30e0ff, 0xffa030, 0x80ff60][r() * 4 | 0]);
  const n = 6 + (r() * 5 | 0), gap = 220 + r() * 110, R = 55 + r() * 30, ax = 30 + r() * 50, ay = 20 + r() * 40, f = 0.5 + r() * 0.5, ph = r() * 6;
  for (let i = 0; i < n; i++) c.ring([ax * Math.sin(i * f), ay * Math.sin(i * f * 0.8 + ph), -i * gap], R, 'z');
  c.boxCount = 0; c.spawn.set(0, 0, 420); c.label = `練習リング（${n}連）`;
  return c;
}
function makeTrench(r) {
  const c = new Cluster('trench', 'コースの溝', 0x28c0ff);
  const L = 1400 + r() * 1000, W = 100 + r() * 60, H = 80 + r() * 40, T = 24;
  const z0 = 0, z1 = -L;
  c.box(-W / 2 - T, -T, z1, W / 2 + T, 0, z0);                  // 床
  c.box(-W / 2 - T, 0, z1, -W / 2, H, z0);                      // 左の壁
  c.box(W / 2, 0, z1, W / 2 + T, H, z0);                        // 右の壁
  // 上を渡る細い梁（くぐる）と、短いふた（トンネル）
  const nb = 2 + (r() * 3 | 0);
  for (let i = 0; i < nb; i++) { const z = -L * (i + 1) / (nb + 1); c.box(-W / 2 - T, H - 14, z - 6, W / 2 + T, H, z + 6, true); }
  if (r() < 0.6) { const zm = -L * (0.3 + r() * 0.4); c.box(-W / 2 - T, H, zm - 160, W / 2 + T, H + T, zm + 160); }
  c.boxCount = c.boxes.length; c.spawn.set(0, H * 0.5, 380); c.label = 'コースの溝';
  return c;
}
function makeGates(r) {
  const c = new Cluster('gates', 'グリッドの門', 0xff30c8);
  const n = 6 + (r() * 4 | 0), ho = 50 + r() * 20, bt = 20, gd = 20, gap = 240 + r() * 80;
  for (let i = 0; i < n; i++) {
    const cx = 90 * Math.sin(i * 0.8), cy = 60 * Math.sin(i * 0.55 + 1), z = -i * gap, z0 = z - gd / 2, z1 = z + gd / 2;
    c.box(cx - ho - bt, cy + ho, z0, cx + ho + bt, cy + ho + bt, z1, true);
    c.box(cx - ho - bt, cy - ho - bt, z0, cx + ho + bt, cy - ho, z1, true);
    c.box(cx - ho - bt, cy - ho, z0, cx - ho, cy + ho, z1, true);
    c.box(cx + ho, cy - ho, z0, cx + ho + bt, cy + ho, z1, true);
  }
  c.boxCount = c.boxes.length; c.spawn.set(0, 0, 400); c.label = `グリッドの門（${n}枚）`;
  return c;
}
function makePillars(r) {
  const c = new Cluster('pillars', 'グリッドの柱の林', 0xff8a28);
  const rows = 5 + (r() * 3 | 0), cols = 4 + (r() * 3 | 0), sp = 150, hgt = 500 + r() * 300;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const x = (j - (cols - 1) / 2) * sp + (r() - 0.5) * 40, z = -i * sp + (r() - 0.5) * 40, w = 30 + r() * 25, d = 30 + r() * 25;
    c.box(x - w / 2, -hgt / 2, z - d / 2, x + w / 2, hgt / 2, z + d / 2, true);
  }
  c.boxCount = c.boxes.length; c.spawn.set(0, 0, 420); c.label = 'グリッドの柱の林';
  return c;
}
function makeFrame(r) {
  const c = new Cluster('frame', 'グリッドの枠', 0x28c0ff);
  const S = 320 + r() * 160, t = 22, h = S / 2;
  for (const y of [-h, h - t]) for (const z of [-h, h - t]) c.box(-h, y, z, h, y + t, z + t, true);           // X 方向の辺
  for (const x of [-h, h - t]) for (const z of [-h, h - t]) c.box(x, -h + t, z, x + t, h - t, z + t, true);   // Y 方向の辺
  for (const x of [-h, h - t]) for (const y of [-h, h - t]) c.box(x, y, -h + t, x + t, y + t, h - t, true);   // Z 方向の辺
  c.box(-t / 2, -h + t, -t / 2, t / 2, h - t, t / 2, true);   // 真ん中の柱（両側を抜ける）
  c.boxCount = c.boxes.length; c.spawn.set(0, 0, h + 380); c.label = 'グリッドの枠';
  return c;
}
function makeTower(r) {
  const c = new Cluster('tower', 'グリッドの段の塔', 0xc8d4e8);
  let w = 360 + r() * 120, y = -400; const tiers = 4 + (r() * 2 | 0);
  for (let i = 0; i < tiers; i++) { const h = 110 + r() * 60; c.box(-w / 2, y, -w / 2, w / 2, y + h, w / 2); y += h; w *= 0.68; }
  c.boxCount = c.boxes.length; c.spawn.set(0, 0, 600); c.label = 'グリッドの段の塔';
  return c;
}
const KINDS = [[makeRingChain, 11], [makeTrench, 7], [makeGates, 5], [makePillars, 3], [makeFrame, 4], [makeTower, 2]];

/** 90°単位で Y 軸まわりに回す（軸平行の箱のまま） */
function rotateY(c, k) {
  const rot = (x, z) => k === 0 ? [x, z] : k === 1 ? [-z, x] : k === 2 ? [-x, -z] : [z, -x];
  for (const bx of c.boxes) { const b = bx.b, [ax, az] = rot(b[0], b[2]), [bx2, bz] = rot(b[3], b[5]); b[0] = Math.min(ax, bx2); b[3] = Math.max(ax, bx2); b[2] = Math.min(az, bz); b[5] = Math.max(az, bz); }
  for (const rg of c.rings) { const [x, z] = rot(rg.c[0], rg.c[2]); rg.c = [x, rg.c[1], z]; if (k % 2) rg.axis = rg.axis === 'z' ? 'x' : 'z'; }
  { const [x, z] = rot(c.spawn.x, c.spawn.z); c.spawn.set(x, c.spawn.y, z); }
  // 機体は −Z が前。ローカルの前（−Z）を回した向きへ
  c.yaw = [0, -Math.PI / 2, Math.PI, Math.PI / 2][k];
}
function bbOf(boxes) {
  const o = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const { b } of boxes) for (let i = 0; i < 3; i++) { o[i] = Math.min(o[i], b[i]); o[i + 3] = Math.max(o[i + 3], b[i + 3]); }
  return o;
}
const gapBB = (a, b) => { let s = 0; for (let i = 0; i < 3; i++) { const d = Math.max(a[i] - b[i + 3], b[i] - a[i + 3], 0); s += d * d; } return Math.sqrt(s); };

/**
 * 練習構造物を置く。world：Hakoniwa（名所が置かれたあと）、avoid：ほかに避ける外形 [x0,y0,z0,x1,y1,z1] の配列（母艦・ワープの輪など）
 * 戻り値：置いたまとまりの数
 */
export function placePractice(world, avoid = [], o = {}) {
  // [2026-12-12] o：{ count, rMin, rMax, yMax, front }。名所をお蔵入りにしたとき、開始地点から見える近さ（前方寄り）にまとめて置く
  const COUNT = o.count || COUNT0, R_MIN = o.rMin || R_MIN0, R_MAX = o.rMax || R_MAX0, Y_MAX = o.yMax || Y_MAX0, FRONT = o.front || 0, MARGIN = o.margin || MARGIN0;
  const r = rng(PRACTICE_SEED);
  const taken = world.parts.filter(p => !p.mission && !p.dest).map(p => p.bb).concat(avoid);
  const order = []; for (const [fn, n] of KINDS) for (let i = 0; i < n; i++) order.push(fn);
  // 種類の順番も乱数で混ぜる（同じシードなら同じ）
  for (let i = order.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  let placed = 0;
  for (let n = 0; n < order.length && placed < COUNT; n++) {
    const c = order[n](r); rotateY(c, r() * 4 | 0);
    const lb = bbOf(c.boxes);
    for (let tries = 0; tries < 400; tries++) {
      const a = FRONT ? -Math.PI / 2 + (r() * 2 - 1) * FRONT : r() * Math.PI * 2, d = Math.sqrt(R_MIN * R_MIN + r() * (R_MAX * R_MAX - R_MIN * R_MIN)), y = (r() * 2 - 1) * Y_MAX;   // FRONT：前（−Z）から左右へ FRONT ラジアンまで
      const cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = y;
      const ox = cx - (lb[0] + lb[3]) / 2, oy = cy - (lb[1] + lb[4]) / 2, oz = cz - (lb[2] + lb[5]) / 2;
      const bb = [lb[0] + ox, lb[1] + oy, lb[2] + oz, lb[3] + ox, lb[4] + oy, lb[5] + oz];
      if (taken.some(t => gapBB(t, bb) < MARGIN)) continue;
      // 端まで含めて空域（FIELD_R 16km）の内側
      if (Math.max(Math.hypot(bb[0], bb[2]), Math.hypot(bb[3], bb[5]), Math.hypot(bb[0], bb[5]), Math.hypot(bb[3], bb[2])) > 14500) continue;
      c.build(c.color);
      world.addPart(`practice_${String(placed + 1).padStart(2, '0')}`, c, [cx, cy, cz], { free: true, nowarp: true, grid: true });
      taken.push(world.parts[world.parts.length - 1].bb);
      placed++; break;
    }
  }
  return placed;
}
