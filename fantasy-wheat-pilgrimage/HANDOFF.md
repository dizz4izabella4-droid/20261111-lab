# 麦穂と風車の巡礼路（fantasy-wheat-pilgrimage）

歩ける3D風景。`index.html` 1つで動く（約2.7MB、外部通信なし）。three.js r180（MIT）以外の第三者素材はなし。

## 作り直し
- `src/` … land.js（道・起伏・畑の分布・遠い丘）／field.js（麦と草）／stone.js（石垣・岩）／flora.js（木・つた・花）／mill.js（風車・柵・村・橋・川）／sky.js（空・雲・霧・光の筋）／mats.js（光・空気遠近・木もれ日・材質）／world.js（配置）／main.js（描画・操作）／sound.js（合成の環境音）
- `src/controls-v1.js` は `fantasy-controls/controls-v1.js` の写し（無改変）。画面左42%のスワイプだけ main.js が受け持つ。`src/kit.js` は「藤花の白石中庭」の kit.js から必要な部品を抜いて区画分けを足したもの。
- `python3 tools/bake_textures.py`（numpy・scipy・Pillow）→ `assets/`。乱数の種は固定。wood・wood_n・dapple は「藤花の白石中庭」と同じ素材。
- `npm i three@0.180.0 esbuild playwright-core` のあと `node tools/build.mjs` → `index.html`
- `node tests/controls.mjs`（操作・歩行）、`node tests/perf.mjs`（描画量）

## つなぎ口（次のステージ用）
座標は「x右・y上・-z前」、yaw=0 が -z、向きはステージの外へ出る向き。`window.WHEAT.anchors` に y（地面の高さ）つきで入っている。いまは移動は発火しない。
| 名前 | x, z | yaw | 道幅 | 続き先の想定 |
|---|---|---|---|---|
| south | -2.6, 38 | 3.26 | 2.3m | 街・街道 |
| north | 27.4, -146 | 0.19 | 2.3m | 丘の向こう（2基目の風車の脇） |
| west | -58, -46 | 0.47 | 1.4m | 川・石橋・村 |
道の線は land.js の `MAIN`／`WEST`（x, z, 高さ）。点を動かすと、起伏・草・麦のよけ方・歩ける範囲がすべて追従する。歩ける範囲は道の中心から15m（main.js の `ROAM`）。

## 決めごと
- 原点＝原画の視点（目の高さ1.6m、縦画角42°、下向き5.15°）。`img(px, py, 奥行き)` で原画の画素位置を世界座標にできる。歩き出すと画角は50°へゆっくり広がる。
- 麦と草は、同じ株の並びを区画ごとに使い回し、位置・高さ・風・消える距離を頂点シェーダーで決める。株ごとの座標は持たない。
- 影は起動時と、歩いて約9m（軽量7m）動いたときだけ描き直す。風車の羽根は影を落とさない。大木の葉の影は `land.js` の分布図 A（木もれ日）で置く。
- 空気遠近は全材質が mats.js の `haze()` を通る。遠景だけ別の霧にしない。
- 保存名：`fantasyWheat.quality`、`fantasyWheat.sound`、`fantasyWheat.pose`（画質切替のときの位置）
- URL：`?q=lite|std` 画質固定、`?fps` 計測表示、`?view=art|wheat|fork|hill|mill|north|south|river|back|tree`

## 公開時に残る作業
fantasy-world の入口一覧・preview-index.json、ハブ data/works.json への登録、専用BGM（いまは合成の環境音だけ）。
