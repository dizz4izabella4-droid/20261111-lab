// [2026-12-20] 実地：NO ORDERS の通常発艦（段階ごとにじっくり）：補助照明 → OS → 計器が一つずつ → 外の映像 → 移動の指示 → 昇降 → 甲板で許可 → 発進。Enter で甲板まで飛ばす。エラーなし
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
const said = []; { const s0 = G.radio.say.bind(G.radio); G.radio.say = (k, ...r) => { said.push([k, S.lift && S.lift.step]); return s0(k, ...r); }; }
const L = S.lift, C = G.cockpit, steps = [], subs = new Set(); let t0 = S.t, auxDark = null, osSeen = false, radarBeforeLeft = false;
rep('lift_starts', !!(L && L.active) && G.player.pos.y < 30 && L.step === 'aux', `mode=${S.mode} y=${G.player.pos.y.toFixed(1)} step=${L.step}`);
for (let i = 0; i < 1500 && !L.done; i++) {
  G.step(1, 1 / 30); const q = C.seq;
  if (steps[steps.length - 1] !== L.step) { steps.push(L.step); await raf(4); }   // 段階ごとに数フレーム描く（OS の画面・黒い画面・ランプを実際に描く）
  if (L.step === 'aux' && auxDark == null) auxDark = q && q.power === 0 && q.aux && C.auxLamps.visible && C.monitor.uniforms.boot.value < 0 && !C.hud360.tl.mesh.visible && !C.hud360.tape.mesh.visible && !q.left && !q.radar;
  if (L.step === 'os' && (C.monitor.uniforms.boot.value >= 0 || C.hud360.tl.mesh.visible)) auxDark = false;   // OS の段階でも全周の画面とその表示は消えたまま
  if (L.step === 'os' && q && q.os != null) osSeen = true;
  if (q && q.radar && !q.left) radarBeforeLeft = true;
  if (L.step === 'inst') subs.add(Math.floor(L.stepK * 5));
}
const tA = S.t - t0;
rep('stage_order', steps.join('>') === 'aux>os>inst>video>order>rise>done', steps.join('>'));
rep('aux_only', auxDark === true, `auxDark=${auxDark}`);
rep('os_screen', osSeen, `os=${osSeen}`);
rep('one_by_one', [0, 1, 2, 3, 4].every((n) => subs.has(n)) && !radarBeforeLeft, `subs=${[...subs].join(',')} radarBeforeLeft=${radarBeforeLeft}`);
const sv = said.find((x) => x[0] === 'video_on'), sg = said.find((x) => x[0] === 'lift_go');
rep('radio_lines', !!sv && sv[1] === 'video' && !!sg && sg[1] === 'order', JSON.stringify(said));
rep('arrive_time', L.done && tA > 38 && tA < 42 && Math.abs(G.player.pos.y - 49.5) < 0.6 && !C.seq && !C.auxLamps.visible && C.hud360.tl.mesh.visible, `t=${tA.toFixed(2)}s y=${G.player.pos.y.toFixed(1)} seq=${!!C.seq}`);
G.step(30, 1 / 30); rep('wait_clearance', S.mode === 'prep', `mode=${S.mode} (deck ${S.t - S.taxiDoneT})`);
G.step(60, 1 / 30); window.__inj = null;
for (let i = 0; i < 60 && S.mode !== 'launch'; i++) { window.__inj = { boost: true }; G.step(1, 1 / 30); }
rep('launch', S.mode === 'launch', `mode=${S.mode}`);
G.step(5, 1 / 30);
rep('lift_hidden', !S.lift && !L.group.visible, `lift=${!!S.lift} shaft=${L.group.visible}`);
rep('no_errors', globalThis.__errs.length === 0, `errors=${globalThis.__errs.length} ${globalThis.__errs.slice(0, 2).join(' | ').slice(0, 300)}`);
console.log(`ALL_PASSED=${all}`);
process.exit(0);
