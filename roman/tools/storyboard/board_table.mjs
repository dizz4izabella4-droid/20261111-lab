#!/usr/bin/env node
// ストーリーボードを読む用の表にする（2026-12-16）。スマホで読める HTML を 1 枚作る。
// 使い方（roman/ で）：
//   node tools/storyboard/board_table.mjs storyboards/xxx.json                 → 1 案を表に
//   node tools/storyboard/board_table.mjs 案A.json 案B.json 案C.json --out 比べ.html → 複数案を横に並べて見比べる（場面の順で行をそろえる）
// --out を書かなければ storyboards/table/<最初の名前>.html に書く。台詞は台詞ファイルから日本語の本文を出す。
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FXJ = { slow: 'スロー', letterbox: '黒帯', duck: '音を小さく', shake: '揺れ' };
const CUTJ = { hard: '切り替え', white: '白で切り替え', black: '黒で切り替え', blend: 'なめらかに' };

function whenText(w = {}) {
  const t = [];
  if (w.time != null) t.push(`${w.time}秒後`);
  if (w.near) t.push(`「${w.near}」に${w.dist || 500}mまで近づく`);
  if (w.foesLeft != null) t.push(`敵が残り${w.foesLeft}機`);
  if (w.lineDone) t.push('台詞が終わる');
  if (w.press) t.push(`${w.press}を押す`);
  return t.length ? t.join('、') : '前の場面のすぐあと';
}
function doText(s, lines) {
  if (s.say != null) { const ls = lines.filter((l) => l.trigger === s.say); return ls.length ? ls.map((l) => `💬 ${esc(l.s || '')}「${esc(l.ja || '')}」`).join('<br>') : `💬 （台詞「${esc(s.say)}」まだ無し）`; }
  if (s.shot) return '🎥 ' + s.shot.map((sh) => `${esc(sh.anchor || 'world')}を${sh.fov ? `画角${sh.fov}で` : ''}${sh.dur}秒${sh.cut ? `（${CUTJ[sh.cut] || esc(sh.cut)}）` : ''}${sh.note ? ` ${esc(sh.note)}` : ''}`).join(' → ');
  if (s.bgm) return `🎵 曲：${esc(s.bgm)}`;
  if (s.fx) return `✨ ${FXJ[s.fx] || esc(s.fx)}${s.scale != null ? ` 速さ${s.scale}` : ''}${s.sec != null ? ` ${s.sec}秒` : ''}${s.amount != null ? ` 強さ${s.amount}` : ''}${s.on === false ? ' 消す' : ''}`;
  if (s.spawn) return `⚔ 敵「${esc(s.spawn)}」${s.count || 3}機${s.at ? `（${esc(s.at)}）` : ''}`;
  if (s.wait != null) return `⏸ 待つ：${typeof s.wait === 'number' ? `${s.wait}秒` : s.wait === 'lineDone' ? '台詞が終わるまで' : s.wait === 'shotDone' ? 'カメラが終わるまで' : `敵が残り${s.wait.foesLeft}機まで`}`;
  return esc(JSON.stringify(s));
}
function cell(bt, lines) {
  if (!bt) return '<td></td>';
  return `<td><b>${esc(bt.id || '')}</b>${bt.note ? `<div class="n">${esc(bt.note)}</div>` : ''}<div class="w">きっかけ：${esc(whenText(bt.when))}</div><ol>${(bt.do || []).map((s) => `<li>${doText(s, lines)}</li>`).join('')}</ol></td>`;
}

const args = process.argv.slice(2);
const oi = args.indexOf('--out'); const out = oi >= 0 ? args.splice(oi, 2)[1] : null;
if (!args.length) { console.error('使い方：node tools/storyboard/board_table.mjs storyboards/xxx.json [案B.json …] [--out 出す先.html]'); process.exit(1); }
const boards = args.map((f) => {
  const b = JSON.parse(fs.readFileSync(f, 'utf8'));
  let lines = []; try { if (b.lines) lines = JSON.parse(fs.readFileSync(path.join(ROOT, b.lines), 'utf8')).lines || []; } catch { /* 台詞ファイルがまだ無い案もある */ }
  return { b, lines, file: path.basename(f, '.json') };
});
const rows = Math.max(...boards.map((x) => (x.b.beats || []).length));
let h = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ストーリーボード</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:8px;background:#0b1622;color:#def}table{border-collapse:collapse;width:100%}td,th{border:1px solid #3a5a74;padding:6px;vertical-align:top}
th{background:#16324a;position:sticky;top:0}.n{opacity:.8}.w{color:#9cf;margin:2px 0}ol{margin:2px 0;padding-left:18px}.wrap{overflow-x:auto}</style>`;
h += `<div class="wrap"><table><tr><th>#</th>${boards.map((x) => `<th>${esc(x.b.title || x.b.name || x.file)}${x.b.draft ? `<div class="n">${esc(x.b.draft)}</div>` : ''}${x.b.note ? `<div class="n">${esc(x.b.note)}</div>` : ''}</th>`).join('')}</tr>`;
for (let i = 0; i < rows; i++) h += `<tr><td>${i + 1}</td>${boards.map((x) => cell((x.b.beats || [])[i], x.lines)).join('')}</tr>`;
h += '</table></div>';
const dest = out || path.join(ROOT, 'storyboards', 'table', `${boards[0].file}.html`);
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, h);
console.log(`表を書きました：${path.relative(process.cwd(), dest)}（場面 ${rows} 行、案 ${boards.length} つ）`);
