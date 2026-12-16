// 指示書40の受け取り検査（Claude 用）：node docs/gemini_kit/check_roles40.mjs <roles.json>（roman フォルダーで実行）
import fs from 'node:fs';
const want = [...fs.readFileSync('docs/gemini_kit/shiji40_material.md', 'utf8').matchAll(/^## `(js\/[^`]+)`/gm)].map((m) => m[1]);
const bad = [];
let j; try { j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); } catch (e) { console.log('JSON として読めない：' + e.message); process.exit(1); }
if (Object.keys(j).join() !== 'roles') bad.push('一番上が roles だけではない');
const keys = Object.keys(j.roles || {});
if (keys.join('\n') !== want.join('\n')) bad.push(`キーが材料と違う（材料 ${want.length}、受け取り ${keys.length}）：足りない ${want.filter((k) => !keys.includes(k)).join(' ')} ／ 余分 ${keys.filter((k) => !want.includes(k)).join(' ')}${keys.length === want.length ? ' ／ 並びが違うかも' : ''}`);
for (const [k, v] of Object.entries(j.roles || {})) {
  if (typeof v !== 'string' || !v.trim()) bad.push(`${k}：空`);
  else { if ([...v].length > 60) bad.push(`${k}：${[...v].length}文字（60まで）`); if (/[|\t\n\r]/.test(v)) bad.push(`${k}：改行・| ・タブがある`); }
}
console.log(bad.length ? bad.map((b) => '- ' + b).join('\n') + `\n直す所 ${bad.length}` : `合格（${keys.length}ファイル）`);
process.exit(bad.length ? 1 : 0);
