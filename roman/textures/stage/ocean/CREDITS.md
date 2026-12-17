# 洋上（AZURE SPAN）の素材のクレジット

| ファイル | 使う場所 | サイト | 素材 | ライセンス |
|---|---|---|---|---|
| pc/high_clouds.webp・sp/high_clouds.webp | 空の高い雲（js/stage/ocean/ocean_sky_clouds.js） | Poly Haven | Kloppenheim 03 (Pure Sky)（kloppenheim_03_puresky）https://polyhaven.com/a/kloppenheim_03_puresky の 2K HDR | CC0 |

## 手を加えたところ
- 2026-12-17：Dots が Drive に入れた 2K HDR から、tools/sky/make_high_clouds.py で、真上から見た平面（高さ約18度まで）に雲の濃さ（R）と明るさ（G）を写した。
  青空との彩度の差で雲を抜き、太陽のまわりはまわりの雲をぼかして埋め、地平のもやは消した。PC は 1024 画素、スマホは 512 画素。
- 他の画像（g47_sea_far.webp・cloud_puffs.webp）は Gemini の生成物（HANDOFF を参照）。
