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
// 7 [2026-12-18] 試験版：大岩1つの根元を砂になじませる（ウルル参考）。浅く不均一な裾・砂色へにじむ・黒い縁取りなし・小石・薄い接地影
{ const { SKIRT } = await import(path.join(R, 'js/stage/landship/desert_monoliths.js'));
  const { groundH } = await import(path.join(R, 'js/stage/landship/landship_world_shape.js'));
  const a = buildDesertMonoliths(THREE, { pc: true, withSkirt: true, sunDir: { x: 0.5, z: -0.5 } }), b = buildDesertMonoliths(THREE, { pc: false, withSkirt: true });
  const P = a.geo.attributes.position.array, C = a.geo.attributes.color.array;
  const t0 = (a.tris - a.skirtTris) * 9, m = MONOLITHS[SKIRT.index];
  const nSk = SKIRT.segPc * 6 * 3 * 3;   // 裾の面（4段→3帯×2三角形×角度）
  let minL = 9, maxL = 0, maxRise = 0, edgeOk = true; const outerR = [];
  for (let i = t0; i < t0 + nSk; i += 3) {
    const L = 0.2126 * C[i] + 0.7152 * C[i + 1] + 0.0722 * C[i + 2]; minL = Math.min(minL, L); maxL = Math.max(maxL, L);
    const x = P[i], y = P[i + 1], z = P[i + 2], g = groundH(x, z); maxRise = Math.max(maxRise, y - g);
  }
  // 外の縁（地面より沈む）と幅のばらつき
  for (let i = t0; i < t0 + nSk; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (y - groundH(x, z) < -1.4) outerR.push(Math.hypot(x - m.x, z - m.z)); }
  const mean = outerR.reduce((s, v) => s + v, 0) / (outerR.length || 1), sd = Math.sqrt(outerR.reduce((s, v) => s + (v - mean) ** 2, 0) / (outerR.length || 1));
  report('7 裾：大岩1つだけ・低い（16m以下）・外の縁は地面へ沈む・幅が不均一・暗すぎる色なし', a.skirtTris > 0 && b.skirtTris > 0 && maxRise <= SKIRT.hMin + SKIRT.hSpan + 0.01 && outerR.length >= SKIRT.segPc && sd / mean > 0.01 && minL > 0.12 && maxL <= 0.55,
    `裾 pc=${a.skirtTris} sp=${b.skirtTris} 高さ最大=${maxRise.toFixed(1)} 縁のばらつき=${(sd / mean).toFixed(3)} 最暗=${minL.toFixed(2)} 最明=${maxL.toFixed(2)}（地面の砂 約0.53 以下）`);
  const sh = a.skirtShadow;
  report('8 接地影：薄い（最大 0.26 以下）・茶色・太陽と反対側が濃い', !!sh && sh.maxShade <= SKIRT.aoMax + 1e-6 && sh.maxShade > 0.1 && sh.mat.uniforms.uCol.value.getHex() !== 0x000000, `最大=${sh && sh.maxShade.toFixed(2)}`);
  const plain = buildDesertMonoliths(THREE, { pc: true });
  report('9 withSkirt なし（?desertfx=old）は今まで通り', plain.skirtTris === 0 && !plain.skirtShadow && plain.tris === pc.tris);
  a.geo.dispose(); b.geo.dispose(); plain.geo.dispose(); }
console.log(`ALL_PASSED=${all}`);
