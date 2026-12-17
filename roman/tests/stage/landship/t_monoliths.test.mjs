// [2026-12-17] IRON TIDE の大岩（js/stage/landship/desert_monoliths.js）の試験
//  1. PC・スマホで作れて、三角形が PC 3000 以下・スマホ 1200 以下、スマホのほうが少ない
//  2. 画像なしのローポリ（flatShading・頂点色・地図なし）、描画1回
//  3. 道（z≒0）・残骸・小岩から十分離れている
//  4. 当たり判定の箱が岩ごとに2つ、岩の見た目の中に収まる
//  5. 砂漠の世界に組み込まれている
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
const THREE = await import(path.join(R, 'node_modules/three/build/three.module.js'));
const { buildDesertMonoliths, MONOLITHS } = await import(path.join(R, 'js/stage/landship/desert_monoliths.js'));
const { CONFIG } = await import(path.join(R, 'js/stage/landship/landship_config.js'));
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };
const pc = buildDesertMonoliths(THREE, { pc: true }), sp = buildDesertMonoliths(THREE, { pc: false });
report('1 三角形', pc.tris <= 3000 && sp.tris <= 1200 && sp.tris < pc.tris, `pc=${pc.tris} sp=${sp.tris}`);
report('2 ローポリ', pc.mat.flatShading && pc.mat.vertexColors && !pc.mat.map && pc.mesh.isMesh);
let minPath = 1e9, minWreck = 1e9, minRock = 1e9;
for (const m of MONOLITHS) {
  const r = Math.max(m.w, m.d) * 0.5;
  minPath = Math.min(minPath, Math.abs(m.z) - r);
  for (const w of CONFIG.wrecks) minWreck = Math.min(minWreck, Math.hypot(w.x - m.x, w.z - m.z) - r - (w.len || 0) * 0.5);
  for (const k of CONFIG.rocks) minRock = Math.min(minRock, Math.hypot(k.x - m.x, k.z - m.z) - r - k.w * 0.5);
}
report('3 離れ', minPath > 2000 && minWreck > 200 && minRock > 100, `path=${minPath.toFixed(0)} wreck=${minWreck.toFixed(0)} rock=${minRock.toFixed(0)}`);
const inside = pc.boxes.length === MONOLITHS.length * 2 && MONOLITHS.every((m, i) => { const b = pc.boxes[i * 2]; return (b[3] - b[0]) * 0.5 <= Math.min(m.w, m.d) * 0.5; });
report('4 当たり', inside, `boxes=${pc.boxes.length}`);
const src = fs.readFileSync(path.join(R, 'js/stage/landship/landship_world.js'), 'utf8');
report('5 組み込み', /buildDesertMonoliths\(THREE/.test(src) && /\.\.\.monoliths\.boxes/.test(src) && /monoliths\.geo\.dispose\(\)/.test(src));
pc.geo.dispose(); sp.geo.dispose();
console.log(`ALL_PASSED=${all}`);
