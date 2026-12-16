#!/usr/bin/env node
// 自動試遊（2026-12-16）：開発者モードで、行き先・試験用の入口・ストーリーボードを1つずつ開いて START を押し、
// 何秒か飛ばしたあとの画面写真・エラー・フレーム数（1秒あたり）を記録に残す。AI はこの記録を読んで直す。
// Mac での準備（最初の1回）：
//   1. Node.js 18 以上（https://nodejs.org/ の LTS）
//   2. roman/tools/autoplay/ で：npm install playwright@1 && npx playwright install chromium
// 使い方（roman/tools/autoplay/ で）：
//   node autoplay.mjs                 … 全部の場面（行き先・試験用の入口・ストーリーボード）
//   node autoplay.mjs --only canyon,board_test --sec 15   … 名前に含む場面だけ、1場面15秒
//   node autoplay.mjs --list          … 場面の一覧だけ出す（ブラウザ不要）
//   --show でブラウザの画面を出して見る。結果は roman/tools/autoplay/out/<日時>/（report.md・report.json・写真）
//   [2026-12-16] --shots 4 … 1場面で写真を4枚（時間を等分して撮る。見た目の確かめ用）。--phone … スマホ横向き（iPhone 13 相当）で開く
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..', '..');   // roman/
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const has = (k) => process.argv.includes(k);

/** 場面の一覧：js/warp.js の行き先（?dest=）＋ 開発者メニューの試験用の入口 ＋ storyboards/ のボード（?board=） */
export function scenes(root = ROOT) {
  const out = [];
  const warp = fs.readFileSync(path.join(root, 'js/warp.js'), 'utf8');
  const dl = warp.slice(warp.indexOf('export const DESTS'), warp.indexOf('];', warp.indexOf('export const DESTS')));
  for (const m of dl.matchAll(/\{\s*id:\s*'([^']+)',\s*label:\s*'([^']+)'/g)) out.push({ name: m[1], label: m[2], q: `dest=${m[1]}` });
  const dm = fs.readFileSync(path.join(root, 'js/devtools/dev_menu.js'), 'utf8');
  const tg = dm.slice(dm.indexOf("['試験用の入口'"), dm.indexOf(']],', dm.indexOf("['試験用の入口'")));
  for (const m of tg.matchAll(/\['([^']+)',\s*'([^']+)'\]/g)) if (!m[2].startsWith('board=')) out.push({ name: m[2].replace(/=.*/, '') + (m[2].includes('=') ? '_' + m[2].split('=')[1] : ''), label: m[1], q: m[2] });
  const sb = path.join(root, 'storyboards');
  if (fs.existsSync(sb)) for (const f of fs.readdirSync(sb)) if (f.endsWith('.json') && !f.startsWith('_')) out.push({ name: 'board_' + f.replace(/\.json$/, '').replace(/^board_/, ''), label: `ストーリーボード ${f}`, q: `board=${f.replace(/\.json$/, '')}` });
  return out;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' };
/** roman/ を配る小さなサーバー（python も要らない） */
export function serve(root = ROOT) {
  return new Promise((res) => {
    const s = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(root, path.normalize(p));
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(rsp);
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

async function main() {
  let list = scenes();
  const only = arg('--only'); if (only) { const ks = only.split(','); list = list.filter((s) => ks.some((k) => s.name.includes(k) || s.q.includes(k))); }
  if (has('--list')) { for (const s of list) console.log(`${s.name}\t?${s.q}\t${s.label}`); return; }
  let pw; try { pw = await import('playwright'); } catch { console.error('playwright がありません。roman/tools/autoplay/ で npm install playwright@1 && npx playwright install chromium'); process.exit(1); }
  const sec = +arg('--sec', 10);
  const shots = Math.max(1, Math.min(12, +arg('--shots', 1) | 0));
  const phone = has('--phone');
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const dir = path.join(here, 'out', stamp); fs.mkdirSync(dir, { recursive: true });
  const server = await serve(); const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await pw.chromium.launch({ headless: !has('--show'), args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
  const results = [];
  for (const s of list) {
    const r = { name: s.name, label: s.label, url: `?${s.q}`, errors: [], warnings: [], fps: null, minFps: null, started: false, shot: null };
    const ctx = await browser.newContext(phone
      ? { ...(pw.devices['iPhone 13 landscape'] || { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }) }
      : { viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('roman.devMode', '1'); } catch (_) {} });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') r.errors.push(m.text().slice(0, 300)); else if (m.type() === 'warning') r.warnings.push(m.text().slice(0, 200)); });
    page.on('pageerror', (e) => r.errors.push('例外：' + String(e.message || e).slice(0, 300)));
    try {
      await page.goto(base + 'index.html?' + s.q, { waitUntil: 'load', timeout: 60000 });
      await page.waitForFunction(() => { const b = document.getElementById('start'); return b && !b.disabled; }, null, { timeout: 60000 });
      await page.click('#start'); r.started = true;
      // 話の選択が開いたとき（?dest= 以外）は、そのまま一番上の話を選ばずに飛ぶ画面を待つ
      await page.evaluate(() => { window.__fps = []; let n = 0, t0 = performance.now(); const f = (t) => { n++; if (t - t0 >= 1000) { window.__fps.push(Math.round(n * 1000 / (t - t0))); n = 0; t0 = t; } requestAnimationFrame(f); }; requestAnimationFrame(f); });
      r.shots = [];
      for (let k = 1; k <= shots; k++) {
        await page.waitForTimeout(sec * 1000 / shots);
        if (k < shots) { const f = `${s.name}_${k}.png`; await page.screenshot({ path: path.join(dir, f) }); r.shots.push(f); }
      }
      const fps = await page.evaluate(() => window.__fps.slice(1));
      if (fps.length) { r.fps = Math.round(fps.reduce((a, b) => a + b, 0) / fps.length); r.minFps = Math.min(...fps); }
      r.shot = `${s.name}.png`; await page.screenshot({ path: path.join(dir, r.shot) }); r.shots.push(r.shot);
    } catch (e) { r.errors.push('止まった：' + String(e.message || e).split('\n')[0].slice(0, 300)); }
    await ctx.close(); results.push(r);
    console.log(`${r.errors.length ? '✗' : '✓'} ${s.name}  fps ${r.fps ?? '-'}（最低 ${r.minFps ?? '-'}）  エラー ${r.errors.length}`);
  }
  await browser.close(); server.close();
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify({ at: new Date().toISOString(), sec, shots, phone, results }, null, 1));
  let md = `# 自動試遊の記録（${stamp}、1場面 ${sec} 秒${phone ? '、スマホ横向き' : ''}${shots > 1 ? `、写真 ${shots} 枚ずつ` : ''}）\n\n| 場面 | URL | 平均fps | 最低fps | エラー | 写真 |\n|---|---|---|---|---|---|\n`;
  for (const r of results) md += `| ${r.label} | \`${r.url}\` | ${r.fps ?? '-'} | ${r.minFps ?? '-'} | ${r.errors.length} | ${r.shot ? `![](${r.shot})` : '-'} |\n`;
  if (shots > 1) { md += '\n## 写真（時間順）\n'; for (const r of results) if (r.shots && r.shots.length) md += `\n### ${r.label}\n` + r.shots.map((f) => `![](${f})`).join(' ') + '\n'; }
  md += '\n## エラーの中身\n';
  for (const r of results) if (r.errors.length) md += `\n### ${r.label}（\`${r.url}\`）\n` + r.errors.map((e) => `- ${e}`).join('\n') + '\n';
  fs.writeFileSync(path.join(dir, 'report.md'), md);
  console.log(`\n記録：${path.relative(process.cwd(), dir)}/report.md（AI にはこのフォルダーごと渡す）`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
