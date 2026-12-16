// [2026-12-16] EMBER LINE 地平の帯（Gemini G43）の試験。使い方：node tests/ember/t_horizon_band.mjs <roman のフォルダ>
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] || '.');
const THREE = await import(pathToFileURL(path.join(root, 'node_modules/three/build/three.module.js')).href);
const M = await import(pathToFileURL(path.join(root, 'js/ember/horizon_band.js')).href);
let ok = true; const pass = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? '  ' + d : '')); ok = ok && !!c; };
const D = 180 / Math.PI;
const col = () => new THREE.Color(0xffaa88);
const sunDir = (y) => new THREE.Vector3(-0.5, y, -0.86).normalize();
const S = (amt, y, mist = 0) => ({ amt, sunDir: sunDir(y), haze: col(), sun: col(), mist });

// 画像の大きさ（webp の頭から読む）
function webpSize(f) {
  const b = fs.readFileSync(f);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const k = b.toString('ascii', 12, 16);
  if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3), b.length];
  if (k === 'VP8L') { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff), b.length]; }
  if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff, b.length];
  return null;
}
for (const tier of ['pc', 'sp']) for (const L of M.BAND_LAYERS) for (const key of [L.key, L.dusk].filter(Boolean)) {
  const f = path.join(root, 'textures/ember', tier, 'band_' + key + '.webp');
  const sz = fs.existsSync(f) ? webpSize(f) : null;
  const ew = tier === 'pc' ? L.w : Math.floor(L.w / 2 / 2) * 2, eh = tier === 'pc' ? L.h : Math.floor(L.h / 2 / 2) * 2;
  pass(`画像 ${tier}/band_${key}：大きさ・重さ`, sz && sz[0] === ew && sz[1] === eh && sz[2] < 400 * 1024 && (tier === 'pc' || sz[2] < 200 * 1024), sz ? `${sz[0]}x${sz[1]} ${Math.round(sz[2] / 1024)}KB` : 'なし');
}
pass('クレジットに G43 の帯を書いた', /band_l1_far/.test(fs.readFileSync(path.join(root, 'textures/ember/CREDITS.md'), 'utf8')));

// 角度の決まり
for (const L of M.BAND_LAYERS) {
  const [top, bot] = M.bandElevRange(L);
  pass(`${L.key}：地平線をはさむ（上 ${(top * D).toFixed(1)}度・下 ${(bot * D).toFixed(1)}度）`, top > 0.5 / D && bot < 0 && top < 16 / D);
  pass(`${L.key}：1画素の角度は縦横同じ（一周に ${L.k} 回）`, Math.abs(M.bandPixAngle(L) * L.w * L.k - Math.PI * 2) < 1e-9);
  pass(`${L.key}：奥の建物（遠い雲 9000）より手前・舞台より奥`, L.R < 9000 && L.R > 7000 && L.order > -40 && L.order < 0);
}
const L1 = M.BAND_LAYERS.find(l => l.key === 'l1_far');
pass('画像の真ん中が太陽の方位', Math.abs(M.bandU(L1, 1.0, 1.0) - 0.5) < 1e-9);
pass('一周に k 回くり返す', Math.abs(M.bandU(L1, 1.0 + Math.PI * 2 / L1.k, 1.0) - 0.5) < 1e-9);
pass('右へ回ると画像も右へ進む', M.bandU(L1, 1.05, 1.0) > 0.5);
pass('夕暮れの絵へ：太陽が高いとき0・沈むと1', M.bandDusk(0.2) === 0 && M.bandDusk(-0.05) === 1 && M.bandDusk(0.0) > 0 && M.bandDusk(0.0) < 1);
const sec = M.BAND_LAYERS.find(l => l.sector).sector;
pass('手前寄りの街並みは横の方だけ（太陽の前・真後ろは出さない）', M.bandSector(sec, 0) === 0 && M.bandSector(sec, 180) === 0 && M.bandSector(sec, 100) === 1 && M.bandSector(sec, 55) > 0 && M.bandSector(sec, 55) < 1);

for (const pc of [true, false]) {
  const tag = pc ? 'PC' : 'スマホ';
  const b = M.makeHorizonBands(THREE, { pc });
  pass(tag + ': 層の数（スマホは手前寄りの街並みなし）', b.objects.length === (pc ? 4 : 3), String(b.objects.length));
  const seg = pc ? M.BAND_TIERS.pc.seg : M.BAND_TIERS.sp.seg;
  pass(tag + ': 円筒の分割', b.layers.every(l => l.mesh.geometry.getAttribute('position').count === (seg + 1) * ((pc ? M.BAND_TIERS.pc.rows : M.BAND_TIERS.sp.rows) + 1)));
  pass(tag + ': 舞台で隠れる（深度を見る・書かない）', b.objects.every(m => m.material.depthTest && !m.material.depthWrite && m.material.transparent));
  const cam = new THREE.Vector3(100, 300, -50);
  b.update(0.016, cam, S(1, 0.05), new THREE.Color(0xe4967d));
  pass(tag + ': 画像を読めないあいだは何も描かない', b.objects.every(m => !m.visible));
  const tex = new THREE.Texture(); for (const l of b.layers) { l.U.uMap.value = tex; if (l.L.dusk) { l.U.uMap2.value = tex; l.U.uHas2.value = 1; } }
  b.update(0.016, cam, S(0, 0.05));
  pass(tag + ': EMBER の夕景でないときは見えない（第二話のイカロスはそのまま）', b.objects.every(m => !m.visible));
  b.update(0.016, cam, S(1, 0.05, 1));
  pass(tag + ': 雲の中（mist）では見えない', b.objects.every(m => !m.visible));
  b.update(0.016, cam, S(1, 0.05), new THREE.Color(0xe4967d));
  pass(tag + ': 夕景では全部見える', b.objects.every(m => m.visible));
  pass(tag + ': カメラについて来る', b.objects.every(m => m.position.equals(cam)));
  const sd = sunDir(0.05);
  pass(tag + ': 太陽の方位を渡す', b.layers.every(l => Math.abs(l.U.uSunAz.value - Math.atan2(sd.z, sd.x)) < 1e-6));
  pass(tag + ': 絵の地平の色のときは色を寄せない', b.layers.every(l => Math.abs(l.U.uTint.value.r - 1) < 1e-3 && Math.abs(l.U.uTint.value.g - 1) < 1e-3 && Math.abs(l.U.uTint.value.b - 1) < 1e-3));
  b.update(0.016, cam, S(1, 0.05), new THREE.Color(0x000000));
  pass(tag + ': 暗い地平では暗く寄せる（寄せすぎない）', b.layers.every(l => Math.abs(l.U.uTint.value.r - 0.3) < 1e-6));
  pass(tag + ': 濃さは層の値まで', b.layers.every(l => l.U.uAmt.value <= l.L.a + 1e-9));
  // シェーダのかっこの対応
  const m = b.objects[0].material;
  for (const [n, src] of [['頂点', m.vertexShader], ['画素', m.fragmentShader]]) {
    const o = (src.match(/\(/g) || []).length, c = (src.match(/\)/g) || []).length, o2 = (src.match(/{/g) || []).length, c2 = (src.match(/}/g) || []).length;
    pass(`${tag}: ${n}シェーダのかっこ`, o === c && o2 === c2);
  }
  b.dispose();
}
// 舞台へのつなぎ
const st = fs.readFileSync(path.join(root, 'js/dest/icarus_stage.js'), 'utf8');
pass('イカロスの舞台が帯を作り、飾りと同じ強さで動かす', /makeHorizonBands\(THREE, \{ pc: !!opts\.pc \}\)/.test(st) && /bands\.update\(dt, cam\.position, _ds,/.test(st));
pass('単体の icarus/index.html は帯を知らない', !/horizon_band/.test(fs.existsSync(path.join(root, '../icarus/index.html')) ? fs.readFileSync(path.join(root, '../icarus/index.html'), 'utf8') : ''));
console.log(ok ? 'ALL_PASSED' : 'SOME_FAILED');
process.exit(ok ? 0 : 1);
