// G47 噴射の芯（js/stage/stage_plume.js）の試験  [2026-12-17]
// 1. 板の形（+z の端がノズル＝u 0）・画像（ノズルがいちばん明るく、後ろの端は 0）
// 2. 粉砕リングの塊の尾・洋上の敵機の尾・軌道エレベーターの昇降車の噴射（PC 4・スマホ 2）に付く
// 3. 昇降車：止まっている間は消え、動くと出る　4. 文法（インスタンス有無、glslangValidator があれば）
// 使い方：node tests/stage/kit/t_plume.mjs <roman フォルダー>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const PL = await import(path.join(R, 'js/stage/stage_plume.js'));
// 1
{ const g = PL.plumeGeometry(THREE, 20); const p = g.attributes.position.array, u = g.attributes.uv.array;
  check('板：+z の端がノズル（u 0）', p[2] === 10 && u[0] === 0 && p[8] === -10 && u[4] === 1); }
const py = spawnSync('python3', ['-I', '-c', `
import sys
from PIL import Image
for q in ('pc','sp'):
    im = Image.open(sys.argv[1] + '/textures/g47/plume_' + q + '.webp').convert('L'); w, h = im.size; p = im.load()
    print(q, w, h, p[0, h // 2], p[w // 2, h // 2], p[w - 1, h // 2], p[0, 0])
`, R], { encoding: 'utf8' });
if (py.status !== 0) check('画像を読めた', false, (py.stderr || '').slice(0, 200));
else for (const line of py.stdout.trim().split('\n')) { const [q, w, h, a, b, c, d] = line.split(' ').map((x, i) => (i ? +x : x));
  check(`画像 ${q}`, (q === 'pc' ? w === 512 && h === 128 : w === 256 && h === 64) && a > 200 && b < a && c < 8 && d < 8, line); }
// 2, 3
{ const { createOceanFighters } = await import(path.join(R, 'js/stage/ocean/ocean_fighters.js'));
  for (const pc of [true, false]) { const F = createOceanFighters(THREE, { pc }); F.launchWave(3, 1);
    const st = { playerPos: new THREE.Vector3(0, 500, 0), playerVel: new THREE.Vector3(0, 0, -200), haruPos: null, carrierPos: new THREE.Vector3(0, 300, -2000), allowMissiles: false, ctx: null, burst: null };
    for (let k = 0; k < 10; k++) F.update(1 / 30, st);
    const alive = F.fighters.filter((f) => f.alive).length;
    check(`洋上 ${pc ? 'PC' : 'スマホ'}：敵機の数だけ噴射`, F.plumeMesh.material.name === 'g47_plume' && F.plumeMesh.count === alive && alive > 0, `${F.plumeMesh.count}/${alive}`);
    // ノズルが機体の後ろ（前向きと反対側）にある
    const m = new THREE.Matrix4(); F.plumeMesh.getMatrixAt(0, m); const noz = new THREE.Vector3(0, 0, 12).applyMatrix4(m), tail = new THREE.Vector3(0, 0, -12).applyMatrix4(m);
    const f0 = F.fighters.find((f) => f.alive); const dN = noz.clone().sub(f0.pos).dot(f0.fwd), dT = tail.clone().sub(f0.pos).dot(f0.fwd);
    check(`洋上 ${pc ? 'PC' : 'スマホ'}：ノズルは機体の後ろ、炎はさらに後ろへ`, dN < -4 && dN > -9 && dT < dN - 20, `${dN.toFixed(1)} ${dT.toFixed(1)}`);
    F.dispose(); } }
{ const { buildActorMeshes } = await import(path.join(R, 'js/stage/tether/tether_actors_mesh.js'));
  for (const pc of [true, false]) { const A = buildActorMeshes(THREE, { pc }); const j = A.car.jets;
    check(`軌道エレベーター ${pc ? 'PC' : 'スマホ'}：昇降車の噴射`, !!j && j.count === (pc ? 4 : 2) && j.material.name === 'g47_plume');
    const u = j.material.uniforms.uFlick; for (let k = 0; k < 30; k++) j.onBeforeRender();
    const still = u.value; for (let k = 0; k < 30; k++) { A.car.group.position.y -= 2; j.onBeforeRender(); }
    check(`軌道エレベーター ${pc ? 'PC' : 'スマホ'}：止まっている間は消え、動くと出る`, still < 0.05 && u.value > 0.3, `${still.toFixed(2)} → ${u.value.toFixed(2)}`);
    const m = new THREE.Matrix4(); j.getMatrixAt(0, m); const noz = new THREE.Vector3(0, 0, pc ? 27.5 : 22.5).applyMatrix4(m), end = new THREE.Vector3(0, 0, pc ? -27.5 : -22.5).applyMatrix4(m);
    check(`軌道エレベーター ${pc ? 'PC' : 'スマホ'}：底から下向き`, Math.abs(noz.y + 39) < 1.5 && end.y < noz.y - 40, `${noz.y.toFixed(1)} ${end.y.toFixed(1)}`);
    A.dispose(); } }
{ const { buildWorld } = await import(path.join(R, 'js/stage/millring/millring_world.js'));
  const { MillringActors } = await import(path.join(R, 'js/stage/millring/millring_actors.js'));
  for (const pc of [true, false]) { const w = buildWorld(THREE, { pc }); const a = new MillringActors(THREE, w.plant, w.belt, { pc });
    check(`粉砕リング ${pc ? 'PC' : 'スマホ'}：塊の尾が噴射の芯`, a._streakMesh.material.name === 'g47_plume' && a._streakMat.uniforms.uHas !== undefined);
    a.dispose(); w.dispose(); } }
// 4
const { hasValidator, checkPair } = await import(path.join(R, 'tools/glsl_check/check.mjs'));
if (!hasValidator()) console.log('SKIP | glslangValidator が無いので文法チェックは飛ばした');
else {
  const { makeFakeRenderer } = await import(path.join(R, 'tools/glsl_check/fake_gl.mjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pl_glsl_'));
  for (const inst of [false, true]) {
    const src = { v: [], f: [] }; const r = makeFakeRenderer((kind, s) => (kind === 'vertex' ? src.v : src.f).push(s), THREE);
    const sc = new THREE.Scene(); const g = PL.plumeGeometry(THREE, 10), m = PL.makePlumeMaterial(THREE, {});
    sc.add(inst ? new THREE.InstancedMesh(g, m, 2) : new THREE.Mesh(g, m)); r.compile(sc, new THREE.PerspectiveCamera());
    const k = src.f.findIndex((s) => s.includes('uFlick')); const err = k >= 0 ? checkPair(src.v[k], src.f[k], dir) : 'シェーダーが取れない';
    check(`文法 ${inst ? 'インスタンス' : 'ふつう'}`, err === '' && (!inst || src.v[k].includes('#define USE_INSTANCING')), err);
  }
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
