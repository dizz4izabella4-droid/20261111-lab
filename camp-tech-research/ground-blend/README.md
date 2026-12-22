# 技術研究としての配信版 v1
この版はキャンプの世界・技術研究枠でのみ公開する候補で、既存の完成ステージ・本編への適用はありません。下段の「非公開」は制作当時の原本READMEを記録として保持したものです。
独立QA（Cloud Chromium/SwiftShader）: 標準と軽量の起動、同位置・同姿勢のGキーA/B比較とボタン切替、PC前進、スマホ実CDPタッチ4方向（右/左のyaw−/+0.22、上/下のpitch+/−0.22）、模擬パッド前進、技術研究一覧への帰還を確認。JSエラー/外部通信0。M4実機・物理スマホ/パッド・実ステージ性能・WebGPUは未検証。
画質は通常URL上で切替を確認。初期指定の ?q=light は優先されるため、通常切替時はこの指定を外して開いてください。
石畳・地面の境界・草密度等を比較する仮景であり、背景や遠景の完成度を評価するものではありません。
配信用変更は公開区分ラベル、研究一覧リンク、未測定表示、狭い画面のラベル幅、Three MIT同梱のみ。オリジナルZIPは別途保持しています。

---

# 地面の境界の研究 v1（camp-ground-blend）｜キャンプの世界・非公開の技術研究

森の土道 → 草地 → 石畳 の短い仮景（約60m）で、地面の境界が「線」「段差」「材質の急変」に見えない作り方を A/B で比べる研究です。
既存ステージ・公開サイト・GitHub の main には何も入れていません。外部の画像・音・モデルは使わず、模様はすべてプログラムで作っています（three.js r162 は MIT）。

## 遊び方
- `地面の境界の研究-v1.html` を Chrome / Safari で開く（オフライン可）
- 操作は他ステージと同じ（WASD＋マウス／スマホは左下パッド＋右側ドラッグ／標準ゲームパッド）
- **G キー**または右上2つ目のボタンで A（従来方式）と B（研究版）を同じ場所のまま切り替え
- 右上「画質」で標準（M4向け）と軽量（スマホ向け）。`?q=light` でも可
- `?spawn=meadow` / `cobble` で草地・広場から開始

## 何が A と B で違うか（地形・木・岩・光は共通）
| 項目 | A 従来方式 | B 研究版 |
| --- | --- | --- |
| 森→草地 | 直線で切り替え | ゆらぎ付きの重み（約13m幅）＋草は株ごとに途切れながら増える |
| 道の縁 | 一定幅の帯 | 幅が揺れる柔らかい縁＋縁に苔・短く黄ばんだ草 |
| 材質の混ぜ方 | 重みで線形に混ぜる（境目がぼやけた帯） | 高さ付きブレンド：葉・小石・石の形に沿って入れ替わる |
| 石畳 | 5cm 持ち上げた別の板、縁はまっすぐ | 地面の中で描く。縁では石が1個ずつ欠け、目地に土と苔。道の先から飛び石が混じる。外へこぼれた石を半分埋める |
| 接地陰影 | なし | 木の根元・岩の下・斜面の足元・石の目地を暗く（焼いた画像＋目地） |
| 斜面 | 真上からの投影（斜面で模様が伸びる） | 三面投影（軽量は1方向だけ選ぶ） |
| 距離 | 草はどこでも全部描く | 区画ごとに距離で本数を減らし、減った分は地面の色を草の色に寄せる。遠くは細かい凹凸を弱める |

## 再利用の仕方（最小部品は `src/ground.js` の1ファイル）
ステージ側が用意するのは「その場所の材質の重み」を返す関数2つだけです。

```js
import { GROUND_BUDGET, bakeGroundMasks, createGroundMaterial, createGrass, grassTuftGeometry, createGrassMaterial } from './ground.js';
const B = GROUND_BUDGET[quality === 'light' ? 'light' : 'm4'];
const masks = bakeGroundMasks({ x0, z0, x1, z1, texel: B.maskTexel,
  fn1: (x, z) => [forest, path, cobble, moss],        // 0..1：森の落ち葉・土の道・石畳・苔
  fn2: (x, z) => [ao, bank, 0, grassCover] });         // 0..1：接地陰影(1=明るい)・岩が出てよい斜面・予備・草の量
const g = createGroundMaterial({ masks, quality });    // MeshStandardMaterial（影・霧・トーンマップはそのまま）
地面メッシュ.material = g.material;                     // UVは不要。ワールド座標で模様を作る
const grass = createGrass(scene, 草のリスト, { geo: grassTuftGeometry(), mat: createGrassMaterial(), lod: { near: B.grassNear, far: B.grassFar, floor: B.grassFloor } });
// 毎フレーム： grass.update(camera)
```
- **同じ重み関数を、地面の色と草の配置の両方に使う**のが要点です。色だけ・草だけを別々に塗ると、境目で「草はあるのに地面が土色」の線が出ます。
- 草のリストは `{x, y, z, s(高さ), sw(横幅), ry, tx, tz(傾き), col}`。B では密度＝`(1-道)^1.6 × (1-森)^2.2 × 大きなゆらぎ`、縁ほど短く黄ばませています（`camp-ground-lab.js` の「草」）。
- 石畳の大きさは `gbVor(P * 2.1 …)` の 2.1（1/2.1≒0.48m の石）。広場ごとに変えてください。
- 既存ステージに入れるときは、そのステージの「道の中心線」「広場の範囲」「木と岩の位置」から fn1/fn2 を書くのが最短です。形や色の値は作品ごとに決め、この仮景の数値をそのまま写さないでください。
- WebGPU（TSL）には未移植です。onBeforeCompile を使っているため、WebGPURenderer ではそのまま動きません。

## 中身
- `src/ground.js`：再利用部品（重みの焼き付け・地面の材質・草の束と距離による間引き）
- `src/camp-ground-lab.js`：この仮景（地形・木・岩・A/B の重み・撮影位置）
- `src/kit.js` / `src/runtime.js`：キャンプの世界の共通部品と操作部（水辺研究 v2 から無改変で複製）
- `tools/build.mjs`：1ファイルHTML化／`tools/render.mjs`：実3Dスクショ（`V=A|B`、`Q=light`。描画回数・三角形数・草の本数も表示）／`tools/domtest.mjs`：HTML起動と前進の確認
- 作り直し：`npm i` → `node tools/build.mjs camp-ground-lab 地面の境界の研究 out.html`。スクショは `cd tools && V=B xvfb-run -a node render.mjs ../src/camp-ground-lab.js out 1`
