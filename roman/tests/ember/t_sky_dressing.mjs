// [2026-12-16] EMBER LINE 夕景の飾り（無料素材：薄雲・遠い雲・太陽のまぶしさ・ドローンの緑の光）の試験。使い方：node tests/ember/t_sky_dressing.mjs <roman のフォルダ>
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] || '.');
const THREE = await import(pathToFileURL(path.join(root, 'node_modules/three/build/three.module.js')).href);
const M = await import(pathToFileURL(path.join(root, 'js/ember/sky_dressing.js')).href);
let ok = true; const pass = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? '  ' + d : '')); ok = ok && !!c; };
const col = () => new THREE.Color(0xffaa88);
const S = (amt, sy) => ({ amt, sunDir: new THREE.Vector3(-0.5, sy, -0.86).normalize(), lit: col(), shade: col(), rim: col(), sun: col(), haze: col(), mist: 0 });
for (const pc of [true, false]) {
  const tag = pc ? 'PC' : 'スマホ', dir = pc ? 'pc' : 'sp';
  const d = M.makeSkyDressing(THREE, { pc });
  pass(tag + ': 3つの層', d.objects.length === 3 && d.cirrus.renderOrder === -99 && d.clouds.renderOrder > -99 && d.glare.renderOrder > 0);
  pass(tag + ': 遠い雲の数', d.layout.length === (pc ? 16 : 8), String(d.layout.length));
  pass(tag + ': 薄雲は空のすぐ後（深度を見ない・書かない）', !d.cirrus.material.depthTest && !d.cirrus.material.depthWrite && !d.cirrus.material.transparent && d.cirrus.material.blending === THREE.CustomBlending);
  pass(tag + ': 遠い雲は建物で隠れる', d.clouds.material.depthTest && !d.clouds.material.depthWrite);
  const cam = new THREE.Vector3(100, 300, -50);
  d.update(0.016, cam, S(1, 0.05));
  pass(tag + ': 素材を読めないあいだは何も描かない', !d.cirrus.visible && !d.clouds.visible && !d.glare.visible);
  const tex = new THREE.Texture(); for (const u of Object.values(d.uniforms)) u.uMap.value = tex;
  d.update(0.016, cam, S(0, 0.05));
  pass(tag + ': EMBER の夕景でないときは見えない（第二話のイカロスはそのまま）', !d.cirrus.visible && !d.clouds.visible && !d.glare.visible);
  d.update(0.016, cam, S(1, 0.05));
  pass(tag + ': 夕景では3つとも見える', d.cirrus.visible && d.clouds.visible && d.glare.visible);
  pass(tag + ': 強さは控えめ', d.uniforms.cirrus.uAmt.value <= 0.62 + 1e-9 && d.uniforms.cloud.uAmt.value <= 0.85 + 1e-9);
  const sd = new THREE.Vector3(-0.5, 0.05, -0.86).normalize(), sunAz = Math.atan2(sd.z, sd.x);
  pass(tag + ': 薄雲の明るい側を太陽へ向ける', Math.abs(d.uniforms.cirrus.uRot.value - (239.6 * Math.PI / 180 - sunAz)) < 1e-6);
  pass(tag + ': まぶしさは太陽の方向', d.glare.position.clone().sub(cam).normalize().distanceTo(sd) < 1e-6);
  pass(tag + ': 遠い雲はカメラについて来る', d.clouds.position.equals(cam));
  const a = d.clouds.geometry.getAttribute('aDir'); let minSun = 9, elOk = true;
  for (let i = 0; i < a.count; i++) {
    const az = Math.atan2(a.getZ(i), a.getX(i)), el = Math.asin(a.getY(i));
    let dd = Math.abs(az - sunAz); dd = Math.min(dd, Math.PI * 2 - dd); minSun = Math.min(minSun, dd);
    if (el < 0.02 || el > 0.085) elOk = false;
  }
  pass(tag + ': 太陽の円盤の前に雲を置かない', minSun > 0.15, (minSun * 180 / Math.PI).toFixed(1) + '度');
  pass(tag + ': 雲は地平線の近く（約1〜5度）', elOk);
  d.update(0.016, cam, S(1, -0.2));
  pass(tag + ': 太陽が沈んだらまぶしさは消える', !d.glare.visible && d.clouds.visible);
  // シェーダのかっこの対応
  for (const [n, m] of [['薄雲', d.cirrus.material], ['遠い雲', d.clouds.material], ['まぶしさ', d.glare.material]]) {
    let bal = true; for (const s of [m.vertexShader, m.fragmentShader]) { let p = 0, b = 0; for (const ch of s) { if (ch === '(') p++; if (ch === ')') p--; if (ch === '{') b++; if (ch === '}') b--; if (p < 0 || b < 0) bal = false; } if (p || b) bal = false; }
    pass(tag + ': シェーダのかっこ ' + n, bal);
  }
  for (const f of ['cirrus', 'cloud_pack', 'glow_pack', 'drone_glow']) {
    const p = path.join(root, 'textures/ember', dir, f + '.webp');
    const ex = fs.existsSync(p), b = ex ? fs.readFileSync(p) : null;
    pass(tag + ': 素材 ' + f + '.webp', ex && b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' && b.length < 200000, ex ? b.length + 'B' : 'なし');
  }
  d.dispose();
}
for (const f of ['cirrus', 'cloud_pack', 'glow_pack', 'drone_glow']) {
  const a = fs.statSync(path.join(root, 'textures/ember/pc', f + '.webp')).size, b = fs.statSync(path.join(root, 'textures/ember/sp', f + '.webp')).size;
  pass('スマホ用は小さい ' + f, b < a, a + ' > ' + b);
}
const cr = fs.readFileSync(path.join(root, 'textures/ember/CREDITS.md'), 'utf8');
pass('クレジットに出どころとライセンス', cr.includes('Kenney') && cr.includes('Particle Pack') && cr.includes('Poly Haven') && cr.includes('the_sky_is_on_fire') && cr.includes('CC0'));
const st = fs.readFileSync(path.join(root, 'js/dest/icarus_stage.js'), 'utf8');
pass('舞台が飾りを作って毎フレーム動かす', st.includes("from '../ember/sky_dressing.js'") && st.includes('makeSkyDressing(THREE') && st.includes('dress.update(dt, cam.position, _ds)') && st.includes('updateDress(dt);'));
const rd = fs.readFileSync(path.join(root, 'js/ember/repair_drones.js'), 'utf8');
pass('ドローンの緑の光を Kenney の光へ（読めないときは描いた光のまま）', rd.includes("drone_glow.webp") && rd.includes('makeGlowTexture([') && rd.includes("typeof Image !== 'undefined'"));
console.log(ok ? 'ALL_PASSED' : 'SOME_FAILED'); process.exit(ok ? 0 : 1);
