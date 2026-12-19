// [2026-12-19] 実地：偽ブラウザで main.js を動かし、砂漠（IRON TIDE）で改良した武器を全部使う（レーザーの距離表示・極太の予告・拡散・ホーミングの溜めと起爆）。エラーが出ないこと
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
const m = new THREE.Matrix4().lookAt(G.player.pos.clone().copy(near.pos).addScaledVector(dir, -700), near.pos, new THREE.Vector3(0, 1, 0));
const pin = () => { G.player.pos.copy(near.pos).addScaledVector(dir, -700); G.player.vel.set(0, 0, 0); G.player.quat.setFromRotationMatrix(m); };
const W = G.weapons, A = G.arms; W._seqHud = () => {};   // 偽ブラウザの li に子要素がないので、溜めの読み上げ画面だけ止める（実ブラウザでは今までどおり）
W.unlimited = true; W.lzThinOnly = false; W.lzLock = false;
const poll0 = G.input.poll.bind(G.input); let inj = {};
G.input.poll = (f) => { poll0(f); Object.assign(G.input.out, inj); };
// レーザー：長押し1.6秒（細いビーム→溜め）。照準の下の距離・極太の予告（画面とレーダー）
for (let i = 0; i < 4; i++) { pin(); await raf(1); } const ad = W.aimDist(G.player);   // 撃つ前：照準の先の敵までの距離
inj = { laser: true }; G.input.allowLaser = true;
for (let i = 0; i < 900 && !(W.lz.state === 'charge' && W.lz.charge > 0.3); i++) { pin(); W.lzLock = false; W.lzThinOnly = false; await raf(1); }
rep('laser_charge', W.lz.state === 'charge', `state=${W.lz.state} hold=${W.lzHold}`);
rep('beam_preview', W._bmList.length > 0 && G.radar.some((r) => r.beam), `marks=${W._bmList.length} radarBeam=${G.radar.filter((r) => r.beam).length}`);
rep('reticle_dist', ad > 400 && ad < 1000, `aimDist=${ad.toFixed(0)}m`);
inj = { laser: false }; await raf(10);
// 拡散：0.8秒撃つ → 当てた敵がミサイルの自動ロック候補に
if (W.lz.state !== 'ready') { W.lz.state = 'ready'; } W.lz.cool = 0;
inj = { ndl: true }; for (let i = 0; i < 900 && A.ndHeat < 0.5; i++) { pin(); await raf(1); }
const heat = A.ndHeat; inj = { ndl: false }; for (let i = 0; i < 600 && A.nd.some((n) => n.on); i++) { pin(); await raf(1); }
rep('needle_heat_tag', heat > 0.2 && W.ndTags.size > 0, `heat=${heat.toFixed(2)} tags=${W.ndTags.size}`);
// ホーミング：1.4秒溜めて離す → 2発以上。0.3秒後にもう一度押す → 起爆
A.orbCool = 0; inj = { orb: true, orbHeld: true }; pin(); await raf(1); inj = { orb: false, orbHeld: true };
for (let i = 0; i < 900 && A.orbLv < 3; i++) { pin(); await raf(1); }
inj = { orb: false, orbHeld: false }; await raf(2);
const nOrb = A.orbs.filter((b) => b.on).length;
rep('orb_charge', nOrb >= 2, `orbs=${nOrb} cool=${A.orbCool.toFixed(2)}`);
{ const t0 = A.orbs.find((b) => b.on); for (let i = 0; i < 600 && t0 && t0.on && 6 - t0.t < 0.3; i++) await raf(1); } inj = { orb: true }; await raf(1); inj = { orb: false }; await raf(3);
rep('orb_detonate', !A.orbs.some((b) => b.on), `still=${A.orbs.filter((b) => b.on).length}`);
rep('no_errors', globalThis.__errs.length === 0, `errors=${globalThis.__errs.length} ${globalThis.__errs.slice(0, 2).join(' | ').slice(0, 300)}`);
console.log(`ALL_PASSED=${all}`);
process.exit(0);
