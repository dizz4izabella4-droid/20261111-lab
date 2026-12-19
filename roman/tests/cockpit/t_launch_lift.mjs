// [2026-12-19] 実地：NO ORDERS の発艦イベント（真っ暗→レーダー起動→昇降路→甲板→カタパルト発進）。時間・早送り・発進・エラーなし
// Run: node tests/cockpit/t_radar_live.mjs <roman>
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, '..', '..'));
if (!process.env.CHILD) {
  if (!fs.existsSync(path.join(root, 'node_modules/three/build/three.module.js'))) { console.log('SKIP'); process.exit(0); }
  const r = spawnSync(process.execPath, ['--import', path.join(root, 'tests/boot/boot_register.mjs'), fileURLToPath(import.meta.url), root], { cwd: root, env: { ...process.env, CHILD: '1', ROMAN: root, SEARCH: '?q=low', IMGLOAD: '1' }, encoding: 'utf8', timeout: 280000 });
  process.stdout.write(r.stdout || ''); if (!/ALL_PASSED=true/.test(r.stdout || '')) process.stdout.write((r.stderr || '').slice(-1500));
  if (!/ALL_PASSED=/.test(r.stdout || '')) console.log('ALL_PASSED=false');
  process.exit(0);
}
await import('../boot/fake_browser.mjs');
await import(root + '/js/main.js');
const stepT = () => new Promise((r) => setTimeout(r, 4));
const raf = async (k) => { for (let i = 0; i < k; i++) { await stepT(); const q = [...globalThis.__raf.entries()]; globalThis.__raf.clear(); for (const [, f] of q) f(performance.now()); } };
for (let i = 0; i < 600; i++) { await raf(1); if (/READY/.test(globalThis.document.getElementById('loadmsg').textContent)) break; }
globalThis.__fireWin('pointerdown', {}); window.__game.startNoOrders();   // NO ORDERS（母艦から発進）
const G = window.__game, S = G.S;
let all = true; const rep = (n, ok, d) => { if (!ok) all = false; console.log(`${ok ? 'PASS' : 'FAIL'} | ${n} — ${d}`); };
const poll0 = G.input.poll.bind(G.input); let inj = {};
G.input.poll = (f) => { poll0(f); Object.assign(G.input.out, inj); };
const until = async (fn, n = 3000) => { for (let i = 0; i < n && !fn(); i++) await raf(1); return fn(); };
await until(() => S.mode === 'prep' && S.lift && S.lift !== 'pending', 2000);
const L = S.lift, y0 = G.player.pos.y;
rep('lift_starts', !!(L && L.active) && y0 < 30 && L.wrap && L.wrap.style.display === 'block', `mode=${S.mode} y=${y0.toFixed(1)} wrap=${L && L.wrap ? L.wrap.style.display : '-'}`);
const holes = L.tiles.filter((e) => e._hole).length;
rep('radar_hole', holes > 0 && holes < 12, `holeTiles=${holes}/${L.tiles.length}`);
// 何も押さずに待つ：約6.6秒で甲板へ（今の甲板歩きは約15.5秒）
const t0 = S.t; await until(() => L.done, 4000); const tA = S.t - t0;
rep('arrive_time', L.done && tA > 5.5 && tA < 8 && Math.abs(G.player.pos.y - 49.5) < 0.6, `t=${tA.toFixed(2)}s y=${G.player.pos.y.toFixed(1)}`);
rep('wrap_open', L.tiles.every((e) => e._op) && L.wrap.style.display === 'none', `open=${L.tiles.filter((e) => e._op).length}`);
await until(() => S.t > 3.2 && S.t - S.taxiDoneT > 0.4, 600);
inj = { boost: true }; await until(() => S.mode === 'launch', 300);
rep('launch', S.mode === 'launch', `mode=${S.mode}`);
inj = {}; await raf(5);
rep('lift_hidden', !S.lift && !L.group.visible, `lift=${!!S.lift} shaft=${L.group.visible}`);
rep('no_errors', globalThis.__errs.length === 0, `errors=${globalThis.__errs.length} ${globalThis.__errs.slice(0, 2).join(' | ').slice(0, 300)}`);
console.log(`ALL_PASSED=${all}`);
process.exit(0);
