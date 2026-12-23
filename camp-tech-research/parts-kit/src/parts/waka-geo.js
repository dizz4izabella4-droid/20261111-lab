// 「若草の街道」v1 から抜き出した形（柵・石垣・小屋）。元は1つに束ねた圧縮コードなので、式と乱数の順番を変えずに読める形へ戻した。
// 地形（hAt）と折れ線を外から渡せるようにしたことだけが違い。元の座標・種を入れると同じ形になる（tools/verify.mjs の parity）
import * as T from 'three';
import { rngOf } from '../vendor/wheat/kit.js'; // 若草側の乱数 Ge() と同じ式
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const step01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function hash3(i, t = 0, e = 0) { let n = Math.imul(i | 0, 374761393) ^ Math.imul(t | 0, 668265263) ^ Math.imul((e | 0) + 77, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); n = Math.imul(n ^ n >>> 15, 2246822519); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
export function vnoise(i, t, e = 0) { const n = Math.floor(i), s = Math.floor(t); let r = i - n, o = t - s; r = r * r * r * (r * (r * 6 - 15) + 10); o = o * o * o * (o * (o * 6 - 15) + 10); return mix(mix(hash3(n, s, e), hash3(n + 1, s, e), r), mix(hash3(n, s + 1, e), hash3(n + 1, s + 1, e), r), o); }

// ── 角材：断面は角の丸い四角、少しゆがむ。o.sides=4 は遠景用
export function beam(a, b, w, h, segs, cap, seed, wob = .012, o = {}) {
  const P = [], N = [], U = [], I = [], sides = o.sides || 10, off = sides === 4 ? Math.PI / 4 : 0, fat = sides === 4 ? 1.08 : 1, dir = b.clone().sub(a), L = dir.length(); dir.normalize();
  let up = Math.abs(dir.y) > .9 ? V(0, 0, 1) : V(0, 1, 0); const side = V().crossVectors(up, dir).normalize(); up = V().crossVectors(dir, side);
  for (let r = 0; r <= segs; r++) { const t = r / segs, q = cap && r === segs ? .8 : 1, dx = (vnoise(t * 3 + seed, 1, 4) - .5) * wob * 3, dy = (vnoise(t * 3 + seed, 7, 4) - .5) * wob * 3;
    for (let g = 0; g <= sides; g++) { const an = g / sides * 6.28318 + off, c = Math.cos(an), s = Math.sin(an), k = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), -.25) * (1 + (vnoise(t * 7 + seed * 3, g % sides * 1.7, 5) - .5) * .22) * q, p = a.clone().addScaledVector(dir, L * t).addScaledVector(side, c * k * w * fat / 2 + dx).addScaledVector(up, s * k * h * fat / 2 + dy), n = side.clone().multiplyScalar(c).addScaledVector(up, s); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(g / sides * .5 + seed * .37, t * L * .9 + seed * .61); } }
  for (let r = 0; r < segs; r++) for (let g = 0; g < sides; g++) { const q = r * (sides + 1) + g; I.push(q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1); }
  if (cap) { const c = P.length / 3, t = b.clone().addScaledVector(dir, .012); P.push(t.x, t.y, t.z); N.push(dir.x, dir.y, dir.z); U.push(seed, seed); const q = segs * (sides + 1); for (let g = 0; g < sides; g++) I.push(q + g, q + g + 1, c); }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G.setIndex(I); G.userData = { k: seed % 1, len: L }; return G;
}
// 柵：posts=[[x,z],…] に支柱、間に横木2本。戻り値は角材の配列（bay＝何番目の間か）
export function fenceBeams(posts, hAt, r, o = {}) {
  const H = typeof o.height === 'function' ? o.height : () => o.height ?? 1.05, lod = o.far ? { sides: 4 } : {}, sg = (n) => o.far ? 1 : n, out = [], p = [];
  posts.forEach(([x, z], i) => { const y = hAt(x, z), h = H(i), s = r() * 9, w = .165 + r() * .05; out.push({ bay: i, post: 1, g: beam(V(x, y - .3, z), V(x + (r() - .5) * .05, y + h, z + (r() - .5) * .05), w, w, sg(7), 1, s, .008, lod) }); p.push([x, y, z, h]); });
  for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; for (const f of [.36, .8]) out.push({ bay: i, g: beam(V(a[0], a[1] + a[3] * (f + (r() - .5) * .04), a[2]), V(b[0], b[1] + b[3] * (f + (r() - .5) * .05), b[2]), .085, .115, sg(6), 0, r() * 9, .009, lod) }); }
  return out;
}

// ── 石：平たく割れた自然石。20面体を角ばらせ、9つの面で切る
export function slabStone(seed, detail, box) {
  const src = new T.IcosahedronGeometry(1, detail), s = src.attributes.position, r = rngOf(seed), cuts = []; for (let u = 0; u < 9; u++) { const d = r() * 6.283, m = r() * 1.7 - .7, g = Math.sqrt(Math.max(0, 1 - m * m)); cuts.push([Math.cos(d) * g, clamp(m, -1, 1), Math.sin(d) * g, .7 + .22 * r()]); }
  const seen = new Map(), P = [], I = []; for (let u = 0; u < s.count; u++) { const key = [s.getX(u), s.getY(u), s.getZ(u)].map(g => Math.round(g * 5e3)).join(); let m = seen.get(key); if (m === undefined) { let x = s.getX(u), y = s.getY(u), z = s.getZ(u); const S = Math.pow(Math.pow(Math.abs(x), box) + Math.pow(Math.abs(y), box) + Math.pow(Math.abs(z), box), -1 / box); x *= S; y *= S; z *= S; for (const [a, b, c, d] of cuts) { const k = x * a + y * b + z * c - d; if (k > 0) { x -= a * k * .85; y -= b * k * .85; z -= c * k * .85; } } const q = 1 + ((vnoise(x * 1.7 + seed, y * 1.7 + z * 1.3, 1) - .5) * .2 + (vnoise(x * 4 + z * 2.2, y * 4 + seed, 2) - .5) * .1 + (vnoise(x * 9 + y * 3, z * 9 + y * 5 + seed, 3) - .5) * .045); m = P.length / 3; seen.set(key, m); P.push(x * q, y * q, z * q); } I.push(m); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export const SLAB = (e, detail) => slabStone(71 + e * 3, detail, 4.4 + e % 3 * .8); // 石垣に使う8種
export const wakaProfile = (s) => .6 + .13 * Math.sin(s * 1.9 + .6) + .07 * Math.sin(s * 4.3) + .2 * step01(.9, .2, s) - .05; // 元作品の上端の起伏
const Q = new T.Quaternion(), E = new T.Euler();
const mat = (x, y, z, rx, ry, rz, sx, sy, sz) => new T.Matrix4().compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V(sx, sy, sz));
// 石垣：3段の積み石＋不ぞろいの笠石。戻り値 [{k:石の種類, m:行列, s:色の種}]
export function wallStones(pts, hAt, r, o = {}) {
  const seg = [], v = o.profile || wakaProfile; let len = 0, S = 100; for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push([len, l]); len += l; }
  const at = (s) => { let e = 0; for (; e < seg.length - 1 && s > seg[e][0] + seg[e][1];) e++; const w = (s - seg[e][0]) / seg[e][1], a = pts[e], b = pts[e + 1]; return [mix(a[0], b[0], w), mix(a[1], b[1], w), Math.atan2(-(b[1] - a[1]), b[0] - a[0])]; };
  const out = [], put = (s, y, w, h, d, off, id) => { const p = at(clamp(s, 0, len - .01)), n = p[2] + Math.PI / 2, x = p[0] + Math.cos(n) * off, z = p[1] - Math.sin(n) * off; out.push({ k: id % 8, m: mat(x, y, z, (r() - .5) * .14, p[2] + (r() - .5) * .22, (r() - .5) * .1, w * .56, h * .6, d * .56), s: hash3(id, 9) }); };
  const base = (s) => { const p = at(clamp(s, 0, len - .01)); return hAt(p[0], p[1]) - .1; };
  const rows = o.rows || 3, OFF = [0, .25, .47, .68, .89], TH = [.27, .25, .22, .22, .22], VAR = [.4, .36, .32, .32, .32];
  for (let k = 0; k < rows; k++) { let w = -.1 + k * .13; const h = TH[k]; for (; w < len;) { const y = (k ? .3 : .38) + r() * VAR[k], b = base(w + y / 2) + OFF[k], top = v(w) + .06; if (b - base(w + y / 2) < top - .05) put(w + y / 2, b + h / 2, y * 1.03, h * (1 + r() * .16), .46 + r() * .1, (r() - .5) * .05, S); S++; w += y * .97; } }
  for (let s = -.05; s < len;) { const big = r() < .42, w = big ? .58 + r() * .36 : .36 + r() * .3, h = big ? .28 + r() * .13 : .19 + r() * .09, y = base(s + w / 2) + v(s + w / 2); put(s + w / 2, y + h * .42, w * 1.02, h, .46 + r() * .14, (r() - .5) * .06, S++); if (!big && r() < .35) put(s + w / 2 + .05, y + h * 1.18, w * .85, h * .8, .4, 0, S++); s += w * .98; }
  if (o.accent) put(.18, base(.2) + .93, .46, .38, .44, 0, 903); // 元作品だけの端の飾り石
  return out;
}

// ── 小屋：母屋・差し掛け・煙突・よろい戸。面ごとに {pos, nor, color, type}。type 0=暗い窓と木部 1=壁 2=屋根
export function cottageFaces() {
  const F = [], Wl = [.42, .365, .28], Rf = [.36, .185, .105], Dk = [.045, .035, .03], Wd = [.17, .1, .055];
  const quad = (a, b, c, d, col, type, role) => { const n = V().crossVectors(b.clone().sub(a), d.clone().sub(a)).normalize(); F.push({ p: [a, b, c, d], n, col, type, role }); };
  const box = (x0, y0, z0, x1, y1, z1, col, type, role) => { const R = V; quad(R(x0, y0, z1), R(x1, y0, z1), R(x1, y1, z1), R(x0, y1, z1), col, type, role); quad(R(x1, y0, z0), R(x0, y0, z0), R(x0, y1, z0), R(x1, y1, z0), col, type, role); quad(R(x1, y0, z1), R(x1, y0, z0), R(x1, y1, z0), R(x1, y1, z1), col, type, role); quad(R(x0, y0, z0), R(x0, y0, z1), R(x0, y1, z1), R(x0, y1, z0), col, type, role); quad(R(x0, y1, z1), R(x1, y1, z1), R(x1, y1, z0), R(x0, y1, z0), col, type, role); };
  const house = (cx, cz, w, d, h, rh) => { box(cx - w / 2, -.8, cz - d / 2, cx + w / 2, h, cz + d / 2, Wl, 1, 'wall'); const o = .3, x0 = cx - w / 2 - o, x1 = cx + w / 2 + o, z1 = cz + d / 2 + o, z0 = cz - d / 2 - o, e = h - .12, t = h + rh; quad(V(x0, e, z1), V(x1, e, z1), V(x1, t, cz), V(x0, t, cz), Rf, 2, 'roof'); quad(V(x1, e, z0), V(x0, e, z0), V(x0, t, cz), V(x1, t, cz), Rf, 2, 'roof'); for (const g of [x0 + o, x1 - o]) F.push({ p: [V(g, h, z1 - o), V(g, h, z0 + o), V(g, t - .05, cz)], n: V(g > cx ? 1 : -1, 0, 0), col: Wl, type: 1, role: 'wall' }); };
  house(0, 0, 8.4, 5, 2.5, 1.9); house(-5, .5, 3, 3.6, 1.9, 1.3); box(2.6, 3, -.5, 3.4, 5.6, .4, Wl, 1, 'chimney'); box(2.5, 5.6, -.6, 3.5, 5.8, .5, [.3, .25, .2], 1, 'chimney');
  const u = 2.53; for (const x of [-2.6, 1.9]) { box(x - .42, 1, u - .1, x + .42, 1.95, u + .02, Dk, 0, 'pane'); box(x - .55, .9, u - .1, x + .55, 1, u + .1, Wd, 0, 'wood'); box(x - .82, .98, u - .05, x - .46, 1.97, u + .05, Wd, 0, 'wood'); box(x + .46, .98, u - .05, x + .82, 1.97, u + .05, Wd, 0, 'wood'); }
  box(-.55, -.2, u - .1, .45, 1.95, u + .03, Wd, 0, 'wood'); box(-4.25, .95, 1.1, -4.15, 1.6, 1.9, Dk, 0, 'pane'); box(-5.4, .8, 2.2, -4.7, 1.45, 2.33, Dk, 0, 'pane'); return F;
}
export function cottageGeometry() { // 元作品と同じ並びの1メッシュ（照合と「原本の材質」用）
  const P = [], N = [], C = [], I = []; for (const f of cottageFaces()) { const b = P.length / 3; for (const q of f.p) { P.push(q.x, q.y, q.z); N.push(f.n.x, f.n.y, f.n.z); C.push(...f.col, f.type); } f.p.length === 4 ? I.push(b, b + 1, b + 2, b, b + 2, b + 3) : I.push(b, b + 1, b + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}
// 当たり：母屋と差し掛けの外周（元作品には無い。小屋まで歩けないため）
export const COTTAGE_FOOT = [[-4.2, -2.5, 4.2, 2.5], [-6.5, -1.3, -3.5, 2.3]];
