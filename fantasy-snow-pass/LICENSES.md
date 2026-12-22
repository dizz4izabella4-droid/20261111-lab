# ライセンス台帳（雪森の峠道 v1）

## 作品に入っているもの
| 部品 | 版 | 作者 | ライセンス | 改変 | 使い道 |
|---|---|---|---|---|---|
| three.js | 0.185.1 | three.js authors | MIT（商用・再配布可、著作権表示が必要） | なし | 描画の土台。`licenses/three-LICENSE.txt` |

## 制作時だけ使い、作品には入っていないもの
| 道具 | 版 | ライセンス | 使い道 |
|---|---|---|---|
| esbuild | package.json 参照 | MIT | 1ファイルへのまとめ |
| meshoptimizer | 1.3.0 | MIT | 枝の雪の簡略化（結果の座標だけを使用） |
| NumPy / OpenCV / cairocffi | 各環境の版 | BSD / Apache-2.0 / BSD | 自作素材の計算と書き出し |

## 自作素材（外部の写真・モデル・音源は使っていません）
| ファイル | 作り方 |
|---|---|
| assets/mtn_h.png, mtn_a.webp | bake/mountain.c（稜線の骨格＋侵食計算） |
| assets/needle.webp | bake/textures.py（針葉を1本ずつ描画） |
| assets/bark.webp, noise.png, foot.webp | bake/textures.py（計算で生成） |
| assets/boughs.json | src/bough-template.js → bake/boughs.mjs |
| 風と足音 | src/sound.js（その場で合成） |

## 無料素材の採否
不採用。商用再配布の条件と「明確に良くなるか」を、同じ画角の比較で確かめるところまで行っていないため、自作だけで完結させました。

## 原画
docs/genga.png は依頼時に添付された採用原画です。比較用に同梱しただけで、作品の中では使っていません。

独立QA用にスマホ視点の符号（右/左/上/下のスワイプと視線が同方向）を修正。PCマウス/ゲームパッドの挙動と景色は変更なし。公開版は専用BGM Highland Solitude（プロジェクト用Gemini生成音源）を追加。
