// 試験の土台：静的配信＋回線制限、ヘッドレス Chromium。playwright の場所は環境変数 PW で渡せる
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
export const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright');
const TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', webp: 'image/webp', bin: 'application/octet-stream' };
export function serve({ mbps = 0, rtt = 0 } = {}) {
  let free = 0; const s = http.createServer(async (q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'text/plain', 'content-length': b.length });
    if (!mbps || !f.includes('/assets/')) return r.end(b);
    await new Promise((a) => setTimeout(a, rtt)); let gone = false; q.on('close', () => {}); r.on('close', () => (gone = true));
    for (let o = 0; o < b.length && !gone; o += 32768) { const c = b.subarray(o, o + 32768), t = Date.now(); free = Math.max(free, t) + c.length * 8 / (mbps * 1000); await new Promise((a) => setTimeout(a, free - t)); r.write(c); } r.end(); });
  return new Promise((a) => s.listen(0, '127.0.0.1', () => a({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() })));
}
export async function open(opt = {}) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const c = await b.newContext({ viewport: opt.view || { width: 480, height: 270 }, ...(opt.ctx || {}) }), p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push('page: ' + e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GroupMarker/i.test(m.text()) && errors.push(m.type() + ': ' + m.text()));
  return { b, p, errors };
}
export async function go(p, url) { await p.goto(url); await p.waitForFunction(() => window.__ready || window.__err, null, { timeout: 180000 }); const e = await p.evaluate(() => window.__err); if (e) throw new Error(e); }
