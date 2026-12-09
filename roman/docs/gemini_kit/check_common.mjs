// 巨大構造物の共通チェック（Claude作成。Geminiは改変禁止。実行結果をそのまま報告すること）
// 使い方: node check_common.mjs ./structures_c.js   （buildStructure / STRUCTURE_NAMES を export するモジュール）
// 前提: 立体は「閉じたメッシュ」（箱・球など）で作る。空洞は壁の箱を組んで作る（開いた円筒や片面の板は不可）。
// 判定:
//  A. はみ出し : 全boxの表面をサンプリングし、見た目（メッシュ）の外にある点の割合。0 であること。
//  B. すり抜け : 見た目の内部で「表面から6.5m以上深い点」のうち、プレイヤー(半径6.5m)が箱に触れずに居られる点の割合。5%以下であること。
//  C. 箱の数・三角形数・spawn・箱の向き（x0<x1…）・乱数固定（2回作って同じ）
import * as THREE from 'three';
const path = process.argv[2]; if (!path) { console.error('usage: node check_common.mjs ./structures_x.js'); process.exit(2); }
const mod = await import(new URL(path, 'file://' + process.cwd() + '/').href);
const R = 6.5, SAMPLES = 6000, TRI_MAX = 60000, BOX_MAX = 1500;
let seed = 12345; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };

function prep(group) {
  group.updateMatrixWorld(true);
  const meshes = [];
  group.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; meshes.push(o); } });
  return meshes;
}
const ray = new THREE.Raycaster(), D = new THREE.Vector3(0.5771, 0.5773, 0.5775).normalize(), O = new THREE.Vector3();
// 見た目の内側か（光線の交差回数の偶奇。複数メッシュの和集合なので、いずれかの内側なら内側）
function inside(group, p) {
  ray.set(p, D); ray.far = 1e5;
  const hits = ray.intersectObject(group, true);
  const per = new Map();
  for (const h of hits) per.set(h.object.id + ':' + (h.instanceId ?? -1), (per.get(h.object.id + ':' + (h.instanceId ?? -1)) || 0) + 1);
  for (const n of per.values()) if (n % 2 === 1) return true;
  return false;
}
const dBox = (b, p) => { const cx = Math.max(b[0], Math.min(p.x, b[3])), cy = Math.max(b[1], Math.min(p.y, b[4])), cz = Math.max(b[2], Math.min(p.z, b[5])); return Math.hypot(p.x - cx, p.y - cy, p.z - cz); };
const near = (boxes, p) => { let d = 1e9; for (const { b } of boxes) { if (p.x < b[0] - 40 || p.x > b[3] + 40 || p.y < b[1] - 40 || p.y > b[4] + 40 || p.z < b[2] - 40 || p.z > b[5] + 40) continue; d = Math.min(d, dBox(b, p)); } return d; };
const OFFS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

let allOk = true;
console.log('name, meshCount, triangleCount, boxCount, spawnInsideAnyBox, A_protrudePct, B_freePassPct(deep points), deterministic');
for (const name of mod.STRUCTURE_NAMES) {
  seed = 12345;
  const r = mod.buildStructure(name), r2 = mod.buildStructure(name);
  const meshes = prep(r.group);
  let tri = 0; for (const m of meshes) { const g = m.geometry, n = g.index ? g.index.count / 3 : g.attributes.position.count / 3; tri += n * (m.isInstancedMesh ? m.count : 1); }
  const boxesOk = r.boxes.every(({ b }) => b.length === 6 && b.every(Number.isFinite) && b[0] < b[3] && b[1] < b[4] && b[2] < b[5]);
  const det = r.boxes.length === r2.boxes.length && r.boxes.every((x, i) => x.b.every((v, k) => v === r2.boxes[i].b[k]));
  const sp = new THREE.Vector3(...r.spawn); const spawnIn = r.boxes.some(({ b }) => dBox(b, sp) === 0);
  // A: boxの表面の点が見た目の内側にあるか（0.05mだけ内へ寄せて判定）
  let outN = 0, tot = 0;
  const P = new THREE.Vector3();
  for (let i = 0; i < SAMPLES; i++) {
    const { b } = r.boxes[(rnd() * r.boxes.length) | 0], ax = (rnd() * 3) | 0, side = rnd() < 0.5 ? 0 : 1;
    const q = [0, 0, 0]; for (let k = 0; k < 3; k++) { const lo = b[k], hi = b[k + 3]; q[k] = k === ax ? (side ? hi - 0.05 : lo + 0.05) : lo + 0.05 + rnd() * Math.max(0, hi - lo - 0.1); }
    P.set(q[0], q[1], q[2]); tot++; if (!inside(r.group, P)) outN++;
  }
  // B: 見た目の内側の深い点（6方向に6.5m離れた点も内側）が、箱から6.5m超離れていないか
  let deep = 0, free = 0, tries = 0;
  const bb = new THREE.Box3(new THREE.Vector3(...r.bounds.min), new THREE.Vector3(...r.bounds.max));
  const Q = new THREE.Vector3();
  while (deep < 1500 && tries < 90000) {
    tries++;
    // 箱の近く（箱を30m広げた範囲）からも標本を取る。箱から離れた見た目の部分を取りこぼさないため
    if (rnd() < 0.7) { const { b } = r.boxes[(rnd() * r.boxes.length) | 0]; P.set(b[0] - 30 + rnd() * (b[3] - b[0] + 60), b[1] - 30 + rnd() * (b[4] - b[1] + 60), b[2] - 30 + rnd() * (b[5] - b[2] + 60)); }
    else P.set(bb.min.x + rnd() * (bb.max.x - bb.min.x), bb.min.y + rnd() * (bb.max.y - bb.min.y), bb.min.z + rnd() * (bb.max.z - bb.min.z));
    if (!inside(r.group, P)) continue;
    let ok = true; for (const o of OFFS) { Q.set(P.x + o[0] * R, P.y + o[1] * R, P.z + o[2] * R); if (!inside(r.group, Q)) { ok = false; break; } }
    if (!ok) continue;
    deep++; if (near(r.boxes, P) > R) free++;
  }
  const A = tot ? outN / tot * 100 : 0, B = deep ? free / deep * 100 : 0;
  const pass = tri <= TRI_MAX && r.boxes.length <= BOX_MAX && !spawnIn && boxesOk && det && A === 0 && B <= 5;
  if (!pass) allOk = false;
  console.log(`${name}, ${meshes.length}, ${Math.round(tri)}, ${r.boxes.length}, ${spawnIn}, ${A.toFixed(2)}%, ${B.toFixed(1)}% (deep=${deep}), ${det}  => ${pass ? 'PASS' : 'FAIL'}${boxesOk ? '' : ' [box向き不正]'}${deep < 200 ? ' [深い点が少ない：Bは参考値]' : ''}`);
}
console.log(`\nCOMMON_CHECK_PASSED=${allOk}`);
process.exit(allOk ? 0 : 1);
