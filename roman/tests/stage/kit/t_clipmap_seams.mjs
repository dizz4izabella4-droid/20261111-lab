// [2026-12-17] 試遊の写真（砂漠・氷）で、地面の細かさの段の間に隙間ができて空が抜けて見えた。
// 段のずれ方（stage_terrain.js の update の刻み）と、輪の穴・粗い段の捨て方（discard）を同じ式でなぞり、
// カメラがどこにいても地面のどの点も「ちょうど 1 つの段」が描くことを確かめる。
import fs from 'node:fs';
import path from 'node:path';
const R = process.argv[2] || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
let ok = true; const check = (n, c, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'} | ${n}${x ? ' | ' + x : ''}`); if (!c) ok = false; };
const src = fs.readFileSync(path.join(R, 'js/stage/stage_terrain.js'), 'utf8');
check('輪の穴が 1 マス小さい', src.includes('gx >= -INNER_HALF + 1 && gx < INNER_HALF - 1'));
check('粗い段の重なりを捨てる式がある', src.includes('discard') && src.includes('uClipCam') && src.includes('this.uniforms.uClipCam.value.set(camPos.x, camPos.z)'));
const GRID_HALF = 32, INNER = 16;
function drawn(level, cell0, cam, x, z, old = false) {   // この段がこの点を描くか
  const c = cell0 * (1 << level), step = 2 * c;
  const cx = Math.floor(cam[0] / step) * step, cz = Math.floor(cam[1] / step) * step;
  const gx = (x - cx) / c, gz = (z - cz) / c;
  if (Math.abs(gx) > GRID_HALF || Math.abs(gz) > GRID_HALF) return false;
  if (level > 0) {
    const fx = Math.floor(gx), fz = Math.floor(gz);
    if (old) return !(fx >= -INNER && fx < INNER && fz >= -INNER && fz < INNER);   // 直す前の穴（比べる用）
    if (fx >= -INNER + 1 && fx < INNER - 1 && fz >= -INNER + 1 && fz < INNER - 1) return false;   // 輪の穴
    const s = c, fcx = Math.floor(cam[0] / s) * s, fcz = Math.floor(cam[1] / s) * s;              // ひとつ細かい段の中心
    if (Math.max(Math.abs(x - fcx), Math.abs(z - fcz)) < GRID_HALF * 0.5 * c - 0.02 * c) return false;   // discard
  }
  return true;
}
let gaps = 0, doubles = 0, oldGaps = 0, n = 0, rnd = 12345; const r = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
for (const [cell0, levels] of [[2, 6], [4, 5], [2, 8], [4, 7]]) {
  for (let t = 0; t < 60; t++) {
    const cam = [(r() - 0.5) * 5000, (r() - 0.5) * 5000];
    const reach = cell0 * (1 << (levels - 1)) * GRID_HALF * 0.9;
    for (let i = 0; i < 400; i++) {
      const x = cam[0] + (r() - 0.5) * 2 * reach, z = cam[1] + (r() - 0.5) * 2 * reach;
      // マスの境目ちょうどは数え方の問題なので避ける
      let cnt = 0; for (let k = 0; k < levels; k++) if (drawn(k, cell0, cam, x + 1e-3, z + 1e-3)) cnt++;
      n++; if (cnt === 0) gaps++; if (cnt > 1) doubles++;
      let oc = 0; for (let k = 0; k < levels; k++) if (drawn(k, cell0, cam, x + 1e-3, z + 1e-3, true)) oc++; if (oc === 0) oldGaps++;
    }
  }
}
check('隙間なし（どの段も描かない点がない）', gaps === 0, `${gaps}/${n}`);
check('二重描きは境目の細い重ね（マスの 2%）だけ', doubles / n < 0.002, `${doubles}/${n}`);
check('（比べ）直す前は隙間があった', oldGaps > 0, `${oldGaps}/${n}`);
// [2026-12-18] 砂漠：地面を約 8km まで（PC 8 段・スマホ 7 段）。地図の外は平らな高さへ寄せ、遠くの砂の波紋は薄くする
{ const fs = await import('node:fs'); const pth = await import('node:path'); const base = pth.resolve(process.argv[2] || '.');
  const T = fs.readFileSync(pth.join(base, 'js/stage/stage_terrain.js'), 'utf8');
  const L = fs.readFileSync(pth.join(base, 'js/stage/landship/landship_world.js'), 'utf8');
  check('地図の外は平らな高さへ寄せる（砂漠だけ）', /uniform vec2 uOutH;/.test(T) && /smoothstep\(0\.0, uOutH\.y/.test(T) && /outside: \{ h: 12, fade: 1500 \}/.test(L));
  check('遠くの砂の波紋は薄くする', /fwidth\(_ripPh\)/.test(T) && /_rip = 0\.15 \* _ripFade/.test(T)); }
console.log(`ALL_PASSED=${ok}`);
