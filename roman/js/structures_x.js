// [Claude 2026-12-09] 使い回しで作った構造物（没にした「太陽光パネル畑」の部品と、リング群の輪の作り方を再利用）
//  colony_wings：コロニーの円筒（structures.js の colony そのまま）の左右に、パネル畑のパネル（200×4×300m）と柱を
//                太陽電池翼・支柱として並べ直した物（片側 4列×24枚）。翼と胴体の間・翼の下をくぐれる。
//  wheel       ：リング群の輪（斜めの箱をつないだ見た目＋輪の当たり判定）を大きくした車輪型ステーション。
//                外周にパネル、内側に居住区の窓（蔦の壁の画像）、中央のハブと上下左右4本のスポーク、軸。
// 当たり判定は軸平行の箱だけ。輪は structures.js と同じ方法（輪の内側へ食い込まない細切れの箱）で作る。
import * as THREE from 'three';
import { buildStructure as buildA } from './structures.js';

export const STRUCTURE_NAMES = ['colony_wings', 'wheel'];

// 色ごとに course.js が画像を割り当てる（MAP の colony_wings / wheel）
const C_PANEL = 0xd1d5db, C_STRUT = 0x7c8594, C_RIM = 0x9ca3af, C_HAB = 0xb4bac4;
const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0.1 });

// 箱の面ごとに、ワールドの大きさ 100m で1枚になる UV（structures.js と同じ考え方）
function worldBox(w, h, d, tile = 100) {
  const g = new THREE.BoxGeometry(w, h, d), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i));
    if (nx > 0.5) U.setXY(i, z / tile, y / tile); else if (ny > 0.5) U.setXY(i, x / tile, z / tile); else U.setXY(i, x / tile, y / tile);
  }
  U.needsUpdate = true; return g;
}
function addBox(group, boxes, b, m) {
  const mesh = new THREE.Mesh(worldBox(b[3] - b[0], b[4] - b[1], b[5] - b[2]), m);
  mesh.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
  group.add(mesh); boxes.push({ b }); return mesh;
}
// 同じ形の箱を InstancedMesh でまとめて置く（当たり判定は1個ずつ）
function addInst(group, boxes, list, m) {
  if (!list.length) return;
  const b0 = list[0], g = worldBox(b0[3] - b0[0], b0[4] - b0[1], b0[5] - b0[2]);
  const inst = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4();
  list.forEach((b, i) => { inst.setMatrixAt(i, M.makeTranslation((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2)); boxes.push({ b }); });
  inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere(); group.add(inst);
}
function bounds(boxes) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const { b } of boxes) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], b[i]); mx[i] = Math.max(mx[i], b[i + 3]); }
  return { min: mn, max: mx };
}
// 輪（軸＝Z）の当たり判定：structures.js の addAnnulusColliders と同じ（細切れの箱が輪の内側へ tol 以上食い込まない）
function annulusSlice(rIn, rOut, t0, t1) {
  const xs = [], ys = [];
  for (const [r, t] of [[rIn, t0], [rIn, t1], [rOut, t0], [rOut, t1]]) { xs.push(r * Math.cos(t)); ys.push(r * Math.sin(t)); }
  const q = Math.PI / 2;
  for (let k = Math.ceil(t0 / q - 1e-9); k * q <= t1 + 1e-9; k++) { xs.push(rOut * Math.cos(k * q)); ys.push(rOut * Math.sin(k * q)); }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
function addAnnulus(boxes, rIn, rOut, z0, z1, tol = 10) {
  const intr = (a) => { const nx = Math.max(a[0], Math.min(0, a[2])), ny = Math.max(a[1], Math.min(0, a[3])); return Math.max(0, rIn - Math.hypot(nx, ny)); };
  let n = 16;
  for (;;) { let w = 0; for (let i = 0; i < n; i++) w = Math.max(w, intr(annulusSlice(rIn, rOut, i / n * Math.PI * 2, (i + 1) / n * Math.PI * 2))); if (w <= tol || n >= 1024) break; n *= 2; }
  for (let i = 0; i < n; i++) { const a = annulusSlice(rIn, rOut, i / n * Math.PI * 2, (i + 1) / n * Math.PI * 2); boxes.push({ b: [a[0], a[1], z0, a[2], a[3], z1] }); }
}
// 輪の見た目：斜めの箱を segs 個並べる（リング群と同じ作り）
function ringVisual(group, r, thick, depth, segs, m, z = 0) {
  const w = 2 * Math.PI * r / segs * 1.04, g = worldBox(thick, w, depth);
  const inst = new THREE.InstancedMesh(g, m, segs), o = new THREE.Object3D();
  for (let i = 0; i < segs; i++) { const t = (i + 0.5) / segs * Math.PI * 2; o.position.set(r * Math.cos(t), r * Math.sin(t), z); o.rotation.set(0, 0, t); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); }
  inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere(); group.add(inst); return inst;
}

// ---- コロニー＋太陽電池翼
function buildColonyWings() {
  const r = buildA('colony'), group = r.group, boxes = r.boxes;
  const R = 1600;                          // コロニーの外半径（structures.js）
  const PW = 300, PD = 200, PT = 4;        // パネル畑のパネル：外向き300m × 奥行き200m × 厚さ4m（同じ部品を並べ直す）
  const COLS = 4, ROWS = 24, STEP = 220, GAP = 20, Z0 = -(ROWS * STEP - (STEP - PD)) / 2;
  const X1 = R + 120;                      // 1列目の内側の端（胴体から120m）。列の間は20m
  const panels = [], struts = [], links = [];
  for (const sd of [1, -1]) for (let j = 0; j < ROWS; j++) {
    const z0 = Z0 + j * STEP, z1 = z0 + PD, zc = (z0 + z1) / 2;
    const span = (a, b) => (sd > 0 ? [a, b] : [-b, -a]);
    for (let c = 0; c < COLS; c++) { const x0 = X1 + c * (PW + GAP); const [a, b] = span(x0, x0 + PW); panels.push([a, -PT / 2, z0, b, PT / 2, z1]); }
    { const [a, b] = span(R - 2, X1); struts.push([a, -5, zc - 5, b, 5, zc + 5]); }                                       // 胴体 → 1列目（パネル畑の柱）
    for (let c = 0; c + 1 < COLS; c++) { const x0 = X1 + c * (PW + GAP) + PW; const [a, b] = span(x0, x0 + GAP); links.push([a, -5, zc - 5, b, 5, zc + 5]); }   // 列 → 列
  }
  addInst(group, boxes, panels, mat(C_PANEL));
  addInst(group, boxes, struts, mat(C_STRUT));
  addInst(group, boxes, links, mat(C_STRUT));
  // 翼の付け根の桁（胴体に沿って前後に走る梁）
  for (const sd of [1, -1]) { const x = sd * (R + 60); addBox(group, boxes, [x - 15, -15, Z0 - 40, x + 15, 15, -Z0 + 40], mat(C_STRUT)); }
  return { group, boxes, bounds: bounds(boxes), spawn: [X1 + 2 * (PW + GAP) - GAP / 2, 90, -3700] };   // 右の翼の上、コロニーの手前（+Z向き）
}

// ---- 車輪型ステーション
function buildWheel() {
  const group = new THREE.Group(), boxes = [];
  const rIn = 760, rOut = 880, depth = 260, segs = 56;
  const mRim = mat(C_RIM), mPanel = mat(C_PANEL), mHab = mat(C_HAB), mStrut = mat(C_STRUT);
  ringVisual(group, (rIn + rOut) / 2, rOut - rIn, depth, segs, mRim);          // 輪の本体
  ringVisual(group, rOut + 4, 8, depth - 20, segs, mPanel);                    // 外周のパネル
  ringVisual(group, rIn - 3, 6, depth - 40, segs, mHab);                       // 内側の窓（居住区）
  addAnnulus(boxes, rIn - 6, rOut + 8, -depth / 2, depth / 2);
  // ハブ・軸・スポーク（上下左右4本）
  const H = 90;
  addBox(group, boxes, [-H, -H, -160, H, H, 160], mRim);                        // ハブ
  addBox(group, boxes, [-30, -30, -460, 30, 30, -160], mStrut);                 // 軸（前）
  addBox(group, boxes, [-30, -30, 160, 30, 30, 460], mStrut);                   // 軸（後ろ）
  addBox(group, boxes, [-45, -45, -500, 45, 45, -460], mPanel);                 // 軸の先のドック
  const S = 22, inner = rIn - 12;
  addBox(group, boxes, [-S, H, -S * 2, S, inner, S * 2], mStrut);
  addBox(group, boxes, [-S, -inner, -S * 2, S, -H, S * 2], mStrut);
  addBox(group, boxes, [H, -S, -S * 2, inner, S, S * 2], mStrut);
  addBox(group, boxes, [-inner, -S, -S * 2, -H, S, S * 2], mStrut);
  return { group, boxes, bounds: bounds(boxes), spawn: [0, -380, -2200] };      // 正面の少し下から（+Z向き）
}

export function buildStructure(name) {
  if (name === 'colony_wings') return buildColonyWings();
  if (name === 'wheel') return buildWheel();
  throw new Error('unknown structure: ' + name);
}
