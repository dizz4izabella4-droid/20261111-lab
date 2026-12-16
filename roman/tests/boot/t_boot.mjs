// 起動の通し  [2026-12-17]
// 2026-12-16 resize() が const S より前で S を読み、ローディングが「ERROR: Cannot access 'S' before initialization」で止まった。
// node --check では見つからない（書き間違いではなく実行時の順番の誤り）ので、偽ブラウザで main.js を本当に動かして確かめる。
// 使い方：node tests/boot/t_boot.mjs <roman フォルダー（node_modules/three があること）>
import { spawnSync } from 'node:child_process';
import path from 'node:path'; import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const R = path.resolve(process.argv[2] || path.join(here, '..', '..'));
if (!fs.existsSync(path.join(R, 'node_modules/three/build/three.module.js'))) { console.log('SKIP node_modules/three が無い'); process.exit(0); }
const cases = [
  { name: 'PC 低', env: { SEARCH: '?q=low', START: '400' } },
  { name: 'PC 自動', env: { SEARCH: '' } },
  { name: 'スマホ', env: { SEARCH: '', PHONE: '1', START: '400' } },
];
let ok = true;
for (const c of cases) {
  const r = spawnSync(process.execPath, ['--import', path.join(here, 'boot_register.mjs'), path.join(here, 'boot_run.mjs')], { cwd: R, encoding: 'utf8', timeout: 240000, env: { ...process.env, ROMAN: R, ...c.env } });
  const out = (r.stdout || '') + (r.stderr || '');
  const ready = /loadmsg: "READY"/.test(out), frames = +((out.match(/raf frames: (\d+)/) || [])[1] || 0), errs = +((out.match(/errors: (\d+)/) || [])[1] ?? 1);
  const started = !c.env.START || /after start: title hidden = true/.test(out);
  const pass = ready && frames >= 200 && errs === 0 && started && !/frame error/.test(out);
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${c.name}: READY=${ready} frames=${frames} errors=${errs}${c.env.START ? ' 最初の話へ=' + started : ''}`);
  if (!pass) { ok = false; console.log(out.split('\n').slice(-14).join('\n')); }
}
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
