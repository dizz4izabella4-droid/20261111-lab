// [2026-12-17] WHITE VEIN の雪の吹き溜まり（js/stage/canyon/canyon_drifts.js）の試験
//  1. PC・スマホで作れて、三角形が PC 3000 以下・スマホ 1000 以下、スマホのほうが少ない
//  2. 画像なしのローポリ（flatShading・頂点色・地図なし）、描画1回
//  3. 面がおおむね上を向く（裏返っていない）、高さ 6m 以下、ダムのまわりに無い
//  4. 壁の根元にある（谷の中心から壁までの半幅の 75% より外側）
//  5. 渓谷の世界に組み込まれている
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
const THREE = await import(path.join(R, 'node_modules/three/build/three.module.js'));
const { buildSnowDrifts, DRIFT } = await import(path.join(R, 'js/stage/canyon/canyon_drifts.js'));
const { halfOpen, cx } = await import(path.join(R, 'js/stage/canyon/canyon_world_shape.js'));
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };
const pc = buildSnowDrifts(THREE, { pc: true }), sp = buildSnowDrifts(THREE, { pc: false });
report('1 三角形', pc.tris <= 3000 && sp.tris <= 1000 && sp.tris < pc.tris && pc.list.length > 20, `pc=${pc.tris}(${pc.list.length}) sp=${sp.tris}(${sp.list.length})`);
report('2 ローポリ', pc.mat.flatShading && pc.mat.vertexColors && !pc.mat.map);
const p = pc.geo.attributes.position.array; let up = 0, tot = 0;
for (let i = 0; i < p.length; i += 9) {
  const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
  const ny = az * bx - ax * bz; tot++; if (ny > 0) up++;
}
const hOk = pc.list.every((d) => d.h <= 6.01), damOk = pc.list.every((d) => !DRIFT.skip.some(([a, b]) => d.s > a && d.s < b));
report('3 向き・高さ', up / tot > 0.95 && hOk && damOk, `up=${(up / tot).toFixed(3)}`);
const wallOk = pc.list.every((d) => Math.abs(d.x - cx(d.z)) > halfOpen(d.s, 1.5) * 0.75);
report('4 壁の根元', wallOk);
const src = fs.readFileSync(path.join(R, 'js/stage/canyon/canyon_world.js'), 'utf8');
report('5 組み込み', /buildSnowDrifts\(THREE/.test(src) && /ownedGeos\.push\(drifts\.geo\)/.test(src) && /ownedMats\.push\(drifts\.mat\)/.test(src));
console.log(`ALL_PASSED=${all}`);
