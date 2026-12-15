# code_outline

JS/MJS の関数・クラス・メソッド・定数、読み込み先、差し込み印を抜き出す目次ツール（Node.js 18+）。

使い方: `node code_outline.mjs <ファイルかフォルダー>... [--out <出力.md>]`

確かめ方（何も表示されなければ合格）:
node code_outline.mjs sample.js | diff - sample_outline.md
