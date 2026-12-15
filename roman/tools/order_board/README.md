# 発注の台帳（order_board.mjs）
記録ファイル（1行＝1変化）から、いまの状態・止まっている件・注意を Markdown でまとめます（Node.js 18+・標準機能のみ・読取専用）。

## 使い方
`node order_board.mjs <記録.txt> [--stale 時間] [--out <出力.md>]`（`--stale` は1以上の整数、既定 24）

## 記録の書き方
- `YYYY-MM-DD HH:MM <件> <状態> [メモ]`（空行と `#` 始まりは無視、LF/CRLF 対応）
- 状態：発注 / 実装中 / 回収 / 検品 / 合格 / 組み込み / 公開 / 差し戻し / 中止

## 確かめ方
```
node order_board.mjs sample_log.txt | diff - sample_board.md
```
何も表示されなければ合格。
