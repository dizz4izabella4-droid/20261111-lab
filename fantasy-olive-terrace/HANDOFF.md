# 石灰台地のオリーブ並木（fantasy-olive-terrace）

歩ける3D風景。`index.html` 1つで動く（約2.4MB、外部通信なし）。three.js r180（MIT）以外の第三者素材はなし。原画は連絡帳 C-015 の「コンセプト原画」（Drive の納品物）。

## 作り直し
- `src/` … land.js（段丘・谷・台地・道・木の位置・遠い山）／cliff.js（断崖）／olive.js（オリーブ・古木・糸杉・低木）／paving.js（石畳）／flora.js（草の株・花・ラベンダー・つた）／field.js（短い草）／stone.js（石垣・岩）／world.js（配置・遺跡・遠い城）／sky.js／mats.js（光・空気遠近・木もれ日・材質）／main.js（描画・操作）／sound.js（合成の環境音）
- `src/controls-v1.js` は `fantasy-controls/controls-v1.js` の写し（無改変）。画面左42%のスワイプだけ main.js が受け持つ。
- 「海風の松原と白い砂浜」（ブランチ fantasy-pine-shore、78bbcae）から kit・stone・flora・field・sky・mats・操作まわりを引き継ぎ、つたは「麦穂と風車の巡礼路」から。地形・断崖・オリーブ・石畳・遺跡は新しく作った。
- `python3 tools/bake_textures.py`（numpy・scipy・Pillow）→ olive・olive_n・lime・lime_n。ほかの素材は「麦穂と風車の巡礼路」と同じ。
- `npm i three@0.180.0 esbuild playwright-core` のあと `node tools/build.mjs` → `index.html`。別の場所の node_modules は `NM=` で指定。
- `node tests/controls.mjs`（操作・歩行）、`node tests/perf.mjs`（描画量）、`node tests/shots.mjs 出力先 std 1672 941 art ruin …`（画像）

## つなぎ口（次のステージ用）
座標は「x右・y上・-z前」、yaw=0 が -z、向きはステージの外へ出る向き。`window.OLIVE.anchors` に y（地面の高さ）つきで入っている。いまは移動は発火しない。
| 名前 | x, z | 高さの目安 | yaw | 道幅 | 境の地形 |
|---|---|---|---|---|---|
| south | -3, 44 | 0.4m | 2.90 | 2.0m | オリーブ畑、ほぼ平ら。石畳 |
| west | -63, -66 | -16.6m | 1.19 | 1.24m | 谷へ下る尾根の土の道。左右は下り斜面 |
| east | 134, -149 | 27.2m | -1.44 | 1.7m | 台地の上の乾いた草地、平ら。まばらな石畳 |
道は land.js の `MAIN`・`EAST`・`WEST`・`LOOP`（x, z, 高さ）、段のへりは `wallX`、谷へ落ちる線は `lipX`、崖の線は `RIM`。点を動かすと、起伏・石畳・草花・歩ける範囲・崖が追従する（主景まわりの岩・草・古木は原画の画素位置から `img()` で置いている）。

## 決めごと
- 原点＝主景の視点（目の高さ1.6m、縦画角42°、水平線は原画の y=400）。歩き出すと画角は50°へ広がる。
- 影は起動時と、歩いて約9m（軽量7m）動いたときだけ描き直す。オリーブの葉の影は分布図 A（木もれ日）で置く。
- 歩ける範囲は道の中心から12m。急な斜面と崖のへりでは道のほうへ押し戻す。
- 保存名：`fantasyOlive.quality`、`fantasyOlive.sound`、`fantasyOlive.pose`
- URL：`?q=lite|std` 画質固定、`?fps` 計測表示、`?view=art|grove|cliff|ruin|valley|terrace|slope|back|south|east|west`

## 再利用できる部品（C-021）
版はすべて v1（2026-12-23）。出典はこの作品のために書いたコードと、数式から焼いた画像。生成AIの画像と第三者素材は入っていない。画風は明るい絵画調で、写真調の作品には色の調整が要る。許諾はリポジトリの方針に従う（外部の権利者はいない）。
| 部品 | 場所 | 寸法 | 材質 | LOD | 衝突 | 使う条件 |
|---|---|---|---|---|---|---|
| オリーブの木（4型） | olive.js `species()`＋`Grove` | 大きさ1で高さ約3.4m、樹冠の半径約1.9m | `olive`（樹皮）、葉は頂点色 | 4段（標準 9・26・72m、軽量 6・17・48m）。型×段ごとに1回の描画 | 幹だけ、円（半径0.36×大きさ） | land.js の `TREES` に [x, z, 大きさ, 型, 向き]。木もれ日は分布図 A に焼く |
| ねじれた幹・枝・根 | olive.js `Wood.tube()` | 点列と太さの関数で指定 | `olive` | 分割数で指定 | なし | 畝の数 K、溝の深さ D、ねじれ tw。古木の幹は太さ約1m |
| 石灰岩の断崖 | cliff.js | へりの線に沿う。高さは地形から（ここでは約15〜22m） | `cliff`（7mで1枚） | 1段（標準0.62m・軽量1.1m刻み） | なし（地形の傾きで止める） | 台地の上と裾の高さ `hAt()` と、へりの点列 `RIM` |
| 石畳 | paving.js | 1枚0.4〜0.8m、厚み約4cm | `slab`（2mで1枚） | 34mより先は側面を省く | なし（段差は数cm） | 道の点列と幅。離れるほど間引く |
| 3連の拱門と崩れた柱 | world.js `ruin()` | 門の幅約17m、高さ約9m。柱の直径0.85m | `trim` | なし | 柱ごとに円 | ほぼ平らな場所。台座は地中1.2mまである |
| 段の石垣とつた | stone.js `wall()`、flora.js `ivy()` | 高さ0.5〜0.9m、厚み0.52m | `rock` | 標準と軽量で石の細かさが違う | 線分 | 片側が高い段のへりにも使える |
| 糸杉 | olive.js `cypress()` | 高さ1を拡大（6〜13m） | 頂点色 | 1段（380三角形、軽量180） | 円（手置き分だけ） | 5m以上離すと形がきれい |
| 丸い低木 | olive.js `shrub()` | 0.6〜3m | 頂点色 | 2段（約24m） | なし | 1.5mより大きいものは道から14m以上離す |
| 乾いた草の株・ラベンダー | flora.js `oat`・`lav` | 高さ0.4〜0.9m | 頂点色 | 草は2段、花は38m（軽量24m）で消える | なし | 平らか緩い斜面 |
| 石灰岩・オリーブ樹皮の素材 | assets/lime・olive | 2〜7mで1枚／1mで1枚 | 色と法線 | なし | なし | 石灰岩は三方向から貼る（mats.js `lime()`） |

## 公開時に残る作業
fantasy-world の入口一覧・preview-index.json、ハブ data/works.json への登録、専用BGM（いまは合成の環境音だけ）。
