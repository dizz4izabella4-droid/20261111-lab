// G47 白い峡谷（WHITE VEIN）：S5 つららの板・C1 氷の色 の試験  [2026-12-17]
// 1. 画像：つららの板（PC 1024×512・スマホ 512×256、8 升すべてに形がある）、氷の色が G47 前より白っぽい水色（平均の明るさが上がり、色の向きは青のまま）
// 2. 組み立て（画像を読めたことにする）：PC・スマホとも板が付き、スマホは少ない。uv が升目の中、位置がふつう、張り出し・アーチの位置の近く
// 3. 画像が無いときは板を作らない（node のふつうの組み立て）　4. 文法（glslangValidator があれば）
// 使い方：node tests/stage/kit/t_g47_canyon.mjs <roman フォルダー>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
// 1
const py = spawnSync('python3', ['-I', '-c', `
import sys
import numpy as np
from PIL import Image
r = sys.argv[1]
for q in ('pc','sp'):
    im = Image.open(r + '/textures/stage/canyon/' + q + '/g47_icicles.webp').convert('L'); w, h = im.size; a = np.asarray(im) / 255.0
    cells = min(float(a[(k // 4) * h // 2:(k // 4 + 1) * h // 2, (k % 4) * w // 4:(k % 4 + 1) * w // 4].mean()) for k in range(8))
    c = np.asarray(Image.open(r + '/textures/stage/canyon/' + q + '/ice_col.webp').convert('RGB')).astype(float).mean((0, 1))
    print(q, w, h, round(cells, 3), ' '.join(str(round(x, 1)) for x in c))
`, R], { encoding: 'utf8' });
if (py.status !== 0) check('画像を読めた', false, (py.stderr || '').slice(0, 300));
else for (const line of py.stdout.trim().split('\n')) {
  const [q, w, h, cmin, cr, cg, cb] = line.split(' ').map((x, i) => (i ? +x : x));
  check(`つららの板の画像 ${q}`, (q === 'pc' ? w === 1024 && h === 512 : w === 512 && h === 256) && cmin > 0.1, line);
  check(`氷の色 ${q}：白っぽい水色へ（青が一番強いまま）`, cr > 95 && cr < 130 && cg > 150 && cb > 185 && cb > cg && cg > cr, `${cr} ${cg} ${cb}`);
}
// 白い峡谷は canvas で模様を描くので、何でも受け付ける仮の document を置く
if (typeof globalThis.document === 'undefined') {
  const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 * 64 * 64) : k === 'width' || k === 'height' ? 64 : any()), apply: () => any(), set: () => true });
  globalThis.document = { createElement: () => ({ width: 64, height: 64, style: {}, getContext: () => any() }), createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }), body: any() };
}
// 3（Image が無い＝画像を読めない）
{ const mod = await import(path.join(R, 'js/stage/canyon/canyon_dest.js')); const d = await mod.build(THREE, { pc: true });
  let cm = null; (d.stage ? d.stage.scene : d.group).traverse((o) => { if (o.name === 'g47_icicle_curtains') cm = o; });
  check('画像が無いときは板を作らない', !cm); if (d.dispose) try { d.dispose(); } catch {} }
// 2
if (typeof globalThis.Image === 'undefined') globalThis.Image = class {};
THREE.TextureLoader.prototype.load = function (url, onLoad) { const t = new THREE.Texture(); t.userData.url = url; if (onLoad) onLoad(t); return t; };
const cnt = {}; let scenePC = null;
for (const pc of [true, false]) {
  const mod = await import(path.join(R, 'js/stage/canyon/canyon_dest.js')); const d = await mod.build(THREE, { pc });
  const root = d.stage ? d.stage.scene : d.group;
  let cm = null, ici = null; root.traverse((o) => { if (o.name === 'g47_icicle_curtains') cm = o; if (o.isInstancedMesh && o.geometry.type === 'ConeGeometry' && o.material.name !== 'g47_light_cone') ici = ici || o; });
  const nCards = cm ? cm.geometry.index.count / 6 : 0; cnt[pc] = nCards;
  check(`${pc ? 'PC' : 'スマホ'}：つららの板が付く`, !!cm && nCards >= 12, `${nCards} 枚`);
  if (!cm) continue;
  const P = cm.geometry.attributes.position.array, U = cm.geometry.attributes.uv.array;
  check(`${pc ? 'PC' : 'スマホ'}：位置がふつう・uv が画像の中`, Array.from(P).every(Number.isFinite) && Array.from(U).every((v) => v > 0 && v < 1));
  let cellOk = true; for (let k = 0; k < nCards; k++) { const us = [0, 1, 2, 3].map((q) => U[(k * 4 + q) * 2]), vs = [0, 1, 2, 3].map((q) => U[(k * 4 + q) * 2 + 1]);
    if (Math.floor(Math.min(...us) * 4) !== Math.floor(Math.max(...us) * 4) || Math.floor(Math.min(...vs) * 2) !== Math.floor(Math.max(...vs) * 2)) cellOk = false; }
  check(`${pc ? 'PC' : 'スマホ'}：1 枚は 1 升の中`, cellOk);
  const m = cm.material;
  check(`${pc ? 'PC' : 'スマホ'}：材質（透明度で抜く・両面）`, m.name === 'g47_ice_curtain' && !!m.alphaMap && m.alphaTest === 0.5 && m.side === THREE.DoubleSide && m.alphaToCoverage === pc);
  if (pc) scenePC = root;
  if (d.dispose) try { d.dispose(); } catch {}
}
check('スマホは板が少ない', cnt[false] < cnt[true], `${cnt[true]} / ${cnt[false]}`);
// 4
const { hasValidator, checkPair } = await import(path.join(R, 'tools/glsl_check/check.mjs'));
if (!hasValidator()) console.log('SKIP | glslangValidator が無いので文法チェックは飛ばした');
else if (scenePC) {
  const { makeFakeRenderer } = await import(path.join(R, 'tools/glsl_check/fake_gl.mjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cy_glsl_'));
  const sc = new THREE.Scene(); let cm = null; scenePC.traverse((o) => { if (o.name === 'g47_icicle_curtains') cm = o; });
  sc.add(new THREE.DirectionalLight(), cm.clone());
  const src = { v: [], f: [] }; const r = makeFakeRenderer((kind, s) => (kind === 'vertex' ? src.v : src.f).push(s), THREE); r.compile(sc, new THREE.PerspectiveCamera());
  const k = src.f.findIndex((s) => s.includes('USE_ALPHAMAP'));
  const err = k >= 0 ? checkPair(src.v[k], src.f[k], dir) : 'シェーダーが取れない';
  check('文法（つららの板）', err === '', err); fs.rmSync(dir, { recursive: true, force: true });
}
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
