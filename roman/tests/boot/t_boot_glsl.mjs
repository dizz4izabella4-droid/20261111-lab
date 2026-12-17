// 起動の通しで描いた場面のシェーダーが、ブラウザと同じ形で文法を通るかの試験  [2026-12-17]
// 偽ブラウザで main.js を動かし（t_boot.mjs と同じ）、描く場面を時々「描かない仮の WebGL」を持った本物の WebGLRenderer で compile して
// 本番と同じ最終シェーダー文を集め、glslangValidator で頂点・画素を通す。タイトル→最初の話まで、PC（自動・低）とスマホ。
// glslangValidator が無い環境では「省略」と出して合格扱いにする。
// 使い方：node tests/boot/t_boot_glsl.mjs <roman フォルダー（node_modules/three があること）>
import { spawnSync } from 'node:child_process';
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const R = path.resolve(process.argv[2] || path.join(here, '..', '..'));
if (!fs.existsSync(path.join(R, 'node_modules/three/build/three.module.js'))) { console.log('SKIP node_modules/three が無い'); console.log('ALL_PASSED=true'); process.exit(0); }
const { hasValidator, checkPair } = await import(path.join(R, 'tools/glsl_check/check.mjs'));
if (!hasValidator()) { console.log('SKIP | glslangValidator が無いので省略'); console.log('ALL_PASSED=true'); process.exit(0); }
const cases = [
  { name: 'PC 自動', env: { SEARCH: '', START: '400' } },
  { name: 'PC 低', env: { SEARCH: '?q=low', START: '400' } },
  { name: 'スマホ', env: { SEARCH: '', PHONE: '1', START: '400' } },
];
let ok = true; const seen = new Set(); let total = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bootglsl-'));
for (const c of cases) {
  const out = path.join(tmp, c.name.replace(/\s/g, '_'));
  const r = spawnSync(process.execPath, ['--import', path.join(here, 'boot_register.mjs'), path.join(here, 'boot_run.mjs')], { cwd: R, encoding: 'utf8', timeout: 300000, env: { ...process.env, ROMAN: R, GLSL_OUT: out, ...c.env } });
  const log = (r.stdout || '') + (r.stderr || '');
  const ready = /loadmsg: "READY"/.test(log);
  const files = fs.existsSync(out) ? fs.readdirSync(out).filter((f) => f.endsWith('.vert')) : [];
  const cerr = fs.existsSync(path.join(out, 'errors.txt')) ? fs.readFileSync(path.join(out, 'errors.txt'), 'utf8').trim() : 'なし';
  let bad = 0, cnt = 0, msg = '';
  for (const f of files) {
    const vs = fs.readFileSync(path.join(out, f), 'utf8'); const fsrc = fs.readFileSync(path.join(out, f.replace(/\.vert$/, '.frag')), 'utf8');
    const key = vs + '\u0000' + fsrc; if (seen.has(key)) continue; seen.add(key); cnt++; total++;
    const e = checkPair(vs, fsrc, tmp); if (e) { bad++; if (bad <= 4) msg += ' ' + e.slice(0, 300); }
  }
  const pass = ready && files.length >= 10 && !cerr && bad === 0;
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${c.name}：シェーダーが通る — 集めた ${files.length} 組・新しく調べた ${cnt} 組${ready ? '' : '（READY まで進まず）'}${cerr ? ' compile で止まった:' + cerr.slice(0, 300) : ''}${msg}`);
  if (!pass) ok = false;
}
console.log(`調べたシェーダー 合計 ${total} 組`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
