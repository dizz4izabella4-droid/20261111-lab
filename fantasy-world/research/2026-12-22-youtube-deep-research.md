# YouTube技術リサーチ：ブラウザ3D 制作品質向上
2026-12-22｜Gemini Deep Research の候補をChiが再整理。32候補（主28＋補4）、うち独立した公開検索で動画URL・題名を照合できた17本。残りは保留＝アクセス不能・検索未収録の場合を含み、存在しないという意味ではない。Geminiは動画説明・メタデータの抜粋を参照したと報告したが、映像本編・字幕全文、実際の実装・M4実測・ライセンスはいずれも未検証。チャンネルURLはGeminiがハンドルから導出した候補であり、全件独立疎通確認は未了。原報告の相対年推定は公開年として確定しない。#5は本文と参考文献の題名が違うため採用しない。広告や有料素材は別確認。公開動画内のコード・素材・画像を無断流用せず、独自実装または明示ライセンスを確認する。過去作品の方向を縛らず、採用基準は実装後の同一画角の比較と実測。

## 今後検証する8テーマ（採用済みではない）

1. 植生：草の曲線、風、近中遠LOD、ポップイン。フレーム時間と輪郭の自然さを比較。
2. 照明：時間帯の光/露出/トーンマッピング。白飛び、黒潰れ、地形と建物の視認性を同一画角で比較。
3. 霧：高さ・距離別フォグ。暗い恐怖演出にはせず、遠近の透明感だけ強化。
4. Bloom：灯りや魔法など限定。解像度/DPR別に負荷比較。
5. 配置：種固定の密度・傾斜・高度を用いた植生等の分布。再生成とロード時間比較。
6. 連続接続：地形生成をWorker、転送可能バッファ、チャンク境界のポップや停止を測定。
7. 雲：遠景の低解像合成、レイマーチングとの比較。見栄えと負荷を両方確認。
8. 計測：フレーム時間、ドローコール、三角形、テクスチャ、初期ロード、M4 Safari/Chrome、軽量フォールバック。WebGPU/TSLは独立実験に留め、既存WebGLを壊さない。

## 公式・開発者原典（別途照合済）

- SIGGRAPH 講演原典： https://advances.realtimerendering.com/s2021/jpatry_advances2021/index.html
- Guerrilla公式の配置技術概要： https://www.guerrilla-games.com/read/gpu-based-procedural-placement-in-horizon-zero-dawn
- GDC 講演（草）： https://www.gdcvault.com/play/1027033/contactUs
- GDC 講演（配置）： https://www.gdcvault.com/play/1024700/contactUs

## 動画URL索引


| ID | 位置づけ | 動画（チャンネル） | 状態 | 参考にする候補 |
| --- | --- | --- | --- | --- |
| 1 | 候補 | [Three.js: Introduction to WebGPU and TSL](https://www.youtube.com/watch?v=sVz-HV2myjQ)（Robot Bobby） | URL・題名照合済 | TSLノードの入口 |
| 2 | 候補 | [TSL :: An Overview Of Three.js Shading Language](https://www.youtube.com/watch?v=73quCt_NQMA)（Visionary 3D / arya 3d） | 要再照合（未確認） | TSL記述法の比較 |
| 3 | 優先 | [How to Fix the Bloom in Three.js Using TSL and R3F](https://www.youtube.com/watch?v=7oLgEV9ih1M)（Yoa3D） | URL・題名照合済 | 発光部だけのBloom |
| 4 | 候補 | [Three.js r187 Is INSANE! 2 Billion Triangles at 60 FPS in a Browser ／ Claude Opus 5.5](https://www.youtube.com/watch?v=pp8lubdLfNM)（@ABV_Creative） | 要再照合（未確認） | 2B/60FPS主張は採用判断に使わず、公式バージョンと再現条件を確認 |
| 5 | 候補 | [Three.js - TSL Fluid Simulation #9 Params Control【日本語】](https://www.youtube.com/watch?v=Nhv3kFvDAQk)（STUDIO TAMA） | 保留（原報告の本文・参考文献で#9/#10不一致） | 動画題名不一致のため保留 |
| 6 | 優先 | [Real-Time Samurai Cinema: Lighting, Atmosphere, and Tonemapping in Ghost of Tsushima](https://www.youtube.com/watch?v=GOee6lcEbWg)（SIGGRAPH Advances in Real-Time Rendering） | URL・題名照合済 | 昼夜の照明・空の反射・色変換 |
| 7 | 優先 | [Fog, Basic Fog, and Better Fog (Three.js Tutorial)](https://www.youtube.com/watch?v=k1zGz55EqfU)（SimonDev） | 要再照合（未確認） | 高さに応じた霧、距離別に比較 |
| 8 | 候補 | [Atmospheric Scattering (and also just faking it)](https://www.youtube.com/watch?v=JMUtQcJE2Pw)（SimonDev） | URL・題名照合済 | 大気散乱近似と遠景の色 |
| 9 | 候補 | [Fast Subsurface scattering shader in Unity URP for mobile](https://www.youtube.com/watch?v=ipge1K51JJs)（@EnriqueVenturaGames） | URL・題名照合済 | 葉の透過光の近似 |
| 10 | 優先 | [Procedural Grass in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=Ibe1JBF5i5Y)（GDC Festival of Gaming） | URL・題名照合済 | 草の曲線と密度・LOD・風 |
| 11 | 候補 | [Blowing from the West: Simulating Wind in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=d61_o4CGQd8)（GDC Festival of Gaming） | URL・題名照合済 | 風の共通駆動 |
| 12 | 候補 | [Between Tech and Art: The Vegetation of Horizon Zero Dawn](https://www.youtube.com/watch?v=wavnKZNSYqU)（GDC Festival of Gaming） | 要再照合（未確認） | 樹冠・植生を構図として検討 |
| 13 | 優先 | [How do Major Video Games Render Grass?](https://www.youtube.com/watch?v=bp7REZBV4P4)（SimonDev） | URL・題名照合済 | 草描画の方式比較 |
| 14 | 候補 | [Modern Foliage Rendering](https://www.youtube.com/watch?v=jw00MbIJcrk)（Acerola） | 要再照合（未確認） | 葉群・草・透明描画を比較 |
| 15 | 候補 | [What I Did To Optimize My Game's Grass](https://www.youtube.com/watch?v=PNvlqsXdQic)（Acerola） | URL・題名照合済 | 草の処理負荷を比較 |
| 16 | 候補 | [My Three.js Grass Plugin Keeps Getting Better](https://www.youtube.com/watch?v=t8AxoSWPIdw)（@mbilalkhan） | 要再照合（未確認） | 草プラグインの実装候補 |
| 17 | 優先 | [GPU-Based Run-Time Procedural Placement in Horizon: Zero Dawn](https://www.youtube.com/watch?v=ToCozpl1sYY)（GDC Festival of Gaming） | URL・題名照合済 | 傾斜・密度マップによる配置 |
| 18 | 候補 | [3D World Generation: #4 (Planetary LOD): Generating Procedural Planets with Level-of-Detail!](https://www.youtube.com/watch?v=HIYs7Hoq2yQ)（SimonDev） | 要再照合（未確認） | 地形メッシュのLOD |
| 19 | 優先 | [3D World Generation #7: Speeding it up via Threading (JavaScript Web Workers & Three.js)](https://www.youtube.com/watch?v=a1L7k35EHIc)（SimonDev） | URL・題名照合済 | 地形メッシュ生成のWorker分離 |
| 20 | 候補 | [3D World Generation #8: Floating Origins for Bigger Worlds (JavaScript/Three.js)](https://www.youtube.com/watch?v=qYdcynW94vM)（SimonDev） | 要再照合（未確認） | 大きな座標系の再基準化 |
| 21 | 候補 | [How Games Have Worked for 30 Years to Do Less Work](https://www.youtube.com/watch?v=CHYxjpYep_M)（SimonDev） | URL・題名照合済 | 描画対象を絞る |
| 22 | 候補 | [I Tried Simulating The Entire Ocean](https://www.youtube.com/watch?v=yPfagLeUa7k)（Acerola） | URL・題名照合済 | 波の表現の比較 |
| 23 | 候補 | [Water Surface Wavelets (SIGGRAPH 2018)](https://www.youtube.com/watch?v=6I6BV0-BVxI)（Visual Computing@IST Austria） | URL・題名照合済 | 局所的で演出可能な波 |
| 24 | 優先 | [How Big Budget AAA Games Render Clouds](https://www.youtube.com/watch?v=Qj_tK_mdRcA)（SimonDev） | 要再照合（未確認） | 雲の近似と低解像度合成 |
| 25 | 候補 | [Coding Adventure: Clouds](https://www.youtube.com/watch?v=4QOcCGI6xOU)（Sebastian Lague） | 要再照合（未確認） | 雲のレイマーチング試作 |
| 26 | 候補 | [Real-time Rendering of Atmosphere and Clouds in Vulkan ／ CESCG 2023 Seminar](https://www.youtube.com/watch?v=IMDOK8UkWRI)（CESCG） | URL・題名照合済 | 大気・雲のRendering方法 |
| 27 | 優先 | [Three.js Optimization - Best Practices and Techniques](https://www.youtube.com/watch?v=dc5iJVInpPY)（Valentin's coding book） | 要再照合（未確認） | 計測を優先し重い箇所を絞る |
| 28 | 候補 | [What is glTF?](https://www.youtube.com/watch?v=tonSNnEj-ow)（The Khronos Group） | 要再照合（未確認） | glTFアセット連携 |
| 29 | 候補 | [The Geometry of Alan Wake 2 – Environment Art Beneath the Surface](https://www.youtube.com/watch?v=PPFuLWac3UU)（Game World Art） | 要再照合（未確認） | 環境アートの分解 |
| 30 | 候補 | [Hyper-Optimizing 3D on the Web with the Wonderland Engine at 3D on the Web 2025](https://www.youtube.com/watch?v=cFxs-etplNY)（The Khronos Group） | 要再照合（未確認） | ブラウザ3Dの最適化講演 |
| 31 | 候補 | [Compress and Optimize Threejs 3D .glb Files by 99% using DracoDecoder and DracoLoader](https://www.youtube.com/watch?v=N_BaZJLBDQ8)（@andgowebsolutions） | URL・題名照合済 | Draco圧縮とデコード費用 |
| 32 | 候補 | [Learn to Create WebXR, VR and AR, Experiences with Three.JS](https://www.youtube.com/watch?v=vnC9Sw6k5Ao)（@NikLever） | URL・題名照合済 | ヘッドセット向けWebXRの入口 |

## チャンネル索引（ハンドル由来・未検証）

- Robot Bobby: https://www.youtube.com/@robotbobby9
- Visionary 3D / arya 3d: https://www.youtube.com/@arya_3_d
- Yoa3D: https://www.youtube.com/@Yoa3D
- @ABV_Creative: https://www.youtube.com/@ABV_Creative
- SIGGRAPH Advances in Real-Time Rendering: https://www.youtube.com/@siggraphadvancesinreal-tim4519
- SimonDev: https://www.youtube.com/@simondev758
- @EnriqueVenturaGames: https://www.youtube.com/@EnriqueVenturaGames
- GDC Festival of Gaming: https://www.youtube.com/@GDCFestivalofGaming
- Acerola: https://www.youtube.com/@Acerola_t
- @mbilalkhan: https://www.youtube.com/@mbilalkhan
- Visual Computing@IST Austria: https://www.youtube.com/@visualcomputingistaustria2701
- Sebastian Lague: https://www.youtube.com/@SebastianLague
- CESCG: https://www.youtube.com/@cescg7873
- Valentin's coding book: https://www.youtube.com/@ValentinCoding
- The Khronos Group: https://www.youtube.com/@khronos
