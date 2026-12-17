// 各ステージ（6＋彗星）のシェーダーが、ブラウザと同じ形で文法を通るかの試験  [2026-12-17]
// きっかけ：洋上の海面と雲のシェーダーが、gl_ で始まる変数名ともやの varying の書き忘れで、ブラウザでは通っていなかった。
// 1. 各ステージを PC・スマホで組み立てる
// 2. three.js の WebGLRenderer に描かない仮の WebGL（tools/glsl_check/fake_gl.mjs）を渡して compile し、本番と同じ最終シェーダー文を取り出す
//    （three.js 標準の材質に onBeforeCompile で足した部分も、自作の ShaderMaterial も全部入る）
// 3. glslangValidator で頂点・画素の両方を通す。画素側で使う varying が頂点側にもあるかも見る（つながらないとブラウザで描けない）
// glslangValidator が無い環境では「省略」と出して合格扱いにする。
// 使い方：node tests/stage/kit/t_glsl_stages.mjs <roman フォルダー>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const { hasValidator, checkPair } = await import(path.join(R, 'tools/glsl_check/check.mjs'));
if (!hasValidator()) { console.log('SKIP | glslangValidator が無いので省略'); console.log('ALL_PASSED=true'); process.exit(0); }
// 白い峡谷などは canvas で模様を描くので、何でも受け付ける仮の document を置く（描いた結果は使わない）。
if (typeof globalThis.document === 'undefined') {
  const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 * 64 * 64) : k === 'width' || k === 'height' ? 64 : any()), apply: () => any(), set: () => true });
  globalThis.document = { createElement: () => ({ width: 64, height: 64, style: {}, getContext: () => any() }), createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }), body: any() };
}
// 画像はすぐ「読めた」ことにする（船体の細部など、画像が届いてから材質を書き換える仕組みも調べられるように）
THREE.TextureLoader.prototype.load = function (url, onLoad) { const t = new THREE.Texture(); if (onLoad) onLoad(t); return t; };
const { makeFakeRenderer } = await import(path.join(R, 'tools/glsl_check/fake_gl.mjs'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glsl-'));
const seen = new Set(); let n = 0;
for (const st of ['canyon', 'comet', 'drydock', 'landship', 'millring', 'ocean', 'tether']) {
  for (const pc of [true, false]) {
    const mod = await import(path.join(R, `js/stage/${st}/${st}_dest.js`)); const d = await mod.build(THREE, { pc });
    const roots = [d.stage && d.stage.scene, d.group, d.scene, d.world && d.world.group].filter(Boolean);
    const srcs = []; const ren = makeFakeRenderer((t, s) => srcs.push([t, s]), THREE);
    const cam = new THREE.PerspectiveCamera(60, 1.5, 1, 100000);
    let err = '';
    try { for (const r of roots) ren.compile(r, cam); } catch (e) { err = String(e && e.message || e); }
    let bad = 0, cnt = 0, msg = '';
    for (let i = 0; i + 1 < srcs.length; i += 2) {
      const [tv, vs] = srcs[i]; const [tf, fsrc] = srcs[i + 1];
      if (tv !== 'vertex' || tf !== 'fragment') { bad++; msg += ' [順番が想定と違う]'; continue; }
      const key = vs + '\u0000' + fsrc; if (seen.has(key)) continue; seen.add(key); cnt++; n++;
      const e = checkPair(vs, fsrc, dir); if (e) { bad++; msg += ' ' + e; }
    }
    check(`${st} ${pc ? 'PC' : 'スマホ'}：シェーダーが通る`, !err && bad === 0, `新しく調べた ${cnt} 組${err ? ' compile で止まった:' + err : ''}${msg}`);
    if (d.dispose) try { d.dispose(); } catch {}
  }
}
check('シェーダーを10組以上調べた', n >= 10, `${n} 組`);
fs.rmSync(dir, { recursive: true, force: true });
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
