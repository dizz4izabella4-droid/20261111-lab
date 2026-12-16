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

## 地平の帯（Gemini G44、2026-12-16）

`bands/{pc,sp}/band_<名前>.webp`。`js/stage/stage_bands.js` の表が読む。この作品のために Gemini に描かせた絵（発注 G44、ChatGPT Dots 経由で My Drive/orbital-relay/gemini_G44/ に納品）。第三者の素材は使っていない。

| ファイル | 使う場所 | 元の絵 |
|---|---|---|
| band_g44_d1 | 砂漠（IRON TIDE）の遠い砂丘と岩山の稜線 | G44_D1_desert_far.png ＋ _mask |
| band_g44_d2 | 砂漠の少し手前の岩棚と崩れた石の塔（PC のみ） | G44_D2_desert_mid.png ＋ _mask |
| band_g44_s1 | 雪原（WHITE VEIN）の遠い雪の山並み | G44_S1_snow_far.png ＋ _mask |
| band_g44_s2 | 雪原の少し手前の氷の崖と雪の尾根（PC のみ） | G44_S2_snow_mid.png ＋ _mask |
| band_g44_e1d | 砂漠の空の薄い層雲（昼の白い雲に塗り直し） | G44_E1_cloud_layer.png ＋ _mask |
| band_g44_e1s | 雪原の空の薄い層雲（青白い昼の雲に塗り直し） | G44_E1_cloud_layer.png ＋ _mask |
| band_g45_o1 | 洋上（AZURE SPAN）の地平の積雲の壁（Gemini G45） | G45_O1_cumulus_wall.png ＋ _mask |
| band_g45_o2 | 洋上の遠い島影（PC のみ、Gemini G45） | G45_O2_far_islands.png ＋ _mask |
| band_g45_o3 | 洋上の高い空の薄い雲（Gemini G45） | G45_O3_high_thin.png ＋ _mask |
| ocean/cloud_puffs.webp | 洋上の積雲のかたまり8つ（塔の形2・横長3・丸3、Gemini G45 の C） | G45_C_puffs.png（2048×1024 のグレー） |

- 作り方：`tools/bands/make_bands.py`。元の絵（4096×1024、地平線 y=717、左右の端は一致）とマスク（白黒2値）を確かめ、マスクの縁を 0.8 画素ぼかし、マスクの白の一番上の少し上〜地平線の少し下（30 画素）を切り出した。pc は元の幅、sp は半分。
- 雪原の2枚：雪と空の色が近いので、マスクを 2 画素細らせて縁の空の色を消した（erode 5）。S1 のマスクは上の縁に細いとげと四角い欠け・はみ出しがあったので、列ごとの縁を横 61 画素の中央値でならし、横 241 画素の中央値から 10 画素より外れた所を置きかえた（contour・outlier）。S2 は横 25 画素でならした（崖の角を残す）。
- E1 の雲：元は夕焼け色なので、明るさだけ残して昼の雲の2色に塗り直し（recolor：砂漠 c4c1bb→fffaf0、雪原 b4c5d3→fafcfd）、マスクの濃さに明るさを掛けて雲のすき間を薄くした（lumalpha 0.2〜1.0、blur 3、alpha_q 60）。
- G45 O1：マスクに四角い段があったので 61 画素太らせて外枠だけに使い、雲の形は白さで青空から抜いた（whitekey 0.34〜0.16、blur 3、alpha_q 70）。O2：縁を横 15 画素でならし、7 画素細らせて縁の明るい線を消した。
- G45 O3：マスクが薄い筋を拾い切れていないので 41 画素太らせて外枠にし、その高さの空との彩度の比で雲を抜いた（whitekey 0.9〜0.5 ＋ whiterel、blur 4、alpha_q 60）。
