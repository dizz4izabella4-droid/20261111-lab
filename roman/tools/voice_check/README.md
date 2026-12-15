# voice_check（台詞と音声の照合）
Node.js 18 以上で動くローカル専用の照合ツールです（読むだけ・通信なし）。
## 使い方
`node voice_check.mjs <設定.json> [--out <出力.md>]`（`--out` 省略時は標準出力）
## 設定の書き方
道筋は設定ファイルのあるフォルダーからの相対（区切り `/`）で書きます。
- `sources`（必須・1件以上）: `{ json, audio, when, fileField? }` の配列
  - `audio`: `audio/{s}/{id}.mp3` のような型 / `when`: 台詞と声あり判定の項目名 / `fileField`: 任意の上書き道筋
- `audioDirs`（任意）: 未使用音声を探すフォルダーの配列
## 確かめ方
```sh
node make_sample.mjs
node voice_check.mjs sample/voice_check.json | diff - sample_report.md
```
何も表示されなければ合格です。
