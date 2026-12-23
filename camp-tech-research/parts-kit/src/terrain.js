// 地形の式だけ（three.js なし）。配置の検査をブラウザの外でも動かせる
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0; return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export function smooth(P, step = .6) { // 折れ線 → なめらかな点列（Catmull-Rom）
  const o = [], q = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) o.push([q(a[0], b[0], c[0], d[0], k / n), q(a[1], b[1], c[1], d[1], k / n)]); } o.push(P[P.length - 1]); return o;
}
export function terrain(site) {
  const path = smooth(site.path), W = site.width;
  const dist = (x, z) => { let m = 1e9; for (let i = 1; i < path.length; i++) { const a = path[i - 1]; if (Math.abs(a[0] - x) > m + 2) continue; m = Math.min(m, segD(x, z, a, path[i])); } return m - W; };
  const base = (x, z) => { let h = 0; for (const [a, b, r, k] of site.hills) h += k * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r)); const far = Math.hypot(x, z + 20); return h + (vn(x / 31 + 3, z / 27) - .5) * 1.5 + (vn(x / 9, z / 8 + 5) - .5) * .28 - ss(70, 300, far) * 12 + ss(130, 420, far) * (vn(x / 150 + 9, z / 120) - .5) * 26; };
  const pads = (site.pads || []).map(p => ({ ...p, y: base(p.x, p.z) }));
  return { path, width: W, dist, h: (x, z) => { let h = base(x, z); for (const p of pads) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 1.8) h += (p.y - h) * ss(p.r * 1.8, p.r, d); } return h; } };
}
