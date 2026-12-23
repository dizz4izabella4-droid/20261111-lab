// 石橋の欄干の境界試験（ヘッドレス Chrome・模擬キー入力）。 NM=<node_modules> node tests/bridge.mjs
// 橋の全長で、両方の欄干へ、歩き・早足 × 30/60fps × 5方向に押しつけ、欄干の線を越えたら不合格。渡り切りも両方向で確かめる。
import { createRequire } from 'node:module'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), { chromium } = createRequire(path.join(process.env.NM || root + '/node_modules', 'x.js'))('playwright-core');
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
let ng = 0; const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) ng++; }, errs = [];
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + root + '/index.html?shot=1&q=lite'); await p.waitForFunction('window.BIRCH', null, { timeout: 60000 });
const res = await p.evaluate(() => {
  const W = BIRCH, P = W.P, A = [7, -21.6], B = [-12, -30.2], L = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; // land.js の BR と同じ
  const at = (x, z) => { const X = x - A[0], Z = z - A[1]; return [X * d[0] + Z * d[1], X * d[1] - Z * d[0]]; }, pos = (s, c) => [A[0] + d[0] * s + d[1] * c, A[1] + d[1] * s - d[0] * c];
  const key = (k, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })), face = (vx, vz) => { P.yaw = Math.atan2(-vx, -vz); };
  const put = (s, c) => { const [x, z] = pos(s, c); Object.assign(P, { x, z, vx: 0, vz: 0, y: W.groundAt(x, z) }); }, RAIL = 1.41, out = [];
  for (const fps of [30, 60]) for (const run of [0, 1]) { if (run) key('ShiftLeft', 1); key('KeyW', 1);
    for (const side of [-1, 1]) { let n = 0, max = 0; const esc = [];
      for (let s0 = 0; s0 <= L + .01; s0 += L / 40) for (const deg of [-75, -40, 0, 40, 75]) { n++; put(s0, 0); const a = deg * Math.PI / 180, ds = Math.sin(a), dc = Math.cos(a) * side; face(d[0] * ds + d[1] * dc, d[1] * ds - d[0] * dc);
        for (let i = 0; i < fps * 3; i++) { W.update(1 / fps); const [s, c] = at(P.x, P.z); if (s < -1 || s > L + 1) break; max = Math.max(max, c * side); if (c * side > RAIL) { esc.push([+s0.toFixed(1), deg]); break; } } }
      out.push({ k: 'rail', fps, run, side, n, max, esc: esc.length, ex: esc.slice(0, 4) }); }
    for (const dir of [1, -1]) { put(dir > 0 ? -1 : L + 1, 0); face(d[0] * dir, d[1] * dir); let i = 0, low = 9, s = 0; for (; i < fps * 20; i++) { W.update(1 / fps); s = at(P.x, P.z)[0]; low = Math.min(low, P.y); if (dir > 0 ? s > L + 1 : s < -1) break; } out.push({ k: 'cross', fps, run, dir, done: i < fps * 20, low, c: at(P.x, P.z)[1] }); }
    key('KeyW', 0); key('ShiftLeft', 0); }
  return out; });
for (const r of res) { const h = `${r.fps}fps ${r.run ? '早足' : '歩き'}`; if (r.k === 'rail') ok(`${h} ${r.side > 0 ? '欄干＋' : '欄干－'}：すり抜けなし`, !r.esc, `${r.n}通り中${r.esc} 最大${r.max.toFixed(2)}m（欄干1.41m）${JSON.stringify(r.ex)}`); else ok(`${h} ${r.dir > 0 ? '東→西' : '西→東'}に渡り切る`, r.done && r.low > -2.3, `最低${r.low.toFixed(2)}m ずれ${r.c.toFixed(2)}m`); }
ok('JSエラー 0', !errs.length, errs[0] || ''); console.log(ng ? `FAIL ${ng}` : 'ALL PASS'); await b.close();
