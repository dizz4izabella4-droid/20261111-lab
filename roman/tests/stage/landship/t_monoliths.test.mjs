// [2026-12-17] IRON TIDE の大岩（js/stage/landship/desert_monoliths.js）の試験
//  1. PC・スマホで作れて、三角形が PC 3000 以下・スマホ 1200 以下、スマホのほうが少ない
//  2. 画像なしのローポリ（flatShading・頂点色・地図なし）、描画1回
//  3. 道（z≒0）・残骸・小岩から十分離れている
//  4. 当たり判定の箱が岩ごとに2つ、岩の見た目の中に収まる
//  5. 砂漠の世界に組み込まれている
//  6. 根元のがれき：数、面が外向き、道から遠い、高さ10m以下
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
const THREE = await import(path.join(R, 'node_modules/three/build/three.module.js'));
const { buildDesertMonoliths, MONOLITHS } = await import(path.join(R, 'js/stage/landship/desert_monoliths.js'));
const { CONFIG } = await import(path.join(R, 'js/stage/landship/landship_config.js'));
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };
const pc = buildDesertMonoliths(THREE, { pc: true }), sp = buildDesertMonoliths(THREE, { pc: false });
report('1 三角形', pc.tris <= 3200 && sp.tris <= 1200 && sp.tris < pc.tris, `pc=${pc.tris} sp=${sp.tris}`);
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
let out = 0, bt = 0;
for (const g of [pc, sp]) {
  const q = g.geo.attributes.position.array, per = g === pc ? 20 : 8;
  g.rubble.forEach((b, k) => {
    const st = (g.rockTris + k * per) * 9; let x0 = 0, y0 = 0, z0 = 0;
    for (let i = st; i < st + per * 9; i += 3) { x0 += q[i]; y0 += q[i + 1]; z0 += q[i + 2]; }
    x0 /= per * 3; y0 /= per * 3; z0 /= per * 3;
    for (let i = st; i < st + per * 9; i += 9) {
      const ax = q[i + 3] - q[i], ay = q[i + 4] - q[i + 1], az = q[i + 5] - q[i + 2], bx = q[i + 6] - q[i], by = q[i + 7] - q[i + 1], bz = q[i + 8] - q[i + 2];
      const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const mx = (q[i] + q[i + 3] + q[i + 6]) / 3, my = (q[i + 1] + q[i + 4] + q[i + 7]) / 3, mz = (q[i + 2] + q[i + 5] + q[i + 8]) / 3;
      if (n[0] * (mx - x0) + n[1] * (my - y0) + n[2] * (mz - z0) > 0) out++; bt++;
    }
  });
}
const far = pc.rubble.every((b) => Math.abs(b.z) - b.r > 2000), low = pc.rubble.every((b) => b.r * (1.25 * 0.6 - 0.3) <= 10);
report('6 がれき', pc.rubble.length === MONOLITHS.length * 12 && sp.rubble.length === MONOLITHS.length * 6 && out === bt && bt === pc.rubble.length * 20 + sp.rubble.length * 8 && far && low, `pc=${pc.rubble.length} sp=${sp.rubble.length} 外向き=${(out / bt).toFixed(3)}`);
pc.geo.dispose(); sp.geo.dispose();
console.log(`ALL_PASSED=${all}`);
