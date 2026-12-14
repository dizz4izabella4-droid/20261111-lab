# Dots（ChatGPT）指示書 D1：地上ステージ2つのコンセプトアート

- 本人（2026-12-14）：「ステージ１、２追加のための準備だけして」「必要ならdotsに頼んでコンセプトアート書いてもらってから開始」「グラフィック強化し、いまの宇宙並みに作り込みたい。画像生成ほか、さまざま駆使して行う必要がある」
- 対象：氷の峡谷（`61_stage_ice_canyon_design.md`）と砂漠の陸上艦（`62_stage_land_ship_design.md`）。
- 絵は設計と画質の「正解の見本」にする。Gemini・Claude が作るときも、Claude が確かめるときも、この絵と見比べる。
- 結果：Drive `My Drive/orbital-relay/stage_art/D1_concept/`。1ファイル10MB以下。
- 次：絵が届いたら、Claude が設計書の「見た目」の節を絵に合わせて直し、D2（空・遠景・ステッカー類）と G14〜G16 を出す。

## 貼り付け文

```
TASK D1: Make 10 concept art images for two new ground stages of an original browser flight game, ORBITAL. Image generation only. Save them to Google Drive.

GAME CONTEXT (read, do not draw text about it)
1. The player flies a small angular fighter (about 15 m long) that can transform into a humanoid robot about 16 m tall. Two wingmen fly the same kind of craft.
2. Machines in this world are built from boxes and flat plates: chunky, angular, hard-edged silhouettes, panel lines, bolted plates, no smooth organic curves on machines. Natural terrain is fully natural and detailed.
3. Hostile machines have red glowing eyes and red lamps (#FF3B2E). Hostile hulls are dull iron grey (#4A4F57) with rusted red (#7E2B22) and dull brass (#A88F4C) trim.
4. The current game look is cinematic and photoreal-leaning with strong light, bloom on bright lights, and aerial perspective. Match that: realistic lighting, high detail, no cartoon, no cel shading, no painterly brush look.

STAGE A: ICE CANYON (bright daytime, cold blue)
A narrow, very deep canyon cut through a glacier on a frozen world. Floor width 120 to 400 m, wall height about 250 m, walls near vertical with layered blue ice, dark sediment bands, overhangs, hanging icicles, ice arches bridging the canyon high up, wind blowing snow off the rim in curtains. Sun high and slightly behind the viewer, sky deep blue at the top fading to pale near the horizon. At the far end the canyon opens into a basin with an ice refining port: terraced platforms, pipes, tanks, a long trench, amber work lights (#FFB040) and green guide lights (#90FFB0).
Palette: ice deep #1E4E79, ice mid #4F8FBF, ice light #BFE3F2, snow #F2F6FA, snow in shadow #9DB4CC, rock #2B2F36, sediment #5B4E46, sky top #2C5FA8, horizon #CFE4F2, sunlight #FFF4E0.

STAGE B: LAND BATTLESHIP IN THE DESERT (midday, hot haze)
A colossal tracked land battleship crossing endless dunes: about 720 m long, 220 m wide, deck 110 m high, a command tower 170 m high near the rear, four separate track units (each about 300 m long and 50 m tall) under the hull, deck gun turrets, three tall radiator stacks with heat shimmer, side hangar doors, a rear catapult. Built from boxes and plates. It leaves deep track furrows and a long dust plume. Half-buried hulls of older wrecked ships stick out of the dunes. A brown sandstorm wall stands on one horizon. Sun high and harsh, short shadows, heat haze near the ground.
Palette: sand light #E8C99A, sand mid #C9965E, sand in shadow #8A5A3A, rock #6B4A36, sky top #4F86C6, horizon haze #E9D7B8, sandstorm #B07A4A, ship hull #5C5A55, hull dark #1C1F24, oxide red paint #7E2B22, brass trim #A88F4C, red lamps #FF3B2E, heat glow #FF8A3D.

IMAGES TO MAKE (exactly these 10, landscape 1536x1024, PNG)
A1_canyon_establishing.png: high wide view from above the glacier plateau, the canyon cutting into the distance, tiny fighters for scale entering it.
A2_canyon_floor_run.png: low view from just above the canyon floor looking down the canyon, walls towering on both sides, an ice arch ahead, snow curtains falling from the rim, one fighter ahead of the viewer.
A3_canyon_narrows_fight.png: the narrowest part (about 120 m wide), ice shelves on the walls with small hostile gun pods (red lamps), small red-eyed drones coming out of ice caves, blue sky only as a thin strip above.
A4_canyon_port_basin.png: the canyon opening into the basin with the ice refining port, amber and green lights, pipes running along the canyon wall.
A5_canyon_material_sheet.png: a material and palette sheet on a neutral grey background: 6 square swatches (clear blue ice with bubbles, layered glacier wall with sediment bands, fresh snow, wind-packed snow, dark rock, icicles close up) plus the palette colours as flat squares. No text.
B1_landship_establishing.png: wide view of the land battleship crossing the dunes, the dust plume, the sandstorm wall far away, half-buried wrecks in the foreground.
B2_landship_side_close.png: close side view along the hull at deck height: track units churning sand, side hangar doors, gun turrets, brass trim, red lamps, sand spraying from the tracks.
B3_landship_deck_robot.png: on the deck: a 16 m humanoid robot standing on the deck plates between radiator stacks, heat shimmer, turrets, the command tower behind.
B4_landship_breakup.png: the climax: the ship breaking in two in a chain of explosions, the bow sinking into the sand, huge dust clouds, fire glow.
B5_landship_material_sheet.png: a material and palette sheet on a neutral grey background: 6 square swatches (rippled dune sand, packed sand with track marks, sun-bleached steel plates, oxide red paint worn at the edges, dull brass trim, scorched and burnt metal) plus the palette colours as flat squares. No text.

RULES
1. All designs must be original. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: the desert crawler from Star Wars, AT-AT walkers, Gundam Assault Forms, Armored Core, Macross, Mad Max vehicles, the Dune harvester or sandworm, Mortal Engines traction cities, Ace Combat aircraft, Horizon Zero Dawn machines.
2. No text, letters, numbers, logos, watermarks, signatures or UI in any image.
3. No people visible. No gore.
4. Keep the palette colours above. Keep the scale described (use the fighters and the robot as scale references).
5. Photoreal-leaning concept art, sharp, high detail, cinematic composition.
6. If an image comes out wrong (text in it, wrong scale, a design that looks like a known franchise), regenerate it. Do not deliver it.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D1_concept/ (create it if missing).
2. File names exactly as listed above. PNG. Each file 10 MB or less (if larger, save as JPG quality 92 with the same base name).
3. Also save D1_NOTES.md in the same folder: one line per image saying what it shows and anything you changed from this brief, and an ASSUMPTIONS section.
4. If the Drive folder or a file name differs from what you expect, find the nearest match yourself (parent or child folder), continue, and write what you did in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH (all must be true)
1. 10 images exist with the exact names. 2. None contains text or logos. 3. Each is landscape 1536x1024 (or larger, same ratio). 4. D1_NOTES.md exists.

END OF TASK D1
```
