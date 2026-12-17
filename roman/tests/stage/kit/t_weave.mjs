// G47 H6 炭素テープの織り目（js/stage/stage_weave.js）の試験  [2026-12-17]
// 1. 絵：PC 512・スマホ 256、平均がほぼ平ら、織り目 1 つ（1/16）ずらすとほぼ同じ
// 2. 軌道エレベーターのリボン（PC は帯、スマホはまとめた帯）だけに付く・差し込みの位置・鍵
// 3. 文法（ふつう・インスタンス、glslangValidator があれば）
// 使い方：node tests/stage/kit/t_weave.mjs <roman フォルダー>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
// 1
const py = spawnSync('python3', ['-I', '-c', `
import sys
import numpy as np
from PIL import Image
for q in ('pc','sp'):
    a = np.asarray(Image.open(sys.argv[1] + '/textures/g47/carbon_n_' + q + '.webp').convert('RGB')).astype(np.float32)
    h, w, _ = a.shape; p = w // 16
    d = np.abs(np.roll(a, p, 1) - a).mean()
    print(q, w, h, '%.1f %.1f %.1f' % tuple(a.reshape(-1, 3).mean(0)), '%.2f' % d, '%.1f' % a[..., 0].std())
`, R], { encoding: 'utf8' });
if (py.status !== 0) check('絵を読めた', false, (py.stderr || '').slice(0, 200));
else for (const line of py.stdout.trim().split('\n')) { const [q, w, h, r, g, b, d, sd] = line.split(' ').map((x, i) => (i ? +x : x));
  check(`絵 ${q}`, w === (q === 'pc' ? 512 : 256) && h === w && Math.abs(r - 128) < 4 && Math.abs(g - 128) < 4 && b > 225 && d < 6 && sd > 3, line); }
// 2
const W = await import(path.join(R, 'js/stage/stage_weave.js'));
const chunk = THREE.ShaderChunk.normal_fragment_maps;
check('three の法線の差し込み口がある', chunk.includes(W.WEAVE_ANCHOR));
const dest = await import(path.join(R, 'js/stage/tether/tether_dest.js'));
for (const pc of [true, false]) {
  const d = await dest.build(THREE, { pc });
  const root = d.group || (d.parts && d.parts.group) || d.scene;
  const mats = new Set(); let other = 0;
  root.traverse((o) => { if (!o.isMesh) return; const m = o.material; if (m.userData.carbonWeave) mats.add(m); else if (m.customProgramCacheKey && String(m.customProgramCacheKey()).includes('|cw')) other++; });
  check(`${pc ? 'PC' : 'スマホ'}：リボンの近い帯だけ`, mats.size === 1 && other === 0, `${mats.size} ${other}`);
  const m = [...mats][0];
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(sh, null);
  const f = sh.fragmentShader;
  check(`${pc ? 'PC' : 'スマホ'}：差し込みと鍵`, f.includes('uniform sampler2D cwTex;') && !f.includes('#include <normal_fragment_maps>') && f.includes('vNormalMapUv * cwRep') && f.indexOf('cwN.xy * cwK') > f.indexOf('mapN.xy *= normalScale;')
    && String(m.customProgramCacheKey()).endsWith('|cw') && sh.uniforms.cwRep.value.x === 4 && sh.uniforms.cwRep.value.y === 33 && Math.abs(sh.uniforms.cwK.value - (pc ? W.WEAVE.k : W.WEAVE.kPhone)) < 1e-6);
  if (d.dispose) d.dispose();
}
// 3
const { hasValidator, checkPair } = await import(path.join(R, 'tools/glsl_check/check.mjs'));
if (!hasValidator()) console.log('SKIP | glslangValidator が無いので文法チェックは飛ばした');
else {
  const { makeFakeRenderer } = await import(path.join(R, 'tools/glsl_check/fake_gl.mjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cw_glsl_'));
  for (const inst of [false, true]) {
    const src = { v: [], f: [] }; const r = makeFakeRenderer((kind, s) => (kind === 'vertex' ? src.v : src.f).push(s), THREE);
    const nt = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
    const m = new THREE.MeshStandardMaterial({ normalMap: nt }); m.userData.carbonWeave = { rep: [4, 33] };
    const g = new THREE.BoxGeometry(30, 250, 2); const mesh = inst ? new THREE.InstancedMesh(g, m, 2) : new THREE.Mesh(g, m);
    const sc = new THREE.Scene(); sc.add(mesh, new THREE.DirectionalLight()); W.addCarbonWeave(THREE, sc, {});
    r.compile(sc, new THREE.PerspectiveCamera());
    const k = src.f.findIndex((s) => s.includes('cwRep')); const err = k >= 0 ? checkPair(src.v[k], src.f[k], dir) : 'シェーダーが取れない';
    check(`文法 ${inst ? 'インスタンス' : 'ふつう'}`, err === '', err);
  }
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
