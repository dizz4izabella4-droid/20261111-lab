# roman/textures/stage

- canyon/ and landship/ (D2 images a05-a07, a13-a17): generated for this game by the image-generation order D2 (DOTS RUN 2 and 3, 2026-12-14). No third-party material.
- WebP conversion (pc = source size, sp = phone size): Claude テッサ order S5, checked by Claude against an independent reference conversion (same files, mean difference 0.5/255 or less).

## 写真の質感（T1、CC0）

`<名前>_col.webp`（色）・`<名前>_nrm.webp`（凹凸、OpenGL 向き）・`<名前>_orm.webp`（R＝陰、G＝粗さ、B＝金属）。`stage_tex.js` の `loadSet` が読む。すべて ambientCG の CC0（パブリックドメイン相当、表示義務なし）。デスクトップ版ノラが 2K の JPG を取得し、Google ドライブ（My Drive/orbital-relay/stage_art/T1_cc0/）経由で受け取った（N1・N1b、2026-12-14）。

| ファイル | 使う場所 | サイト | 素材 | ライセンス |
|---|---|---|---|---|
| canyon/snow_* | 氷の峡谷の雪 | ambientCG | Snow 008 A（Snow008A）https://ambientcg.com/view?id=Snow008A | CC0 |
| canyon/ice_* | 氷の峡谷の氷 | ambientCG | Ice 002（Ice002）https://ambientcg.com/view?id=Ice002 | CC0 |
| canyon/rock_* | 氷の峡谷の岩 | ambientCG | Rock 030（Rock030）https://ambientcg.com/view?id=Rock030 | CC0 |
| landship/sand_* | 砂漠の砂丘 | ambientCG | Ground 093 C（Ground093C）https://ambientcg.com/view?id=Ground093C | CC0 |
| landship/sand_packed_* | 砂漠の固い地面 | ambientCG | Ground 102（Ground102）https://ambientcg.com/view?id=Ground102 | CC0 |
| landship/desert_rock_* | 砂漠の岩 | ambientCG | Rock 029（Rock029）https://ambientcg.com/view?id=Rock029 | CC0 |
| landship/steel_* | 陸上艦・母艦の塗装鋼板 | ambientCG | Painted Metal 014（PaintedMetal014）https://ambientcg.com/view?id=PaintedMetal014 | CC0 |
| landship/rust_* | 陸上艦・母艦のさび | ambientCG | Rust 009（Rust009）https://ambientcg.com/view?id=Rust009 | CC0 |

### 手を加えたところ
- 色：色の画像の明るさと色味の平均を、各ステージの D1 の色（`stage_tex.js` の色、峡谷は `canyon_materials.js` と同じ）に合わせた。Lab 色空間で合わせ、ばらつきは元のまま（倍率 1、0.35〜2.0 の範囲内）。ice は元が灰緑で目標の青との差が大きく、約 9% の画素が色域の端で丸められている。合わせる前の元画像はドライブの T1_cc0 に残してある。
- 大きさ：2048 画素の元から、`pc/` は 1024 画素、`sp/` は 512 画素に縮小（凹凸は縮小後に向きを正規化）。webp 品質は色 85、凹凸 92、まとめ 90。
- まとめ画像：陰の画像がない ice は R を白、金属の画像がないものは B を黒にした。
- つなぎ目の確認は、ユーザーの指示で後回し（未実施）。
