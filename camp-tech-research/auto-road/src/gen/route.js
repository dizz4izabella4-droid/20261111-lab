// 街道の経路：向きつき A* → なめらかにする → 縦の勾配を整える → 判定（良・注意・不可）と代わりの案
import { ss, clamp, lerp, vn, fbm, segNear, angDiff, dirOf, yawOf, r3, rngOf, hashStr } from './util.js';
export const RULE = { // 接続の決めごと。拠点の種類でなく道の種類で変える
  road: { label: '街道', grade: .10, width: 2.4, turn: 7, earth: 3.2, bridge: 16 }, lane: { label: '草の道', grade: .13, width: 1.7, turn: 5, earth: 2.4, bridge: 12 }, trail: { label: '山道', grade: .16, width: 1.5, turn: 4, earth: 2.6, bridge: 10 } };
// RULE の grade・bridge は設計目標。厳密な上限ではない。合否はここの許容値で決める（理由は README「目標と許容」）
export const TOL = { gradeOk: 1.02, gradeStop: 1.35, bridgeStop: 6, bridgeSeek: 9 }; // 勾配は目標に掛ける倍率、橋は目標に足す m
export const gradeLevel = (g, rule) => g > rule.grade * TOL.gradeOk ? g > rule.grade * TOL.gradeStop ? 2 : 1 : 0; // 0 良・1 注意・2 不可
export const bridgeLevel = (len, rule) => len > rule.bridge + TOL.bridgeStop ? 2 : 0;
export const CLIMATE = { T: .0024, M: .0045 }; // 1m あたり変えてよい気候の量（0〜1 の目盛り）
const DIR = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [-1, 2], [-1, 1], [-2, 1], [-1, 0], [-2, -1], [-1, -1], [-1, -2], [0, -1], [1, -2], [1, -1], [2, -1]].map(([x, z]) => [x, z, Math.hypot(x, z), Math.atan2(z, x)]);
const G = 5;
class Heap { constructor() { this.a = []; } push(k, v) { const a = this.a; let i = a.length; a.push([k, v]); while (i) { const p = i - 1 >> 1; if (a[p][0] <= k) break; a[i] = a[p]; i = p; } a[i] = [k, v]; } pop() { const a = this.a, t = a[0], x = a.pop(); if (a.length) { let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= x[0]) break; a[i] = a[c]; i = c; } a[i] = x; } return t; } get n() { return this.a.length; } }

export const portOut = (p, d) => { const [x, z] = dirOf(p.yaw); return [p.x + x * d, p.z + z * d]; };
function astar(W, A, B, rule, seed, o) {
  const pad = 170, x0 = Math.floor((Math.min(A.x, B.x) - pad) / G) * G, z0 = Math.floor((Math.min(A.z, B.z) - pad) / G) * G, nx = Math.ceil((Math.abs(A.x - B.x) + pad * 2) / G) + 1, nz = Math.ceil((Math.abs(A.z - B.z) + pad * 2) / G) + 1;
  const H = new Float32Array(nx * nz), K = new Float32Array(nx * nz), F = new Uint8Array(nx * nz); // 高さ・好み・0歩ける 1水 2敷地 3世界の外
  const others = W.index; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i, x = x0 + i * G, z = z0 + j * G; H[c] = W.pre(x, z); const [d, y, w] = W.river(x, z), [l] = W.lakeD(x, z); if (d < w + 2.2) F[c] = 1; if (l < 5) F[c] = 4; if (Math.max(Math.abs(x), Math.abs(z)) > 490) F[c] = 3; for (const n of W.def.nodes) if (Math.hypot(x - n.x, z - n.z) < n.r + 3 && !(o.ignore || []).includes(n.id)) F[c] = 2; const q = others.near(x, z); if (q && q.d < 14 && !q.plan.node && q.plan.id !== o.id) F[c] = F[c] || 5;
    K[c] = 1 + 1.1 * fbm(x / 34, z / 34, 900 + seed % 97) + (d < w + 12 ? .7 : 0); for (const v of o.avoid || []) if (Math.hypot(x - v[0], z - v[1]) < v[2]) K[c] += 6; }
  const s = portOut(A, 9), e = portOut(B, 9), ci = (p) => [Math.round((p[0] - x0) / G), Math.round((p[1] - z0) / G)], [si, sj] = ci(s), [ei, ej] = ci(e); const yawA = Math.atan2(...dirOf(A.yaw).reverse()), yawB = Math.atan2(...dirOf(B.yaw).map(v => -v).reverse()); const k16 = (a) => ((Math.round(a / (Math.PI / 8)) % 16) + 16) % 16, sd = k16(yawA), ed = k16(yawB);
  const best = new Float32Array(nx * nz * 16).fill(1e9), from = new Int32Array(nx * nz * 16).fill(-1), hp = new Heap(), h0 = (i, j) => { const d = Math.hypot(i - ei, j - ej) * G; return Math.max(d, Math.abs(H[j * nx + i] - H[ej * nx + ei]) / rule.grade) * 1.12; };
  const free = (i, j) => { const f = F[j * nx + i]; return f === 0 || (f === 2 || f === 5) && (Math.hypot(i - si, j - sj) < 3.5 || Math.hypot(i - ei, j - ej) < 3.5); };
  const S0 = (sj * nx + si) * 16 + sd; best[S0] = 0; hp.push(h0(si, sj), S0); let end = -1, it = 0, blockedWater = 0;
  while (hp.n) { const [f, c] = hp.pop(), d = c & 15, q = c >> 4, i = q % nx, j = q / nx | 0; if (f > best[c] + h0(i, j) + 1e-3) continue; if (++it > 900000) break; if (i === ei && j === ej && Math.abs(((d - ed + 24) % 16) - 8) <= 2) { end = c; break; }
    for (let t = -2; t <= 2; t++) { const nd = (d + t + 16) % 16, [dx, dz, L] = DIR[nd]; let ni = i + dx, nj = j + dz; if (ni < 1 || nj < 1 || ni >= nx - 1 || nj >= nz - 1) continue; let len = L * G, cost = 0, nq = nj * nx + ni;
      const hop = L > 2 && (F[(j + (dz / 2 | 0)) * nx + i + (dx / 2 | 0)] === 1 || F[(j + dz - (dz / 2 | 0)) * nx + i + dx - (dx / 2 | 0)] === 1); // 2マス進む手で川を飛び越えない
      if (hop || !free(ni, nj)) { // 川なら、まっすぐ渡れる橋を試す
        if (!hop && F[nq] !== 1) continue; if (t !== 0 || o.noBridge) { blockedWater = 1; continue; } let m = 1, ok = false; for (; m <= 5; m++) { ni = i + dx * m; nj = j + dz * m; if (ni < 1 || nj < 1 || ni >= nx - 1 || nj >= nz - 1) break; nq = nj * nx + ni; if (F[nq] === 0) { ok = true; break; } if (F[nq] !== 1) break; } len = L * G * m; if (!ok || len > rule.bridge + TOL.bridgeSeek || Math.abs(H[nq] - H[q]) > 1.7) { blockedWater = 1; continue; } cost += 42 + len * 2.2; }
      const g = Math.abs(H[nq] - H[q]) / len, over = Math.max(0, g / rule.grade - 1); if (over > 1.1) continue; cost += len * ((K[q] + K[nq]) * .5 + 1.5 * (g / rule.grade) ** 2 + 30 * over * over + over * 7) + [0, 1.6, 7][Math.abs(t)] * (rule.turn / 5) * (len < 6 ? 1.3 : 1);
      const nc = nq * 16 + nd, v = best[c] + cost; if (v < best[nc] - 1e-4) { best[nc] = v; from[nc] = c; hp.push(v + h0(ni, nj), nc); } } }
  if (end < 0) return { fail: blockedWater ? 'water' : 'blocked', it }; const P = []; for (let c = end; c >= 0; c = from[c]) { const q = c >> 4; P.push([x0 + (q % nx) * G, z0 + (q / nx | 0) * G]); } return { P: P.reverse(), it };
}
const resample = (P, step) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = L[L.length - 1], n = Math.max(2, Math.round(T / step)), o = []; let k = 1; for (let i = 0; i <= n; i++) { const s = T * i / n; while (k < L.length - 1 && L[k] < s) k++; const t = (s - L[k - 1]) / (L[k] - L[k - 1] || 1); o.push([lerp(P[k - 1][0], P[k][0], t), lerp(P[k - 1][1], P[k][1], t)]); } return o; };
function smooth(P, it, lock) { for (let q = 0; q < it; q++) { const o = P.map(p => p.slice()); for (let i = 1; i < P.length - 1; i++) if (!lock(P[i], i)) for (const k of [0, 1]) o[i][k] = P[i][k] * .5 + (P[i - 1][k] + P[i + 1][k]) * .25; P = o; } return P; }

// 両端の口から街道1本をつくる。結果は 1cm に丸めて台帳に確定保存する
export function planEdge(W, edge, A, B, opt = {}) {
  const rule = RULE[edge.kind || 'road'], seed = hashStr(edge.id, W.seed), notes = [], ov = edge.overrides || {}, simple = W.mode === 'A'; let line, it = 0;
  const vias = ov.via || [];
  if (simple) { const d = Math.hypot(A.x - B.x, A.z - B.z) * .4, a = portOut(A, d), b = portOut(B, d); line = []; for (let i = 0; i <= 60; i++) { const t = i / 60, u = 1 - t; line.push([u * u * u * A.x + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * B.x, u * u * u * A.z + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * B.z]); } }
  else { const stops = [A, ...vias.map(v => ({ via: v })), B]; let raw = []; let prev = A;
    for (let i = 1; i < stops.length; i++) { let to = stops[i]; if (to.via) { const nx = stops[i + 1].via || [stops[i + 1].x, stops[i + 1].z], yaw = yawOf(nx[0] - prev.x, nx[1] - prev.z); to = { x: to.via[0], z: to.via[1], yaw: yaw + Math.PI, viaYaw: yaw }; }
      const r = astar(W, prev, to, rule, seed + i, { id: edge.id, ...opt, avoid: ov.avoid }); it += r.it; if (r.fail) return { id: edge.id, ok: false, verdict: '不可', reason: r.fail, notes: [r.fail === 'water' ? '川を渡れる場所がない（橋の長さが許容を超える、または橋を禁止している）' : '勾配の条件に合う道が見つからない、または敷地や別の道にふさがれている'] };
      raw.push([prev.x, prev.z], ...r.P); prev = to.via === undefined && to.viaYaw === undefined ? to : { x: to.x, z: to.z, yaw: to.viaYaw }; } raw.push([B.x, B.z]); line = raw; }
  let P = resample(line, 2.5); { const wet = (p) => { const [d, , w] = W.river(p[0], p[1]); return d < w + 5; }, near = (p, i, n = P.length) => i < 3 || i > n - 4; P = smooth(P, simple ? 0 : 16, (p, i) => near(p, i) || wet(p)); }
  // 橋の区間はまっすぐに
  const bridges = []; P = resample(P, 1.5); if (!simple || true) { let i = 1; while (i < P.length - 1) { const wet = (p) => { const [d, , w] = W.river(p[0], p[1]); return d < w + 1.2; }; if (!wet(P[i])) { i++; continue; } let a = i; while (i < P.length - 1 && wet(P[i])) i++; const i0 = Math.max(1, a - 1), i1 = Math.min(P.length - 2, i); for (let k = i0; k <= i1; k++) { const t = (k - i0) / (i1 - i0); P[k] = [lerp(P[i0][0], P[i1][0], t), lerp(P[i0][1], P[i1][1], t)]; } bridges.push({ i0, i1 }); } }
  // 両端は口の向きにそろえる
  for (const [p, rev] of [[A, 0], [B, 1]]) for (let k = 0; k < 10; k++) { const i = rev ? P.length - 1 - k : k, q = portOut(p, k * 1.5); P[i] = [lerp(q[0], P[i][0], ss(3, 10, k)), lerp(q[1], P[i][1], ss(3, 10, k))]; }
  if (!simple) P = smooth(P, 3, (p, i) => i < 3 || i > P.length - 4 || bridges.some(b => i >= b.i0 && i <= b.i1));
  // 縦断：地面に沿わせてから、勾配の目標に近づける
  const n = P.length, h = P.map(p => W.pre(p[0], p[1])), S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  let y = h.slice(); const fix = new Map([[0, A.y], [1, A.y], [n - 1, B.y], [n - 2, B.y]]);
  for (const b of bridges) { const wy = Math.max(W.river(...P[b.i0])[1], W.river(...P[Math.round((b.i0 + b.i1) / 2)])[1], W.river(...P[b.i1])[1]) + 1.25; fix.set(b.i0, Math.max(wy, h[b.i0])); fix.set(b.i1, Math.max(wy, h[b.i1])); }
  for (const [i, v] of fix) y[i] = v; const inBr = (i) => bridges.some(b => i > b.i0 && i < b.i1);
  for (let q = 0; q < (simple ? 14 : 26); q++) { const o = y.slice(); for (let i = 1; i < n - 1; i++) if (!fix.has(i) && !inBr(i)) o[i] = y[i] * .5 + (y[i - 1] + y[i + 1]) * .25; y = o; }
  const g = rule.grade; for (let q = 0; q < 900; q++) { let bad = 0; for (let i = 1; i < n; i++) { if (inBr(i) || inBr(i - 1)) continue; const L = S[i] - S[i - 1], d = y[i] - y[i - 1], m = g * L; if (Math.abs(d) > m + 1e-4) { bad++; const e = (Math.abs(d) - m) * Math.sign(d) * .5, fa = fix.has(i - 1), fb = fix.has(i); if (!fa) y[i - 1] += fb ? 2 * e : e; if (!fb) y[i] -= fa ? 2 * e : e; } } if (!bad) break; }
  // 幅：両端の口の幅から、道の種類の幅へ。自動らしさが出ないよう、ゆっくり揺らす
  const w0 = edge.width || rule.width, pts = P.map((p, i) => { const s = S[i], T = S[n - 1], w = lerp(lerp(A.width, w0, ss(2, 22, s)), B.width, ss(T - 22, T - 2, s)); const j = simple ? 1 : 1 + (vn(s / 11, seed % 991, 7) - .5) * .34 * ss(3, 14, Math.min(s, T - s)); return [r3(p[0]), r3(y[i]), r3(p[1]), r3(w * j / 2)]; });
  for (const b of bridges) { const m = Math.min(pts[b.i0][3], pts[b.i1][3], rule.width / 2); b.w = r3(m); b.a = pts[b.i0]; b.b = pts[b.i1]; b.len = r3(Math.hypot(b.a[0] - b.b[0], b.a[2] - b.b[2])); b.rise = r3(Math.min(.55, b.len * .035)); for (let i = b.i0; i <= b.i1; i++) pts[i][3] = b.w; }
  // 測る
  let cut = 0, fill = 0, gm = 0, at = 0, turn = 0, tmin = 1e9; for (let i = 1; i < n; i++) { if (!inBr(i) && !inBr(i - 1)) { const q = Math.abs(y[i] - y[i - 1]) / (S[i] - S[i - 1]); if (q > gm) { gm = q; at = i; } cut = Math.max(cut, h[i] - y[i]); fill = Math.max(fill, y[i] - h[i]); } }
  for (let i = 3; i < n - 3; i++) { const a = Math.atan2(P[i][1] - P[i - 3][1], P[i][0] - P[i - 3][0]), b = Math.atan2(P[i + 3][1] - P[i][1], P[i + 3][0] - P[i][0]), q = Math.abs(angDiff(b, a)); turn += q / 3; if (q > 1e-3) tmin = Math.min(tmin, (S[i + 3] - S[i - 3]) / 2 / q); }
  let dT = 0, dM = 0; const cl = []; for (let i = 0; i < n; i += 6) cl.push(W.climate(P[i][0], P[i][1])); const win = 4; for (let i = win; i < cl.length; i++) { const L = S[i * 6] - S[(i - win) * 6]; dT = Math.max(dT, Math.abs(cl[i][0] - cl[i - win][0]) / L); dM = Math.max(dM, Math.abs(cl[i][1] - cl[i - win][1]) / L); }
  const direct = Math.hypot(A.x - B.x, A.z - B.z), m = { length: r3(S[n - 1]), direct: r3(direct), detour: r3(S[n - 1] / direct), grade: r3(gm), cut: r3(cut), fill: r3(fill), minRadius: r3(tmin), turnTotal: r3(turn), bridges: bridges.length, dT: r3(dT * 100), dM: r3(dM * 100), search: it };
  let lv = 0; const say = (l, t) => { lv = Math.max(lv, l); notes.push(t); };
  const gl = gradeLevel(gm, rule); if (gl) say(gl, `勾配 ${(gm * 100).toFixed(1)}% が${rule.label}の目標 ${(g * 100).toFixed(0)}% の許容を超える（始点から約${S[at].toFixed(0)}m）`);
  if (Math.max(cut, fill) > rule.earth) say(Math.max(cut, fill) > rule.earth * 2 ? 2 : 1, `切り盛りが最大 ${Math.max(cut, fill).toFixed(1)}m（目安 ${rule.earth}m まで）`);
  if (dT > CLIMATE.T * 1.6) say(dT > CLIMATE.T * 3 ? 2 : 1, `寒暖が 100m あたり ${(dT * 100).toFixed(2)} 変わる（目安 ${(CLIMATE.T * 160).toFixed(2)} まで）`);
  if (S[n - 1] / direct > 2.1) say(1, `遠回りが直線の ${(S[n - 1] / direct).toFixed(1)}倍になる。口の向きか位置を見直すと短くなる`);
  if (bridges.some(b => bridgeLevel(b.len, rule))) say(2, `橋が ${Math.max(...bridges.map(b => b.len)).toFixed(0)}m になる（目標 ${rule.bridge}m、許容 ${rule.bridge + TOL.bridgeStop}m まで）`);
  if (Math.abs(A.width - w0) > 1.2 || Math.abs(B.width - w0) > 1.2) say(0, '口と道の幅の差を 20m かけてすり付けた');
  return { id: edge.id, kind: edge.kind || 'road', ok: lv < 2, verdict: ['良', '注意', '不可'][lv], notes, metrics: m, seed, pts, S: S.map(r3), bridges };
}
