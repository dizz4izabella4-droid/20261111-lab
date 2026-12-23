// closed.mjs の記録から、(1) 同じ場所・同じ時刻の比較画、(2) 画質が変わる瞬間の前後（カメラは止めて画質だけ変える）を撮る
//   node tests/shots.mjs 記録.json 出力フォルダ [分担番号 分担数]
import fs from 'node:fs'; import { open } from './lib.mjs'; import { errOf } from './sim.mjs'; import { KNOBS, FULL } from '../knobs.js';
const J = JSON.parse(fs.readFileSync(process.argv[2])), dir = process.argv[3], [part, of] = [+(process.argv[4] || 0), +(process.argv[5] || 1)]; fs.mkdirSync(dir, { recursive: true });
const names = Object.keys(KNOBS), v = (r) => Object.fromEntries(names.map((n, i) => [n, r[i + 2]])), id = { '固定・満額': 'full', '固定・最低': 'low', 'fpsで解像度を段階切替': 'steps', 'fpsで設定ごと切替': 'preset', '自動調整（採用案）': 'auto' }, jobs = [], meta = [];
for (const m of J.res) { const k = id[m.name], tr = m.trace;
  for (const t of [4, 12, 24, 34, 46, 58]) { const r = tr.find((x) => x[0] >= t) || tr.at(-1); jobs.push([`t${t}_${k}`, t * 2.5, t, v(r)]); meta.push({ t, k, v: v(r), dt: r[1] }); }
  if (k === 'full' || k === 'low') continue; const ch = []; for (let i = 1; i < tr.length; i++) { const d = names.reduce((q, n, j) => q + Math.abs(tr[i][j + 2] - tr[i - 1][j + 2]), 0); if (d > 1e-4) ch.push([d, i]); } ch.sort((a, b) => b[0] - a[0]);
  const pick = []; for (const c of ch) if (pick.every((q) => Math.abs(tr[q[1]][0] - tr[c[1]][0]) > 1.5) && pick.length < 5) pick.push(c); pick.forEach(([, i], n) => { const t = tr[i][0]; jobs.push([`pop_${k}_${n}a`, t * 2.5, t, v(tr[i - 1])], [`pop_${k}_${n}b`, t * 2.5, t, v(tr[i])]); }); }
for (const t of [6, 20, 40, 55]) jobs.push([`mov_${t}a`, t * 2.5, t, FULL], [`mov_${t}b`, t * 2.5 + 2.5 / 60, t + 1 / 60, FULL]); // 歩くだけで1コマに動く量（物差し）
const { b, p, errors } = await open(960, 540); for (let i = part; i < jobs.length; i += of) { const [n, s, t, q] = jobs[i], d = await p.evaluate(([s, t, q, f]) => { const A = AQ; A.place(A.routePose(s)); A.draw(t, q, { shadow: f }); return document.querySelector('#c').toDataURL('image/png'); }, [s, t, q, 1]); fs.writeFileSync(`${dir}/${n}.png`, Buffer.from(d.split(',')[1], 'base64')); }
if (!part) fs.writeFileSync(dir + '/meta.json', JSON.stringify(meta)); console.log(jobs.length, 'errors', errors.length); await b.close();
