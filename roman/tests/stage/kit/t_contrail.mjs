// G47 飛行機雲の帯（js/stage/stage_contrail.js）の試験  [2026-12-17]
// 1. 点を足す・古い点は消える・途切れた所はつながない・遠くへ飛んだら切る　2. 頂点の数値がふつう
// 3. 洋上の敵機（PC 2 本ずつ・スマホ 1 本ずつ）に付き、飛ぶと帯が伸びる　4. 画像 2 枚　5. 文法（glslangValidator があれば）
// 使い方：node tests/stage/kit/t_contrail.mjs <roman フォルダー>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const { Contrails, CONTRAIL_TIER } = await import(path.join(R, 'js/stage/stage_contrail.js'));
// 1
const c = new Contrails(THREE, { emitters: 2, pc: true });
for (let k = 0; k < 60; k++) { c.feed(0, k * 10, 100, 0, 0.8); c.update(1 / 30); }
const n1 = c.pointCount();
check('動くと点が増える（25m ごと）', n1 >= 20 && n1 <= 26, `${n1}`);
for (let k = 0; k < 200; k++) c.update(1 / 30);
check('寿命を過ぎると消える', c.pointCount() === 0);
c.feed(1, 0, 0, 0, 1); for (let k = 1; k < 10; k++) { c.feed(1, k * 30, 0, 0, 1); c.update(0.05); }
c.cut(1); c.feed(1, 5000, 0, 0, 1); for (let k = 1; k < 5; k++) { c.feed(1, 5000 + k * 30, 0, 0, 1); c.update(0.05); }
{ // 途切れの間（x が 300〜5000 の間）を結ぶ四角は、両端とも強さ 0
  const S = c.M + 1, P = c.pos, D = c.dat; let bad = 0;
  for (let j = 0; j < S - 1; j++) { const v = (1 * S + j) * 2, w = v + 2; const xa = P[v * 3], xb = P[w * 3];
    if (Math.abs(xb - xa) > 1000 && (D[v * 4 + 2] > 0 || D[w * 4 + 2] > 0)) bad++; }
  check('途切れた所はつながない', bad === 0, `${bad}`); }
{ const c2 = new Contrails(THREE, { emitters: 1, pc: false }); c2.feed(0, 0, 0, 0, 1); c2.feed(0, 30, 0, 0, 1); c2.feed(0, 99999, 0, 0, 1); c2.update(0.02);
  const S = c2.M + 1; let bad = 0; for (let j = 0; j < S - 1; j++) { const v = j * 2, w = v + 2; if (Math.abs(c2.pos[w * 3] - c2.pos[v * 3]) > 5000 && c2.dat[v * 4 + 2] > 0 && c2.dat[w * 4 + 2] > 0) bad++; }
  check('一瞬で遠くへ移ったら切る', bad === 0); }
// 2
check('数値はふつう', [c.pos, c.tan, c.dat].every((a) => Array.from(a).every(Number.isFinite)));
check('スマホは点が少ない', CONTRAIL_TIER.phone.points < CONTRAIL_TIER.pc.points);
// 3
for (const pc of [true, false]) {
  const { createOceanFighters } = await import(path.join(R, 'js/stage/ocean/ocean_fighters.js'));
  const F = createOceanFighters(THREE, { pc });
  check(`洋上 ${pc ? 'PC' : 'スマホ'}：帯の数`, F.contrails.E === F.fighters.length * (pc ? 2 : 1), `${F.contrails.E}`);
  F.launchWave(4, 1);
  const st = { playerPos: new THREE.Vector3(0, 500, 0), playerVel: new THREE.Vector3(0, 0, -200), haruPos: null, carrierPos: new THREE.Vector3(0, 300, -2000), allowMissiles: false, ctx: null, burst: null };
  let err = null; try { for (let k = 0; k < 120; k++) F.update(1 / 30, st); } catch (e) { err = e; }
  const alive = F.fighters.filter((f) => f.alive).length;
  check(`洋上 ${pc ? 'PC' : 'スマホ'}：飛ぶと帯が伸びる`, !err && (alive === 0 || F.contrails.pointCount() > alive), err ? String(err.message) : `敵機 ${alive}・点 ${F.contrails.pointCount()}`);
  F.dispose();
}
// 4
check('画像 2 枚', ['pc', 'sp'].every((q) => { const f = path.join(R, `textures/g47/contrail_${q}.webp`); return fs.existsSync(f) && fs.statSync(f).size > 800; }));
// 5
const { hasValidator, checkPair } = await import(path.join(R, 'tools/glsl_check/check.mjs'));
if (!hasValidator()) console.log('SKIP | glslangValidator が無いので文法チェックは飛ばした');
else {
  const { makeFakeRenderer } = await import(path.join(R, 'tools/glsl_check/fake_gl.mjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct_glsl_'));
  const src = { v: [], f: [] }; const r = makeFakeRenderer((kind, s) => (kind === 'vertex' ? src.v : src.f).push(s), THREE);
  const scene = new THREE.Scene(); scene.add(c.mesh); r.compile(scene, new THREE.PerspectiveCamera());
  const k = src.f.findIndex((s) => s.includes('uFade'));
  const err = k >= 0 ? checkPair(src.v[k], src.f[k], dir) : 'シェーダーが取れない';
  check('文法', err === '', err); fs.rmSync(dir, { recursive: true, force: true });
}
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
