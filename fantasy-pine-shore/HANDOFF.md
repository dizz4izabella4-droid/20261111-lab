# 海風の松原と白い砂浜（fantasy-pine-shore）v1.1

歩ける3D風景。`index.html` 1つで動く（約2.5MB、外部通信なし）。素材の出典と許諾は `ASSETS.md`、three.js の許諾全文は `THREE-LICENSE.txt`。

## 作り直し
- `npm i three@0.180.0 esbuild playwright-core` のあと `node tools/build.mjs` → `index.html`。別の場所の node_modules は `NM=` に絶対パスで指定。
- 直すのは `src/`。`src/controls-v1.js` は共有部品の写しなので変えない。
- 試験：`node tests/controls.mjs`（操作・歩行）、`node tests/perf.mjs`（描画量）、`node tests/shots.mjs 出力先 std 1280 720 art`（画像）

## 変えてはいけないもの
- 保存名：`fantasyPineShore.quality`、`fantasyPineShore.sound`、`fantasyPineShore.pose`
- つなぎ口：`window.PINE.anchors` の south・north・west（いまは移動は発火しない）
- `<head>` の `noindex, nofollow`、`index.html` 内の three.js の許諾文

## 公開時に残る作業
fantasy-world の入口一覧・preview-index.json、ハブ data/works.json への登録、専用BGM（いまは合成の環境音だけ）。

制作の詳しい記録、部品の表、原画との比較は Drive にある。
