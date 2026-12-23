// 手で決めたこと：道幅の手直し、石畳の現れ方、畑の形、道ばたの配置。道の線そのものは plan.json（自動街道が作り、凍結したもの）
import PLAN from '../plan.json'; import { ss, lerp, vn } from 'gen:util'; import { w2c, c2w, padD, COURT } from './frame.js';
export const ROAD = structuredClone(PLAN.plan), S = ROAD.S, LEN = S[S.length - 1];
ROAD.pts.forEach((p, i) => { p[3] = lerp(p[3], lerp(1.62, 2.12, ss(LEN - 20, LEN, S[i])) + (vn(S[i] / 7, 3) - .5) * .16, ss(170, 215, S[i])); }); // 街へ近づくほど広く、縁をそろえる
export const pave = (s) => .86 * ss(112, 205, s) + .14 * ss(200, 226, s); // 石畳の割合。112mあたりから土の間に敷石が顔を出す
export const at = (s) => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const a = ROAD.pts[i - 1], b = ROAD.pts[i], t = (s - S[i - 1]) / (S[i] - S[i - 1]), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), z: lerp(a[2], b[2], t), dx: dx / l, dz: dz / l, w: lerp(a[3], b[3], t) }; };
export const off = (s, o) => { const p = at(s); return [p.x - p.dz * o, p.z + p.dx * o]; }; // o は街へ向かって右が正（道の中心から m）
export const near = (x, z) => { let m = 1e9, k = 0; ROAD.pts.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < m) { m = d; k = i; } }); return { d: Math.sqrt(m), i: k, s: S[k], p: ROAD.pts[k] }; };
export const ROAD_LINE = ROAD.pts.filter((_, i) => i % 5 === 0 || i === ROAD.pts.length - 1).map(p => [p[0], p[2]]);
export const ROAD_PATHS = (T) => { const o = []; for (let i = 0; i < ROAD.pts.length - 1; i += 6) { const P = ROAD.pts.slice(i, i + 7); o.push({ pts: P.map(p => new T.Vector3(p[0], p[1], p[2])), w: P.reduce((s, p) => s + p[3], 0) / P.length }); } return o; };
const strip = (s0, s1, a, b) => { const p = [], n = Math.ceil((s1 - s0) / 5); for (let i = 0; i <= n; i++) p.push(off(lerp(s0, s1, i / n), a)); for (let i = n; i >= 0; i--) { const t = i / n; p.push(off(lerp(s0, s1, t), b + 2.5 * Math.sin(t * 5))); } return p; };
export const FIELDS = [strip(40, 71, 5.4, 25), strip(82, 134, -5.2, -27)]; // 右の下り斜面、谷を越えた左
export const clear = (x, z) => { let k = ss(-151, -153.4, z + (vn(x * 1.3, z * 1.3) - .5) * 1.6); if (padD(x, z) < 30) { const [a, b] = w2c(x, z), box = (x0, x1, z0, z1) => Math.max(x0 - a, a - x1, z0 - b, b - z1); k *= ss(.1, .7, Math.min(box(-14.6, 3.1, -44.6, -25), box(-16, 10, -25, 9))); for (const [u, v, r] of [[-21, -87, 5.2], [-13, -91, 5.2], [-29, -83, 4.8], [-25, -107, 5.6], [-14, -111, 5.2], [-21.6, -112, 2.2]]) k *= ss(r - .8, r + .5, Math.hypot(a - u, b - v)); } return k; };
