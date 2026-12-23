// 世界の場：起伏・水・気候・人の手の入り方。拠点と道は「その周りだけ」を変える（遠くの地形は動かない）
import { ss, clamp, lerp, vn, fbm, segNear, hash2, dirOf } from './util.js';
export const HALF = 512, TILE = 32;
export const PITCH = 1; // 高さの格子（m）

function tps(P) { // 薄板スプライン：打った点を通る、いちばん滑らかな起伏
  const S = .004, n = P.length, N = n + 3, A = Array.from({ length: N }, () => new Float64Array(N + 1)), k = (q) => q > 0 ? q * Math.log(q) * .5 : 0;
  for (let i = 0; i < n; i++) { const X = P[i][0] * S, Z = P[i][1] * S; for (let j = 0; j < n; j++) A[i][j] = k((X - P[j][0] * S) ** 2 + (Z - P[j][1] * S) ** 2) + (i === j ? 1e-4 : 0); A[i][n] = 1; A[i][n + 1] = X; A[i][n + 2] = Z; A[i][N] = P[i][2]; A[n][i] = 1; A[n + 1][i] = X; A[n + 2][i] = Z; }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = c + 1; r < N; r++) { const f = A[r][c] / A[c][c]; if (f) for (let q = c; q <= N; q++) A[r][q] -= f * A[c][q]; } }
  const w = new Float64Array(N); for (let r = N - 1; r >= 0; r--) { let s = A[r][N]; for (let q = r + 1; q < N; q++) s -= A[r][q] * w[q]; w[r] = s / A[r][r]; }
  return (x, z) => { const X = x * S, Z = z * S; let h = w[n] + w[n + 1] * X + w[n + 2] * Z; for (let i = 0; i < n; i++) h += w[i] * k((X - P[i][0] * S) ** 2 + (Z - P[i][1] * S) ** 2); return h; };
}

function meander(r, k) { // 打った点の間を蛇行でつなぐ（水面は下るだけ）
  const o = []; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), n = Math.ceil(L / 7); for (let j = i > 1 ? 1 : 0; j <= n; j++) { const t = j / n, x = a[0] + dx * t, z = a[1] + dz * t, q = ((fbm(x / 58, z / 58, 60 + k) - .5) * 58 + (vn(x / 19, z / 19, 70 + k) - .5) * 7); o.push([x - dz / L * q, z + dx / L * q, lerp(a[2], b[2], t), lerp(a[3] ?? r.w, b[3] ?? r.w, t) * (.86 + .3 * vn(x / 16, z / 16, 80 + k))]); } }
  for (let q = 0; q < 6; q++) for (let i = 1; i < o.length - 1; i++) for (const c of [0, 1]) o[i][c] = o[i][c] * .5 + (o[i - 1][c] + o[i + 1][c]) * .25; o.forEach(p => { p[0] = Math.round(p[0] * 100) / 100; p[1] = Math.round(p[1] * 100) / 100; }); return o; }

export class World {
  // def：世界の台帳（examples/world.json）。plans：確定済みの街道 {edgeId: plan}
  constructor(def, plans = {}, mode = 'C') {
    this.def = def; this.mode = mode; this.seed = def.seed | 0;
    const f = tps(def.relief), g = this.G = 8, n = this.N = (HALF + 160) * 2 / g + 1; this.O = -(HALF + 160); this.base = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.base[j * n + i] = f(this.O + i * g, this.O + j * g);
    this.rivers = (def.rivers || []).map((r, k) => ({ w: r.w, pts: meander(r, k) })); this.lakes = def.lakes || [];
    this.setPlans(plans);
  }
  setPlans(plans) { this.plans = plans; this.index = new RoadIndex(Object.values(plans).filter(p => p && p.pts), this.def); }
  // ── 起伏 ──
  macro(x, z) { // 双三次でつなぐ（格子の折れ目を出さない）
    const { G, N, O, base } = this, u = clamp((x - O) / G, 1, N - 3.001), v = clamp((z - O) / G, 1, N - 3.001), i = u | 0, j = v | 0, a = u - i, b = v - j;
    const w = (t) => [((-.5 * t + 1) * t - .5) * t, (1.5 * t - 2.5) * t * t + 1, ((-1.5 * t + 2) * t + .5) * t, (.5 * t - .5) * t * t], p = w(a), q = w(b); let h = 0;
    for (let m = 0; m < 4; m++) { const o = (j - 1 + m) * N + i - 1; h += q[m] * (p[0] * base[o] + p[1] * base[o + 1] + p[2] * base[o + 2] + p[3] * base[o + 3]); } return h;
  }
  river(x, z) { // [中心からの距離, 水面, 半幅]
    let d = 1e9, y = 0, w = 0; for (const [a, b] of this.rivAt(x, z)) { const [q, t] = segNear(x, z, a[0], a[1], b[0], b[1]); if (q < d) { d = q; y = lerp(a[2], b[2], t); w = lerp(a[3], b[3], t); } } return [d, y, w];
  }
  rivAt(x, z) { const c = 32, k = Math.floor(x / c) * 4096 + Math.floor(z / c), m = this.rivCell ??= new Map(); let L = m.get(k); if (!L) { L = []; const X = (Math.floor(x / c) + .5) * c, Z = (Math.floor(z / c) + .5) * c; for (const r of this.rivers) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; if (segNear(X, Z, a[0], a[1], b[0], b[1])[0] < 92) L.push([a, b]); } m.set(k, L); } return L; }
  lakeD(x, z) { let m = 1e9, y = 0; for (const l of this.lakes) { const a = Math.atan2(z - l.z, x - l.x), R = l.r * (1 + .16 * Math.sin(a * 2 + 1) + .09 * Math.sin(a * 3 + 2.2) + .05 * Math.sin(a * 7)); const d = Math.hypot(x - l.x, z - l.z) - R; if (d < m) { m = d; y = l.y; } } return [m, y]; }
  water(x, z) { const [d, y, w] = this.river(x, z); const [l, ly] = this.lakeD(x, z); return l < 6 ? ly : d < w + 6 ? y : -1e9; }
  natural(x, z) { // 人の手が入る前の地面
    let h = this.macro(x, z); const hi = ss(30, 90, h);
    h += (fbm(x / 74, z / 74, 3) - .5) * lerp(8, 20, hi) + (fbm(x / 21, z / 21, 9) - .5) * lerp(1.6, 5.5, hi); { const c = 1 - Math.abs(vn(x / 47 + 3, z / 47, 21) * 2 - 1); h += c * c * 5 * hi; }
    const [d, y, w] = this.river(x, z); if (d < w + 46) { const k = ss(w + 46, w + 5, d); h = lerp(h, y + 1.1 + (d - w) * .05 + (fbm(x / 13, z / 13, 5) - .5) * .8, k); h = lerp(h, y - 1.25, ss(w + 1.6, w - 2.2, d)); }
    const [l, ly] = this.lakeD(x, z); if (l < 50) { h = lerp(h, ly + .8 + Math.max(0, l) * .06 + (fbm(x / 15, z / 15, 6) - .5) * .7, ss(50, 5, l)); h = lerp(h, ly - 2.4, ss(2.2, -9, l)); }
    return h;
  }
  stamp(h, x, z) { // 拠点・仮区画の敷地。外側の余白（ring）で周りの地形に戻す
    for (const n of this.def.nodes) { const d = Math.hypot(x - n.x, z - n.z), R = n.r + n.ring; if (d >= R) continue; const L = n.local ? n.local(x - n.x, z - n.z, d) : (fbm(x / 19, z / 19, 14) - .5) * .9 * ss(n.r + 8, n.r * .3, d) ; h = lerp(h, n.y + L + this.portTilt(n, x, z), ss(R, n.r, d)); } return h;
  }
  portTilt(n, x, z) { let s = 0, k = 0; for (const p of n.ports) { const d = Math.hypot(x - p.x, z - p.z), w = 1 / (d * d + 30); s += (p.y - n.y) * w; k += w; } const d = Math.hypot(x - n.x, z - n.z), w0 = 1 / (d * d * .7 + 60); return k ? s / (k + w0) : 0; }
  pre(x, z) { return this.stamp(this.natural(x, z), x, z); } // 道を通す前
  ground(x, z, q = this.index.near(x, z)) { // 道の切り盛りまで
    let h = this.pre(x, z); if (q && q.fw > 0) { const D = q.y - h, sh = .9 + Math.abs(D) * 2.3; h = lerp(h, q.y, ss(q.w + sh, q.w + .15, q.fd) * q.fw); } return h;
  }
  walkY(x, z, g) { const b = this.index.deck(x, z); return b != null ? b : g; }
  slope(x, z, e = 2.5) { const a = this.pre(x + e, z) - this.pre(x - e, z), b = this.pre(x, z + e) - this.pre(x, z - e); return Math.hypot(a, b) / (2 * e); }
  // ── 気候 ── T：寒0〜暖1、M：乾0〜湿1、K：人の手（畑・刈り草）
  climate(x, z, h = this.macro(x, z)) {
    let T = clamp(.80 - (h - 5) * .0066), M = .46 + (fbm(x / 160, z / 160, 31) - .5) * .5, K = 0;
    const [d, , w] = this.river(x, z), [l] = this.lakeD(x, z); M += .26 * ss(48, 2, Math.min(d - w, l));
    let s = 0, tT = 0, tM = 0; for (const n of this.def.nodes) { if (!n.climate) continue; const d = Math.hypot(x - n.x, z - n.z), k = ss(n.r + 135, n.r, d); if (k) { s += k; tT += k * n.climate.T; tM += k * n.climate.M; K = Math.max(K, (n.climate.K || 0) * ss(n.r + 150, n.r - 6, d + (vn(x / 38, z / 38, 77) - .5) * 70)); } }
    if (s) { const k = Math.min(1, s); T = lerp(T, tT / s, k); M = lerp(M, tM / s, k); } return [clamp(T), clamp(M), K];
  }
  cover(x, z, T, M, K) { // 樹木のおおい。森・疎林・草地の固まり
    if (this.mode === 'A') return .5; const n = fbm(x / 62 + 11, z / 62, 41); const lim = ss(.27, .44, T), moist = lerp(.45, 1, ss(.2, .62, M)); let c = ss(lerp(.62, .40, lim * moist), lerp(.80, .62, lim * moist), n + .10 * ss(.62, .40, T)) * lim; return c * (1 - .92 * K);
  }
}

// 道の近傍検索。複数の線が近い所（つづら折り）は距離の重みで混ぜる
const R = 18, C = 16;
export class RoadIndex {
  constructor(plans, def) { this.m = new Map(); this.plans = plans; this.bridges = []; plans.forEach((p) => this.add(p)); for (const n of def.nodes) if (n.inner) for (const I of n.inner) this.add({ id: 'n:' + n.id, node: n.id, pts: I, bridges: [] }); }
  add(p) { p.pts.forEach((b, i) => { if (!i) return; const a = p.pts[i - 1], br = (p.bridges || []).some(q => i > q.i0 && i <= q.i1), e = [a, b, p, i, br]; for (let v = Math.floor((Math.min(a[2], b[2]) - R) / C); v <= Math.floor((Math.max(a[2], b[2]) + R) / C); v++) for (let u = Math.floor((Math.min(a[0], b[0]) - R) / C); u <= Math.floor((Math.max(a[0], b[0]) + R) / C); u++) { const k = u * 4096 + v; (this.m.get(k) || this.m.set(k, []).get(k)).push(e); } }); for (const q of p.bridges || []) this.bridges.push({ ...q, plan: p }); }
  near(x, z) { // d 中心までの距離、w 半幅、y 道の高さ、s 道のり、side 左右、fw 盛り土してよい度合い
    const L = this.m.get(Math.floor(x / C) * 4096 + Math.floor(z / C)); if (!L) return null; let d = 1e9, o = null, sw = 0, sy = 0, fd = 1e9, bd = 1e9, t0 = 0;
    for (const e of L) { const a = e[0], b = e[1], dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz; let t = l ? ((x - a[0]) * dx + (z - a[2]) * dz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const q = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t); if (q < d) { d = q; o = e; t0 = t; } if (e[4]) { if (q < bd) bd = q; } else if (q < R) { const r = 1 / (q + .4), w = r * r * r * r * r; sw += w; sy += w * (a[1] + (b[1] - a[1]) * t); if (q < fd) fd = q; } }
    if (!o || d > R) return null; const [a, b, p, i, br] = o; return { d, w: a[3] + (b[3] - a[3]) * t0, y: sw ? sy / sw : a[1], fd, fw: sw ? ss(-1.2, .8, bd - fd + (br ? 0 : .8)) : 0, s: i - 1 + t0, plan: p, br, side: Math.sign((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])) || 1 };
  }
  deck(x, z) { for (const q of this.bridges) { const { a, b } = q, [d, t] = segNear(x, z, a[0], a[2], b[0], b[2]); if (d < q.w + .15 && t > 0 && t < 1) return deckY(q, t); } return null; }
}
export const deckY = (q, t) => lerp(q.a[1], q.b[1], t) + q.rise * (1 - (2 * t - 1) ** 2);
