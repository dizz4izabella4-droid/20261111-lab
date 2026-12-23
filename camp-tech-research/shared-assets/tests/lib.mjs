// 試験の土台：配信（回線の制限・バイト数の実測・控えの指示つき）とヘッドレス Chrome。playwright の場所は環境変数 PW
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
export const ROOT = path.resolve(new URL('..', import.meta.url).pathname); const { chromium } = createRequire(import.meta.url)(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', webp: 'image/webp' };
export function serve({ mbps = 0, rtt = 0, root = ROOT } = {}) { // 控えの指示は GitHub Pages と同じ max-age=600
  let free = 0; const st = { bytes: 0, req: 0, list: [], hook: null }; const s = http.createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u), asset = u.startsWith('/assets/'); const o = st.hook?.(u); if (o) { r.writeHead(o); return r.end(); }
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } const b = fs.readFileSync(f), et = `"${b.length}-${fs.statSync(f).mtimeMs}"`; if (mbps && asset) await new Promise((a) => setTimeout(a, rtt)); if (q.headers['if-none-match'] === et) { r.writeHead(304, { etag: et, 'cache-control': 'max-age=600' }); return r.end(); }
    if (asset) { st.req++; st.list.push(u); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'content-length': b.length, 'cache-control': 'max-age=600', etag: et }); if (!asset) return r.end(b); if (!mbps) { st.bytes += b.length; return r.end(b); }
    let gone = false; r.on('close', () => (gone = true)); for (let p = 0; p < b.length && !gone; p += 32768) { const c = b.subarray(p, p + 32768), t = Date.now(); free = Math.max(free, t) + c.length * 8 / (mbps * 1000); await new Promise((a) => setTimeout(a, free - t)); r.write(c); st.bytes += c.length; } r.end(); });
  return new Promise((a) => s.listen(0, '127.0.0.1', () => a({ url: `http://127.0.0.1:${s.address().port}/`, st, close: () => { s.closeAllConnections?.(); s.close(); } })));
}
export async function open(opt = {}) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const c = await b.newContext({ viewport: opt.view || { width: 480, height: 270 }, ...(opt.ctx || {}) }), p = await c.newPage(), errors = []; watch(p, errors); return { b, c, p, errors };
}
export function watch(p, errors) { p.on('pageerror', (e) => errors.push('page: ' + e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GroupMarker|Failed to load resource/i.test(m.text()) && errors.push(m.type() + ': ' + m.text().slice(0, 1500))); }
export async function go(p, url) { await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__ready || window.__err, null, { timeout: 240000 }); const e = await p.evaluate(() => window.__err); if (e) throw new Error(e); }
