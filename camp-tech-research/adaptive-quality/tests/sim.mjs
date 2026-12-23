// 端末の模型で、方式どうしを同じ道・同じ条件で比べる（描画なし）。道の仕事量は実景から数えた tests/route-load.json
//   node tests/sim.mjs [出力.json]
import fs from 'node:fs'; import { AdaptiveQuality } from '../adaptive.js'; import { KNOBS, FULL, LOW, pixOf, SOFT_COST } from '../knobs.js';
const J = JSON.parse(fs.readFileSync(new URL('./route-load.json', import.meta.url))), names = Object.keys(KNOBS);
const at = (V, v) => { let i = 0; while (i < V.length - 2 && v < V[i + 1]) i++; return [i, Math.max(0, Math.min(1, (V[i] - v) / (V[i] - V[i + 1])))]; }, L = (p, q, k) => p + (q - p) * k;
export const tri = (s, v) => { const t = J.T[Math.min(J.T.length - 1, Math.max(0, Math.floor(s / J.step)))], [a, f] = at(KNOBS.near.v, v.near), [b, g] = at(KNOBS.veg.v, v.veg), [c, h] = at(KNOBS.far.v, v.far); return (L(L(t.F[a][b], t.F[a][b + 1], g), L(t.F[a + 1][b], t.F[a + 1][b + 1], g), f) + t.st + L(t.far[c], t.far[c + 1], h)) / J.tri0; };
export const errOf = (v) => names.reduce((q, n) => { const [i, f] = at(KNOBS[n].v, v[n]); return q + L(KNOBS[n].err[i], KNOBS[n].err[i + 1], f); }, 0);
export const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
// 1コマの手間 = c0 + p*画素 + t*三角形（ms）。heat＝時間で遅くなる倍率
export const LEN = J.len;
export const DEV = {
  '余裕のある端末': { c0: 2, p: 4, t: 5 }, '画素が苦手': { c0: 2, p: 16, t: 5 }, '三角形が苦手': { c0: 2, p: 4, t: 17 }, 'ちょうど境目': { c0: 2, p: 7, t: 8.5 },
  '途中で熱くなる': { c0: 2, p: 5, t: 7, heat: (s) => 1 + .8 * Math.max(0, Math.min(1, (s - 40) / 30)) }, 'CPUが詰まる': { c0: 21, p: 2, t: 2 }, '30fps制限（省電力）': { c0: 2, p: 4, t: 5, refresh: 1000 / 30, says: 1000 / 60 }, '120Hz画面': { c0: 2, p: 7, t: 8, refresh: 1000 / 120 }, 'かなり遅い': { c0: 4, p: 20, t: 22 },
};
class Fixed { constructor(v) { this.v = v; this.pace = 1; this.changes = 0; } frame() { return this.v; } }
class Steps { // よくある方式：1秒ごとの平均fpsで解像度を1段ずつ。その場で切り替える
  constructor() { this.V = [1, .84, .68, .5]; this.i = 0; this.n = this.s = 0; this.pace = 1; this.changes = 0; this.up = 0; }
  frame(now, dt) { this.n++; this.s += dt; if (this.s >= 1000) { const f = this.n * 1000 / this.s; this.n = this.s = 0; const o = this.i; if (f < 52) { this.i = Math.min(3, this.i + 1); this.up = 0; } else if (f > 57) { if (++this.up >= 3) { this.i = Math.max(0, this.i - 1); this.up = 0; } } else this.up = 0; if (o !== this.i) this.changes++; } return { ...FULL, res: this.V[this.i] }; } }
class Preset extends Steps { constructor() { super(); this.V = [0, 1]; } frame(now, dt) { this.i = Math.min(this.i, 1); const c = this.changes, i0 = this.i; super.frame(now, dt); this.i = Math.min(this.i, 1); this.changes = c + (i0 !== this.i ? 1 : 0); return this.i ? LOW : FULL; } }
class Ratchet { // 公開されている改良型（three.js フォーラム 96534 の考え方）：下げたら、その段より上へは戻さない
  constructor() { this.V = [1, .84, .68, .5]; this.i = 0; this.d = []; this.pace = 1; this.skip = 30; } frame(now, dt) { if (this.skip-- > 0) return { ...FULL, res: this.V[this.i] }; this.d.push(dt); if (this.d.length >= 45) { const q = this.d.sort((a, b) => a - b)[33]; this.d = []; if (q > 1000 / 60 * 1.15 && this.i < 3) { this.i++; this.skip = 30; } } return { ...FULL, res: this.V[this.i] }; } }
export const MODES = { '固定・満額': () => new Fixed(FULL), '固定・最低': () => new Fixed(LOW), 'fpsで解像度を段階切替': () => new Steps(), '解像度を下げたら戻さない': () => new Ratchet(), 'fpsで設定ごと切替': () => new Preset(), '自動調整（先回りなし）': (S) => mk(S, 0), '自動調整（採用案）': (S) => mk(S, 1), '採用案＋GPU時間が読める時': (S) => Object.assign(mk(S, 1), { useGpu: 1 }) };
function mk(S, look) { const a = new AdaptiveQuality({ knobs: KNOBS, load: (v, w) => ({ pix: pixOf(v), tri: tri(S.s + (w === 'ahead' && look ? 9 : 0), v) }), refreshMs: S.d.says || S.d.refresh || 1000 / 60 });
  a.calibrate([[1, 1], [.36, 1], [1, .6], [.36, .6]].map(([pix, t]) => ({ pix, tri: t, ms: (S.d.c0 + S.d.p * pix + S.d.t * t) * (.93 + .14 * S.r()) }))); a.changes = 0; a.log = []; return a; }
export function run(dn, mn, seed = 1, secs = 131, cost = SOFT_COST) { // cost＝端末側の本当の割合（調整役は常に SOFT_COST と思っている）
  const d = DEV[dn], ref = d.refresh || 1000 / 60, S = { s: 0, d, r: rng(seed) }, c = MODES[mn](S); const ph = seed % 7, wob = (t) => 1 + .09 * Math.sin(t / 830 + ph) * Math.sin(t / 2900 + ph * 2); let now = 0, n = 0, late = 0, l60 = 0, l30 = 0, held = 0, err = 0, jump = 0, full = 0, prev = null, dirs = [], pi = null; const trace = [];
  while (now < secs * 1000) {
    S.s = (now / 1000 * 2.5) % (2 * J.len); const v = { ...c.val || c.v || FULL, ...(pi || {}) }, k = d.heat ? d.heat(now / 1000) : 1; let ms = (d.c0 + d.p * pixOf(v, cost) + d.t * tri(S.s, v)) * k * (.95 + .1 * S.r()) * wob(now); if (S.r() < .002) ms += 40 + 60 * S.r(); // たまの引っかかり（GCなど）
    const paced = ref * Math.max(1, Math.round((c.pace || 1) * 1000 / 60 / ref)), dt = Math.max(c.pace > 1 ? paced : ref, Math.ceil(ms / ref - 1e-6) * ref), goal = c.T || 1000 / 60, e = errOf(v); n++; if (dt > Math.max(goal, 1000 / 60) * 1.25) late++; if (dt > 1000 / 60 * 1.25) l60++; if (dt > 1000 / 30 * 1.25) l30++; if (goal > 25) held += dt; err += e * dt; if (e < .2) full += dt; if (prev !== null) jump = Math.max(jump, Math.abs(e - prev)); prev = e; now += dt;
    if (!(n % 6)) trace.push([+(now / 1000).toFixed(2), +e.toFixed(3), +dt.toFixed(1)]);
    const w = c.frame(now, dt, { moving: true, gpuMs: c.useGpu ? ms : 0 }); pi = { ...w }; if (c.idx) { const q = names.reduce((a, m) => a + KNOBS[m].err[c.idx[m]], 0); if (c._q !== undefined && Math.abs(q - c._q) > 1e-6) dirs.push([now, Math.sign(q - c._q)]); c._q = q; } else { const q = errOf(w); if (c._q !== undefined && Math.abs(q - c._q) > 1e-6) dirs.push([now, Math.sign(q - c._q)]); c._q = q; }
  }
  let flips = 0; for (let i = 1; i < dirs.length; i++) if (dirs[i][1] !== dirs[i - 1][1] && dirs[i][0] - dirs[i - 1][0] < 10000) flips++;
  return { fps: +(n / secs).toFixed(1), late: +(late / n * 100).toFixed(1), late60: +(l60 / n * 100).toFixed(1), late30: +(l30 / n * 100).toFixed(1), held: +(held / now * 100).toFixed(0), err: +(err / now).toFixed(2), changes: dirs.length, flips, jump: +jump.toFixed(2), full: +(full / now * 100).toFixed(0), state: c.state, pace: c.pace, log: c.log, trace };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const out = {}; for (const d in DEV) { console.log('\n' + d); for (const m in MODES) { const r = [1, 2, 3].map((s) => run(d, m, s * 7919)), a = (k) => +(r.reduce((q, x) => q + x[k], 0) / 3).toFixed(2); const o = { fps: a('fps'), late: a('late'), late60: a('late60'), late30: a('late30'), held: a('held'), err: a('err'), changes: a('changes'), flips: a('flips'), jump: a('jump'), full: a('full') }; (out[d] ??= {})[m] = { ...o, state: r[0].state, trace: r[0].trace }; console.log(' ', m.padEnd(16, '　'), JSON.stringify(o), r[0].state || ''); } }
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out));
}
