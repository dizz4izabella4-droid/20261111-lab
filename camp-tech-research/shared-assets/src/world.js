// 仮区画3つの道・地形・配置。描画部品ではなく「どこに何を置くか」だけ。いつでも計算できる常駐データ。
export const L = 72, N = 3, LEN = L * N, IDS = ['A', 'B', 'C'];
export const NAMES = { A: '緑の牧草道', B: '石積みの家', C: '紅葉の坂' };
export const rngOf = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const cx = (s) => 5.2 * Math.sin(s / 25) + 1.6 * Math.sin(s / 9.5 + 1.2);
const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
// 地面の高さ。x=世界の横、s=道のり（世界の z は -s）
export function height(x, s) {
  const d = x - cx(s), a = Math.abs(d), base = 1.1 * ss(60, 92, s) + 5.2 * ss(136, 212, s);
  const bank = ss(2.2, 26, a) * (3.2 + 2.6 * vn(x * .05 + 3, s * .05)) * (d > 0 ? .75 : 1), roll = (vn(x * .16, s * .16) - .5) * .9 * ss(2, 7, a) + (vn(x * .7, s * .7) - .5) * .10;
  return base + bank + roll - .10 * ss(1.7, .4, a);
}
export const interval = (i, s) => Math.max(i * L - s, s - (i + 1) * L, 0);
// 色と材質の味付け。部品は同じでも、区画ごとに別の見た目にしてよい（画風を統一しないため）
export const STYLE = {
  A: { leaf: [1.12, 1.10, .86], grass: [.205, .265, .062], rock: [1, .98, .95], haze: 0xcfe0e4, sun: 0xffeccb, moss: .25 },
  B: { leaf: [.86, 1.0, .80], grass: [.215, .230, .080], rock: [1.05, .97, .86], haze: 0xdcdccf, sun: 0xffe2b4, moss: .10 },
  C: { leaf: [3.1, 1.05, .55], grass: [.290, .200, .070], rock: [.92, .90, .92], haze: 0xe6d2ba, sun: 0xffd6a0, moss: .45 },
};
// 区画の中の配置。乱数の種が固定なので、読み直しても同じ場所に同じ物が立つ
export function layout(i) {
  const id = IDS[i], r = rngOf(900 + i * 17), s0 = i * L, o = { trees: [], rocks: [], wall: [], grass: [], flowers: [] };
  const free = (s, d, m) => { if (id === 'B' && s > s0 + 24 && s < s0 + 44 && d > 1 && d < 15) return false; if (id === 'C' && Math.abs(s - s0 - 40) < 4 && Math.abs(d) < 6) return false; if (id === 'A' && Math.abs(s - s0 - 34) < 2.2 && Math.abs(d) < 5) return false; return o.trees.every((t) => Math.hypot(t.s - s, t.d - d) > m); };
  const at = (s, d) => [cx(s) + d, s];
  const kinds = { A: ['oak0', 'oak1'], B: ['oak0', 'birch0', 'oak1', 'birch0'], C: ['oak0', 'oak1', 'fir0'] }[id];
  for (let n = 0, k = 0; n < 900 && k < 30; n++) { const near = k < 9, sd = r() < .5 ? -1 : 1, s = s0 + 2 + r() * (L - 4), d = sd * (near ? 4.6 + r() * 4 : 10 + r() * 19); if (!free(s, d, near ? 5.6 : 4.6)) continue; const kind = kinds[k % kinds.length], [x] = at(s, d); o.trees.push({ kind, near, s, d, x, y: height(x, s) - .06, ry: r() * 6.283, k: (.82 + r() * .42) * (kind === 'fir0' ? .95 : 1), c: .86 + r() * .3, h: r() }); k++; }
  for (let n = 0; n < 26; n++) { const s = s0 + r() * L, d = (r() < .5 ? -1 : 1) * (2.7 + r() * r() * 13), big = n < 7; if (!free(s, d, 1.5)) continue; const [x] = at(s, d), w = big ? 1.1 + r() * 1.3 : .35 + r() * .5; o.rocks.push({ v: n % 2, x, s, y: height(x, s) + w * .12, ry: r() * 6.28, w, h: w * (.6 + r() * .35), dz: w * (.75 + r() * .4), c: .8 + r() * .25 }); }
  // 野石の低い石垣：道の左に沿う
  const [w0, w1] = { A: [8, 31], B: [46, 68], C: [6, 32] }[id]; for (let c = 0; c < 4; c++) for (let s = s0 + w0 + r() * .2; s < s0 + w1;) { const w = .3 + r() * .34, m = s + w / 2; s += w * .97; if (c === 3 && r() < .16) continue; const x = cx(m) - 2.75, hh = .235, rot = Math.atan2(cx(m + .2) - cx(m - .2), .4); o.wall.push({ v: (r() * 4) | 0, x: x + (r() - .5) * .04, s: m, y: height(x, m) - .02 + hh * (c + .42), ry: Math.PI / 2 - rot + (r() - .5) * .08, w: w * 1.03, h: hh * (1.05 + r() * .25), dz: .42 * (1.1 - c * .06), c: .84 + r() * .26 }); }
  for (let n = 0; n < 5200; n++) { const s = s0 + r() * L, q = r(), d = (r() < .5 ? -1 : 1) * (1.25 + q * q * 13); if (vn(s * .5, d * .5 + i * 9) < .24 || (id === 'B' && s > s0 + 28 && s < s0 + 40 && d > 4 && d < 12)) continue; const [x] = at(s, d); o.grass.push(x, height(x, s) - .02, s, r() * 6.28, .7 + r() * .75, .72 + r() * .5); }
  if (id === 'A') for (let n = 0; n < 230; n++) { const s = s0 + r() * L, d = (r() < .5 ? -1 : 1) * (1.6 + r() * r() * 9); if (vn(s * .22, d * .3) < .42) continue; const [x] = at(s, d); o.flowers.push(x, height(x, s) - .02, s, r() * 6.28, .8 + r() * .5, 1); }
  return o;
}
