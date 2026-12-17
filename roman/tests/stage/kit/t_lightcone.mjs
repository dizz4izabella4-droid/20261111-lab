// G47 照明の光の円すい（js/stage/stage_lightcone.js）の試験  [2026-12-17]
// 1. 表の画像（PC 64×256・スマホ 32×128）：光源の真ん中がいちばん明るく、先へ行くほど・縁へ行くほど暗い、縁の列は 0
// 2. 建造ドックの塔の照明（PC・スマホ）がこの材質を使う　3. 足し算の光・深度は書かない・両面
// 4. glslangValidator があれば、インスタンス有無で文法チェック（無ければ飛ばす）
// 使い方：node tests/stage/kit/t_lightcone.mjs <roman フォルダー>
import fs from 'node:fs'; import path from 'node:path';
import * as THREE from 'three';
import { spawnSync } from 'node:child_process';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const L = await import(path.join(R, 'js/stage/stage_lightcone.js'));
// 1
const py = spawnSync('python3', ['-I', '-c', `
import sys
from PIL import Image
for q in ('pc','sp'):
    im = Image.open(sys.argv[1] + '/textures/g47/cone_' + q + '.webp').convert('L'); w, h = im.size; p = im.load()
    print(q, w, h, p[0,0], p[0,h//2], p[0,h-1], p[w//2,h//4], max(p[w-1,y] for y in range(h)))
`, R], { encoding: 'utf8' });
if (py.status !== 0) check('表の画像を読めた', false, (py.stderr || '').slice(0, 200));
else for (const line of py.stdout.trim().split('\n')) {
  const [q, w, h, top, mid, end, side, edge] = line.split(' '); const n = (x) => +x;
  check(`表 ${q}：大きさ`, q === 'pc' ? n(w) === 64 && n(h) === 256 : n(w) === 32 && n(h) === 128, `${w}×${h}`);
  check(`表 ${q}：光源が明るく、先と縁で暗い`, n(top) > 200 && n(mid) < n(top) && n(end) < n(mid) && n(side) < n(top) && n(edge) === 0, line);
}
// 2, 3
for (const pc of [true, false]) {
  const mod = await import(path.join(R, 'js/stage/drydock/drydock_dest.js')); const d = await mod.build(THREE, { pc });
  let fl = null; (d.stage ? d.stage.scene : d.group).traverse((o) => { if (o.name === 'dock_floodlights') fl = o; });
  const m = fl && fl.material;
  check(`建造ドック ${pc ? 'PC' : 'スマホ'}：塔の照明が光の円すいの材質`, !!(m && m.name === 'g47_light_cone' && m.isShaderMaterial));
  check(`建造ドック ${pc ? 'PC' : 'スマホ'}：足し算・深度なし・両面`, !!(m && m.blending === THREE.AdditiveBlending && !m.depthWrite && m.side === THREE.DoubleSide && m.uniforms.uLcK.value > 0.2));
}
// 4
const gv = spawnSync('glslangValidator', ['--version'], { encoding: 'utf8' });
if (gv.status !== 0) console.log('SKIP | glslangValidator が無いので文法チェックは飛ばした');
else {
  const { checkPair } = await import(path.join(R, 'tools/glsl_check/check.mjs'));
  const { makeFakeRenderer } = await import(path.join(R, 'tools/glsl_check/fake_gl.mjs'));
  const os = await import('node:os'); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lc_glsl_'));
  for (const inst of [false, true]) {
    const src = { v: [], f: [] }; const r = makeFakeRenderer((kind, s) => (kind === 'vertex' ? src.v : src.f).push(s), THREE);
    const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera();
    const geo = new THREE.ConeGeometry(4, 16, 12, 1, true); const mat = L.makeLightConeMaterial(THREE, {});
    scene.add(inst ? new THREE.InstancedMesh(geo, mat, 2) : new THREE.Mesh(geo, mat));
    r.compile(scene, cam);
    const k = src.f.findIndex((s) => s.includes('uLcLut'));
    const err = k >= 0 ? checkPair(src.v[k], src.f[k], dir) : 'シェーダーが取れない';
    check(`文法 ${inst ? 'インスタンス' : 'ふつう'}`, err === '' && (!inst || src.v[k].includes('USE_INSTANCING')), err);
  }
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
