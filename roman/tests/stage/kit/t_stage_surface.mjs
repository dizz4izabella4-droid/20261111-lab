// 宇宙の舞台の鋼材の細部（js/stage/stage_surface.js）の試験  [2026-12-17]
// 1. 差し込み先が three r187 の標準材質に全部あること　2. 3 つの舞台に足せる材質があること（node では画像を読まないので材質は変えない）
// 3. glslangValidator があれば、差し込み後のシェーダーを PC（三方向）・スマホ（1 方向）・インスタンス有無で文法チェック（無ければ飛ばす）
// 使い方：node tests/stage/kit/t_stage_surface.mjs <roman フォルダー>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import * as THREE from 'three';
import { ShaderChunk, ShaderLib } from 'three';
const R = path.resolve(process.argv[2] || '.');
const { patchSurfaceShader, applySurfaceDetail, SD_VERT_BODY } = await import(path.join(R, 'js/stage/stage_surface.js'));
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
// 1
{ const sh = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; patchSurfaceShader(sh);
  check('差し込み：頂点', sh.vertexShader.includes('vSdMx') && sh.vertexShader.includes(SD_VERT_BODY.trim().slice(0, 20)));
  const f = sh.fragmentShader, iM = f.indexOf('sdTriMask( sdPn'), iC = f.indexOf('diffuseColor.rgb *= mix( 1.0, 0.55'), iR = f.indexOf('sdM.g / sdRMean'), iN = f.indexOf('sdTriNormal( sdPn');
  check('差し込み：断片（色→粗さ→法線の順）', iM > 0 && iC > iM && iR > iC && iN > iR, `${iM} ${iC} ${iR} ${iN}`);
  check('差し込み：色は color_fragment の後', iM > f.indexOf('#include <color_fragment>')); }
// [2026-12-17] G47 の画像（PC 2048・スマホ 1024、マスクの艶の平均が rMean に近い）
{ let ok2 = true; for (const q of ['pc', 'sp']) for (const k of ['n', 'm']) { const f = path.join(R, `textures/g47/hull_${k}_${q}.webp`); if (!fs.existsSync(f) || fs.statSync(f).size < 50000) ok2 = false; }
  check('G47 船体の画像 4 枚がある', ok2);
  const w = ['pc', 'sp'].every((q) => { const f = path.join(R, `textures/g47/windows_${q}.webp`); return fs.existsSync(f) && fs.statSync(f).size > 8000; });
  check('G47 窓の画像 2 枚がある', w); }
{ const sh = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader.replace('#include <normal_fragment_maps>', '') }; const f0 = sh.fragmentShader; patchSurfaceShader(sh);
  check('差し込み先が欠けていれば何もしない', sh.fragmentShader === f0 && !sh.vertexShader.includes('vSdMx'));
  const sh2 = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; patchSurfaceShader(sh2); const f1 = sh2.fragmentShader; patchSurfaceShader(sh2);
  check('2 回目は入れない', sh2.fragmentShader === f1); }
// 2
for (const n of ['drydock', 'millring', 'tether', 'ocean', 'landship']) {
  for (const pc of [true, false]) {
    const mod = await import(path.join(R, `js/stage/${n}/${n}_dest.js`)); const d = await mod.build(THREE, { pc });
    const root = n === 'ocean' ? d.stage.scene.getObjectByName('carrier_mid').parent : n === 'landship' ? d.stage.scene.getObjectByName('landship_tower').parent : d.group;
    const r = applySurfaceDetail(THREE, root, { phone: !pc });
    check(`${n} ${pc ? 'PC' : 'スマホ'}：鋼材がある`, r.materials >= (n === 'landship' ? 1 : 3), `${r.materials} 材質`);
    let touched = 0; root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.customProgramCacheKey && String(m.customProgramCacheKey()).includes('|sd')) touched++; });
    check(`${n} ${pc ? 'PC' : 'スマホ'}：node では材質を変えない`, touched === 0);
    if (n === 'drydock' || n === 'ocean') { let wins = 0; root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.userData.sdWin && m.userData.sdWin.k > 0) wins++; });
      check(`${n} ${pc ? 'PC' : 'スマホ'}：窓の明かりの材質がある（G47 M1）`, wins >= 1, `${wins}`); }
  }
}
// 2b. 画像が読めたとき：材質が差し替わり、onBeforeCompile で uniform と差し込みが入る（TextureLoader をその場で読めたことにする）
{
  const hadDoc = 'document' in globalThis; if (!hadDoc) globalThis.document = {};
  const ld = THREE.TextureLoader.prototype.load; THREE.TextureLoader.prototype.load = function (url, onLoad) { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); t.needsUpdate = true; if (onLoad) onLoad(t); return t; };
  try {
    const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0x555555 }); let prevRan = 0; m.onBeforeCompile = () => { prevRan++; };
    const lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff3b2e, emissiveIntensity: 2 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(), m), new THREE.Mesh(new THREE.BoxGeometry(), lamp));
    const r = applySurfaceDetail(THREE, g, { phone: true });
    check('読めたとき：光る板は外す', r.materials === 1 && !String(lamp.customProgramCacheKey()).includes('|sd'));
    check('読めたとき：キャッシュの鍵', String(m.customProgramCacheKey()).endsWith('|sd1'));
    const sh = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh, null);
    check('読めたとき：前の onBeforeCompile も動く', prevRan === 1);
    { const g2 = new THREE.Group(); const m2 = new THREE.MeshStandardMaterial({ color: 0x555555 }); g2.add(new THREE.Mesh(new THREE.BoxGeometry(), m2)); applySurfaceDetail(THREE, g2, { phone: false, peel: 0.55 });
      const sh2 = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; m2.onBeforeCompile(sh2, null);
      check('読めたとき：舞台ごとの塗装はがれ（PC は三方向）', sh2.uniforms.sdPeel.value === 0.55 && !sh2.fragmentShader.startsWith('#define SD_ONE') && String(m2.customProgramCacheKey()).endsWith('|sd3')); }
    { const g3 = new THREE.Group(); const m3 = new THREE.MeshStandardMaterial({ color: 0x555555 }); m3.userData.sdWin = { k: 0.9, tile: 130 }; const m4 = new THREE.MeshStandardMaterial({ color: 0x555555 });
      g3.add(new THREE.Mesh(new THREE.BoxGeometry(), m3), new THREE.Mesh(new THREE.BoxGeometry(), m4)); applySurfaceDetail(THREE, g3, { phone: false });
      const sh3 = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; m3.onBeforeCompile(sh3, null);
      const sh4 = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; m4.onBeforeCompile(sh4, null);
      check('窓：指定した材質だけ SD_WIN と uniform', sh3.fragmentShader.startsWith('#define SD_WIN') && sh3.vertexShader.startsWith('#define SD_WIN') && sh3.uniforms.sdWinK.value === 0.9 && sh3.uniforms.sdWinTile.value === 130 && !!sh3.uniforms.sdWin.value
        && !sh4.fragmentShader.includes('#define SD_WIN') && !sh4.uniforms.sdWin && String(m3.customProgramCacheKey()).endsWith('|sd3w') && String(m4.customProgramCacheKey()).endsWith('|sd3'));
      const iE = sh3.fragmentShader.indexOf('#include <emissivemap_fragment>'), iW = sh3.fragmentShader.indexOf('sdWinCol * ( sdWm');
      check('窓：emissivemap_fragment の後に足す', iE > 0 && iW > iE); }
    check('読めたとき：uniform と差し込み', !!(sh.uniforms.sdNrm && sh.uniforms.sdNrm.value && sh.uniforms.sdRgh.value && sh.uniforms.sdTile.value === 12 && sh.uniforms.sdGrime.value === 0.5 && sh.uniforms.sdPeel.value === 0) && sh.fragmentShader.startsWith('#define SD_ONE') && sh.fragmentShader.includes('sdTriNormal( sdPn'));
  } finally { THREE.TextureLoader.prototype.load = ld; if (!hadDoc) delete globalThis.document; }
}
// 3
const gv = spawnSync('glslangValidator', ['--version'], { encoding: 'utf8' });
if (gv.status !== 0) console.log('SKIP | glslangValidator が無いので文法チェックは飛ばした');
else {
  const LN = { NUM_DIR_LIGHTS: 1, NUM_SPOT_LIGHTS: 0, NUM_SPOT_LIGHT_MAPS: 0, NUM_SPOT_LIGHT_COORDS: 0, NUM_RECT_AREA_LIGHTS: 0, NUM_POINT_LIGHTS: 0, NUM_HEMI_LIGHTS: 1, NUM_DIR_LIGHT_SHADOWS: 1, NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS: 0, NUM_SPOT_LIGHT_SHADOWS: 0, NUM_POINT_LIGHT_SHADOWS: 0, NUM_CLIPPING_PLANES: 0, UNION_CLIPPING_PLANES: 0, NUM_SUN_LIGHTS: 0 };
  const lights = (s) => s.replace(/\b(NUM_[A-Z_]+|UNION_CLIPPING_PLANES)\b/g, (m) => (m in LN ? String(LN[m]) : '0'));
  const unroll = (s) => s.replace(/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g, (m, a, b, body) => { let o = ''; for (let i = +a; i < +b; i++) o += body.replace(/\[\s*i\s*\]/g, '[ ' + i + ' ]').replace(/UNROLLED_LOOP_INDEX/g, i); return o; });
  const full = (s) => unroll(lights(resolve(s)));
  const resolve = (s) => s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (m, k) => resolve(ShaderChunk[k] ?? (() => { throw new Error('no chunk ' + k); })()));
  
  const commonDefs = ['STANDARD', 'USE_SHADOWMAP', 'SHADOWMAP_TYPE_PCF', 'USE_FOG', 'FOG_EXP2', 'USE_COLOR'];
  const vPre = (defs) => `#version 300 es
  ${[...commonDefs, ...defs].map(d => '#define ' + d).join('\n')}
  precision highp float; precision highp int; precision highp sampler2D;
  #define attribute in
  #define varying out
  #define texture2D texture
  #define average three_average
  uniform mat4 modelMatrix; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat3 normalMatrix; uniform vec3 cameraPosition; uniform bool isOrthographic;
  #ifdef USE_INSTANCING
    attribute mat4 instanceMatrix;
  #endif
  attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec3 color;
  `;
  const fPre = (defs) => `#version 300 es
  ${[...commonDefs, ...defs].map(d => '#define ' + d).join('\n')}
  precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube; precision highp sampler2DShadow;
  #define varying in
  layout(location = 0) out highp vec4 pc_fragColor;
  #define gl_FragColor pc_fragColor
  #define texture2D texture
  #define average three_average
  #define textureCube texture
  uniform mat4 viewMatrix; uniform vec3 cameraPosition; uniform bool isOrthographic;
  #define TONE_MAPPING
  vec3 toneMapping( vec3 color ) { return color; }
  vec4 linearToOutputTexel( vec4 value ) { return value; }
  `;
  
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd_glsl_'));
  for (const v of [{ name: 'stock', defs: ['USE_INSTANCING'], stock: true }, { name: 'pc_inst', defs: ['USE_INSTANCING'] }, { name: 'pc', defs: [] }, { name: 'sp_inst', defs: ['USE_INSTANCING'], one: true }, { name: 'pc_win', defs: ['SD_WIN'] }, { name: 'sp_win_inst', defs: ['USE_INSTANCING', 'SD_WIN'], one: true }]) {
    const sh = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    if (!v.stock) { patchSurfaceShader(sh); if (v.one) sh.fragmentShader = '#define SD_ONE\n' + sh.fragmentShader; }
    for (const [ext, src] of [['vert', vPre(v.defs) + full(sh.vertexShader)], ['frag', fPre(v.defs) + full(sh.fragmentShader)]]) {
      const f = path.join(dir, `${v.name}.${ext}`); fs.writeFileSync(f, src);
      const r = spawnSync('glslangValidator', [f], { encoding: 'utf8' }); const errs = ((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => l.startsWith('ERROR'));
      check(`文法 ${v.name}.${ext}`, r.status === 0, errs.slice(0, 2).join(' / '));
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
