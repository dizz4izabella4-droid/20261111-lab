// 描画量と所要時間（ソフトウェア描画なので実機の速さではない）
import { createRequire } from 'node:module'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), { chromium } = createRequire(path.join(process.env.NM || root + '/node_modules', 'x.js'))('playwright-core');
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
for (const q of ['std', 'lite']) { const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const t = Date.now(); await p.goto('file://' + root + '/index.html?shot=1&q=' + q); await p.waitForFunction('window.WISTERIA', null, { timeout: 60000 }); const boot = Date.now() - t;
  console.log(q, '起動', boot, 'ms', JSON.stringify(await p.evaluate(() => { const W = WISTERIA, gl = W.R.getContext(), px = new Uint8Array(4), o = {}; for (const v of ['art', 'pergola', 'fountain', 'street', 'terrace']) { W.go(v); W.draw(1); const a = []; for (let i = 0; i < 5; i++) { const s = performance.now(); W.draw(1 + i * .03); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - s); } const f = W.info(); o[v] = { ms: Math.round(a.sort((x, y) => x - y)[2]), tri: f.tri, calls: f.calls, geo: f.geo, tex: f.tex }; } o.gl = gl.getError(); return o; }))); await p.close(); }
await b.close();
