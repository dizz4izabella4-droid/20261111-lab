# 陸続きの読み込み比べ（stream-tiers）

約380mの仮の山道を12区画に分け、近・中・遠の素材の読み込み方を5通り切り替えて比べる技術実証。完成ステージではなく、既存作品とは未接続。
結果・採用条件・限界・測定条件・自己レビューは `report.html`、測定の生データは `tests/*.json`。

| ファイル | 役目 |
|---|---|
| `stream.js` | 区画の読み込み係。5方式の違いと調整値（`TUNE`）はここだけ |
| `worker.js` | 解凍・組み立て・絵の復号と縮小 |
| `world.js` | 仮景の地形と配列づくり（焼き込みと共用） |
| `app.js` / `index.html` | 歩行、描画、計測、画面 |
| `tools/bake.mjs` → `tools/paint.py` | 形と絵の作り直し（numpy・Pillow が要る） |
| `tools/single.mjs` | ダブルクリックで開ける1枚版を作る（esbuild が要る） |
| `tests/behave.mjs` `seam.mjs` `measure.mjs` `limits.mjs` `analyze.mjs` | 動作・境界・A/B・限界・集計（playwright が要る。場所は環境変数 `PW`） |

URL の `?mode=all|onsite|ahead|staged|full` で方式、`?net=mid|slow` で回線、`?lite` で軽量。ブラウザへの保存はしない。
`vendor/` は `travel/player/vendor/` の複製（three.js r180：MIT、共通操作 v1）。仮景の形と絵は自作のプログラム生成。
