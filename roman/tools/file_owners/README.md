# file_owners
発注書（Markdown）の納品先から重なりと既存ファイルを一覧にする補助ツール（Node.js 18+）。
## 使い方
`node file_owners.mjs <発注書かフォルダー>... [--repo <フォルダー>] [--out <出力.md>]`
## 確かめ方（何も表示されなければ合格）
```sh
node make_sample.mjs
node file_owners.mjs sample/orders --repo sample/repo | diff - sample_report.md
```
