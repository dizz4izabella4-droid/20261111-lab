# 白樺の湖畔と古い石橋（fantasy-birch-lake）

歩ける3D風景。`index.html` 1つで動く（約2.6MB、外部通信なし）。three.js r180（MIT）以外の第三者素材はなし。原画なしで作った初版（連絡帳 C-003・C-020）。原画が届いたら構図を照合する。

## 作り直し
- `src/` … land.js（湖の輪郭・岸と湖底・道・橋の路面・木の位置・遠い山）／water.js（映り込みと湖底の透け）／trees.js（白樺・トウヒ・遠い混交林）／bridge.js（石橋）／flora.js（花・下草・葦・黄あやめ・睡蓮）／field.js（草）／stone.js（岩）／sky.js（空と雲）／mats.js（光・空気遠近・木もれ日・材質）／world.js（配置）／main.js（描画・操作）／sound.js（合成の環境音）
- `src/controls-v1.js` は `fantasy-controls/controls-v1.js` の写し（無改変）。画面左42%のスワイプだけ main.js が受け持つ。
- 「麦穂と風車の巡礼路」から kit・stone・flora・field・sky・mats・操作まわりを引き継ぎ、白樺・石橋・水・地形は新しく作った。
- `python3 tools/bake_textures.py`（numpy・scipy・Pillow）→ birch・birch_n・pebble・pebble_n。ほかの素材は「麦穂と風車の巡礼路」と同じ。
- `npm i three@0.180.0 esbuild playwright-core` のあと `node tools/build.mjs` → `index.html`。別の場所の node_modules は `NM=` で指定。
- `node tests/controls.mjs`（操作・歩行）、`node tests/perf.mjs`（描画量）、`node tests/bridge.mjs`（石橋の欄干のすり抜け）

## つなぎ口（次のステージ用）
座標は「x右・y上・-z前」、yaw=0 が -z、向きはステージの外へ出る向き。`window.BIRCH.anchors` に y（地面の高さ）つきで入っている。いまは移動は発火しない。
| 名前 | x, z | yaw | 道幅 | 境の地形 |
|---|---|---|---|---|
| south | -1, 47 | 3.19 | 1.96m | 白樺林の草地、ほぼ平ら |
| west | -71, -109 | 0.86 | 1.84m | 湖の北西、白樺と混交林の草地 |
| east | 78, -49.5 | -1.03 | 1.6m | 湖の東岸、湖を左に見る草の岸 |
道は land.js の `SOUTH`・`WEST`・`EAST`（x, z, 高さ）、橋は `BR`、湖の岸は `SHORE`、流れ出る川は `RIV`。点を動かすと、起伏・草・木・岩・歩ける範囲が追従する（橋の近くの手置きの岩と木は world.js と land.js の `plant()`）。

## 決めごと
- 原点＝主景の視点（目の高さ1.6m、縦画角42°）。歩き出すと画角は50°へ広がる。水面は y=-2.3。
- 映り込みは、水面で折り返したカメラで、景色を小さめの絵にもう一度描く。草・花・睡蓮・踏み石は層1に置き、映り込みには描かない。湖から16m以上離れたら3コマに1回だけ描く。描画先を `isXRRenderTarget` にしているのは、画面と同じ色の扱い（トーンマップと sRGB）で描くため。この設定ではマルチサンプルを使えない（使うと映り込みが黒くなる）。
- 白樺の葉は「しだれた小枝＋葉」を1単位にし、距離で3段に切り替える。映り込みは一段粗い形で描く。
- 影は起動時と、歩いて約9m（軽量7m）動いたときだけ描き直す。葉の影は分布図 A（木もれ日）で置く。
- 歩ける範囲は道の中心から15m。水は深さ約22cmまで。橋の上は `groundAt()` が路面の高さを返す。
- 当たり判定 `solids` は線分（始点・終点・半径）。遠い物を飛ばす判定は線分の両端のxで見る。始点だけで見ると、12mより長い線分の先で当たらなくなる（v1の石橋の西側約9mで起きた）。
- 保存名：`fantasyBirchLake.quality`、`fantasyBirchLake.sound`、`fantasyBirchLake.pose`
- URL：`?q=lite|std` 画質固定、`?fps` 計測表示、`?view=art|shore|bridge|grove|lake|back|south|west|east`

## 公開時に残る作業
fantasy-world の入口一覧・preview-index.json、ハブ data/works.json への登録、専用BGM（いまは合成の環境音だけ）。
