// [2026-12-16] 洋上の雲のかたまりを描いた絵で差し替える仕組み（ocean_puff_paint.js）の試験。
// 使い方：node tests/stage/ocean/t_puff_paint.mjs <roman のフォルダ>
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] || '.');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const P = await imp('js/stage/ocean/ocean_puff_paint.js');
const { CONFIG, TIER } = await imp('js/stage/ocean/ocean_config.js');
let ok = true; const pass = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? '  ' + d : '')); ok = ok && !!c; };
const cfg = CONFIG.clouds;

for (const [tn, T] of [['PC', TIER.pc], ['スマホ', TIER.phone]]) {
  const w = T.cloudAtlasW, h = T.cloudAtlasH, cw = w / cfg.atlasCols, ch = h / cfg.atlasRows;
  // 合成の濃さ：各マスに丸い雲（中心が濃く、縁へなめらかに薄く）
  const dens = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = ((x % cw) + 0.5) / cw * 2 - 1, ny = ((y % ch) + 0.5) / ch * 2 - 1;
    const r = Math.hypot(nx, ny) / 0.7; dens[y * w + x] = r < 1 ? (1 - r * r) ** 1.5 : 0;
  }
  const t0 = Date.now();
  const { col, norm } = P.puffFromDensity(dens, w, h, cfg);
  const ms = Date.now() - t0;
  pass(`${tn}：大きさは今のアトラスと同じ`, col.length === w * h * 4 && norm.length === w * h * 4);
  pass(`${tn}：作るのは速い（${ms}ms）`, ms < (tn === 'PC' ? 1500 : 600));
  let edgeA = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x % cw === 0 || y % ch === 0) edgeA = Math.max(edgeA, col[(y * w + x) * 4 + 3]);
  pass(`${tn}：マスの縁は透明（となりのマスがにじまない）`, edgeA === 0, `最大 ${edgeA}`);
  const at = (x, yImg) => (((h - 1 - Math.round(yImg)) * w + Math.round(x)) * 4);   // 画像の行 → テクスチャの位置（行0が下）
  const cx = cw / 2, cy = ch / 2;
  const iC = at(cx, cy), iR = at(cx + cw * 0.28, cy), iL = at(cx - cw * 0.28, cy), iT = at(cx, cy - ch * 0.28), iB = at(cx, cy + ch * 0.28);
  pass(`${tn}：真ん中は濃く明るい`, col[iC + 3] > 240 && col[iC] >= cfg.lumBase + cfg.lumRange - 1);
  pass(`${tn}：真ん中の法線は手前向き`, norm[iC + 2] > 240, `${norm[iC]},${norm[iC + 1]},${norm[iC + 2]}`);
  pass(`${tn}：右の縁は右向き・左の縁は左向き`, norm[iR] > 160 && norm[iL] < 96, `${norm[iR]} / ${norm[iL]}`);
  pass(`${tn}：画像の上の縁は上向き・下の縁は下向き（行0が下のテクスチャ）`, norm[iT + 1] > 160 && norm[iB + 1] < 96, `${norm[iT + 1]} / ${norm[iB + 1]}`);
  pass(`${tn}：上下を入れ替えて置く（画像の上がテクスチャの上）`, col[at(cx, 1) + 3] === 0 && col[iT + 3] > 0);
}
pass('絵があるので使う（on: true）・絵のファイルがある', P.PAINTED_PUFFS.on === true && fs.existsSync(path.join(root, P.PAINTED_PUFFS.src)));
{
  // 覆い：陰の明るさ 0.5 でも濃く（透けない）、色は陰の分だけ暗い
  const w = 8, h = 4, d = new Float32Array(w * h).fill(0.5);
  const { col } = P.puffFromDensity(d, w, h, { ...cfg, atlasCols: 1, atlasRows: 1, edgeFade: 100 });
  const i = ((h - 1 - 2) * w + 4) * 4;
  pass('陰（明るさ 0.5）でも透けず、色に陰が残る', col[i + 3] > 240 && col[i] < cfg.lumBase + cfg.lumRange - 20, `a ${col[i + 3]} lum ${col[i]}`);
}
pass('描いた雲は少しだけ傾ける', P.PAINTED_PUFFS.rotRange < cfg.rotRange && /PAINTED_PUFFS\.on \? PAINTED_PUFFS\.rotRange : cfg\.rotRange/.test(fs.readFileSync(path.join(root, 'js/stage/ocean/ocean_world_clouds.js'), 'utf8')));
pass('ブラウザでないときは何もしない', P.applyPaintedPuffs({ image: { width: 4, height: 4 } }, {}, cfg, { ...P.PAINTED_PUFFS, on: true }) === false);
const src = fs.readFileSync(path.join(root, 'js/stage/ocean/ocean_world_clouds.js'), 'utf8');
pass('洋上の雲がつないである', /applyPaintedPuffs\(colTex, normTex, CONFIG\.clouds\)/.test(src));
console.log('ALL_PASSED=' + ok);
