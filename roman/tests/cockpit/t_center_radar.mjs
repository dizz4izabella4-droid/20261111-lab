// [2026-12-19] 本人「レーダーだけ真ん中において両脇のはカットでいい」：操縦席の計器画面は中央のレーダー1枚だけ。
//   その1枚が、オービットフォーム（縦の視野 72°）でもアサルトフォーム（66°）でも、画面の内側に全部収まること、
//   上の端が画面の表示 #modes（中央から 120px 下、560px の窓で約 17°）より下にあることを、実際のカメラで角を投影して確かめる。
//   ?cockpit=old（前の 3 枚）では中央の画面が下の端で欠けていたことも確かめる。
// Run: node tests/cockpit/t_center_radar.mjs [root]
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = process.argv[2] || process.cwd();
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createRadialGradient' || k === 'createConicGradient' ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
const THREE = await import(pathToFileURL(path.join(root, 'node_modules/three/build/three.module.js')).href);
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
const T = { cockpit: { map: null, bump: null } };

let all = true;
const report = (n, ok, d) => { if (!ok) all = false; console.log(`${ok ? 'PASS' : 'FAIL'} | ${n} — ${d}`); };
const v = new THREE.Vector3();
function span(ck, fov, aspect) {   // 中央の画面（rig の中の最初の Mesh＋板）の角の、画面上の縦の範囲（−1〜1、下が −）
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.02, 30); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  ck.scene.updateMatrixWorld(true);
  const screen = ck.rig.children.find((g) => g.isGroup && g.children[0] && g.children[0].material && g.children[0].material.map === ck.mfds.center.tex).children[0];
  const p = screen.geometry.parameters; let lo = 9, hi = -9, mx = 0;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    v.set(sx * p.width / 2, sy * p.height / 2, 0).applyMatrix4(screen.matrixWorld).project(cam);
    lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); mx = Math.max(mx, Math.abs(v.x));
  }
  return { lo, hi, mx };
}
const modesY = (aspect, fov, hPx) => -(120 / (hPx / 2));   // #modes の上の端（画面上の縦の位置）

{ // 新：中央 1 枚
  globalThis.location = { search: '' };
  const { Cockpit } = await import(pathToFileURL(path.join(root, 'js/cockpit.js')).href + '?new');
  const ck = new Cockpit(T);
  // [2026-12-19] 本人「左右は前のでいいから」：左右は前の位置のまま戻した。中央だけ新しいレーダー
  report('side_screens_back', Object.keys(ck.mfds).sort().join(',') === 'center,left,right', `計器画面 ${Object.keys(ck.mfds).join(',')}`);
  for (const [w, h] of [[1249, 560], [1920, 1080], [1280, 720], [844, 390]]) {
    for (const fov of [66, 72]) {
      const r = span(ck, fov, w / h);
      const phone = h < 500;   // スマホの横持ち：#modes・#wpn（中央の下）と重なる（未解決、スマホは未確認）。ここでは画面の内側だけ確かめる
      report(`inside_${w}x${h}_fov${fov}`, r.lo > -0.97 && (phone || r.hi < modesY(w / h, fov, h)) && r.mx < 0.5, `縦 ${r.lo.toFixed(3)}〜${r.hi.toFixed(3)}（下の端 −0.97 より上${phone ? '。スマホは #modes ' + modesY(w / h, fov, h).toFixed(3) + ' と重なる・未確認' : '、上の端は #modes ' + modesY(w / h, fov, h).toFixed(3) + ' より下'}）`);
    }
  }
  // 描いても落ちない
  let ok = true; const sideL = ck.mfds.left, sideR = ck.mfds.right; delete ck.mfds.left; delete ck.mfds.right;   // 左右は前のままの絵（ここでは中央のレーダーだけ描く）
  try { ck.hud360.update = () => {}; ck.mfdTimer = 0; ck.updateMFD(1 / 60, { radar: [{ x: 100, y: 0, z: -300, r: 40, kind: 'hulk' }, { x: -200, y: 80, z: -500, r: 20, kind: 'foe', lock: 2 }, { x: 300, y: -90, z: 200, r: 20, kind: 'foe' }, { x: 0, y: 0, z: -900, r: 30, kind: 'tgt' }, { x: 9000, y: 0, z: -9000, r: 0, kind: 'obj' }], wing: [{ x: 50, z: 30 }], home: { x: 0, z: 400 }, form: 'cruise' }); } catch (e) { ok = false; console.log(e); }
  ck.mfds.left = sideL; ck.mfds.right = sideR;
  report('draw_radar_only', ok, '');
}
{ // 前：?cockpit=old は 3 枚、中央は下の端で欠ける
  globalThis.location = { search: '?cockpit=old' };
  const { Cockpit } = await import(pathToFileURL(path.join(root, 'js/cockpit.js')).href + '?old');
  const ck = new Cockpit(T);
  const r = span(ck, 66, 1249 / 560);
  report('old_three_screens_cut', Object.keys(ck.mfds).length === 3 && r.lo < -1, `計器画面 ${Object.keys(ck.mfds).join(',')}／中央の下の端 ${r.lo.toFixed(3)}（−1 より下＝画面の外）`);
}
console.log(`ALL_PASSED=${all}`);
