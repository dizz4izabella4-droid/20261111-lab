# 同時に動いている Gemini 指示書と、書き換えてよいファイル（2026-12-14 01:10 JST、Claude）

ファイルがぶつからないための表。新しい指示書（G10〜 宇宙のランダム事件など）は、下の「持ち主あり」のファイルを避けるか、ここに書き足してから出す。main.js は全員が印つきの数行だけ足す（合体は Claude）。

| 指示書 | 中身 | 書き換えてよいファイル |
|---|---|---|
| G4 | EMBER LINE 街の場面の仕上げ | roman/js/ember/ember_line.js（帰り道のメソッド以外）、ember/standins.js、ember/repair_drones.js、ember/cloud_wall.js、hostiles.js、新規 ember/city_*.js、main.js の [EMBER 骨組み] の行と laserDestroy の ember.beam |
| G7 | 降下の演出 | descent.js、space.js、fx.js、acefx.js、audio.js、css/style.css、新規 ember/descent_*.js、main.js は小さな差し込み |
| G8 | リンの狙撃（全話） | 新規 rin_sniper.js、wingmen.js、enemies.js、audio.js、fx.js、main.js は小さな差し込み |
| G9 | 帰り道の演出 | ember_line.js の _startReturn／_return／stop／camera と帰り道の EMBER 値、ember/autoflight.js、dest/icarus_stage.js、新規 ember/return_*.js、main.js は updateCamera の直後の1行 |
| G10 | ランダムイベントの進行役 | 新規 rescue/director.js・rescue/ev_test.js、main.js は [RESCUE G10] の小さな差し込み |
| G11 | 貨物船・救命ポッド・ブイ | 新規 rescue/ev_cargo.js・ev_pods.js・ev_buoy.js だけ |
| G12 | 作業船・燃料タンク・作業ロボ | 新規 rescue/ev_tug.js・ev_tanks.js・ev_robot.js だけ |
| G13 | 採掘船 | 新規 rescue/ev_miner.js だけ |
| G14 | 地上ステージの共通の土台 | 新規 roman/js/stage/*.js（stage_kit・stage_sky・stage_fog・stage_terrain・stage_tex・stage_fx・stage_foes・stage_host・stage_test）、新規 conversation/stage_canyon_lines.json・stage_landship_lines.json、main.js・warp.js・episodes.js は [STAGE G14] の小さな差し込み |
| G15 | 氷の峡谷 | 新規 roman/js/stage/canyon/ と roman/tests/stage/canyon/ だけ（dest/hakuro.js は読むだけ） |
| G16 | 砂漠の陸上艦 | 新規 roman/js/stage/landship/ と roman/tests/stage/landship/ だけ |
| T1（Claude） | 地上ステージの質感 | 新規 roman/textures/stage/ |
| G17 | 明るい洋上の空中戦 | 新規 roman/js/stage/ocean/ と roman/tests/stage/ocean/ だけ |
| G18 | 宇宙ステージの土台（G14 のあと） | roman/js/stage/stage_host.js・stage_test.js（G14 の成果に足す）、新規 stage_space.js・stage_collide.js・stage_rocks.js・stage_dust.js・stage_outline.js、roman/tests/stage/space/、main.js・warp.js は [STAGE G18] の小さな差し込み |
| G19 | 回る採掘環 | 新規 roman/js/stage/millring/ と roman/tests/stage/millring/ だけ |
| G20 | 軌道エレベーター | 新規 roman/js/stage/tether/ と roman/tests/stage/tether/ だけ |
| G21 | 演出の土台（演出カメラ・黒帯・スロー・音を引く） | 新規 roman/js/cine/cine.js、roman/tests/cine/、bgm.js の cineK の1か所、main.js は [CINE G21] の差し込み |
| G22 | 手触り（大物の撃墜・最後の1機・極太の前の静けさ・耳鳴り・無線の途切れ） | 新規 cine/feel.js、radio.js の dropout、main.js は [CINE G22] |
| G23 | 宇宙の見せ場（発艦の横・逆光の編隊・敵艦隊の目覚め・最初の変形） | 新規 cine/space_shots.js、enemies.js の艦隊（hold・灯）、main.js は [CINE G23] |
| G24 | 各話の型（コード名・アイキャッチ・終わりの空撮） | 新規 cine/epframe.js、main.js は [CINE G24]（epGo を包む） |
| G25 | 僚機の見せ場（リンの一撃をたどる・ハルのスロー） | 新規 cine/wing_shots.js、rin_sniper.js の onShot・holdGlow、main.js は [CINE G25] |
| G26 | 人助けの始まりと見送り | 新規 cine/rescue_shots.js、rescue/director.js と ev_*.js への足し算、main.js は [CINE G26] |
| G27 | 空から宇宙へ（空の色・星・風の音・ステージの終わりの上昇） | 新規 cine/sky_exit.js、stage/stage_sky.js・stage/stage_host.js・ember/return_fx.js の差し込み（G18 のあと） |
| G28 | 彗星の尾 | 新規 roman/js/stage/comet/ と roman/tests/stage/comet/ だけ |

- 地上ステージ（G14〜G16、2026-12-14 追記）：設計は 60〜63、指示書は 64〜69。G14 は hostiles.js・enemies.js・wingmen.js・fx.js・audio.js・space.js・descent.js・dest/*・ember/*・rescue/* を書き換えない（読むだけ）。
- audio.js と fx.js は G7 と G8 が両方さわる。どちらも「足すだけ」なら Claude が合体する。
- 書き換えないもの（全員）：icarus/index.html、roman/conversation/ の台本、ほかの話の動き、保存データの名前。

- 演出（G21〜G27、2026-12-14 追記）：すべて G21（roman/js/cine/cine.js）の上に乗る。G21 を main に入れてから G22〜G27 の zip を作る。G22〜G25 は互いに同時に出せる（main.js は印つきの差し込みだけで、Claude が合わせる）。G26 は G10〜G13 のあと、G27 は G9・G14・G18 のあと。
| S1（テッサ） | 砂漠の地形の式 | 新規 roman/js/stage/landship/desert_shape.js と roman/tests/stage/landship/desert_shape.test.mjs だけ（G16 はこれを使う） |
| S2（テッサ） | 峡谷の地形の式 | 新規 roman/js/stage/canyon/canyon_shape.js と roman/tests/stage/canyon/canyon_shape.test.mjs だけ（G15 はこれを使う） |
| S3（テッサ） | 洋上の計算（母艦の姿勢・バリア・押し出し・よろい戸・太陽） | 新規 roman/js/stage/ocean/ocean_math.js と roman/tests/stage/ocean/ocean_math.test.mjs だけ（G17 はこれを import する） |
| S5（テッサ） | D2 の画像12枚の仕上げ（透明部分の整理・WebP・スマホ用の縮小） | 新規 roman/textures/stage/{canyon,landship}/{pc,sp}/a05〜a17 の .webp だけ（T1 の質感と CREDITS.md は Claude） |
