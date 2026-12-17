// G47 の煙・砂煙・破片をステージの粒のアトラスへ差し替える画像の試験  [2026-12-17]
// 1. 画像がアトラスと同じ大きさ（PC 512・スマホ 256）で透明度つき　2. 差し替えるマスは煙の 9 マス（2・8〜15）と破片（6）だけ
// 3. node（Image が無い）ではアトラスは今まで通り作れる　4. 溶接の光の絵（S2）がそろっている
// 使い方：node tests/stage/kit/t_g47_fx_cells.mjs <roman フォルダー>
import fs from 'node:fs'; import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const webpInfo = (f) => { const b = fs.readFileSync(f); const i = b.indexOf('VP8'); if (b[i + 3] === 0x4c) { const v = b.readUInt32LE(i + 9); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1, alpha: !!((v >> 28) & 1) }; } if (b[i + 3] === 0x58) return { w: b.readUIntLE(i + 12, 3) + 1, h: b.readUIntLE(i + 15, 3) + 1, alpha: !!(b[i + 8] & 0x10) }; return { w: b.readUInt16LE(i + 14) & 0x3fff, h: b.readUInt16LE(i + 16) & 0x3fff, alpha: false }; };
for (const [q, s] of [['pc', 512], ['sp', 256]]) {
  const f = path.join(R, `textures/g47/fx_cells_${q}.webp`); const ex = fs.existsSync(f); const w = ex ? webpInfo(f) : null;
  check(`${q} の煙・破片の画像`, ex && w.w === s && w.h === s && w.alpha, w ? `${w.w}x${w.h} 透明度${w.alpha ? 'あり' : 'なし'}` : 'なし');
  const g = path.join(R, `textures/g47/weld_${q}.webp`); const gx = fs.existsSync(g); const gi = gx ? webpInfo(g) : null;
  check(`${q} の溶接の光の絵`, gx && gi.w === s * 2 && gi.h === s, gi ? `${gi.w}x${gi.h}` : 'なし');
}
const fx = await import(path.join(R, 'js/stage/stage_fx.js'));
check('差し替えるマスは煙と破片だけ', JSON.stringify(fx.G47_FX_CELLS) === JSON.stringify([2, 6, 8, 9, 10, 11, 12, 13, 14, 15]) && fx.FX_CELL.SMOKE === 2 && fx.FX_CELL.SHARD === 6 && fx.FX_CELL.SMOKE_VAR0 === 8);
const a = fx.getSharedAtlas(THREE, true), b = fx.getSharedAtlas(THREE, false);
check('node ではアトラスは今まで通り', !!a && !!b && a.image.width === 512 && b.image.width === 256);
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
