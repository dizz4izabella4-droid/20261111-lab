// 試験の土台。playwright-core の場所は環境変数 NM、ブラウザは CHROME
import { createRequire } from 'node:module'; import path from 'node:path';
export const ROOT = path.resolve(import.meta.dirname, '..');
export async function open(w = 640, h = 360, q = 'test&dpr=1', ctx = {}) {
  const { chromium } = createRequire(path.join(process.env.NM || ROOT + '/node_modules', 'x.js'))('playwright-core'), b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, ...ctx })).newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /WebGL.*(INVALID|ERROR)|THREE\./.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await p.goto('file://' + ROOT + '/index.html?' + q); await p.waitForSelector('body.ready', { timeout: 120000 }); return { b, p, errors };
}
