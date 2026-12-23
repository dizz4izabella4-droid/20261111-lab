# 海風の松原と白い砂浜（fantasy-pine-shore）

歩ける3D風景。`index.html` 1つで動く（約2.5MB、外部通信なし）。three.js r180（MIT）以外の第三者素材はなし。原画は連絡帳 C-013 の「コンセプト原画」（Drive の納品物）。

## 作り直し
- `src/` … land.js（浜の輪郭・砂丘・海底・道・松の位置・岬・遠い丘）／water.js（海）／trees.js（松）／flora.js（浜の草・花・下草・落ち松葉）／field.js（短い草）／stone.js（岩）／world.js（配置・岬の城）／sky.js／mats.js（光・空気遠近・木もれ日・材質）／main.js（描画・操作）／sound.js（合成の環境音）
- `src/controls-v1.js` は `fantasy-controls/controls-v1.js` の写し（無改変）。画面左42%のスワイプだけ main.js が受け持つ。
- 「白樺の湖畔と古い石橋」（ブランチ fantasy-birch-lake、b3f5475）から kit・stone・flora・field・sky・mats・操作まわりを引き継ぎ、海・松・浜の草・砂・地形・城は新しく作った。
- `python3 tools/bake_textures.py`（numpy・scipy・Pillow）→ pine・pine_n・sand・sand_n。ほかの素材は「麦穂と風車の巡礼路」と同じ。
- `npm i three@0.180.0 esbuild playwright-core` のあと `node tools/build.mjs` → `index.html`。別の場所の node_modules は `NM=` で指定。
- `node tests/controls.mjs`（操作・歩行）、`node tests/perf.mjs`（描画量）、`node tests/shots.mjs 出力先 std 1672 941 art shore …`（画像）

## つなぎ口（次のステージ用）
座標は「x右・y上・-z前」、yaw=0 が -z、向きはステージの外へ出る向き。`window.PINE.anchors` に y（地面の高さ）つきで入っている。いまは移動は発火しない。
| 名前 | x, z | yaw | 道幅 | 境の地形 |
|---|---|---|---|---|
| south | -20, 52 | 2.61 | 1.9m | 松林の草地、ほぼ平ら |
| north | -20, -196 | 0.22 | 1.56m | 浜の奥の草地、右に海 |
| west | -64, -36 | 1.32 | 1.56m | 松林のへり、内陸の草地 |
道は land.js の `SOUTH`・`BEACH`・`NORTH`・`WEST`・`LOOP`（x, z, 高さ）、海岸線は `SHORE`。点を動かすと、起伏・砂と草の境・松・草花・歩ける範囲・波が追従する（主景まわりの手置きの岩・草・枝は world.js と trees.js の `limbs()`）。

## 決めごと
- 原点＝主景の視点（目の高さ1.6m、縦画角42°、原画の水平線に合わせて2.5°見下ろし）。歩き出すと画角は50°へ広がる。海面は y=-3.2。
- 海は映り込みの描き直しをしない。波は「岸までの距離」の地図（uH の G、遠くは uF）から作るので、海岸線を変えても波が岸に平行に寄せる。
- 影は起動時と、歩いて約9m（軽量7m）動いたときだけ描き直す。葉の影は分布図 A（木もれ日）で置く。
- 歩ける範囲は道の中心から15m。海は深さ約34cmまで。
- 保存名：`fantasyPineShore.quality`、`fantasyPineShore.sound`、`fantasyPineShore.pose`
- URL：`?q=lite|std` 画質固定、`?fps` 計測表示、`?view=art|wood|shore|dune|cape|bay|back|south|north|west`

## 再利用できる部品（C-021）
版はすべて v1（2026-12-23）。出典はこの作品のために書いたコードと、数式から焼いた画像。生成AIの画像と第三者素材は入っていない。画風は明るい絵画調で、写真調の作品には色の調整が要る。許諾はリポジトリの方針に従う（外部の権利者はいない）。
| 部品 | 場所 | 寸法 | 材質 | LOD | 衝突 | 使う条件 |
|---|---|---|---|---|---|---|
| 海辺の松 | trees.js `Grove.pine()`＋`pad()` | 高さ8〜13m、樹冠の半径2.5〜3.4m、幹の半径0.17〜0.36m。傾きを指定できる | `pine`（樹皮1mで1枚）、葉は頂点色 | 葉の塊が距離で3段（約8m・19m、軽量は2.5m・15m） | 幹だけ、円 | 根元の高さ `hAt()`。木もれ日は land.js の分布図 A に焼く |
| 縁取りの横枝 | trees.js `limbs()` | 点列で指定、長さ2〜5m | 同上 | 同上 | なし | 点列の先頭を幹の芯に置く |
| 遠い松・丸い木 | trees.js `farPine()`・`ball()` | 高さ1を拡大 | 頂点色 | 1段（136・32三角形） | なし | 30m以上離して使う |
| 寄せる波と砂浜 | water.js＋land.js の濡れ色 | 波の間隔約15m、周期7.5秒、高さ最大約0.5m | 自前のシェーダー | 岸の近くだけ細かい網（0.9m、軽量1.5m） | 深さ34cmで止める | 地面の高さと「岸までの距離」の地図。遠浅（1mにつき約6cm）が前提 |
| 浜の草の株 | flora.js `mar`・`marE`（穂つき） | 高さ0.5〜1.1m、株の幅約0.8m | 頂点色 | 2段（20m、軽量12m） | なし | 平らか緩い砂地 |
| 白い五弁花・広い葉の下草 | flora.js `anem`・`herb` | 高さ0.2〜0.45m | 頂点色 | 38m（軽量24m）で消える | なし | 木陰か草地 |
| 落ち松葉 | flora.js `litter` | 直径1m | 頂点色 | 同上 | なし | 地面から4mm浮かせる |
| 大岩 | stone.js `rough()` | 幅1.6〜6m | `rock` | 1段（標準22分割・軽量12分割） | 円、幅の0.42倍 | 高さの22%を埋める |
| 白い砂 | assets/sand・sand_n | 4mで1枚 | 色と法線 | なし | なし | 2方向に重ねて繰り返しを消す（land.js） |
| 岬の城・拱門の館 | world.js `castle()` | 城は幅約105m、拱門は幅約65m | 白の頂点色 | 遠景専用 | なし | 500m以上離して使う。近くで見る作りではない |

## 公開時に残る作業
fantasy-world の入口一覧・preview-index.json、ハブ data/works.json への登録、専用BGM（いまは合成の環境音だけ）。
