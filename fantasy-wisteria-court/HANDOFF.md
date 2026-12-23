# 藤花の白石中庭（fantasy-wisteria-court）

歩ける3D風景。`index.html` 1つで動く（約2MB、外部通信なし）。three.js r180（MIT）以外の第三者素材はなし。

## 作り直し
- `src/` … kit.js（石積み・アーチ・屋根・窓）／flora.js（藤の房・葉・花・つる）／mats.js（光、木もれ日、接地影）／court.js（配置）／main.js（描画・操作）／sound.js（合成の環境音）
- `src/controls-v1.js` は `fantasy-controls/controls-v1.js` の写し（無改変）。画面左42%のスワイプだけ main.js が受け持つ。
- `python3 tools/bake_textures.py`（numpy・scipy・Pillow）→ `assets/`。乱数の種は固定。
- `npm i three@0.180.0 esbuild playwright-core` のあと `node tools/build.mjs` → `index.html`
- `node tests/controls.mjs`（操作）、`node tests/perf.mjs`（描画量）

## 決めごと
- 原点＝原画の視点（目の高さ1.55m、縦画角48.3°、中庭の軸から左へ28.2°）。「原画の位置」ボタンと `R` で戻る。構図を動かすときは同画角で比べる。
- 額縁アーチの壁は影を落とさない組（`k.ghost`）。落とすと原画の明るい足もとが消えるため。その分の木もれ日は `court.js` の `mask()` で置く。
- 影は起動時に1回だけ焼く。動く物を足すなら影の更新が要る。
- 標準は約10m先の植物を軽い形へ差し替える。軽量は全部が軽い形で、本数も約6割。
- 保存名：`fantasyWisteria.quality`、`fantasyWisteria.sound`
- URL：`?q=lite|std` 画質固定、`?fps` 計測表示、`?view=pergola` など
