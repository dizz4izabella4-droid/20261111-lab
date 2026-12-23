// 確認用の画像。 NM=<node_modules> node tests/shots.mjs 出力先 [std|lite] [幅] [高さ] 視点...
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs';
const root = path.resolve(import.meta.dirname, '..'), { chromium } = createRequire(path.join(process.env.NM || root + '/node_modules', 'x.js'))('playwright-core'), [, , out, q = 'std', w = 1600, h = 900, ...views] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] }), p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.goto(`file://${root}/index.html?shot=1&q=${q}`); await p.waitForFunction('window.RIVER', null, { timeout: 60000 });
for (const v of views.length ? views : ['art']) { const u = await p.evaluate((v) => { RIVER.go(v); RIVER.draw(20); RIVER.draw(20); return document.querySelector('#c').toDataURL('image/jpeg', .9); }, v); fs.writeFileSync(`${out}/${v}-${q}-${w}.jpg`, Buffer.from(u.split(',')[1], 'base64')); } await b.close();
