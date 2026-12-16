# 自動試遊（autoplay）

開発者モードで、行き先（?dest=）・試験用の入口・ストーリーボード（?board=）を1つずつ開いて START を押し、何秒か動かしたあとの **画面写真・エラー・フレーム数** を記録します。AI は推測ではなく、この記録を読んで直します。

## Mac での準備（最初の1回）
1. Node.js 18 以上を入れる（https://nodejs.org/ の LTS）
2. ターミナルで `roman/tools/autoplay/` に移動して：
   ```
   npm install playwright@1
   npx playwright install chromium
   ```

## 使い方（roman/tools/autoplay/ で）
- 全部の場面：`node autoplay.mjs`
- 一部だけ：`node autoplay.mjs --only canyon,board_test --sec 15`（名前に含む場面だけ、1場面15秒）
- 見た目の確かめ：`--shots 4`（1場面で写真4枚、時間を等分）、`--phone`（スマホ横向き。iPhone 13 相当）
- 場面の一覧だけ：`node autoplay.mjs --list`
- 画面を見ながら：`--show` を足す
- 結果：`out/<日時>/report.md`（表）・`report.json`・場面ごとの写真。AI にはこのフォルダーごと渡す。

## メモ
- 場面の一覧はコードから自動で作る（js/warp.js の行き先、開発者メニューの試験用の入口、storyboards/）。場面を足しても、この道具は直さなくてよい。
- 話（各話選択から入るもの）は、まだ順に開けない（START を押すと各話選択が出るだけ）。
- ゲームは変えない（開発者モードの保存名 `roman.devMode` を、試遊用のブラウザの中だけで立てる）。
