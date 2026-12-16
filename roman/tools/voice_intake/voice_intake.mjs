#!/usr/bin/env node
// 声の取り込み（2026-12-16）：届いた音声ファイルを台詞台帳（tools/voice_ledger）と照らし合わせ、正しい名前・置き場所へ写す。
// 足りない声・台帳に無いファイル・同じ台詞に2つ届いたものを一覧にする。元のファイルは消さない（写すだけ）。
// Mac での準備：Node.js 18 以上。届いたのが WAV などで、置き場所が MP3 のときだけ  brew install ffmpeg（変換に使う）。
// 使い方（roman/ で）：
//   node tools/voice_intake/voice_intake.mjs ~/Downloads/届いた声          … 何をするかの表だけ（まだ写さない）
//   node tools/voice_intake/voice_intake.mjs ~/Downloads/届いた声 --apply  … 写す（もう声があるものは飛ばす。上書きは --overwrite）
// ファイル名の決まり：台詞の id（台帳の id。例 w_laser_clear_1_1.mp3、EL_012.wav）。名前のどこかに id が入っていれば拾う。
// 写したあと：声を確かめてから  node tools/voice_ledger/voice_ledger.mjs tools/voice_ledger/ledger_config.orbital.json --write-record tools/voice_ledger/voice_record.json
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..', '..');
const argv = process.argv.slice(2);
const flag = (k) => { const i = argv.indexOf(k); if (i < 0) return false; argv.splice(i, 1); return true; };
const apply = flag('--apply'), overwrite = flag('--overwrite');
const inDir = argv[0] && path.resolve(argv[0].replace(/^~(?=\/)/, os.homedir()));
if (!inDir || !fs.existsSync(inDir)) { console.error('使い方：node tools/voice_intake/voice_intake.mjs <届いた声のフォルダー> [--apply] [--overwrite]'); process.exit(1); }

// 台帳（いまのコードから作り直す）
const tmp = path.join(os.tmpdir(), `ledger_${process.pid}.json`);
execFileSync(process.execPath, [path.join(ROOT, 'tools/voice_ledger/voice_ledger.mjs'), path.join(ROOT, 'tools/voice_ledger/ledger_config.orbital.json'), '--json', tmp], { cwd: ROOT, stdio: 'ignore' });
const ledger = JSON.parse(fs.readFileSync(tmp, 'utf8')); fs.unlinkSync(tmp);
const byId = new Map(ledger.filter((e) => e.id && e.status !== 'code').map((e) => [e.id.toLowerCase(), e]));
// 置き場所：台帳の file。字幕だけの台詞（status text）は file が無いので、仮に conversation/audio/<話す人>/<id>.mp3（追加無線と同じ形）。この場合、声を鳴らすにはコード側の対応も要る
const destOf = (e) => e.file || `conversation/audio/${e.s || 'AI'}/${e.id}.mp3`;
const ids = [...byId.keys()].sort((a, b) => b.length - a.length);   // 長い id から（短い id が長い id の一部のとき取り違えない）

const AUD = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aiff', '.flac']);
const inputs = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (AUD.has(path.extname(e.name).toLowerCase())) inputs.push(p); } }; walk(inDir);
const matched = new Map(), unknown = [];
for (const f of inputs) {
  const stem = path.basename(f, path.extname(f)).toLowerCase();
  const id = byId.has(stem) ? stem : ids.find((k) => new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(stem));
  if (!id) { unknown.push(f); continue; }
  if (!matched.has(id)) matched.set(id, []); matched.get(id).push(f);
}
const rows = [], dup = [];
let hasFF = true; try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { hasFF = false; }
for (const [id, fs_] of matched) {
  const e = byId.get(id), dest = path.join(ROOT, destOf(e)), src = fs_[0];
  if (fs_.length > 1) dup.push(`${e.id}：${fs_.map((x) => path.basename(x)).join('・')}（1つ目を使う）`);
  const exists = fs.existsSync(dest), conv = path.extname(src).toLowerCase() !== path.extname(dest).toLowerCase();
  let what = (e.file ? '' : '【置き場所は仮：今は字幕だけの台詞。鳴らすにはコードも直す】') + (exists && !overwrite ? 'もう声がある（飛ばす）' : conv ? (hasFF ? `${path.extname(src)}→${path.extname(dest)} に変換して写す` : '変換が要る（ffmpeg が無い）') : '写す');
  if (apply && (!exists || overwrite) && (!conv || hasFF)) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    try { if (conv) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, dest]); else fs.copyFileSync(src, dest); what += '：済み'; } catch (er) { what = '失敗：' + String(er.message).split('\n')[0].slice(0, 60); }
  }
  rows.push(`| ${e.id} | ${e.s || ''} | ${(e.ja || '').slice(0, 24)} | ${path.basename(src)} → ${destOf(e)} | ${what} |`);
}
const missing = ledger.filter((e) => e.id && e.status === 'text' && !matched.has(e.id.toLowerCase()));   // 字幕だけで、まだ声の無い台詞
const bySp = {}; for (const e of missing) (bySp[e.s || '?'] = bySp[e.s || '?'] || []).push(e.id);
const md = `# 声の取り込み（${new Date().toLocaleString('ja-JP')}${apply ? '、写した' : '、まだ写していない：--apply で写す'}）\n\n- 届いたファイル ${inputs.length}・台帳と合った ${matched.size}・台帳に無い ${unknown.length}・同じ台詞に複数 ${dup.length}\n- まだ声の無い台詞 ${missing.length}（${Object.entries(bySp).map(([s, a]) => `${s} ${a.length}`).join('・') || 'なし'}）\n\n## 合ったもの\n\n| id | 話す人 | 台詞 | 届いた → 置き場所 | すること |\n|---|---|---|---|---|\n${rows.join('\n') || '| - | | | | |'}\n\n## 台帳に無いファイル（名前に id が入っていない）\n${unknown.map((f) => `- ${path.relative(inDir, f)}`).join('\n') || '- なし'}\n\n## 同じ台詞に複数届いたもの\n${dup.map((d) => `- ${d}`).join('\n') || '- なし'}\n\n## まだ声の無い台詞（話す人ごと）\n${Object.entries(bySp).map(([s, a]) => `- ${s}（${a.length}）：${a.slice(0, 40).join('、')}${a.length > 40 ? ' ほか' : ''}`).join('\n') || '- なし'}\n`;
const out = path.join(here, 'out'); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'report.md'), md);
console.log(md.split('\n').slice(0, 5).join('\n')); console.log(`表：${path.relative(process.cwd(), path.join(out, 'report.md'))}`);
