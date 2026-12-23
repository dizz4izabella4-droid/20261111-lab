# 白樺の湖畔と古い石橋（fantasy-birch-lake）— 制作途中・保留

2026-12-23：連絡帳 C-019 により、原画が届くまで保留。**まだ動かない（index.html なし、ビルド・画面確認とも未実施）。**

- 済み：`tools/bake_textures.py` と `assets/`（白樺の樹皮・小石は新規、ほかは「麦穂と風車の巡礼路」と同じ）、`src/land.js`（湖の輪郭・岸・道・橋の路面・白樺の配置・遠い山の下書き）、`src/mats.js`・`src/kit.js`・`src/field.js` の作り替え。いずれも動作未確認。
- 未着手（中身は麦穂の写しのまま）：`src/flora.js`・`stone.js`・`sky.js`・`sound.js`・`main.js`・`page.html`、`tests/`、`tools/build.mjs`。白樺の木・石橋・水面の映り込みのコードはまだない。
- 構図の仮案：高い岸から入り江ごしに低い3連の石橋を斜めに見る。奥に湖と山、左右に白樺。道は南口→石橋→北西口、橋の手前から東口。原画に合わせて変えてよい。座標は `land.js` の `SHORE`・`SOUTH`・`WEST`・`EAST`・`BR`。
- 再開するとき：原画と構図を照合してから、`land.js` の座標を直して続ける。
