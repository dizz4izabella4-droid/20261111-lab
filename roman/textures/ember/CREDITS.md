# EMBER LINE 夕景の素材のクレジット

`textures/ember/` の画像は、EMBER LINE の夕景の飾り（`js/ember/sky_dressing.js`）とドローンの緑の光（`js/ember/repair_drones.js`）が使う。
すべて CC0（パブリックドメイン相当、表示義務なし）。ChatGPT Dots が公式の配布物を Google ドライブ（My Drive/orbital-relay/dots_ember_sky、台帳 LEDGER.csv つき）へ置き、そこから受け取った（2026-12-16）。

| ファイル | 使う場所 | 出どころ | 素材 | ライセンス |
|---|---|---|---|---|
| glow_pack.webp | 低い太陽のまぶしさ | Kenney | Particle Pack（kenney_particle_pack）https://kenney.nl/assets/particle-pack の flare_01・star_06・circle_05 | CC0 |
| cloud_pack.webp | 地平線近くの遠い雲 | Kenney | Particle Pack の smoke_04・smoke_07・smoke_08 | CC0 |
| drone_glow.webp | 修理ドローンの緑の光 | Kenney | Particle Pack の circle_05・star_06 | CC0 |
| cirrus.webp | 夕方の薄い高い雲 | Poly Haven | The Sky Is On Fire（the_sky_is_on_fire, Greg Zaal）https://polyhaven.com/a/the_sky_is_on_fire の 2K HDR | CC0 |

## 手を加えたところ
- glow_pack・cloud_pack：白黒の 512 画素の画像3枚を、赤・緑・青の3つの色の枠へ1枚ずつ詰めた（劣化なしの webp）。色はゲームの中で夕景の色をつける。
- drone_glow：circle_05 と star_06 を重ね、緑（中心は白に近い緑）に染めた。
- cirrus：HDR の空の部分だけを使う（写真の下半分の海・遊歩道・建物は使わない）。空に1本かかる街灯は左右の空で埋めて消した。
  空を真上から見た平面（高さ約18度まで）へ写し直し、明るさと赤みの細かい模様だけを取り出して、雲の濃さ（白黒）にした。色はゲームの中で太陽と残照の色をつける。
- 大きさ：`pc/` は PC の画質「高」用（cirrus 1024 画素・ほか 512 画素・drone_glow 128 画素）、`sp/` はその半分。

## 地平の帯（Gemini G43、2026-12-16）
`band_*.webp` は EMBER LINE の地平の帯（`js/ember/horizon_band.js`）が使う。Google Gemini がこのゲームのために描いた絵（G43）。ChatGPT Dots が Google ドライブ（My Drive/orbital-relay/gemini_G43）へ置き、そこから受け取った。外部の素材ではないので表示義務はない。

| ファイル | 元の絵 | 中身 |
|---|---|---|
| band_l1_far.webp | G43 L1（_loop 修正版とマスク） | 遠い街並み（夕方） |
| band_l5_dusk.webp | G43 L5（_loop 修正版とマスク） | 遠い街並み（日が沈んだあと。L1 と同じ形） |
| band_l4_clouds.webp | G43 L4（cloud_wall、_loop 修正版とマスク） | 地平の雲の壁 |
| band_g44_e2.webp | G44 E2（dusk_haze ＋マスク、Gemini G44） | 日が沈んだあとの雲（L4 の雲から差し替わる。L4 と同じ高さで切り出し） |
| band_l2_mid.webp | G43 L2（_loop 修正版とマスク） | 手前寄りの街並み（PC のみ） |
| band_l3_islands.webp | G43 L3（_loop 修正版とマスク） | 浮島 |

### 手を加えたところ
- 地平線（元の絵の高さ 70%）のまわりだけを横長に切り出し、透明の重ね用の画像（webp）にした。`pc/` は元の大きさ、`sp/` は半分。
- 5枚とも Gemini の修正版（左右がつながる）とマスクを使った（2026-12-16 差し替え。最初の暫定版は端を重ねてぼかし、空の色との差で抜いていた）。
- L1・L5：同じマスク。建物の間の空が四角く残る所があったので、空の色との差で削った。L4：マスクの縁を 3 画素ぼかした。
- L2・L3：L3 のマスクは端に空が入っていたので、空の色との差で削った。
