// 起動の通し 1 回分（t_boot.mjs から呼ぶ）：偽ブラウザで main.js を動かし、READY まで進んで毎フレームが回るか、START があればタイトル→最初の話へ入れるかを見る  [2026-12-17]
// 使い方：ROMAN=<roman> [SEARCH='?q=low'] [PHONE=1] [START=600] node --import ./boot_register.mjs ./boot_run.mjs
import './fake_browser.mjs';
const R = process.env.ROMAN;
const t0 = Date.now();
globalThis.ai_voice = undefined;
let modErr = null;
try { await import(R + '/js/main.js'); } catch (e) { modErr = e; }
const frames = +(process.env.FRAMES || 300);
let n = 0, frameErr = null;
const stepT = () => new Promise(r => setTimeout(r, 5));
for (let i = 0; i < 400 && n < frames; i++) {
  await stepT();
  const q = [...globalThis.__raf.entries()]; globalThis.__raf.clear();
  for (const [, f] of q) { try { f(performance.now()); n++; } catch (e) { frameErr = frameErr || e; } }
}
async function run(k) { for (let i = 0; i < k * 2 && k > 0; i++) { await stepT(); const q = [...globalThis.__raf.entries()]; globalThis.__raf.clear(); for (const [, f] of q) { try { f(performance.now()); n++; k--; } catch (e) { frameErr = frameErr || e; } } } }
if (process.env.START) {
  globalThis.__fireWin('pointerdown', {}); globalThis.__fireEl(globalThis.document.getElementById('start'), 'click', {});
  await run(60); await new Promise(r => setTimeout(r, 50));
  globalThis.__fireWin('keydown', { code: 'Enter', key: 'Enter' });
  await new Promise(r => setTimeout(r, 900)); await run(+process.env.START);
  console.log('after start: title hidden =', globalThis.document.getElementById('title').classList.contains('hidden'));
}
const lm = globalThis.document.getElementById('loadmsg');
console.log('module:', modErr ? (modErr.stack || modErr).toString().split('\n').slice(0, 5).join(' | ') : 'ok');
console.log('loadmsg:', JSON.stringify(lm.textContent), 'raf frames:', n, 'renders:', globalThis.__renders, 'ms:', Date.now() - t0);
if (frameErr) console.log('frame error:', frameErr.stack.split('\n').slice(0, 6).join(' | '));
console.log('errors:', globalThis.__errs.length); for (const e of globalThis.__errs.slice(0, 12)) console.log('  ', e.slice(0, 400));
console.log('404 fetch:', [...new Set(globalThis.__miss)].slice(0, 20).join(', ') || 'none');
console.log('404 img:', [...new Set(globalThis.__imgMiss)].slice(0, 20).join(', ') || 'none');
process.exit(0);
