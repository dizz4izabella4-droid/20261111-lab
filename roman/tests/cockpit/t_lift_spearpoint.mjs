// [2026-12-20] 実地：SPEARPOINT のはじめも電源オン→昇降路（甲板歩きなし）。任務説明が終わるまで発進しない／Enter で飛ばすと発進できる／エラーなし。?launch=old は甲板歩きのまま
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
  await until(() => L.done, 4000);
  rep('arrive', L.done && Math.abs(G.player.pos.y - 49.5) < 0.6, `y=${G.player.pos.y.toFixed(1)}`);
  await raf(30); inj = { boost: true }; await raf(20);
  const briefing = !G.mission.briefDone();
  rep('waits_for_brief', !briefing || S.mode === 'prep', `briefDone=${!briefing} mode=${S.mode}`);
  inj = {}; G.mission.skipBrief(); await raf(30); inj = { boost: true }; await until(() => S.mode === 'launch', 300);
  rep('launch_after_skip', S.mode === 'launch', `mode=${S.mode}`);
  inj = {}; await raf(5);
  rep('lift_hidden', !S.lift && !L.group.visible, `lift=${!!S.lift} shaft=${L.group.visible}`);
}
rep('no_errors', errs.length === 0, `errors=${errs.length} ${errs.slice(0, 2).join(' | ')}`);
console.log(`SUB_OK=${all}`);
process.exit(0);
