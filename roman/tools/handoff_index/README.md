# handoff_index

引き継ぎ書（Markdown）から区画・要確認・ファイルの一覧を作るローカル補助ツール（Node.js 18+ 標準機能のみ）。

## 使い方
node handoff_index.mjs <入力.md> [--since YYYY-MM-DD] [--out <出力.md>]

## 確かめ方（何も表示されなければ合格）
node handoff_index.mjs sample_handoff.md | diff - sample_index.md
node handoff_index.mjs sample_handoff.md --since 2026-12-03 | diff - sample_index_since.md
