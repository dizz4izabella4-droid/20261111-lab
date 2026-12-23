# 画質を下げてなめらかさを保つ自動調整（独立技術研究・2026-12-23）

端末の速さに合わせて、解像度・草と麦の本数・細かい株の範囲・遠い木の細かさ・影のぼかしを自動で下げ、余裕ができたら戻す部品と、その比較場。**画質は落ちる**（66秒の模型で遅れ33.3%→1.1%、見た目の損0→2.99）。結論・数値・採否は `report.html`。公開作品・main・研究一覧は変更していない。

- `index.html` … 開くだけで動く比較場（約3MB、通信なし）。`page.html` と `*.js` から `tools/build.mjs` で作る
- `adaptive.js` … 調整役。**three.js に依存しない**。再利用するのは主にこれ
- `knobs.js` … 落とせる項目と「見た目の損」。**作品ごとに測り直す**。影のぼかしの損と手間は仮の値（根拠は `report.html` の「影のぼかしの係数」）
- `upscale.js` … 小さく描いて伸ばす（three r180）。描画先を1枚だけ持ち、左下の一部を使うのでメモリの取り直しがない
- `scene/` … 未公開「麦穂と風車の巡礼路」の複製。`field.js`・`flora.js`・`mats.js` に間引きを足した

## 使い方

```js
import { AdaptiveQuality } from './adaptive.js';
const aq = new AdaptiveQuality({ knobs: KNOBS, load, refreshMs });
aq.calibrate(samples);                       // 起動時に1回。[{pix, tri, ms}] を3通り以上
function loop(now) {
  requestAnimationFrame(loop);
  if (aq.pace === 2 && now - last < 25) return;   // 30fpsにそろえている間
  const dt = now - last; last = now;
  const v = aq.frame(now, dt, { moving });        // moving＝歩いているか見回しているか
  draw(v);                                        // v.res, v.veg, … をそのまま使う
}
```

作品側が用意するもの：

1. `load(v, 'here'|'ahead')` … その値で描いた時の画素と三角形の量。起点の景色の満額を1とする。描かずに数えられること（この試作は1回約1ms、0.25秒ごと）
2. `KNOBS` … 項目ごとの段 `v`（高→低）と損の累計 `err`。同じ画角で満額と比べた色差を測って入れる。解像度には `snap: true` を付ける
3. 連続して変えられる間引き。株を均等に散る順に並べ、消える株は1株ずつ縮め、残りを太らせる
4. 起動時の計測。読み込み画面の裏で4通り描き、`readPixels` で完了を待つ

`aq.state` は、いま使っている値から作る表示用の文。**1コマが1秒を超え続ける端末では判断が行われず、`calibrate` の設定のままになる**。文にもそう出る。

GPUの時間を読める環境では `aq.frame(now, dt, { moving, gpuMs })` に渡すと、余力を早く正確に使える。無くても動く。

## 試験

`NM` に three@0.180.0・esbuild・playwright-core のある node_modules、`CHROME` にブラウザの場所を入れる。

| 命令 | 内容 | 目安 |
|---|---|---|
| `node tests/sim.mjs 出力.json` | 端末9種の模型で8方式を比べる。`late`＝その時の目標基準、`late60`・`late30`＝基準を固定した遅れ、`held`＝30fpsを目標にした時間% | 3秒 |
| `node tests/closed.mjs 0 66 出力.json` | 66秒の模型。毎秒1枚を実際に描き、その時間から全コマを計算（60fps基準） | 5分 |
| `node tests/soft.mjs 出力.json` | 影のぼかしの損と時間の測り直し | 12分 |
| `node tests/soft-sensitivity.mjs 出力.json` | 影のぼかしの係数が違った時の影響と、66秒の模型の再生 | 5秒 |
| `node tests/state.mjs` | 状態の表示が実際の値と合うか（描画なし） | 1秒 |
| `node tests/record.mjs 出力.json` | 1秒超のコマでの表示と、60秒の記録の固定・中止・結果 | 4分 |
| `node tests/shots.mjs 記録.json フォルダ 0 2` | 同画角の比較画と、切り替わる瞬間の前後 | 1分 |
| `node tests/ui.mjs フォルダ pc` / `phone` | 操作・方式切替・エラー | 1分 |

比較場の「60秒歩いて記録」は、その端末が実際に描いた全コマの記録で、66秒の模型とは別物。

記録は `tests/*.json`。時間を測る試験は、他の重い処理と同時に走らせない。

three.js r180 は MIT（`THREE-LICENSE.txt`）。素材と景色は自プロジェクト製。
