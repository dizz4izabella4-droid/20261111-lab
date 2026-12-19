// [2026-12-19] 実地：偽ブラウザで main.js を動かし、砂漠（IRON TIDE）へ入って
//   ・レーダーに敵（foe）が出て、小さながれき（rock・chunk・truss・solar・container）が出ないこと
//   ・最寄りの敵へ向いてミサイルを長押しするとロックが付き、レーダーの印にロックが付くこと
//   ・離すとロックの数だけミサイルが出ること を確かめる。
// Run: node tests/cockpit/t_radar_live.mjs <roman>
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, '..', '..'));
if (!process.env.CHILD) {
  if (!fs.existsSync(path.join(root, 'node_modules/three/build/three.module.js'))) { console.log('SKIP'); process.exit(0); }
  const r = spawnSync(process.execPath, ['--import', path.join(root, 'tests/boot/boot_register.mjs'), fileURLToPath(import.meta.url), root], { cwd: root, env: { ...process.env, CHILD: '1', ROMAN: root, SEARCH: '?dest=landship&q=low', IMGLOAD: '1' }, encoding: 'utf8', timeout: 280000 });
  process.stdout.write(r.stdout || ''); if (!/ALL_PASSED=true/.test(r.stdout || '')) process.stdout.write((r.stderr || '').slice(-1500));
  if (!/ALL_PASSED=/.test(r.stdout || '')) console.log('ALL_PASSED=false');
  process.exit(0);
}
await import('../boot/fake_browser.mjs');
await import(root + '/js/main.js');
const stepT = () => new Promise((r) => setTimeout(r, 4));
const raf = async (k) => { for (let i = 0; i < k; i++) { await stepT(); const q = [...globalThis.__raf.entries()]; globalThis.__raf.clear(); for (const [, f] of q) f(performance.now()); } };
for (let i = 0; i < 600; i++) { await raf(1); if (/READY/.test(globalThis.document.getElementById('loadmsg').textContent)) break; }
globalThis.__fireWin('pointerdown', {}); globalThis.__fireEl(globalThis.document.getElementById('start'), 'click', {});
const G = window.__game, S = G.S;
{ const t0 = Date.now(); while (Date.now() - t0 < 150000) { await raf(1); await new Promise((r) => setTimeout(r, 6)); if (S.mode === 'flight' && !S.destLoading && S.stageHost && S.stageHost.foes.length) break; } }
await raf(30);
let all = true; const rep = (n, ok, d) => { if (!ok) all = false; console.log(`${ok ? 'PASS' : 'FAIL'} | ${n} — ${d}`); };
rep('in_stage', S.mode === 'flight' && !!S.stageHost, `mode=${S.mode} foes=${S.stageHost ? S.stageHost.foes.length : 0}`);
// 最寄りの生きている敵の手前 1200m に置いて、敵へ向ける
const THREE = await import('three');
const foes = S.stageHost.foes.filter((f) => f.alive !== false && f.pos);
let near = foes[0]; for (const f of foes) if (f.pos.distanceTo(G.player.pos) < near.pos.distanceTo(G.player.pos)) near = f;
const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(G.player.quat);
G.player.pos.copy(near.pos).addScaledVector(dir, -1200); G.player.vel.set(0, 0, 0);
const m = new THREE.Matrix4().lookAt(G.player.pos, near.pos, new THREE.Vector3(0, 1, 0)); G.player.quat.setFromRotationMatrix(m);
await raf(12);
const kinds = new Set(G.radar.map((r) => r.kind));
rep('radar_has_foe', kinds.has('foe'), `kinds=${[...kinds].join(',')} n=${G.radar.length}`);
rep('radar_no_debris', !['rock', 'chunk', 'truss', 'solar', 'container'].some((k) => kinds.has(k)), `kinds=${[...kinds].join(',')}`);
// 長押し：毎コマの入力読み取りのあとに「ミサイルを押している」を足す（キー・パッドと同じ経路で weapons に届く）
const W = G.weapons; W.mslCool = 0; W.unlimited = true;
const poll0 = G.input.poll.bind(G.input); let hold = true, first = true;
G.input.poll = (f) => { poll0(f); if (hold) { G.input.out.mslHeld = true; G.input.out.msl = first; first = false; } };
for (let i = 0; i < 50; i++) { G.player.pos.copy(near.pos).addScaledVector(dir, -1200); G.player.vel.set(0, 0, 0); G.player.quat.setFromRotationMatrix(m); await raf(1); }
const locked = W.lockTotal;
rep('lock_while_held', locked > 0 && W.locks.includes(near), `lockTotal=${locked} uniq=${W.locks.length}`);
rep('radar_shows_lock', G.radar.some((r) => r.lock), `locked on radar=${G.radar.filter((r) => r.lock).length}`);
hold = false; await raf(20);
const fired = W.ms.filter((x) => x.on || x.fade > 0).length;
rep('fired_per_lock', fired >= 1 && fired <= locked && W.lockTotal === 0, `fired=${fired} lock(before)=${locked} lock(now)=${W.lockTotal} cool=${W.mslCool.toFixed(2)}`);
rep('no_errors', globalThis.__errs.length === 0, `errors=${globalThis.__errs.length} ${globalThis.__errs.slice(0, 2).join(' | ').slice(0, 300)}`);
console.log(`ALL_PASSED=${all}`);
process.exit(0);
