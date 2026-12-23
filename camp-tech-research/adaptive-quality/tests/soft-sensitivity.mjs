// 影のぼかしの係数が違っていたら結論が変わるかを調べる（描画なし）。node tests/soft-sensitivity.mjs [出力.json]
//  再生：tests/closed.json の実描画の時間（66秒・毎秒1枚）を使い、採用案だけ走らせ直す。模型：sim.mjs の端末9種・3回平均
import fs from 'node:fs'; import { MODES, DEV, run, tri, rng, LEN, errOf } from './sim.mjs'; import { KNOBS, FULL, pixOf, SOFT_COST } from '../knobs.js';
const C = JSON.parse(fs.readFileSync(new URL('./closed.json', import.meta.url))), H = C.HEAVY, V = 1000 / 60, A = '自動調整（採用案）', E0 = [...KNOBS.soft.err];
export function replay(name, cost = SOFT_COST) { const rows = C.res.find((r) => r.name === name).rows, model = (s, v, c = cost) => .06 + .36 * pixOf(v, c) + .58 * tri(s, v), S = { s: 0, d: { c0: H * .06, p: H * .36, t: H * .58 }, r: rng(77) }, c = MODES[name](S); let v = null, now = 0, n = 0, late = 0, err = 0;
  for (const [sec, ms, , v0] of rows) { const s0 = sec * 2.5 % (2 * LEN), base = ms * C.per / model(s0, v0); while (now < (sec + 1) * 1000) { const s = S.s = now / 1000 * 2.5 % (2 * LEN), u = v || v0, x = base * model(s, u) * (.96 + .08 * S.r()), dt = Math.ceil(x / V - 1e-6) * V * (c.pace > 1 && x < V ? 2 : 1); n++; if (dt > V * 1.25) late++; err += errOf(u) * dt; now += dt; v = { ...c.frame(now, dt, { moving: true }) }; } }
  return { コマ数: n, '遅れ%': +(late / n * 100).toFixed(2), 損: +(err / C.secs / 1000).toFixed(2) }; }
const out = { 説明: '影のぼかしの係数を変えた時の採用案。端末側＝本当の時間の割合、損＝調整役が使う [1, .40, .15] の損', 既定: { 割合: SOFT_COST, 損: E0 }, 結果: {} };
const cases = { '既定（割合.10、損.012/.030）': [.10, E0], '端末側の割合が.05': [.05, E0], '端末側の割合が0（軽くならない）': [0, E0], '損を記録の平均に（.0095/.018）': [.10, [0, .0095, .018]], '損を3倍に（.036/.090）': [.10, [0, .036, .090]] };
for (const k in cases) { const [cost, err] = cases[k]; KNOBS.soft.err = err; const o = { '再生（66秒・60fps基準）': replay(A, cost), 模型: {} }; for (const d in DEV) { const r = [1, 2, 3].map((s) => run(d, A, s * 7919, 131, cost)), m = (q) => +(r.reduce((a, x) => a + x[q], 0) / 3).toFixed(2); o.模型[d] = { '遅れ%': m('late'), 損: m('err') }; } out.結果[k] = o; console.log(k, JSON.stringify(o)); }
KNOBS.soft.err = E0; if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
