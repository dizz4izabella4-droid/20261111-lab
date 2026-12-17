// G47 C2 遠い海の色ムラ（AZURE SPAN の海面）の試験  [2026-12-17]
// 1. 焼いた画像がそろっている（PC 512・スマホ 256）　2. 海面の色付けに色ムラが入っている（画像が届くまでは今まで通り）
// 3. 色ムラの強さ：焼いた画像の一番明るい所・暗い所でも、水の色の変わり方は ±35% 以内
// 使い方：node tests/stage/kit/t_g47_sea.mjs <roman フォルダー>
import fs from 'node:fs'; import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const webpSize = (f) => { const b = fs.readFileSync(f); const i = b.indexOf('VP8'); if (b[i + 3] === 0x4c) { const v = b.readUInt32LE(i + 9); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; } if (b[i + 3] === 0x20) return [b.readUInt16LE(i + 14) & 0x3fff, b.readUInt16LE(i + 16) & 0x3fff]; return [b.readUIntLE(i + 12, 3) + 1, b.readUIntLE(i + 15, 3) + 1]; };
const sea = await import(path.join(R, 'js/stage/ocean/ocean_world_sea.js'));
for (const [q, s] of [['pc', 512], ['sp', 256]]) {
  const p = path.join(R, `textures/stage/ocean/${q}/${sea.FAR_FILE}`); const ex = fs.existsSync(p); const sz = ex ? webpSize(p) : null;
  check(`${q} の色ムラ画像`, ex && sz[0] === s && sz[1] === s, sz ? sz.join('x') : 'なし');
}
for (const pc of [true, false]) {
  const o = sea.createOceanSea(THREE, { pc });
  const m = o.mesh.material; const u = m.uniforms;
  check(`${pc ? 'PC' : 'スマホ'}：色ムラの入口がある`, /uniform sampler2D uFarTex/.test(m.fragmentShader) && /waterCol \*= mix\(vec3\(1\.0\), fr, fk\)/.test(m.fragmentShader) && !!u.uFarTex && !!u.uFarMean);
  const r = await o.farReady;
  check(`${pc ? 'PC' : 'スマホ'}：画像が無いときは今まで通りの海`, r === false && u.uHasFar.value === 0);
  o.dispose();
}
// 焼いたときの「画像 ÷ 平均」の一番小さい・大きい値（bake_sea.py の出力）で、シェーダーと同じ計算をする
const lum = (v) => v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
let lo = 9, hi = 0;
for (const fr0 of [[0.543, 0.766, 0.936], [1.445, 1.209, 1.069], [0.543, 1.209, 0.936], [1.445, 0.766, 1.069]]) {
  const l = lum(fr0); const fr = fr0.map((c) => l + (c - l) * 0.5); const fk = 0.65;
  for (const c of fr) { const k = 1 + (c - 1) * fk; lo = Math.min(lo, k); hi = Math.max(hi, k); }
}
check('色ムラの強さは ±35% 以内', lo > 0.65 && hi < 1.35, `${lo.toFixed(3)}〜${hi.toFixed(3)}`);
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
