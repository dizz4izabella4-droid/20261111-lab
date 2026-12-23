// 壁の形。すべて「展開座標 (u, y, h)」で扱う。u=壁に沿った長さ, y=高さ, h=壁面からの浮き
export const BAY = 6.5, BAYS = 3, HT = 4.5, U = BAY * BAYS;
const PIER = [4.3, 4.55, 5.35, 5.6], R = 0.03, D = 0.25;      // 柱型: 25cm 出る、角の丸み3cm
export const WIN = { cx: 1.75, hw: 0.55, y0: 1.35, ys: 2.55 };
// 平面の折れ線（角は丸める）: u -> x, z, 向き
const seg = []; let planW = 6;
{
  const ang = [0, Math.PI / 2, 0, -Math.PI / 2, 0];            // 進む向き（+z が手前）
  for (let i = 0; i < 5; i++) seg.push(ang[i]);
}
function heading(u) {
  let a = 0;
  for (let i = 0; i < 4; i++) {
    const L = R * Math.PI / 2, t = Math.min(1, Math.max(0, (u - PIER[i] + L / 2) / L));
    a += (seg[i + 1] - seg[i]) * t;
  }
  return a;
}
const N = 2600, tab = new Float32Array((N + 1) * 3);
{ let x = 0, z = 0; const du = BAY / N;
  for (let i = 0; i <= N; i++) { const a = heading(i * du); tab.set([x, z, a], i * 3); const m = heading((i + .5) * du); x += Math.cos(m) * du; z += Math.sin(m) * du; }
  const sx = tab[N * 3] ; planW = sx; }

export const planWidth = () => planW;
export function plan(u) {
  const b = Math.floor(u / BAY), f = (u / BAY - b) * N, i = Math.min(N - 1, Math.floor(f)), k = f - i, o = i * 3;
  const x = tab[o] + (tab[o + 3] - tab[o]) * k, z = tab[o + 1] + (tab[o + 4] - tab[o + 1]) * k, a = tab[o + 2] + (tab[o + 5] - tab[o + 2]) * k;
  return { x: x + (b - BAYS / 2) * planW, z, a, c: Math.cos(a), s: Math.sin(a) };
}
// 壁向きの枠: T=(c,0,s) が u 方向、N=(-s,0,c) が手前
export function toWorld(u, y, h, out) { const p = plan(u); out.set(p.x - p.s * h, y, p.z + p.c * h); return out; }
export function archDist(u, y) {   // 窓の縁までの符号つき距離（中が負）
  const b = ((u % BAY) + BAY) % BAY, dx = b - WIN.cx;
  return y > WIN.ys ? Math.hypot(dx, y - WIN.ys) - WIN.hw : Math.max(Math.abs(dx) - WIN.hw, WIN.y0 - y);
}
// 高さ: 画像 -> 4cm 格子（壁メッシュと同じ）-> 双線形
export const GX = 163, GY = 113; let G = null;
export function setHeight(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data; G = new Float32Array((GX + 1) * (GY + 1));
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) {
    const px = Math.min(c.width - 1, Math.round((i % GX) / GX * c.width)), py = Math.min(c.height - 1, Math.round((1 - j / GY) * (c.height - 1)));
    G[j * (GX + 1) + i] = d[(py * c.width + px) * 4] / 255 * .15 - .05;
  }
}
export function H(u, y) {
  const fx = (((u % BAY) + BAY) % BAY) / BAY * GX, fy = Math.min(GY - 1e-4, Math.max(0, y / HT * GY)), i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, w = GX + 1, o = j * w + i;
  return (G[o] * (1 - a) + G[o + 1] * a) * (1 - b) + (G[o + w] * (1 - a) + G[o + w + 1] * a) * b;
}
