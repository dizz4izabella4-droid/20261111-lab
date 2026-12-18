#!/usr/bin/env node
// [2026-12-18] 試し撮りの JPEG（ダウンロードに落ちた分）から控え（ステージ・位置・向き・時刻など）を読み出す。
// 使い方：node roman/tools/devshot/read_meta.mjs <JPEG のあるフォルダ> → 同じフォルダに index.jsonl を書き、件数を出す
import fs from 'node:fs'; import path from 'node:path';
import { readMeta } from '../../js/devtools/devshot.js';
const dir = path.resolve(process.argv[2] || '.');
const out = [];
for (const f of fs.readdirSync(dir).filter((n) => /\.jpe?g$/i.test(n)).sort()) {
  const m = readMeta(new Uint8Array(fs.readFileSync(path.join(dir, f))));
  if (m) out.push(JSON.stringify({ ...m, file: f }));
}
fs.writeFileSync(path.join(dir, 'index.jsonl'), out.join('\n') + (out.length ? '\n' : ''));
console.log(`控えつきの写真 ${out.length} 枚 → ${path.join(dir, 'index.jsonl')}`);
