#!/usr/bin/env node
// 素材の軽量化（2026-12-16）：画像と音を一括で小さくし、スマホ用の低解像度版も作る。元のファイルとゲームは変えない（別のフォルダーに書き出すだけ）。
// Mac での準備（最初の1回）：Node.js 18 以上、Homebrew（https://brew.sh/）で  brew install ffmpeg
// 使い方（roman/ で）：
//   node tools/slim_assets/slim_assets.mjs textures audio        … フォルダーを指定（既定：textures audio sfx）
//   --quality 80（画像の WebP の質、既定 80）・--phone 0.5（スマホ版の大きさの割合、既定 0.5）・--kbps 128（音の質、既定 128。スマホ版は半分・モノラル）
//   --dry（何をするかの一覧だけ）
// 出る先：roman/tools/slim_assets/out/full/<元の場所>（同じ大きさで軽く）と out/phone/<元の場所>（小さく）、out/report.md（前後の大きさの表）
// 差し替えるかどうかは人が決める（report を見て、良ければ out の中身を元の場所へ写す。ゲームの読み込み先は変えていない）。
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
const Q = +opt('--quality', 80), PH = +opt('--phone', 0.5), KB = +opt('--kbps', 128), dry = flag('--dry');
const dirs = argv.length ? argv : ['textures', 'audio', 'sfx'];
const IMG = new Set(['.png', '.jpg', '.jpeg', '.webp']), SND = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.flac']);
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { if (!dry) { console.error('ffmpeg がありません。Mac では  brew install ffmpeg'); process.exit(1); } }
const files = [];
const walk = (d) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (IMG.has(path.extname(e.name).toLowerCase()) || SND.has(path.extname(e.name).toLowerCase())) files.push(p); } };
for (const d of dirs) walk(path.join(ROOT, d));
const OUT = path.join(here, 'out');
const kb = (f) => (fs.existsSync(f) ? Math.round(fs.statSync(f).size / 1024) : 0);
const ff = (a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const rows = [];
for (const f of files) {
  const rel = path.relative(ROOT, f), ext = path.extname(f).toLowerCase(), img = IMG.has(ext);
  const stem = rel.slice(0, -ext.length), outExt = img ? '.webp' : '.mp3';
  const full = path.join(OUT, 'full', stem + outExt), phone = path.join(OUT, 'phone', stem + outExt);
  if (dry) { rows.push([rel, kb(f), '-', '-']); continue; }
  fs.mkdirSync(path.dirname(full), { recursive: true }); fs.mkdirSync(path.dirname(phone), { recursive: true });
  try {
    if (img) {
      ff(['-i', f, '-c:v', 'libwebp', '-quality', String(Q), full]);
      ff(['-i', f, '-vf', `scale=trunc(iw*${PH}/2)*2:-2`, '-c:v', 'libwebp', '-quality', String(Q), phone]);
    } else {
      ff(['-i', f, '-vn', '-c:a', 'libmp3lame', '-b:a', `${KB}k`, full]);
      ff(['-i', f, '-vn', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', `${Math.max(32, KB / 2)}k`, phone]);
    }
    rows.push([rel, kb(f), kb(full), kb(phone)]);
  } catch (e) { rows.push([rel, kb(f), '失敗', String(e.message).split('\n')[0].slice(0, 60)]); }
}
const sum = (i) => rows.reduce((a, r) => a + (typeof r[i] === 'number' ? r[i] : 0), 0);
const md = `# 素材の軽量化（${new Date().toLocaleString('ja-JP')}）\n\n画像は WebP（質 ${Q}）、スマホ版は ${PH} 倍。音は MP3 ${KB}kbps、スマホ版は ${Math.max(32, KB / 2)}kbps モノラル。元のファイルは変えていない。\n\n- 合計：元 ${sum(1)} KB → 軽く ${sum(2)} KB → スマホ版 ${sum(3)} KB（${files.length} ファイル）\n- 軽くした方が元より大きいものは、差し替えない方がよい（表の「元より大」）\n\n| ファイル | 元 KB | 軽く KB | スマホ版 KB |\n|---|---|---|---|\n${rows.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]}${typeof r[2] === 'number' && r[2] > r[1] ? '（元より大）' : ''} | ${r[3]} |`).join('\n')}\n`;
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'report.md'), md);
console.log(md.split('\n').slice(0, 6).join('\n')); console.log(`表：${path.relative(process.cwd(), path.join(OUT, 'report.md'))}`);
