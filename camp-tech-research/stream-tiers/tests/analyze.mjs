// 測定の集計：node tests/analyze.mjs [入力] → summary.json と表
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync(process.argv[2] || 'tests/measurements.json')), q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * p))] : 0; }, med = (a) => q(a, 0.5), MB = 1048576, o = {};
for (const m of [...new Set(D.res.map((r) => r.mode))]) {
  const R = D.res.filter((r) => r.mode === m), f = (g) => { const v = R.map(g); return { 中央: +med(v).toFixed(1), 最小: +Math.min(...v).toFixed(1), 最大: +Math.max(...v).toFixed(1) }; }, G = (r) => r.rows.slice(1).map((x) => x[1]);
  o[m] = { 回数: R.length, 起動ms: f((r) => r.boot), 間隔中央ms: f((r) => med(G(r))), 間隔p99ms: f((r) => q(G(r), 0.99)), 間隔最大ms: f((r) => Math.max(...G(r))), 百ms超のコマ: f((r) => G(r).filter((x) => x > 100).length), 七十ms超のコマ: f((r) => G(r).filter((x) => x > 70).length),
    更新処理最大ms: f((r) => Math.max(...r.rows.map((x) => x[2]))), 一コマ送信最大MB: f((r) => Math.max(...r.rows.map((x) => x[5])) / MB), GPU帳簿MB_開始: f((r) => r.rows[0][6] / MB), GPU帳簿MB_最大: f((r) => Math.max(...r.rows.map((x) => x[6])) / MB), GPU帳簿MB_終了: f((r) => r.rows.at(-1)[6] / MB),
    GPUプロセス実メモリMB_最大: f((r) => Math.max(...r.mem.map((x) => x.gpu))), ページ実メモリMB_最大: f((r) => Math.max(...r.mem.map((x) => x.page))), 絵の数_最大: f((r) => Math.max(...r.rows.map((x) => x[8]))), 形の数_最大: f((r) => Math.max(...r.rows.map((x) => x[7]))), バッファ数_最大: f((r) => Math.max(...r.rows.map((x) => x[11]))),
    足元が粗い秒: f((r) => r.rows.reduce((a, x) => a + (x[9] ? x[1] : 0), 0) / 1000), 近の用意ms_中央: f((r) => med(r.stat.readyMs)), 近の用意ms_最大: f((r) => Math.max(...r.stat.readyMs)), 近の読込回数: f((r) => r.stat.loads), 通信MB: f((r) => r.stat.bytes / MB), 不具合: R.reduce((a, r) => a + r.errors.length, 0) };
}
fs.writeFileSync((process.argv[2] || 'tests/measurements.json').replace('.json', '-summary.json'), JSON.stringify({ 条件: D.条件, 環境: { ua: D.res[0].ua, gl: D.res[0].gl }, 方式: o }, null, 1));
const keys = Object.keys(Object.values(o)[0]).filter((k) => !['回数', '不具合'].includes(k)); console.log(['項目', ...Object.keys(o)].join(' | ')); for (const k of keys) console.log([k, ...Object.values(o).map((v) => `${v[k].中央} (${v[k].最小}–${v[k].最大})`)].join(' | ')); console.log('不具合', Object.values(o).map((v) => v.不具合));
