# 共有資産ストア比べ（shared-assets）

3つの仮区画（計約210m）で同じ木・石・材質を使う時の、部品の持ち方を3通り切り替えて比べる技術実証。完成ステージではなく、既存作品・stream-tiers とは未接続。stream-tiers と各ステージの HTML は変えていない。
結果・採否・未確認は `report.html`、測定と試験の生データは `tests/*.json`。

| ファイル | 役目 |
|---|---|
| `src/store.js` | 共有ストア本体。three.js にも fetch にも依存しない。**移植するならこれと source.js** |
| `src/source.js` | 端末の控え（Cache API `sharedAssets.blob`）→通信→SHA-256照合→取り直し。目録の読み込みと古い控えの掃除 |
| `src/parts.js` | 部品をGPUへ送る・捨てる（three.js 用）と材質 |
| `src/stage.js` | 区画の出入り、3方式の切り替え |
| `src/world.js` `src/app.js` | 仮景の配置、歩行・画面・計測 |
| `assets/manifest.json` / `manifest.schema.json` | 目録と、その JSON 仕様 |
| `tools/bake.mjs` → `tools/paint.py` → `tools/pack.mjs` | 形・絵・配信物の作り直し（three 0.180、numpy、Pillow、sharp が要る） |
| `tools/single.mjs` | ダブルクリックで開ける1枚版（esbuild が要る） |

URL：`?mode=pack|url|store`、`?cache=off`（端末の控えを使わない）、`?m=2`（新しい版の目録）、`?lite`、`?tune={"idleMs":0}`

## 使い方（移植する時）
```js
const source = createSource({ base: 'assets/' });
const store  = createStore({ source: (a, signal) => source.get(a, signal), kinds: makeKinds(renderer) });
store.acquire(asset, 'forest#1', { ready: (res) => …, failed: () => … }); // 持ち主の名前は「区画名#入った回数」
store.tick();            // 毎フレーム、描画の前に1回。GPUへの送信と、不要になった物の破棄
store.release('forest#1'); // 画面から外した「後」に呼ぶ
```

## 守ること
1. 返す順番は「画面から外す → 絵の参照を空に戻す → `release`」。
2. 共有した形・絵を書き換えない。色味や苔の量は区画ごとの材質で変える。形を変えたいなら別の中身（別ハッシュ）にする。
3. 部品のファイル名は中身のハッシュ。同じ名前で上書きしない。1つ前の版の部品は配信から消さない（`previous.keep`）。
4. 目録は `no-cache` で毎回確かめる。開いたままの画面は、次に入る区画から新しい版を使う。
5. stream-tiers と組む時、共有部品は「器の使い回し」に入れない。器は区画ごとに中身を書き換えるので、ほかの区画の木まで変わる。区画専用の地形や絵だけを器に入れる。

## 試験
`node tests/store.test.mjs`（ブラウザ不要）、`node tests/behave.mjs`、`node tests/controls.mjs`、`node tests/measure.mjs 3 on tests/measure-on.json`（playwright の場所は環境変数 `PW`）

## 素材
すべて自作。木・岩・石垣・花の形は「麦穂と風車の巡礼路」と「自動の道」研究の生成コード（`tools/gen/`）、絵は「麦穂と風車の巡礼路」の `assets/` と本研究の `tools/paint.py`。第三者の物は three.js r180（MIT、`vendor/three-LICENSE.txt`）だけ。`vendor/controls-v1.js` は共通操作 v1 の無改変の写し。
