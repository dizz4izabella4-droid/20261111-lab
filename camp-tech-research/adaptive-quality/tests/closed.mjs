// 実際に描いて測った時間で、方式を同じ道・同じ時刻で走らせる（閉ループ）。GPUの無い環境のソフトウェア描画なので、
// 「満額で原点の景色が HEAVY ms かかる端末」に換算して調整役へ渡す。  node tests/closed.mjs 開始秒 秒数 出力
import fs from 'node:fs'; import { MODES, tri, rng, LEN, errOf } from './sim.mjs'; import { pixOf, FULL } from '../knobs.js'; import { open } from './lib.mjs';
const [t0, secs, out] = [+process.argv[2], +process.argv[3], process.argv[4]], HEAVY = 24, V = 1000 / 60, use = ['固定・満額', '固定・最低', 'fpsで解像度を段階切替', 'fpsで設定ごと切替', '自動調整（採用案）'];
const { b, p, errors } = await open(640, 360), draw = (s, v, warm) => p.evaluate(([s, v, warm]) => { const A = AQ, q = A.routePose(s); A.place(q); if (warm) { A.draw(s / 2.5, v); A.sync(); } const t = performance.now(); A.draw(s / 2.5, v); A.sync(); return performance.now() - t; }, [s, v, warm]);
const model = (s, v) => .06 + .36 * pixOf(v) + .58 * tri(s, v); // 1秒の途中で画質が動いた分だけ、測った時間を補正する
const ref = []; for (let i = 0; i < 5; i++) ref.push(await draw(30, FULL, !i)); const per = HEAVY * model(30, FULL) / ref.sort((a, b) => a - b)[2]; // ソフト描画1msを、想定端末の何msとみなすか
const M = use.map((n) => { const S = { s: 0, d: { c0: HEAVY * .06, p: HEAVY * .36, t: HEAVY * .58 }, r: rng(77) }; return { n, S, c: MODES[n](S), v: null, now: t0 * 1000, k: 0, rows: [], late: 0, N: 0, err: 0, tr: [] }; });
for (let sec = t0; sec < t0 + secs; sec++) for (const m of M) {
  const s0 = sec * 2.5 % (2 * LEN), v0 = m.v || m.c.val || m.c.v || FULL, ms = await draw(s0, v0, sec === t0 || (sec % 4 === 0)), base = ms * per / model(s0, v0);
  while (m.now < (sec + 1) * 1000) { const s = m.S.s = m.now / 1000 * 2.5 % (2 * LEN), v = m.v || v0, x = base * model(s, v) * (.96 + .08 * m.S.r()), dt = Math.ceil(x / V - 1e-6) * V * (m.c.pace > 1 && x < V ? 2 : 1); m.N++; if (dt > V * 1.25) m.late++; m.err += errOf(v) * dt; m.now += dt; m.v = { ...m.c.frame(m.now, dt, { moving: true }) }; m.tr.push([+(m.now / 1000).toFixed(3), +dt.toFixed(1), ...Object.values(m.v).map((q) => +q.toFixed(4))]); }
  m.rows.push([sec, +ms.toFixed(0), +(ms * per).toFixed(1), v0]);
}
const res = M.map((m) => ({ name: m.n, fps: +(m.N / secs).toFixed(1), late: +(m.late / m.N * 100).toFixed(1), err: +(m.err / secs / 1000).toFixed(2), swMs: +(m.rows.reduce((q, r) => q + r[1], 0) / m.rows.length).toFixed(0), rows: m.rows, trace: m.tr, log: m.c.log }));
fs.writeFileSync(out, JSON.stringify({ t0, secs, HEAVY, per, errors, res })); for (const r of res) console.log(r.name, 'fps', r.fps, '遅れ', r.late + '%', '損', r.err, 'ソフト描画', r.swMs + 'ms'); console.log('errors', errors.length, 'per', per.toFixed(4)); await b.close();
