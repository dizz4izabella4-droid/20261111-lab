// [2026-12-17] WHITE VEIN の時々のブリザード（js/stage/canyon/canyon_blizzard.js）の試験
//  1. 強さ：出発35秒までは0、35+10秒で1、35+20秒以降の休みは0、75秒ごとに繰り返す
//  2. 霧が濃く白青になり、雪の筋が濃くなる。dispose で元に戻る
//  3. 渓谷に組み込まれている（canyon_dest で作り、canyon_cine で毎フレーム動かし、片付ける）
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
const THREE = await import(path.join(R, 'node_modules/three/build/three.module.js'));
const { CanyonBlizzard, blizzardAmount, BLIZ } = await import(path.join(R, 'js/stage/canyon/canyon_blizzard.js'));
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };
const a = [10, 34, 45, 60, 45 + BLIZ.period].map(t => blizzardAmount(t));
report('1 強さ', a[0] === 0 && a[1] === 0 && a[2] === 1 && a[3] === 0 && a[4] === 1, a.join(','));
const fogU = { density: { value: 0.0002 }, fogColor: { value: new THREE.Color(0xc8ddee) } };
const streaks = { mat: { uniforms: { uOpacity: { value: 0.3 } } } };
const b = new CanyonBlizzard(THREE, { fogU, streaks, pc: true });
for (let i = 0; i < 450; i++) b.update(0.1);
const dk = fogU.density.value / 0.0002, sk = streaks.mat.uniforms.uOpacity.value / 0.3;
b.dispose();
report('2 霧と筋', Math.abs(dk - BLIZ.fogMulPc) < 1e-6 && sk > 2 && fogU.density.value === 0.0002 && fogU.fogColor.value.getHex() === 0xc8ddee && streaks.mat.uniforms.uOpacity.value === 0.3, `fog×${dk.toFixed(2)} streak×${sk.toFixed(2)}`);
const d = fs.readFileSync(path.join(R, 'js/stage/canyon/canyon_dest.js'), 'utf8'), c = fs.readFileSync(path.join(R, 'js/stage/canyon/canyon_cine.js'), 'utf8');
report('3 組み込み', /new CanyonBlizzard\(/.test(d) && /fx: \{[^}]*\bblizzard\b/.test(d) && /fx\.blizzard\.update\(dt\)/.test(c) && /fx\.blizzard\.dispose\(\)/.test(c));
// 4. 砂漠の時々の砂嵐（同じ仕組み、黄土色）
const { SANDSTORM } = await import(path.join(R, 'js/stage/canyon/canyon_blizzard.js'));
const fu2 = { density: { value: 0.00009 }, fogColor: { value: new THREE.Color(0xd9c7a8) } };
const ws = { mat: { uniforms: { uOpacity: { value: 0.2 } } } };
const s2 = new CanyonBlizzard(THREE, { fogU: fu2, streaks: ws, pc: false, tune: SANDSTORM });
for (let i = 0; i < 620; i++) s2.update(0.1);
const k2 = fu2.density.value / 0.00009, col = fu2.fogColor.value.clone(); s2.dispose();
const lw = fs.readFileSync(path.join(R, 'js/stage/landship/landship_world.js'), 'utf8');
report('4 砂嵐', Math.abs(k2 - SANDSTORM.fogMulSp) < 1e-6 && col.r > col.b && blizzardAmount(30, SANDSTORM) === 0 && /tune: TH\.weather/.test(lw) && /sandstorm\.update\(dt\)/.test(lw) && /sandstorm\.dispose\(\)/.test(lw), `fog×${k2.toFixed(2)}`);
console.log(`ALL_PASSED=${all}`);
