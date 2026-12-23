// A/B 測定：node tests/measure.mjs [回数] [速さm/s] [Mbps] [出力] [方式,方式…] [tune JSON]
// 1方式ずつ新しいブラウザで順に走らせる（同時に走らせない）。順番は回ごとに回す。
import fs from 'node:fs'; import os from 'node:os'; import { execSync } from 'node:child_process'; import { serve, open, go } from './lib.mjs';
const [reps = 3, speed = 8, mbps = 20, out = 'tests/measurements.json', only = 'all,onsite,ahead,staged,full', tune = ''] = process.argv.slice(2), modes = only.split(',');
function rss() { // このブラウザの GPU プロセスと描画プロセスの実メモリ
  const r = { gpu: 0, page: 0 }; for (const l of execSync('ps -eo rss=,args=').toString().split('\n')) { const m = l.match(/^\s*(\d+)\s+(.*)$/); if (!m) continue; if (/--type=gpu-process/.test(m[2])) r.gpu += +m[1] / 1024; else if (/--type=renderer/.test(m[2])) r.page += +m[1] / 1024; } return { gpu: Math.round(r.gpu), page: Math.round(r.page) };
}
const res = [];
for (let k = 0; k < +reps; k++) for (let j = 0; j < modes.length; j++) {
  const mode = modes[(j + k) % modes.length], sv = await serve({ mbps: +mbps, rtt: 60 }), { b, p, errors } = await open();
  await go(p, sv.url + `index.html?measure&vw=480&vh=270&mode=${mode}` + (tune ? '&tune=' + encodeURIComponent(tune) : '')); const mem = [{ ...rss(), at: 'start' }];
  await p.evaluate((v) => { ST.begin(); globalThis.gc?.(); }, +speed); await p.waitForTimeout(2500);
  await p.evaluate((v) => { window.__done = false; ST.startRec(); ST.trip(v, 1, { onTurn: () => (window.__turn = performance.now()), done: () => (window.__done = true) }); }, +speed);
  while (!(await p.evaluate(() => window.__done))) { await p.waitForTimeout(2000); mem.push({ ...rss(), at: await p.evaluate(() => Math.round(ST.P.s)) }); }
  const r = await p.evaluate(() => { const rows = ST.stopRec(), st = ST.stream.stat; return { rows, logs: ST.logs, sum: ST.summary(rows), boot: Math.round(ST.bootMs), stat: st, heap0: rows[0][10], heap1: rows.at(-1)[10], ua: navigator.userAgent, gl: (() => { const e = ST.renderer.getContext(), x = e.getExtension('WEBGL_debug_renderer_info'); return x && e.getParameter(x.UNMASKED_RENDERER_WEBGL); })() }; });
  res.push({ mode, rep: k, ...r, mem, errors }); console.log(mode, k, 'boot', r.boot, JSON.stringify(r.sum), 'rss', mem[0].gpu, Math.max(...mem.map((m) => m.gpu)), mem.at(-1).gpu, 'late', r.stat.late, errors.length); await b.close(); sv.close();
  fs.writeFileSync(out, JSON.stringify({ 条件: { 速さ: +speed, Mbps: +mbps, rttMs: 60, 画素: [480, 270], cpu: os.cpus()[0].model, コア: os.cpus().length, tune }, 列: ['t', '間隔ms', '更新ms', '全体ms', 's', '送信B', 'GPU確保B', '形', '絵', '足元が粗い', 'JSヒープB', 'バッファ数'], res }));
}
