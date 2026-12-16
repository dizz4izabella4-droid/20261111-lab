// [2026-12-16] 本人「操縦席の表示左右の表示　欠けてるよね」。操縦席の周りに浮かぶ表示パネル（左右の上段・下段・上の帯）が、
//   どの画面の縦横比でも画面の内側に全部収まることを、実際のカメラで角を投影して確かめる。
// Run (from roman/ or with the folder that has node_modules as the argument): node tests/cockpit/t_side_panels_fit.mjs [root]
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = process.argv[2] || process.cwd();
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
const THREE = await import(pathToFileURL(path.join(root, 'node_modules/three/build/three.module.js')).href);
const { MonitorHud } = await import(pathToFileURL(path.join(root, 'js/monitor.js')).href);

let all = true;
const report = (n, ok, d) => { if (!ok) all = false; console.log(`${ok ? 'PASS' : 'FAIL'} | ${n} — ${d}`); };
const scene = new THREE.Scene();
const hud = new MonitorHud(scene);
const v = new THREE.Vector3();
function worst(aspect, fov, yOnly = false) {   // 既定は横（左右の端）。縦は元の配置のまま（画面の内側＝1 未満を確かめる）
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.02, 30); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  let m = 0, my = 0;
  for (const P of hud.panels) {
    if (!P.mesh.visible) continue;
    const g = P.mesh.geometry.parameters;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      v.set(sx * g.width / 2, sy * g.height / 2, 0).applyMatrix4(P.mesh.matrixWorld).project(cam);
      m = Math.max(m, Math.abs(v.x)); my = Math.max(my, Math.abs(v.y));
    }
  }
  return yOnly ? my : m;
}
// 直す前（パネル固定）は 1.17（本人のスクショの窓）ではみ出していたことを確かめる
report('before_fix_cut_at_1.17', worst(1115 / 955, 72) > 1, `角の最大 ${worst(1115 / 955, 72).toFixed(3)}（1 を超えると画面の外）`);
for (const a of [0.46, 0.56, 0.75, 1.0, 1115 / 955, 1.33, 1.6, 16 / 9, 2.17]) {
  const k = hud.fit(a);
  const w66 = worst(a, 66), w72 = worst(a, 72), w90 = worst(a, 90);
  const wy = worst(a, 66, true);
  report(`fits_aspect_${a.toFixed(2)}`, w66 < 0.97 && w72 < 0.97 && w90 < 0.97 && wy < 1, `k=${k.toFixed(2)} 左右の端 fov66:${w66.toFixed(3)} fov72:${w72.toFixed(3)} fov90:${w90.toFixed(3)}／上下 ${wy.toFixed(3)}`);
}
// 横長（16:9）は今までどおり（±33°・縮めない）
{ const k = hud.fit(16 / 9); report('wide_unchanged', k === 1 && Math.abs(hud.tl.mesh.scale.x - 1) < 1e-9, `k=${k}`); }
// 最小UI（上段だけ 0.7 倍・下段は隠す）も収まる
{ hud.setMinimal(true); const k = hud.fit(1.0); const w = worst(1.0, 66); report('minimal_fits', w < 0.97 && Math.abs(hud.tl.mesh.scale.x - 0.7 * k) < 1e-9 && !hud.left.mesh.visible, `k=${k.toFixed(2)} 角の最大 ${w.toFixed(3)}`); hud.setMinimal(false); }
console.log(`ALL_PASSED=${all}`);
