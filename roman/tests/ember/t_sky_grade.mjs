// [2026-12-16] EMBER LINE 夕景の寄せ（見本 G42）の試験。使い方：node tests/ember/t_sky_grade.mjs <roman のフォルダ>
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] || '.');
const THREE = await import(pathToFileURL(path.join(root, 'node_modules/three/build/three.module.js')).href);
const st = await import(pathToFileURL(path.join(root, 'js/dest/icarus_stage.js')).href);
let ok = true; const pass = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? '  ' + d : '')); ok = ok && !!c; };
const html = fs.readFileSync(path.join(root, '../icarus/index.html'), 'utf8');
const sec = await st.loadIcarusSource(async () => html);
for (const pc of [true, false]) {
  const tag = pc ? 'PC' : 'スマホ';
  const src = st.assemble(sec, pc);
  pass(tag + ': 霧と残照の入れ物を宣言', src.includes('uniform vec3 uHazeCol;uniform float uHazeK;uniform vec3 uGlowCol;uniform float uGlowK;'));
  pass(tag + ': 空に残照の帯', src.includes('c+=uGlowCol*uGlowK*'));
  pass(tag + ': 遠くのもやを夕もやへ', src.includes('fc=mix(fc,uHazeCol,uHazeK*'));
  const iU = src.indexOf('const U={'), iG = src.indexOf('U.uHazeCol={value:'), iS = src.indexOf('const scene=new T.Scene()');
  pass(tag + ': 入れ物は U の後・材質より前に作る', iU >= 0 && iU < iG && iG < iS && iG < src.indexOf('const SKY_GLSL'));
  // 差し込んだ GLSL のかっこの対応
  for (const key of ['c+=uGlowCol*', 'vec3 fc=skyBase(dir);']) {
    const a = src.indexOf(key), line = src.slice(a, src.indexOf('\n', a));
    let d = 0, neg = false; for (const ch of line) { if (ch === '(') d++; if (ch === ')') d--; if (d < 0) neg = true; }
    pass(tag + ': かっこの対応 ' + key, d === 0 && !neg);
  }
  try { new Function('THREE', 'renderer', src); pass(tag + ': 組み立てたコードが JS として読める', true); } catch (e) { pass(tag + ': 組み立てたコードが JS として読める', false, e.message); }
}
// 時刻ごとの寄せ先
const out = { zen: new THREE.Color(), mid: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), haze: new THREE.Color(), glow: new THREE.Color(), _t: new THREE.Color() };
st.sampleEmberGrade(THREE, 150, out); pass('午後（ft150）は原本のまま', out.k === 0 && out.hazeK === 0 && out.glowK === 0);
st.sampleEmberGrade(THREE, 215, out);
pass('環の夕陽（ft215）は C3 の色', out.hor.getHex() === 0xfe8a4e && out.mid.getHex() === 0xb072a0 && Math.abs(out.k - 0.62) < 1e-9, out.hor.getHexString() + ' k=' + out.k);
st.sampleEmberGrade(THREE, 226, out); pass('帰り（ft226）は C6 の色', out.zen.getHex() === 0x253776);
st.sampleEmberGrade(THREE, 254, out); pass('冷たい黄昏（ft254）は C5 の色', out.zen.getHex() === 0x050c27);
let jump = 0, prev = null;
for (let ft = 150; ft <= 260; ft += 0.25) { st.sampleEmberGrade(THREE, ft, out); const v = [out.k, out.hazeK, out.glowK, out.hor.r, out.mid.b]; if (prev) for (let i = 0; i < v.length; i++) jump = Math.max(jump, Math.abs(v[i] - prev[i])); prev = v; }
pass('時刻が進んでも急に変わらない', jump < 0.03, 'max step ' + jump.toFixed(4));
for (const r of st.EMBER_GRADE) pass('強さは 0.7 以下（いまの絵を残す） ft' + r[0], r[7] <= 0.7 && r[8] <= 0.7 && r[9] <= 0.7);
console.log(ok ? 'ALL_PASSED' : 'SOME_FAILED'); process.exit(ok ? 0 : 1);
