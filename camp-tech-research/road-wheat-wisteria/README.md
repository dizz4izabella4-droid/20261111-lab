# 麦の巡礼路と藤の白石中庭を、本物どうしで1本つなぐ試作（road-wheat-wisteria）

`research/auto-road` 114bc21 の自動街道を、公開済みの2作に使った接続の試作です。結果と自己レビューは `report.html`。

- 原本 `fantasy-wheat-pilgrimage`・`fantasy-wisteria-court` は**読み取りだけ**。組み込むときの差し替えは `tools/patches.mjs` の表がすべてで、当てはまる箇所がちょうど1つでなければビルドが止まる。使った原本の印は `originals.json`。
- 研究一覧・台帳・main には未登録。

## 開き方
`index.html`（`packs/` と同じ場所に置く。ダブルクリックでも開く）。`?q=lite|std`、`?at=wheat|north|valley|rise|gate|street|court`、`?fps`。M キーで制作白地図。

## 口の実測（世界座標＝麦の座標。x右・y上・-z前、yaw=0 が -z）
| | 自分の座標 x, z | 高さ | 外へ出る向き | 幅 | 出どころ |
|---|---|---|---|---|---|
| 麦 北口 | 27.4, -146 | 5.3m | 0.19 | 2.3m | 原本 HANDOFF.md。高さは起伏の式から |
| 中庭 街角の口 | -6.95, -44.5 | 0（世界では -5.9m） | -0.12 | 3.6m | 原本に口の定義がなく、街路の線と家の並びから実測 |

中庭は約 -163.6 度回して置く。両作の太陽の方角が一致し、影の向きが途中で変わらない（高さは47.4度と49.2度）。HANDOFF.md の想定は「南口→街」だが、南口では太陽がほぼ反対になるため北口を使った。

## コード
| 場所 | 役目 |
|---|---|
| `plan.json` | 自動街道が作り、凍結した道。`tools/plan.mjs` で作り直す |
| `src/frame.js` | 2作の置き方、口、平場 |
| `src/design.js`・`src/dress.js` | 手で決めた道幅・畑・石畳の割合・道ばたの配置 |
| `src/ground.js` | 麦の大地の網の目を一部だけ抜き、同じ外周の細かい網の目で埋める |
| `src/builder.js`・`src/worker.js`・`src/stream.js` | 裏で形を作り、小分けに送り、遠くなったら放す |
| `src/main.js` | 5つの場面（空・麦・街道・中庭・中庭の遠景）を同じ奥行きへ順に描く。中庭は自分の座標のまま |
| `src/map.js` | 制作白地図 |

## 作り直しと試験
```
npm i three@0.180.0 esbuild playwright-core     # 任意の場所。NM にその node_modules
NM=… node tools/plan.mjs        # 道を引き直すときだけ
NM=… node tools/build.mjs       # index.html と packs/。SINGLE=<ファイル> で1枚版も作る
NM=… node tests/walk.mjs std 2  # 往復（DRAW=45 で描画を間引く）
NM=… node tests/input.mjs       # 操作と範囲
```
保存名は `campRoadWW.quality`・`campRoadWW.sound`・`campRoadWW.pose`。three.js は MIT（`THREE-LICENSE.txt`）。画像は2作の `assets/` をビルド時に取り込む。
