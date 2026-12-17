#!/usr/bin/env node
// precheck（公開前の点検、2026-12-16）
// 公開（push）の前に 1 回走らせて、食い違いをまとめて見る。中で次を順に動かす。
//   1. 操作表      … tools/controls_check（操作表 js/controls_table.js と js/input.js）
//   2. 台詞台帳    … tools/voice_ledger（声が見つからない・台詞が変わったのに声が古い・並べ替えでずれた疑い・項目が足りない・番号の重複）
//   3. 各話一覧    … js/episodes.js（id・コード名の重複、start が main.js の入口か行き先にあるか、その話の台詞ファイル）
//   4. 隠しURL     … tools/code_map が見つけた隠しスイッチが、開発者メニューの「場面へ飛ぶ」に載っているか
//   7. ストーリーボード … storyboards/*.json（tools/storyboard/check_board.mjs）
//   8. 書き間違い  … js/ の全ファイルを node --check（1つでも書き間違いがあるとゲームがローディングから進まない）[2026-12-16]
//   9. 起動の通し  … tests/boot/t_boot.mjs（偽ブラウザで main.js を動かす。node_modules/three が無いと飛ばす）[2026-12-17]
//  10. スマホの画面ボタン … tests/touch/t_touch_map.mjs（画面ボタンの意味が今のパッドの操作とそろっているか）[2026-12-17]
//  11. 僚機と極太 … tests/wing/t_wing_beam.mjs（極太が僚機をすり抜ける・チャージ中に僚機が射線の外へ出る）[2026-12-17]
//  12. 自動操縦 … tests/shoot/t_autopilot_real.mjs（本物のゲームを9場面×5回自動で飛ばし、接触・すれすれ・技の切り替えを数える。約2分）[2026-12-17]
//  13. シェーダーの文法 … tests/boot/t_boot_glsl.mjs と tests/stage/kit/t_glsl_stages.mjs（本番と同じ最終シェーダー文を glslangValidator で通す。
//      文法エラーのシェーダーはブラウザでは何も描かれない。glslangValidator が無いと飛ばす）[2026-12-17]
// 使い方（roman/ で）：node tools/precheck/precheck.mjs [roman フォルダー]
// 直すべき所が 1 つでもあれば終了コード 1。「お知らせ」は止めない（知っておくだけでよいもの）。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, '..', '..'));
const tools = path.join(root, 'tools');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const results = [];   // { name, problems: [], notes: [] }

function run(script, args) {
  const r = spawnSync(process.execPath, [path.join(tools, script), ...args], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
/** Markdown の「### 見出し」の下の「- 」行を集める（「なし」なら空） */
function section(md, title) {
  const i = md.indexOf(`### ${title}\n`); if (i < 0) return null;
  const rest = md.slice(i + title.length + 5); const end = rest.search(/\n#{2,3} /);
  return (end < 0 ? rest : rest.slice(0, end)).split('\n').filter((l) => l.startsWith('- ') || l.startsWith('  - ')).map((l) => l.trim().slice(2));
}

// 1. 操作表
{
  const r = run('controls_check/controls_check.mjs', [root]);
  const bad = r.out.split('\n').filter((l) => l.startsWith('|') && l.includes('**'));
  results.push({ name: '操作表（操作表と input.js）', problems: r.code === 0 ? [] : (bad.length ? bad : [r.err.trim() || '点検が動かなかった']), notes: [] });
}

// 2. 台詞台帳
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'precheck_'));
  const out = path.join(tmp, 'ledger.md');
  const cfg = path.join(tools, 'voice_ledger', 'ledger_config.orbital.json');
  const rec = path.join(tools, 'voice_ledger', 'voice_record.json');
  const r = run('voice_ledger/voice_ledger.mjs', [cfg, ...(fs.existsSync(rec) ? ['--record', rec] : []), '--out', out]);
  const md = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  fs.rmSync(tmp, { recursive: true, force: true });
  const problems = [], notes = [];
  if (r.code !== 0 || !md) problems.push(r.err.trim() || '台帳が作れなかった');
  for (const t of ['声が見つからない', '台詞が変わったのに声が古い', '項目が足りない行', '番号の重複']) {
    const items = section(md, t) || [];
    for (const it of items) problems.push(`${t}：${it}`);
  }
  for (const it of section(md, '並び順で番号が決まる置き場所') || []) if (it.includes('ずれた疑い')) problems.push(it);
  const unused = section(md, '使われていない音声') || [];
  if (unused.length) notes.push(`使われていない音声 ${unused.length} 本（台帳の「使われていない音声」）`);
  results.push({ name: '台詞台帳（台詞と声）', problems, notes });
}

// 3. 各話一覧
{
  const problems = [], notes = [];
  const epSrc = read('js/episodes.js');
  const body = epSrc.slice(epSrc.indexOf('export const EPISODES = ['), epSrc.indexOf('];', epSrc.indexOf('export const EPISODES = [')));
  const eps = [...body.matchAll(/\{\s*id:\s*'([^']+)',\s*code:\s*'([^']+)'[^\n]*?start:\s*'([^']+)'/g)].map((m) => ({ id: m[1], code: m[2], start: m[3] }));
  if (!eps.length) problems.push('js/episodes.js から話を読めなかった');
  const main = read('js/main.js');
  const handled = new Set([...main.matchAll(/st === '([^']+)'/g)].map((m) => m[1]));
  handled.add('free');   // main.js の epGo：どれにも当たらない start は母艦から発進（startFree）
  // [2026-12-16] 話ごとのファイル（js/episodes/）へ移した入口：index.js の表 EP_ENTRY に載っている start も扱っている
  const entryFile = {}, stageFile = new Set();
  const idxPath = path.join(root, 'js', 'episodes', 'index.js');
  if (fs.existsSync(idxPath)) {
    const idx = fs.readFileSync(idxPath, 'utf8');
    const imp = Object.fromEntries([...idx.matchAll(/import \* as (\w+) from '\.\/([^']+)'/g)].map((m) => [m[1], m[2]]));
    const tbl = idx.slice(idx.indexOf('EP_ENTRY'));
    for (const m of tbl.matchAll(/^\s*(\w+):\s*(\w+),/gm)) {
      const f = imp[m[2]];
      if (!f || !fs.existsSync(path.join(root, 'js', 'episodes', f))) { problems.push(`js/episodes/index.js：start「${m[1]}」の入口ファイルが見つからない`); continue; }
      const fsrc = fs.readFileSync(path.join(root, 'js', 'episodes', f), 'utf8');
      if (!/export function enter\(g\)/.test(fsrc)) problems.push(`js/episodes/${f}：export function enter(g) がない`);
      entryFile[m[1]] = { f, ep: (fsrc.match(/export const EPISODE = '([^']+)'/) || [])[1] };
      if (fsrc.includes('stage_entry.js')) stageFile.add(m[1]);
      handled.add(m[1]);
    }
  }
  const warp = read('js/warp.js');
  const dests = new Set([...warp.slice(warp.indexOf('export const DESTS = [')).matchAll(/\{\s*id:\s*'([^']+)'/g)].map((m) => m[1]));
  const seenId = new Set(), seenCode = new Set();
  for (const e of eps) {
    if (seenId.has(e.id)) problems.push(`id の重複：${e.id}`); seenId.add(e.id);
    if (seenCode.has(e.code)) problems.push(`コード名の重複：${e.code}`); seenCode.add(e.code);
    if (!handled.has(e.start)) problems.push(`${e.code}：start「${e.start}」を main.js の各話の入口（epGo）が扱っていない`);
    if (entryFile[e.start] && entryFile[e.start].ep !== e.id) problems.push(`${e.code}：入口ファイル js/episodes/${entryFile[e.start].f} の EPISODE が「${entryFile[e.start].ep}」（「${e.id}」のはず）`);
    const stageStart = stageFile.has(e.start) || handled.has(e.start) && main.includes(`st === '${e.start}' ||`) || main.includes(`|| st === '${e.start}'`);
    if (stageStart && !dests.has(e.start)) problems.push(`${e.code}：start「${e.start}」が行き先（js/warp.js の DESTS）にない`);
    if (stageStart && !fs.existsSync(path.join(root, 'conversation', `stage_${e.start}_lines.json`))) notes.push(`${e.code}：台詞ファイル conversation/stage_${e.start}_lines.json がない`);
  }
  notes.unshift(`話 ${eps.length} 本`);
  results.push({ name: '各話一覧（episodes.js）', problems, notes });
}

// 4. 隠しURL と開発者メニュー
{
  const problems = [], notes = [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'precheck_'));
  const out = path.join(tmp, 'map.md');
  const r = run('code_map/code_map.mjs', [root, '--out', out]);
  const md = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  fs.rmSync(tmp, { recursive: true, force: true });
  if (r.code !== 0 || !md) problems.push(r.err.trim() || 'コードの地図が作れなかった');
  const i = md.indexOf('## 隠しスイッチ（URL）');
  const tbl = i < 0 ? '' : md.slice(i, md.indexOf('\n## ', i + 5));
  const sw = [...tbl.matchAll(/^\| ([a-z0-9_]+) \|/gm)].map((m) => m[1]);
  const menuPath = path.join(root, 'js', 'devtools', 'dev_menu.js');
  const menu = fs.existsSync(menuPath) ? fs.readFileSync(menuPath, 'utf8') : '';
  for (const s of sw) if (!new RegExp(`['"\`&]${s}(=|['"])`).test(menu)) problems.push(`隠しスイッチ「${s}」が開発者メニューの「場面へ飛ぶ」にない（js/devtools/dev_menu.js）`);
  notes.push(`隠しスイッチ ${sw.length} 個`);
  results.push({ name: '隠しURLと開発者メニュー', problems, notes });
}

// 5. 保存するもの（localStorage・sessionStorage）の一覧  [2026-12-16]
{
  const problems = [], notes = [];
  const listPath = path.join(here, 'storage_keys.json');
  let list = [];
  try { list = JSON.parse(fs.readFileSync(listPath, 'utf8')).keys || []; } catch (e) { problems.push('tools/precheck/storage_keys.json が読めない：' + e.message); }
  const listed = new Set(list.map((k) => k.key));
  const used = new Map();
  const walk = (dir) => { for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p); else if (/\.m?js$/.test(ent.name)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/['"`](roman\.[A-Za-z0-9_]+)['"`]/g)) if (!used.has(m[1])) used.set(m[1], path.relative(root, p).split(path.sep).join('/'));
  } };
  walk(path.join(root, 'js'));
  for (const [k, f] of used) if (!listed.has(k)) problems.push(`保存名「${k}」（${f}）が tools/precheck/storage_keys.json の一覧にない。種類（進行・設定・記録・開発・一時）と上限を書き足す`);
  for (const k of list) {
    if (!used.has(k.key)) notes.push(`一覧にあるがコードで使っていない：${k.key}`);
    if (!k.kind || !k.limit) problems.push(`一覧の「${k.key}」に kind か limit が無い`);
  }
  notes.unshift(`保存名 ${used.size} 個`);
  results.push({ name: '保存するもの（storage_keys.json）', problems, notes });
}

// 6. 調整値の表（js/tuning.js）  [2026-12-16]
{
  const problems = [], notes = [];
  const t = read('js/tuning.js');
  if (/^\s*import\s/m.test(t)) problems.push('js/tuning.js が何かを読み込んでいる（数値だけの表にしておく）');
  const tables = [...t.matchAll(/^export const ([A-Z_][A-Z0-9_]*) = \{/gm)].map((m) => m[1]);
  const g = t.slice(t.indexOf('export const TUNE_GROUPS'));
  for (const n of tables) if (n !== 'AMMO' && !new RegExp(`, ${n}\\]`).test(g)) problems.push(`js/tuning.js の ${n} が TUNE_GROUPS（開発者メニューのスライダー）に入っていない`);
  notes.push(`表 ${tables.length} 個`);
  results.push({ name: '調整値の表（js/tuning.js）', problems, notes });
}

// 7. ストーリーボード（storyboards/*.json）  [2026-12-16]
{
  const { checkBoard } = await import(new URL('../storyboard/check_board.mjs', import.meta.url).href);
  const problems = [], notes = [];
  const dir = path.join(root, 'storyboards');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : [];
  for (const f of files) { const r = await checkBoard(path.join(dir, f), root); for (const p of r.problems) problems.push(`${f}：${p}`); }
  notes.push(`ストーリーボード ${files.length} 個`);
  results.push({ name: 'ストーリーボード（storyboards/）', problems, notes });
}

// 8. 書き間違い（js/ の全ファイルを node --check）  [2026-12-16] weapons.js の閉じかっこがコメントに入り、ローディングから進まなくなったため
{
  const problems = [], notes = [];
  const list = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.js')) list.push(f); } };
  walk(path.join(root, 'js'));
  for (const f of list) {
    const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: fs.readFileSync(f), encoding: 'utf8' });
    if (r.status !== 0) { const m = (r.stderr || '').split('\n').find((l) => /Error/.test(l)) || ''; problems.push(`${path.relative(root, f)}：${m.trim()}`); }
  }
  notes.push(`js ${list.length} 個`);
  results.push({ name: '書き間違い（js/ の全ファイル）', problems, notes });
}

// 9. 起動の通し（tests/boot/t_boot.mjs：偽ブラウザで main.js を動かし READY と最初の話まで）  [2026-12-17]
//    resize() が const S より前で S を読み、ローディングが ERROR で止まった。node --check では見つからないので本当に動かす
{
  const problems = [], notes = [];
  if (!fs.existsSync(path.join(root, 'node_modules/three/build/three.module.js'))) notes.push('node_modules/three が無いので飛ばした（npm i three@0.187.0 で入る）');
  else {
    const r = spawnSync(process.execPath, [path.join(root, 'tests/boot/t_boot.mjs'), root], { cwd: root, encoding: 'utf8', timeout: 900000, maxBuffer: 64 * 1024 * 1024 });
    for (const l of (r.stdout || '').split('\n')) { if (l.startsWith('FAIL')) problems.push(l.slice(5)); else if (l.startsWith('ok ')) notes.push(l.slice(4).trim()); }
    if (r.status !== 0 && !problems.length) problems.push((r.stderr || '').trim().split('\n').slice(-3).join(' ') || '起動の通しが動かなかった');
  }
  results.push({ name: '起動の通し（tests/boot）', problems, notes });
}

// 10. スマホの画面ボタン（tests/touch/t_touch_map.mjs：画面ボタンの意味が今のパッドの操作とそろっているか）  [2026-12-17]
{
  const problems = [], notes = [];
  const r = spawnSync(process.execPath, [path.join(root, 'tests/touch/t_touch_map.mjs'), root], { cwd: root, encoding: 'utf8', timeout: 120000 });
  for (const l of (r.stdout || '').split('\n')) if (l.startsWith('FAIL')) problems.push(l.slice(7));
  if (r.status !== 0 && !problems.length) problems.push((r.stderr || '').trim().split('\n').slice(-3).join(' ') || '画面ボタンの点検が動かなかった');
  if (!problems.length) notes.push('オービット・アサルトのボタンとコントローラー接続時');
  results.push({ name: 'スマホの画面ボタン（tests/touch）', problems, notes });
}

// 11. 僚機と極太（tests/wing/t_wing_beam.mjs：極太が僚機をすり抜ける・チャージ中に僚機が射線の外へ出る）  [2026-12-17]
{
  const problems = [], notes = [];
  if (!fs.existsSync(path.join(root, 'node_modules/three/build/three.module.js'))) notes.push('node_modules/three が無いので飛ばした');
  else {
    const r = spawnSync(process.execPath, [path.join(root, 'tests/wing/t_wing_beam.mjs'), root], { cwd: root, encoding: 'utf8', timeout: 120000 });
    for (const l of (r.stdout || '').split('\n')) if (l.startsWith('FAIL')) problems.push(l.slice(5));
    if (r.status !== 0 && !problems.length) problems.push((r.stderr || '').trim().split('\n').slice(-3).join(' ') || '僚機の点検が動かなかった');
    if (!problems.length) notes.push('すり抜け・ハルとリンの退避（正面・左右・高速）');
  }
  results.push({ name: '僚機と極太（tests/wing）', problems, notes });
}

// 12. 自動操縦（tests/shoot/t_autopilot_real.mjs：接触・すれすれ・技の切り替え）  [2026-12-17]
{
  const problems = [], notes = [];
  if (!fs.existsSync(path.join(root, 'node_modules/three/build/three.module.js'))) notes.push('node_modules/three が無いので飛ばした');
  else {
    const r = spawnSync(process.execPath, [path.join(root, 'tests/shoot/t_autopilot_real.mjs'), root], { cwd: root, encoding: 'utf8', timeout: 900000 });
    for (const l of (r.stdout || '').split('\n')) if (l.startsWith('FAIL')) problems.push(l.slice(5));
    if (r.status !== 0 && !problems.length) problems.push((r.stderr || '').trim().split('\n').slice(-3).join(' ') || '自動操縦の点検が動かなかった');
    if (!problems.length) notes.push('9場面×5回：接触・すれすれ・技の切り替え');
  }
  results.push({ name: '自動操縦（tests/shoot/t_autopilot_real）', problems, notes });
}

// 13. シェーダーの文法（起動の通しで描いた場面＋各ステージ）  [2026-12-17]
//     洋上の海面・雲（gl_ で始まる名前、もやの varying の書き忘れ）と砂漠・雪原の地面（varying の二重宣言）がブラウザで通っていなかった
{
  const problems = [], notes = [];
  if (!fs.existsSync(path.join(root, 'node_modules/three/build/three.module.js'))) notes.push('node_modules/three が無いので飛ばした');
  else {
    for (const t of ['tests/boot/t_boot_glsl.mjs', 'tests/stage/kit/t_glsl_stages.mjs']) {
      const r = spawnSync(process.execPath, [path.join(root, t), root], { cwd: root, encoding: 'utf8', timeout: 900000, maxBuffer: 64 * 1024 * 1024 });
      const out = r.stdout || '';
      for (const l of out.split('\n')) { if (l.startsWith('FAIL')) problems.push(l.slice(7)); else if (l.startsWith('SKIP')) notes.push(l.slice(7)); }
      const m = out.match(/調べたシェーダー 合計 (\d+) 組|シェーダーを10組以上調べた — (\d+) 組/); if (m) notes.push(`${t}：${m[1] || m[2]} 組`);
      if (r.status !== 0 && !problems.length) problems.push((r.stderr || '').trim().split('\n').slice(-3).join(' ') || `${t} が動かなかった`);
    }
  }
  results.push({ name: 'シェーダーの文法（tests/boot/t_boot_glsl・tests/stage/kit/t_glsl_stages）', problems, notes });
}

let bad = 0;
console.log('# 公開前の点検\n');
for (const r of results) {
  bad += r.problems.length;
  console.log(`## ${r.name}：${r.problems.length ? `直す所 ${r.problems.length}` : '合格'}\n`);
  for (const p of r.problems) console.log(`- ${p}`);
  for (const n of r.notes) console.log(`- お知らせ：${n}`);
  console.log('');
}
console.log(bad ? `直す所が ${bad} あります。` : '全部合格です。');
process.exitCode = bad ? 1 : 0;
