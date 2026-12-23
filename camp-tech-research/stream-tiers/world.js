// 仮景の設計図。焼き込み（node）とブラウザの両方が同じ関数を使う。
// 道のり s は 0〜LEN。three の座標では z = -s。
export const L = 32, N = 12, LEN = L * N, HALF = 26, TEX_W = 32;
// 距離の約束（m）。区画の端までの距離で判断する。
export const NEAR_SHOW = 30;   // これより近い区画を「近」で描く
export const MID_SHOW = 92;    // これより近い区画を「中」で描く。それ以外は「遠」

export const cx = (s) => 4.5 * Math.sin(s / 38) + 1.5 * Math.sin(s / 17);
const fr = (n) => n - Math.floor(n);
const h2 = (x, y) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
}
export function height(x, s) {
  const d = Math.abs(x - cx(s));
  const base = 1.6 * Math.sin(s / 61) + 0.8 * Math.sin(s / 27);
  const side = Math.max(0, d - 4.5);
  const bump = (noise(x * 0.35, s * 0.35) - 0.5) * 0.7 + (noise(x * 0.09 + 7, s * 0.09) - 0.5) * 2.6;
  return base + Math.pow(side, 1.35) * 0.17 + bump * Math.min(1, side / 5);
}
export const interval = (i, s) => Math.max(0, i * L - s, s - (i + 1) * L); // 区画 i の端までの距離
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- 解凍した .bin → GPU に渡す配列。主スレッドでも Worker でも同じものを呼ぶ ----
// 並び: u32 json長, json, 本体（位置i16×3+詰め1, 法線i8×4, 色u8×4, 添字u16/u32, 草f32×5）
export function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  let o = 4 + n; o += (4 - (o % 4)) % 4;
  const take = (T, c) => { const a = new T(buf, o, c); o += a.byteLength; o += (4 - (o % 4)) % 4; return a; };
  const nv = head.verts;
  const q = take(Int16Array, nv * 4), nor = take(Int8Array, nv * 4).slice(), col = take(Uint8Array, nv * 4).slice();
  const idx = Uint32Array.from(take(head.big ? Uint32Array : Uint16Array, head.index));
  const pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { pos[i * 3] = q[i * 4] / 512; pos[i * 3 + 1] = q[i * 4 + 1] / 512; pos[i * 3 + 2] = -(head.i * L + q[i * 4 + 2] / 512); }
  const g = take(Float32Array, head.grass * 5);
  return { i: head.i, pos, nor, col, idx, grassSrc: g, grass: head.grass };
}
export function groundArrays(i, nx, ns) {
  const n = (nx + 1) * (ns + 1), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2);
  for (let b = 0, k = 0; b <= ns; b++) for (let a = 0; a <= nx; a++, k++) {
    const x = -HALF + (2 * HALF * a) / nx, s = i * L + (L * b) / ns, e = 0.25, y = height(x, s);
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = -s;
    const dx = (height(x + e, s) - height(x - e, s)) / (2 * e), ds = (height(x, s + e) - height(x, s - e)) / (2 * e);
    const l = 127 / Math.hypot(dx, 1, ds); nor[k * 4] = -dx * l; nor[k * 4 + 1] = l; nor[k * 4 + 2] = ds * l;
    uv[k * 2] = x / TEX_W + 0.5; uv[k * 2 + 1] = b / ns;
  }
  return { pos, nor, uv };
}
export function groundIndex(nx, ns) {
  const idx = new Uint32Array(nx * ns * 6);
  for (let b = 0, k = 0; b < ns; b++) for (let a = 0; a < nx; a++) { const p = b * (nx + 1) + a, r = p + nx + 1; idx.set([p, p + 1, r, p + 1, r + 1, r], k); k += 6; }
  return idx;
}
export function grassArrays(src, n) {
  const mat = new Float32Array(n * 16), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = src[i * 5], s = src[i * 5 + 1], r = src[i * 5 + 2], k = src[i * 5 + 3], c = src[i * 5 + 4], o = i * 16;
    const C = Math.cos(r) * k, S = Math.sin(r) * k;
    mat[o] = C; mat[o + 2] = -S; mat[o + 5] = k * (0.55 + 0.45 * c); mat[o + 8] = S; mat[o + 10] = C;
    mat[o + 12] = x; mat[o + 13] = height(x, s) - 0.02; mat[o + 14] = -s; mat[o + 15] = 1;
    const au = Math.min(1, Math.max(0, (s - 130) / 170));
    col[i * 3] = (0.075 + 0.07 * c) * (1 - au) + (0.3 + 0.12 * c) * au;
    col[i * 3 + 1] = (0.145 + 0.1 * c) * (1 - au) + (0.17 + 0.08 * c) * au;
    col[i * 3 + 2] = (0.03 + 0.02 * c) * (1 - au) + (0.04 + 0.02 * c) * au;
  }
  return { mat, col };
}
export const GX = 52, GS = 64, MX = 13, MS = 16; // 地面の網目：近／中
export function buildNear(buf) {
  const u = unpack(buf), g = groundArrays(u.i, GX, GS), gr = grassArrays(u.grassSrc, u.grass);
  return { pos: u.pos, nor: u.nor, col: u.col, idx: u.idx, gpos: g.pos, gnor: g.nor, guv: g.uv, gmat: gr.mat, gcol: gr.col, grass: u.grass };
}
export function buildMid(buf) {
  const u = unpack(buf), g = groundArrays(u.i, MX, MS);
  return { pos: u.pos, nor: u.nor, col: u.col, idx: u.idx, gpos: g.pos, gnor: g.nor, guv: g.uv };
}
