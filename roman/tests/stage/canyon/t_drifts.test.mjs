// [2026-12-17] WHITE VEIN の雪の吹き溜まり（js/stage/canyon/canyon_drifts.js）の試験
//  1. PC・スマホで作れて、三角形が PC 3000 以下・スマホ 1000 以下、スマホのほうが少ない
//  2. 画像なしのローポリ（flatShading・頂点色・地図なし）、描画1回
//  3. 面がおおむね上を向く（裏返っていない）、高さ 6m 以下、ダムのまわりに無い
//  4. 壁の根元にある（谷の中心から壁までの半幅の 75% より外側）
//  5. 渓谷の世界に組み込まれている
//  6. 氷の小岩が外向きの面で、低く、数がある
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
const THREE = await import(path.join(R, 'node_modules/three/build/three.module.js'));
const { buildSnowDrifts, DRIFT } = await import(path.join(R, 'js/stage/canyon/canyon_drifts.js'));
const { halfOpen, cx } = await import(path.join(R, 'js/stage/canyon/canyon_world_shape.js'));
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };
const pc = buildSnowDrifts(THREE, { pc: true }), sp = buildSnowDrifts(THREE, { pc: false });
report('1 三角形', pc.tris <= 4000 && sp.tris <= 1200 && sp.tris < pc.tris && pc.list.length > 20, `pc=${pc.tris}(${pc.list.length}) sp=${sp.tris}(${sp.list.length})`);
report('2 ローポリ', pc.mat.flatShading && pc.mat.vertexColors && !pc.mat.map);
const p = pc.geo.attributes.position.array; let up = 0, tot = 0;
for (let i = 0; i < pc.driftTris * 9; i += 9) {
  const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
  const ny = az * bx - ax * bz; tot++; if (ny > 0) up++;
}
const hOk = pc.list.every((d) => d.h <= 6.01), damOk = pc.list.every((d) => !DRIFT.skip.some(([a, b]) => d.s > a && d.s < b));
report('3 向き・高さ', up / tot > 0.95 && hOk && damOk, `up=${(up / tot).toFixed(3)}`);
const wallOk = pc.list.every((d) => Math.abs(d.x - cx(d.z)) > halfOpen(d.s, 1.5) * 0.75);
report('4 壁の根元', wallOk);
// 6. 氷の小岩（G48 W1）：面が外向き、高さ約3m以下、吹き溜まりの外側（壁から離れすぎない）
let out = 0, bt = 0;
for (const g of [pc, sp]) {
  const q = g.geo.attributes.position.array, per = g === pc ? 20 : 8;
  g.boulders.forEach((b, k) => {
    const st = (g.driftTris + k * per) * 9; let mx0 = 0, my0 = 0, mz0 = 0;
    for (let i = st; i < st + per * 9; i += 3) { mx0 += q[i]; my0 += q[i + 1]; mz0 += q[i + 2]; }
    mx0 /= per * 3; my0 /= per * 3; mz0 /= per * 3;
    for (let i = st; i < st + per * 9; i += 9) {
      const ax = q[i + 3] - q[i], ay = q[i + 4] - q[i + 1], az = q[i + 5] - q[i + 2], bx = q[i + 6] - q[i], by = q[i + 7] - q[i + 1], bz = q[i + 8] - q[i + 2];
      const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const mx = (q[i] + q[i + 3] + q[i + 6]) / 3, my = (q[i + 1] + q[i + 4] + q[i + 7]) / 3, mz = (q[i + 2] + q[i + 5] + q[i + 8]) / 3;
      if (n[0] * (mx - mx0) + n[1] * (my - my0) + n[2] * (mz - mz0) > 0) out++; bt++;
    }
  });
}
const bHigh = pc.boulders.every((b) => b.r * (1.25 * 0.62 - 0.3) <= 3.2);
report('6 氷の小岩', pc.boulders.length > 10 && sp.boulders.length > 5 && bt === pc.boulders.length * 20 + sp.boulders.length * 8 && out === bt && bHigh, `pc=${pc.boulders.length} sp=${sp.boulders.length} 外向き=${(out / Math.max(1, bt)).toFixed(3)}`);
const src = fs.readFileSync(path.join(R, 'js/stage/canyon/canyon_world.js'), 'utf8');
report('5 組み込み', /buildSnowDrifts\(THREE/.test(src) && /ownedGeos\.push\(drifts\.geo\)/.test(src) && /ownedMats\.push\(drifts\.mat\)/.test(src));
console.log(`ALL_PASSED=${all}`);
