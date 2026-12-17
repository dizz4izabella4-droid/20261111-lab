// [2026-12-17] 洋上の空の高い雲（js/stage/ocean/ocean_sky_clouds.js）の試験
//  1. 全画面の三角形が空のすぐ後（renderOrder −9.5）で、深度を見ない・書かない
//  2. 画像が無いうちは濃さ 0、画像があれば低空で濃さ amt、高度 9 km 以上で 0
//  3. PC とスマホで画素シェーダーが違う（PC だけ陰の濃淡と銀の縁）／画像が PC 1024・スマホ 512 で置いてある
//  4. 洋上の世界に組み込まれている（buildOceanWorld の highClouds）
//  5. glslangValidator があれば、PC・スマホの頂点・画素を本番と同じ形で通す
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
const THREE = await import(path.join(R, 'node_modules/three/build/three.module.js'));
const { createOceanHighClouds, HIGH_CLOUD_TUNE } = await import(path.join(R, 'js/stage/ocean/ocean_sky_clouds.js'));
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };

const pc = createOceanHighClouds(THREE, { pc: true });
const sp = createOceanHighClouds(THREE, { pc: false });
const m = pc.mesh.material;
report('1 置き方', pc.mesh.renderOrder === -9.5 && m.depthTest === false && m.depthWrite === false && pc.mesh.frustumCulled === false);

pc.update(0.1, 0); const a0 = pc.uniforms.uAmt.value;
pc.uniforms.uMap.value = new THREE.Texture();
pc.update(0.1, 0.5); const aLow = pc.uniforms.uAmt.value;
pc.update(0.1, 12); const aHigh = pc.uniforms.uAmt.value;
report('2 濃さ', a0 === 0 && Math.abs(aLow - HIGH_CLOUD_TUNE.amt) < 1e-6 && aHigh === 0, `none=${a0} low=${aLow} high=${aHigh}`);

const fpc = pc.mesh.material.fragmentShader, fsp = sp.mesh.material.fragmentShader;
const imgs = ['pc', 'sp'].map((t) => path.join(R, 'textures/stage/ocean', t, 'high_clouds.webp'));
report('3 二段', fpc.includes('t.g') && !fsp.includes('t.g') && fpc.includes('uRim*') && imgs.every((f) => fs.existsSync(f)));

const src = fs.readFileSync(path.join(R, 'js/stage/ocean/ocean_world.js'), 'utf8');
report('4 組み込み', /createOceanHighClouds\(/.test(src) && /highClouds\.update\(dt, altKm\)/.test(src) && /highClouds\.dispose\(\)/.test(src));

import { execFileSync } from 'node:child_process'; import os from 'node:os';
let hasV = true; try { execFileSync('glslangValidator', ['--version'], { stdio: 'ignore' }); } catch { hasV = false; }
if (hasV) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-'));
  const vs = '#version 300 es\nprecision highp float;\nuniform mat4 projectionMatrix; uniform mat4 viewMatrix;\nin vec3 position;\n' + pc.mesh.material.vertexShader.replace('varying', 'out') + '\n';
  const fixF = (f) => '#version 300 es\n' + f.replace('varying', 'in').replace(/texture2D/g, 'texture').replace(/gl_FragColor/g, 'outCol').replace('precision highp float;', 'precision highp float;\nout vec4 outCol;');
  let ok = true, msg = '';
  const run = (name, src) => { const f = path.join(dir, name); fs.writeFileSync(f, src); try { execFileSync('glslangValidator', [f], { encoding: 'utf8' }); } catch (e) { ok = false; msg += name + ':' + String(e.stdout || e.message).slice(0, 300); } };
  run('a.vert', vs); run('pc.frag', fixF(fpc)); run('sp.frag', fixF(fsp));
  fs.rmSync(dir, { recursive: true, force: true });
  report('5 シェーダーの文法', ok, msg);
} else console.log('SKIP | 5 glslangValidator が無い');
pc.dispose(); sp.dispose();
console.log(`ALL_PASSED=${all}`);
