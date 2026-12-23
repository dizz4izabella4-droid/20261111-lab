# 広い浅瀬の河畔市場と船着き場（fantasy-river-market）

歩ける3D風景。`index.html` 1つで動く（約2.5MB、外部通信なし）。three.js r180（MIT）以外の第三者素材はなし。原画は連絡帳 C-016 の「コンセプト原画」（Drive の納品物）。

## 作り直し
- `src/` … land.js（川岸の線・地形・桟橋と渡り石の床・道・地面の塗り分け）／town.js（倉・塔・丸瓦と青い石板の屋根）／market.js（岸壁・杭と綱・桟橋・荷揚げの腕木・舟・屋台・荷）／far.js（城と町・9連の橋・風車・山）／flora.js（柳・大木・紫陽花・薔薇・つる・葦）／world.js（配置）／water.js（川と映り込み）／field.js（短い草）／stone.js（岩）／sky.js／mats.js（光・空気遠近・木もれ日・材質）／main.js（描画・操作）／sound.js（合成の環境音）
- `src/controls-v1.js` は `fantasy-controls/controls-v1.js` の写し（無改変）。画面左42%のスワイプだけ main.js が受け持つ。
- 「葡萄畑の段丘」（ブランチ fantasy-vineyard-terrace）から kit・stone・flora・field・sky・mats・操作まわり、「白樺の湖畔」（fantasy-birch-lake）から water・sound を引き継いだ。地形・建物・市場・船着き場・遠景・柳は新しく作った。
- `python3 tools/bake_textures.py`（numpy・scipy・Pillow）→ ashlar・pave・slate（各 _n つき）。ほかの素材は「麦穂と風車の巡礼路」と同じ。
- `npm i three@0.180.0 esbuild playwright-core` のあと `node tools/build.mjs` → `index.html`。別の場所の node_modules は `NM=` で指定。
- `node tests/controls.mjs`（操作・歩行）、`node tests/perf.mjs [std|lite] [場所,場所]`（描画量）、`node tests/shots.mjs 出力先 std 1672 941 art stalls …`（画像）

## つなぎ口（次のステージ用）
座標は「x右・y上・-z前」、yaw=0 が -z、向きはステージの外へ出る向き。`window.RIVER.anchors` に入っている。いまは移動は発火しない。
| 名前 | x, z | 高さ y | yaw | 道幅 | 境の地形 |
|---|---|---|---|---|---|
| south | 5.4, 46 | 0 | 3.12 | 3.4m | 岸沿いの石畳、平ら。右手（西）に並木、左手（東）に川 |
| west | -47, -50 | 2.76 | 1.53 | 2.5m | 倉の裏から上がる石畳、両側は草地 |
| east | 60, 12.6 | 0.23 | -1.68 | 1.7m | 対岸の牧草地の土の道、ほぼ平ら |

川はステージの南北へ続く。水面は y=-1.0。南北の隣とつなぐときは、川岸の線 `xW(z)`・`xE(z)` と水面の高さを合わせる。
道は land.js の `MAIN`・`EAST`・`WEST`、桟橋は `DOCKS`、渡り石は `FORD`。点を動かすと、起伏・石畳と草の境・草花・歩ける範囲・水深が追従する。建物、荷、手置きの花は追従しない。

## 決めごと
- 原点＝主景の視点（目の高さ1.7m、縦画角44.5°、原画の地平線に合わせて約2.3°見下ろし）。歩き出すと画角が広がる。`img(px, py, 奥行き)` で原画の画素位置を座標へ直して置いた。
- 荷揚げの坂は石畳のまま z=-45 から -60 で水際へ下りる。その先の平たい渡り石で対岸へ歩いて渡れる。
- 足首より深い水には入れない。桟橋の先端から川へは落ちない。歩ける範囲は道の中心から15m。
- 映り込みは毎コマ描き直す。草と小花は省き、柳と木は粗い形で描く。
- 影は起動時と、歩いて約9m（軽量7m）動いたときだけ描き直す。
- 保存名：`fantasyRiverMarket.` で始まる（quality・sound・pose）
- URL：`?q=lite|std` 画質固定、`?fps` 計測表示、`?view=art|stalls|dock|crane|ware|back|ramp|ford|far|willow|south|plaza|west|lane|east|tree`

## 再利用できる部品（C-021）
版はすべて v1（2026-12-23）。出典はこの作品と上記の自作コード、数式から焼いた画像。生成AIの画像と第三者素材は、作品の中に入っていない。画風は明るい絵画調。許諾はリポジトリの方針に従う（外部の権利者はいない）。
| 部品 | 場所 | 寸法 | 材質 | LOD | 衝突 | 使う条件 |
|---|---|---|---|---|---|---|
| 白い石の倉・小屋 | town.js `house()` | 幅・奥行き・壁高・屋根高を指定。戸口・窓・拱門は `holes` | `ashlar`・`trim`・`wood` | なし（瓦の数だけ標準・軽量で変わる） | 壁の線 | 平らな地面 |
| 鐘のある塔 | town.js | 主景の倉の奥に1基 | 同上 | なし | 倉と共通 | 倉の屋根に合わせた形なので、単独なら足元を足す |
| 丸瓦／青い石板の屋根 | town.js `Tiles`／`slab('slate')` | 瓦1枚0.235×0.40m／石板は2.4mで1枚 | `tile`／`slate` | 軽量は瓦が0.32×0.56m | なし | 斜面を2辺で渡す |
| 岸壁と縁石 | market.js | 水面から約1m | `ashlar`・`trim` | なし | 水深で止める | 岸の線 `xW(z)` に沿う |
| 石の杭と綱、係船柱 | market.js | 杭は高さ0.74〜1.0m | `trim`・`plain` | なし | 円 | 綱は2点を渡して垂れを指定 |
| 桟橋 | land.js `DOCKS`＋market.js | 長さ5〜6m、幅2〜3m、床 y=-0.12 | `wood` | なし | 床の範囲だけ歩ける | 岸が y=0、水面が y=-1 |
| 荷揚げの腕木と吊り荷 | market.js | 高さ約5.2m、腕の先まで約3m | `wood`・`plain` | なし | 柱だけ | 岸壁から1m以内 |
| 帆かけ舟・小舟 | market.js `hull()` | 長さ6.4m・3.6m | `wood`・`cloth` | なし | なし（水の上） | 深さ0.6m以上 |
| 布の屋台と品物 | market.js | 間口2.5〜3m | `cloth`・`wood` | なし | 台の線 | 平らな地面 |
| 木箱・樽・布の荷 | market.js `crate`・`barrel`・`bale` | 0.5〜0.8m、大きさを指定 | `wood`・`cloth` | なし | 呼ぶ側で足す | なし |
| しだれ柳 | flora.js `willow()` | 高さ10〜16m、半径5〜8m | `bark`・`willow` | 2段（40m、軽量26m） | 幹だけ、円 | 高さ `hAt()` |
| 紫陽花・白い薔薇・壁のつる・葦 | flora.js `hydrangea()`・`rose`・`reed`、world.js `climb()` | 花の玉は直径約0.2m、つるは高さ4〜4.6m | 頂点色 | なし | なし | つるは壁の面を渡す |
| 平たい渡り石 | land.js `FORD`＋market.js | 川幅約23m、床は水面＋9cm | `rock` | なし | 石の帯だけ歩ける | 浅瀬（水深約15cm） |
| 9連の石橋・丘の城・風車 | far.js | 遠景の大きさ | 頂点色 | 遠景専用 | なし | 近くで見る作りではない |
| 石畳・切り石・石板の素材 | assets/ | 3.2m・4m・2.4mで1枚 | 色と法線 | なし | なし | 継ぎ目なく繰り返せる |

## 公開時に残る作業
fantasy-world の入口一覧・preview-index.json、ハブ data/works.json への登録、専用BGM（いまは合成の環境音だけ）。
