// [2026-12-20] 実地：SPEARPOINT のはじめも通常発艦（段階ごと）。任務説明は暗いうちから流れる／Enter で昇降も説明も飛ばして発進できる／エラーなし。?launch=old は甲板歩きのまま
// Run: node tests/cockpit/t_lift_spearpoint.mjs <roman>
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, '..', '..'));
if (!process.env.CHILD) {
  if (!fs.existsSync(path.join(root, 'node_modules/three/build/three.module.js'))) { console.log('SKIP'); process.exit(0); }
  let out = '', all = true;
  for (const [tag, search] of [['new', '?q=low'], ['old', '?q=low&launch=old']]) {
    const r = spawnSync(process.execPath, ['--import', path.join(root, 'tests/boot/boot_register.mjs'), fileURLToPath(import.meta.url), root], { cwd: root, env: { ...process.env, CHILD: tag, ROMAN: root, SEARCH: search, IMGLOAD: '1' }, encoding: 'utf8', timeout: 280000 });
    out += r.stdout || ''; if (!/SUB_OK=true/.test(r.stdout || '')) { all = false; out += (r.stderr || '').slice(-1500); }
  }
  process.stdout.write(out); console.log(`ALL_PASSED=${all}`);
  process.exit(0);
}
const tag = process.env.CHILD;
await import('../boot/fake_browser.mjs');
await import(root + '/js/main.js');
const stepT = () => new Promise((r) => setTimeout(r, 4));
const raf = async (k) => { for (let i = 0; i < k; i++) { await stepT(); const q = [...globalThis.__raf.entries()]; globalThis.__raf.clear(); for (const [, f] of q) f(performance.now()); } };
for (let i = 0; i < 600; i++) { await raf(1); if (/READY/.test(globalThis.document.getElementById('loadmsg').textContent)) break; }
const errs = []; const ce = console.error; console.error = (...a) => { errs.push(a.join(' ')); ce(...a); };
globalThis.__fireWin('pointerdown', {}); window.__game.startEp('m1');
const G = window.__game, S = G.S;
let all = true; const rep = (n, ok, d) => { if (!ok) all = false; console.log(`${ok ? 'PASS' : 'FAIL'} | ${tag}:${n} — ${d}`); };
const poll0 = G.input.poll.bind(G.input); let inj = {};
G.input.poll = (f) => { poll0(f); Object.assign(G.input.out, inj); };
const until = async (fn, n = 3000) => { for (let i = 0; i < n && !fn(); i++) await raf(1); return fn(); };
await until(() => S.mode === 'prep' && S.t > 0.2, 2000);
if (tag === 'old') {
  rep('deck_walk', !S.lift && !!S.taxi, `lift=${!!S.lift} taxi=${!!S.taxi}`);
} else {
  await until(() => S.lift && S.lift !== 'pending', 200);
  const L = S.lift;
  rep('lift_starts', !!(L && L.active) && !S.taxi && G.player.pos.y < 30, `lift=${!!L} taxi=${!!S.taxi} y=${G.player.pos.y.toFixed(1)} episode=${S.episode}`);
  G.step(240, 1 / 30);
  rep('brief_in_dark', !L.done && L.step !== 'aux' && !G.mission.briefDone(), `step=${L.step} briefDone=${G.mission.briefDone()}`);
  globalThis.__fireWin('keydown', { code: 'Enter', key: 'Enter' }); G.step(2, 1 / 30); globalThis.__fireWin('keyup', { code: 'Enter', key: 'Enter' });
  rep('enter_skips', L.done && Math.abs(G.player.pos.y - 49.5) < 0.6 && G.mission.briefDone(), `done=${L.done} y=${G.player.pos.y.toFixed(1)} briefDone=${G.mission.briefDone()}`);
  G.step(10, 1 / 30);
  rep('subtitle_cleared', !G.radio.el.classList.contains('on') && !G.radio.cur, `sub_on=${G.radio.el.classList.contains('on')} cur=${!!G.radio.cur} face=${G.radio.faceEl && G.radio.faceEl.classList.contains('on')}`);
  G.step(90, 1 / 30);
  for (let i = 0; i < 60 && S.mode !== 'launch'; i++) { window.__inj = { boost: true }; G.step(1, 1 / 30); }
  rep('launch', S.mode === 'launch', `mode=${S.mode}`);
  G.step(5, 1 / 30);
  rep('lift_hidden', !S.lift && !L.group.visible, `lift=${!!S.lift} shaft=${L.group.visible}`);
}
rep('no_errors', errs.length === 0, `errors=${errs.length} ${errs.slice(0, 2).join(' | ')}`);
console.log(`SUB_OK=${all}`);
process.exit(0);
