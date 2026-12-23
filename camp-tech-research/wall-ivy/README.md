# 壁を這うツタ：写真と立体の使い分け v0.1（独立技術研究・2026-12-23）

連絡帳 C-002 の研究。公開中の作品・main・研究一覧は変更していない。

- 試作：`index.html`（1ファイルで動く。外部通信なし）
- 結果：`report.html`（比較画像・数値・弱点・教訓）
- 数値の原本：`results/`

## 結論
- 約12mまで：立体の葉と茎。葉の色だけ写真から切り抜く
- 約12〜14m：焼き込みを先に出し、葉を1枚ずつ縮めて消す
- 約14mから：同じツタを壁の材質に焼き込む（追加の描画命令・三角形 0）
- 写真1株を透過の板として重ねる方法は、平らな板も、壁に沿わせた板も不採用

## 中身
| ファイル | 役目 |
|---|---|
| `src/wall.js` | 壁の形。展開座標 (u, y, h) と実際の位置の対応、凹凸の高さ |
| `src/grow.js` | ツタを育てる。窓をよけ、混んだ所を避け、壁に刺さらない高さに葉を置く |
| `src/ivy.js` | 各方式の表現（立体・写真板・焼き込み・接地の陰） |
| `src/main.js` | 場面・操作・計測 |

ほかの景色へ持ち込むときは `ivy.js` と `grow.js` を使い、`wall.js` の `plan`・`toWorld`・`H`・`archDist` をその壁に合わせて書き直す。壁の材質には `main.js` の `wmat.onBeforeCompile` の焼き込み部分が必要。

## 作り直し
`tools/bake_wall.py` → `tools/bake_leaves.py` → `tools/build.mjs`。写真 S09-001（原寸PNGを `assets/photo_orig.png`、1024pxのWebPを `assets/photo1024.webp`）は同梱していない。素材台帳から取得する。
必要なもの：three@0.180.0、esbuild、playwright-core、Pythonの numpy / scipy / opencv / scikit-image / Pillow。
計測：`node tools/quality.mjs near|mid|far`、`node tools/load.mjs`、操作の確認：`node tools/ui.mjs`。

## 確認したこと
GPUなしのChrome（SwiftShader）だけ。7方式の切り替え、模擬タッチの4方向、キー移動、左右比較、一覧へ戻るリンク、エラーと外部通信0件。iPhone・Android・Mac・Safari・実物のコントローラーは未確認。

## 権利
- 写真 S09-001：素材台帳で「Work」生成。生成に使った道具の規約と、素材単体の再配布可否は未確認。HTMLへの埋め込みのみ
- 石壁・描いた葉・草・空：自作コード
- three.js r180：MIT（`THREE-LICENSE.txt`）
