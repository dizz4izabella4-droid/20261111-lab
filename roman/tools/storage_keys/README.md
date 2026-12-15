# 保存名の一覧（storage_keys）

JS / MJS のコードから `localStorage` の保存名を抜き出して一覧にするローカル補助ツールです（Node.js 18+）。

## 使い方
node storage_keys.mjs <ファイルかフォルダー>... [--prefix <頭文字>] [--out <出力.md>]

## 確かめ方（何も表示されなければ合格）
node make_sample.mjs
node storage_keys.mjs sample --prefix game. | diff - sample_report.md
