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

- audio.js と fx.js は G7 と G8 が両方さわる。どちらも「足すだけ」なら Claude が合体する。
- 書き換えないもの（全員）：icarus/index.html、roman/conversation/ の台本、ほかの話の動き、保存データの名前。
