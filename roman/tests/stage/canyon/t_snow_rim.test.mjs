// [2026-12-16] WHITE VEIN：雪原と谷の縁の合わせ目の試験。
// 本人「万里の長城みたいに雪原の上に回廊ができてる」「透明になったり」「遠景の壁も飛び出したり」への直しを確かめる。
// Run (from roman/): node tests/stage/canyon/t_snow_rim.test.mjs
import * as THREE from 'three';
import { CONFIG, TIER } from '../../../js/stage/canyon/canyon_config.js';
import {
  cx, zOfS, sOfZ, wallH, rimAt, floorAt, plateauAt, noise, WALL_S_END,
} from '../../../js/stage/canyon/canyon_world_shape.js';
import { solveWallHalf } from '../../../js/stage/canyon/canyon_world_terrain.js';
import { buildWorld, cutProfile } from '../../../js/stage/canyon/canyon_world.js';

const FL = CONFIG.shape.floor;
const SEG = CONFIG.world.segments;
const CM = CONFIG.world.clipmap;
let allPassed = true;
function report(name, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ` — ${detail}` : ''}`);
}
const plate = (x, z) => rimAt(sOfZ(z)) + FL.rimNoiseAmp * noise(x / FL.rimNoiseScale, z / FL.rimNoiseScale);

// 雪原の焼き方（stage_terrain.js の Clipmap と同じ：升目の中心で焼き、双線形で読む）
function bake(fn, res) {
  const size = CM.size, ox = CM.center[0] - size / 2, oz = CM.center[1] - size / 2, step = size / res;
  const d = new Float32Array(res * res);
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) d[j * res + i] = fn(ox + (i + 0.5) * step, oz + (j + 0.5) * step);
  return (x, z) => {
    const u = Math.min(res - 1, Math.max(0, (x - ox) / step - 0.5)), v = Math.min(res - 1, Math.max(0, (z - oz) / step - 0.5));
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, i1 = Math.min(res - 1, i + 1), j1 = Math.min(res - 1, j + 1);
    const a = d[j * res + i], b = d[j * res + i1], c = d[j1 * res + i], e = d[j1 * res + i1];
    return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + e * fu) * fv;
  };
}

// 1. 谷の中でも雪原に焼く高さは縁の高さ（谷底 y≈40 を焼かない）
{
  let worst = 0, n = 0;
  for (let s = 0; s < WALL_S_END - 150; s += 37) {
    const z = zOfS(s), c = cx(z), h = solveWallHalf(s, wallH(s));
    for (const x of [c, c - h * 0.5, c + h * 0.9, c - h - 20, c + h + 30]) { worst = Math.max(worst, Math.abs(plateauAt(x, z) - plate(x, z))); n++; }
  }
  const f0 = floorAt(cx(zOfS(2000)), zOfS(2000));
  report('plateau_bakes_rim_not_floor', worst < 1e-6 && f0 < 60, `samples=${n} worst=${worst.toFixed(6)} floorAt(谷底)=${f0.toFixed(1)}`);
}

// 2. 焼いた雪原は縁のリップの外で沈まない（PC 1024・スマホ 512）。直す前の floorAt との比較も出す
for (const [tier, res] of [['pc', TIER.pc.clipmapRes], ['phone', TIER.phone.clipmapRes]]) {
  const newH = bake(plateauAt, res), oldH = bake(floorAt, res);
  let worstNew = 0, worstOld = 0;
  for (let s = 100; s < WALL_S_END - 300; s += 23) {
    const z = zOfS(s), c = cx(z), h = solveWallHalf(s, wallH(s));
    for (const sg of [-1, 1]) for (const k of [20, 30, 45, 70]) {
      const x = c + sg * (h + k);
      worstNew = Math.max(worstNew, plate(x, z) - newH(x, z));
      worstOld = Math.max(worstOld, plate(x, z) - oldH(x, z));
    }
  }
  report(`snow_no_dip_beside_canyon_${tier}`, worstNew < 3, `res=${res} 沈み最大 ${worstNew.toFixed(1)}m（直す前 ${worstOld.toFixed(1)}m）`);
}

// 3. 雪原を捨てる帯：壁の上端は捨てる側、リップの外端は残す側（隙間も覆いかぶさりもない）
for (const [tier, rows] of [['pc', TIER.pc.clipmapCutRows], ['phone', TIER.phone.clipmapCutRows]]) {
  const { data, z0, z1 } = cutProfile(rows);
  let minIn = 1e9, minOut = 1e9;
  for (let s = 0; s <= WALL_S_END; s += 3.1) {
    const z = zOfS(s), f = (z - z0) / (z1 - z0), p = f * (rows - 1), i = Math.min(rows - 2, Math.floor(p)), t = p - i;
    const cc = data[i * 4] * (1 - t) + data[(i + 1) * 4] * t, hh = data[i * 4 + 1] * (1 - t) + data[(i + 1) * 4 + 1] * t;
    const top = solveWallHalf(s, wallH(s)), c = cx(z);
    for (const sg of [-1, 1]) {
      minIn = Math.min(minIn, hh - Math.abs(c + sg * top - cc));                 // 壁の上端が帯の内側に何 m
      minOut = Math.min(minOut, Math.abs(c + sg * (top + SEG.rimLipWidth) - cc) - hh); // リップ外端が帯の外側に何 m
    }
  }
  report(`cut_band_inside_rim_lip_${tier}`, minIn > 6 && minOut > 6, `rows=${rows} 壁の上端の余裕 ${minIn.toFixed(1)}m／リップ外端の余裕 ${minOut.toFixed(1)}m`);
}

// 4. 壁の上端・リップは雪原の面より上に突き出さない（壁の帯の頂点の高さ ≤ 縁の高さ＋縁の凹凸）
{
  const w = buildWorld(THREE, 'pc');
  let worst = -1e9;
  for (const seg of w.segments) {
    if (seg.sStart >= WALL_S_END - 150) continue;
    const p = seg.geo.attributes.position.array;
    for (let k = 0; k < p.length; k += 3) {
      const z = p[k + 2], s = sOfZ(z);
      worst = Math.max(worst, p[k + 1] - (rimAt(s) + FL.rimNoiseAmp));
    }
  }
  report('walls_not_above_snow', worst <= 0.01, `最大の突き出し ${worst.toFixed(2)}m`);
  w.dispose && w.dispose();
}

// 5. 入口（s=0）の切り口をふさぐ面がある・雪原の材質に谷の帯の表を入れる（PC・スマホ）
for (const tier of ['pc', 'phone']) {
  const w = buildWorld(THREE, tier);
  let cap = null;
  w.group.traverse((o) => { if (o.name === 'canyon_mouth_cap') cap = o; });
  let capOk = false;
  if (cap) {
    const bb = new THREE.Box3().setFromObject(cap);
    capOk = bb.min.y <= 50 && bb.max.y >= rimAt(0) && Math.abs(bb.min.z - zOfS(0)) < 1 && Math.abs(bb.max.z - zOfS(0)) < 1;
  }
  const sh = { uniforms: {}, vertexShader: '', fragmentShader: 'void main() {\n}' };
  w.mats.snow.onBeforeCompile(sh, null);
  const shOk = !!sh.uniforms.uCutProf && sh.fragmentShader.includes('discard') && sh.uniforms.uCutZ.value.z === TIER[tier].clipmapCutRows;
  report(`mouth_cap_and_cut_shader_${tier}`, capOk && shOk, `cap=${!!cap} capOk=${capOk} shader=${shOk}`);
  w.dispose && w.dispose();
}

console.log(`ALL_PASSED=${allPassed}`);
