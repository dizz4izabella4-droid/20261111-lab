#!/usr/bin/env node
// 作業パック作り（2026-12-16）：直したい内容（言葉）や名指しのファイルから、必要なファイルだけを1つの ZIP にまとめる。
// Gemini や Claude に渡す量を減らすため。中身：言葉が出てくるファイル＋それが読み込むファイル（1段）＋案内（HANDOFF.md など）＋作業メモ.md。
// Mac での準備：Node.js 18 以上だけ（zip は Mac に最初から入っている）。
// 使い方（roman/ で）：
//   node tools/workpack/workpack.mjs "降下 炎" --files js/descent.js --name 降下の炎
//   --no-imports（読み込み先を足さない）・--max 30（ファイル数の上限、既定 25）・--list（ZIP を作らず一覧だけ）
// 出る先：roman/tools/workpack/out/<名前>_<日付>.zip
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..', '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const flag = (k) => { const i = argv.indexOf(k); if (i < 0) return false; argv.splice(i, 1); return true; };
const named = (opt('--files', '') || '').split(',').filter(Boolean);
const name = opt('--name', 'work');
const max = +opt('--max', 25);
const noImports = flag('--no-imports'), listOnly = flag('--list');
const words = argv.join(' ').split(/\s+/).filter((w) => w.length >= 2);
if (!words.length && !named.length) { console.error('使い方：node tools/workpack/workpack.mjs "言葉 言葉" [--files a.js,b.json] [--name 名前]'); process.exit(1); }

const SKIP = new Set(['node_modules', '.git', 'audio', 'ai_voice', 'textures', 'sfx', 'out', 'table']);
const EXT = new Set(['.js', '.mjs', '.json', '.md', '.html', '.css']);
function walk(d, out = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (SKIP.has(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (EXT.has(path.extname(e.name)) && fs.statSync(p).size < 400000) out.push(path.relative(ROOT, p)); } return out; }
const all = walk(ROOT);
const why = new Map();   // ファイル → 入れた理由
const add = (f, r) => { if (!why.has(f) && fs.existsSync(path.join(ROOT, f))) why.set(f, r); };
for (const f of ['HANDOFF.md', 'docs/storyboard_guide.md']) add(f, '案内（いつも入れる）');
for (const f of named) add(f, '名指し');
// 言葉が出てくる回数で並べる（多い順）
const hits = [];
for (const f of all) { if (why.has(f)) continue; const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); let n = 0; for (const w of words) n += t.split(w).length - 1 + (f.includes(w) ? 5 : 0); if (n) hits.push([f, n]); }
hits.sort((a, b) => b[1] - a[1]);
for (const [f, n] of hits.slice(0, Math.max(0, max - why.size))) add(f, `言葉が ${n} 回`);
// 読み込み先（import と fetch の相対パス、1段）
if (!noImports) for (const f of [...why.keys()]) {
  if (!/\.m?js$/.test(f) || why.size >= max) continue;
  const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const m of t.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) { if (why.size >= max) break; add(path.normalize(path.join(path.dirname(f), m[1])), `${f} が読み込む`); }
}
let commit = '（git なし）'; try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { /* git の無い写しでも動かす */ }
const memo = `# 作業メモ（${name}）\n\n- 作った日：${new Date().toLocaleString('ja-JP')}\n- 基準コミット：${commit}（直したら、このコミットからの違いだけを返す）\n- 探した言葉：${words.join('・') || 'なし'}\n- ファイル ${why.size} 個（roman/ からの場所のまま）\n\n| ファイル | 入れた理由 |\n|---|---|\n${[...why].map(([f, r]) => `| ${f} | ${r} |`).join('\n')}\n\n入っていないファイルが要るときは、名前を書いて頼む（作り直す）。\n`;
console.log(memo);
if (listOnly) process.exit(0);
const outDir = path.join(here, 'out'); fs.mkdirSync(outDir, { recursive: true });
const zip = path.join(outDir, `${name}_${new Date().toISOString().slice(0, 10)}.zip`);
fs.writeFileSync(path.join(ROOT, '作業メモ.md'), memo);
try { if (fs.existsSync(zip)) fs.unlinkSync(zip); execFileSync('zip', ['-q', zip, '作業メモ.md', ...why.keys()], { cwd: ROOT }); }
finally { fs.unlinkSync(path.join(ROOT, '作業メモ.md')); }
console.log(`ZIP：${path.relative(process.cwd(), zip)}（${Math.round(fs.statSync(zip).size / 1024)} KB）`);
