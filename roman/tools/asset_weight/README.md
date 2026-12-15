# 素材の重さ帳
Node.js 18 以上（標準機能のみ・読むだけ）。
使い方:
node asset_weight.mjs <フォルダー> [--top N] [--ignore <道筋>]... [--out <出力.md>]
確かめ方（何も表示されなければ合格）:
node make_sample.mjs
node asset_weight.mjs sample --top 3 --ignore vendor | diff - sample_report.md
