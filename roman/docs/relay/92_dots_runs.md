# Dots（ChatGPT）実行の順番と貼り付け文（DOTS RUN 1〜10）

- 2026-12-14 本人「dots30分に一回しか動けないから混乱しないように指示作ってね」→ Dots 宛ては 1回の実行で1枚の貼り付け文が完結する形にした。
- 決まった形：先頭に「DOTS RUN n」と「この実行でやること（THIS RUN DOES）」の番号リスト、途中で止まったときのやり直し方、最後に決まった形の完了報告（Drive `My Drive/orbital-relay/dots_runs/DOTS_RUN_n_REPORT.md` と最後のメッセージ）。前の実行を覚えている前提にしない。
- 報告が PARTIAL なら、次の回も同じ番号の貼り付け文をもう一度出す（次の番号に進まない）。FAILED なら Claude に見せる。
- Gemini に渡す入力の zip は、これからは Claude が作って Drive の `gemini_G<n>/G<n>_inputs.zip` に置く（Dots の回を使わない）。G14 の zip は 2026-12-14 に置いた（stage/base 6991253 ＋ relay 96e820c ＋ D1 の絵10枚を JPG にしたもの、4.4MB）。
- 元の指示書（64〜91）の中身は同じ。D2 は12枚を2回（峡谷6枚・砂漠6枚）に分け、「D1 と同じ禁止リスト」を書き出して単独で読めるようにした。

## 順番表

| 回 | 中身 | 保存先（My Drive/orbital-relay/） | 前提 |
|---|---|---|---|
| RUN 1 | （2026-12-14 デスクトップ版ノラの N1 に移した。Dots では出さない） | stage_art/T1_cc0/ | — |
| RUN 2 | D2 前半 峡谷の画像素材6枚（済 2026-12-14、6枚とも合格） | stage_art/D2_images/ | D1（届いている） |
| RUN 3 | D2 後半 砂漠の画像素材6枚（済 2026-12-14、6枚とも合格。a15_mesas_2 の下端は S5 で直す） | stage_art/D2_images/ | D1 |
| RUN 4 | D3 明るい洋上の空中戦の絵6枚（済 2026-12-14、6枚とも合格。O4 は6基のうち2基が光る確かめ用の構図） | stage_art/D3_ocean/ | なし |
| RUN 5 | D4 回る採掘環の絵6枚（済 2026-12-14、6枚とも合格） | stage_art/D4_millring/ | なし |
| RUN 6 | D5 軌道エレベーターの絵6枚（済 2026-12-14、6枚とも合格） | stage_art/D5_tether/ | なし |
| RUN 7 | D6 彗星の尾の絵6枚（済 2026-12-14、合格） | stage_art/D6_comet/ | なし |
| RUN 8 | D7 建造ドック DRYDOCK の絵6枚（2026-12-14 ユーザー決定で発注） | stage_art/D7_drydock/ | 済（2026-12-14 納品・合格。E5 は開いた艦尾デッキからの画角 → 97 §0） |
| RUN 9 | D8 光の帆の船団 SUNSAIL の絵6枚 | stage_art/D8_sunsail/ | 済（2026-12-14 納品・合格 → 98 §0） |
| RUN 10 | D9 月の裏の電波望遠鏡 FAR DISH の絵6枚 | stage_art/D9_fardish/ | 済（2026-12-14 納品・合格 → 99 §0） |

届いたら：T1 → Claude が 66 の手順3〜7。D2 → Claude が圧縮（継ぎ目の確認は後回し）。D3〜D9 → Claude が設計（70・75・78・88・97・98・99）と見比べて直す。

## RUN 1：T1 photo textures download

```
DOTS RUN 1: T1 photo textures download

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Download 8 free CC0 texture sets (snow, ice, rock, sand_dune, sand_packed, desert_rock, steel_paint, rust_metal) from Poly Haven or ambientCG.
2. Save them to My Drive/orbital-relay/stage_art/T1_cc0/<name>/ and write T1_SOURCES.md there.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make or fetch only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK T1-DL: Download 8 free CC0 photo texture sets for the game ORBITAL's two ground stages (ice canyon, desert land battleship) and save them to Google Drive. Download only. Do not edit, convert or colour the images.

SOURCES (only these two; both are CC0)
1. Poly Haven: https://polyhaven.com/textures
2. ambientCG: https://ambientcg.com/list?type=Material
Use no other site. Use no asset whose licence is not CC0.

THE 8 MATERIALS (pick one set for each; folder name in brackets)
Canyon (match the D1 sheet A5: cold blue-white palette #1D4C72, #4D88B4, #B5DBEC, #E9EFF6, #2F3138):
1. [snow] fresh or wind-packed snow, fine grain, white with faint blue shade, no footprints, no plants.
2. [ice] blue glacier ice or clear blue ice with bubbles or cracks, no snow on top. If no true ice set exists, take the closest frozen/ice surface and say so.
3. [rock] dark grey slate or cliff rock with layered fractures, no moss, no grass.
Desert (match the D1 sheet B5: warm sand palette #E1BF8E, #C38E57, #845737, #664632; steel #585651; oxide red #7D2B23; brass #A2864B):
4. [sand_dune] rippled dune sand, clean ripples, warm orange-beige, no stones larger than a fist.
5. [sand_packed] packed or tracked sand / dry dirt with tyre or track marks if available, otherwise compacted dry sand.
6. [desert_rock] red-brown layered desert rock or sandstone.
7. [steel_paint] painted metal plates with panel seams or rivets, worn paint (any colour; it is recoloured later).
8. [rust_metal] rusty metal or scratched worn metal with paint chips.

HOW TO PICK
1. For each material look at 3 candidates on the two sites and choose the one closest to the description and palette. Prefer sets that include all of: colour (albedo / diffuse), normal in OpenGL convention ("NormalGL" on ambientCG, "nor_gl" on Poly Haven), roughness. Also take ambient occlusion (AO) if present, and metalness for 7 and 8 if present.
2. Prefer a scale where one tile covers about 2 to 4 metres.

WHAT TO DOWNLOAD
1. Resolution 2K (2048 x 2048), format JPG (PNG only if JPG is not offered).
2. Save the single map files, not the whole zip, so that each file is 10 MB or less. Keep the site's original file names.
3. Do not take displacement / height, preview images, or render images.

WHERE TO SAVE
1. Google Drive: My Drive/orbital-relay/stage_art/T1_cc0/<folder name>/ (create the folders if missing), e.g. My Drive/orbital-relay/stage_art/T1_cc0/snow/.
2. T1_SOURCES.md in My Drive/orbital-relay/stage_art/T1_cc0/ with one row per material: folder name | site | asset name | asset page URL | licence (CC0) | resolution | the map files saved | one line on why this one.
3. If a folder or name differs from what you expect, find the nearest match yourself, continue, and write it in an ASSUMPTIONS section at the end of T1_SOURCES.md. Do not stop.

IF YOU CANNOT DOWNLOAD FILES
Still choose the 8 sets, write T1_SOURCES.md with the exact asset page URLs and the exact map file names to take, save it to the folder above, and finish. A person will download them by hand.

CHECK BEFORE YOU FINISH
1. 8 folders (or 8 rows with URLs if you could not download). 2. Every set has colour, normal (OpenGL) and roughness. 3. Every file 10 MB or less. 4. Every row says CC0 and has the asset page URL. 5. No file from any other site.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_1_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 1 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/T1_cc0/
SAVED: <number> of 8 folders + T1_SOURCES.md
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 1
```

## RUN 2：D2 part 1 canyon textures

```
DOTS RUN 2: D2 part 1 canyon textures

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Make 6 canyon texture and backdrop images (a05, a06, a07 x3, a17).
2. Save them to My Drive/orbital-relay/stage_art/D2_images/ and add their lines to D2_NOTES.md.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make or fetch only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK: Make 6 texture and backdrop images for the ICE CANYON stage of an original browser flight game, ORBITAL (part 1 of 2 of image set D2; part 2 is the desert and is a separate run). Image generation only. Save to Google Drive.

LOOK REFERENCE
The concept art for this stage is in Google Drive: My Drive/orbital-relay/stage_art/D1_concept/ (A1 to A5 are the ice canyon; A5 is the material and palette sheet). Open them and match their look and colours. If you cannot open them, use the palette below and say so in the report.
Canyon palette: ice deep #1E4E79, ice mid #4F8FBF, ice light #BFE3F2, snow #F2F6FA, snow in shadow #9DB4CC, rock #2B2F36, sediment #5B4E46, sky top #2C5FA8, horizon #CFE4F2, sunlight #FFF4E0.

COMMON RULES
1. Original designs only. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: the desert crawler from Star Wars, AT-AT walkers, Gundam Assault Forms, Armored Core, Macross, Mad Max vehicles, the Dune harvester or sandworm, Mortal Engines traction cities, Ace Combat aircraft, Horizon Zero Dawn machines.
2. No text, letters, digits, logos, watermarks, signatures, UI, people.
3. Flat, even lighting for textures (no strong shadows baked in, no vignette, no perspective): they are applied to 3D surfaces in the game. Backdrop cards keep the concept art's sunlight direction (canyon: sun high behind the viewer; desert: sun high, slightly from the viewer's right).
4. "Transparent" means a PNG with a real alpha channel (no checkerboard painted in).
5. Regenerate any image that breaks a rule. Do not deliver it.

IMAGES (exactly these 6 files, exact names, PNG)
1. a05_strata.png, 1536x1024: a straight-on, flat view of a layered glacier ice wall: horizontal bands of clear blue ice, white bubbly ice and thin dark sediment lines, filling the whole frame, the left and right edges must continue each other (seamless horizontally). Palette: #1E4E79, #4F8FBF, #BFE3F2, #5B4E46.
2. a06_bubbles.png, 1024x1024, transparent: white air bubbles of many sizes and thin white cracks floating in nothing, evenly spread, seamless on all edges.
3. a07_ice_mountains_1.png, a07_ice_mountains_2.png, a07_ice_mountains_3.png, 1536x1024, transparent above the ridgeline: a far range of icy mountains seen from 20 km, pale and hazy (horizon colour #CFE4F2 blending into them), the ridgeline in the upper half, the bottom quarter fading into white haze. Three different ridgelines.
4. a17_pad_decals.png, 1024x1024, transparent, a 4x4 grid of square cells: yellow-black diagonal edge stripes (straight), stripes (corner piece), round bolt heads, frost crystals on a metal edge, a grated floor panel, a drain grate, a lamp housing seen from the front, a scuffed metal plate, the rest frost streaks. Each cell self-contained with a transparent background.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D2_images/ (create if missing). Exact file names. Each 10 MB or less.
2. D2_NOTES.md in the same folder: one line per image you made in this run, anything changed from this text, and an ASSUMPTIONS section. If D2_NOTES.md already exists, add your lines and keep the lines already there.
3. If the folder or names differ from what you expect, find the nearest match yourself, continue, and note it in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH
1. The 6 files above exist with exact names. 2. Transparent ones have real alpha. 3. No text or logos anywhere. 4. D2_NOTES.md has a line for each of them.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_2_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 2 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/D2_images/
SAVED: <number> of 6 images
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 2
```

## RUN 3：D2 part 2 desert textures

```
DOTS RUN 3: D2 part 2 desert textures

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Make 6 desert texture and backdrop images (a13, a14, a15 x3, a16).
2. Save them to My Drive/orbital-relay/stage_art/D2_images/ and add their lines to D2_NOTES.md.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make or fetch only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK: Make 6 texture and backdrop images for the DESERT LAND BATTLESHIP stage of an original browser flight game, ORBITAL (part 2 of 2 of image set D2; part 1 was the ice canyon and was a separate run). Image generation only. Save to Google Drive.

LOOK REFERENCE
The concept art for this stage is in Google Drive: My Drive/orbital-relay/stage_art/D1_concept/ (B1 to B5 are the desert land battleship; B5 is the material and palette sheet). Open them and match their look and colours. If you cannot open them, use the palette below and say so in the report.
Desert palette: sand light #E8C99A, sand mid #C9965E, sand in shadow #8A5A3A, rock #6B4A36, sky top #4F86C6, horizon haze #E9D7B8, sandstorm #B07A4A, ship hull #5C5A55, hull dark #1C1F24, oxide red paint #7E2B22, brass trim #A88F4C, red lamps #FF3B2E, heat glow #FF8A3D.

COMMON RULES
1. Original designs only. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: the desert crawler from Star Wars, AT-AT walkers, Gundam Assault Forms, Armored Core, Macross, Mad Max vehicles, the Dune harvester or sandworm, Mortal Engines traction cities, Ace Combat aircraft, Horizon Zero Dawn machines.
2. No text, letters, digits, logos, watermarks, signatures, UI, people.
3. Flat, even lighting for textures (no strong shadows baked in, no vignette, no perspective): they are applied to 3D surfaces in the game. Backdrop cards keep the concept art's sunlight direction (canyon: sun high behind the viewer; desert: sun high, slightly from the viewer's right).
4. "Transparent" means a PNG with a real alpha channel (no checkerboard painted in).
5. Regenerate any image that breaks a rule. Do not deliver it.

IMAGES (exactly these 6 files, exact names, PNG)
1. a13_ship_decals.png, 2048x2048 or 1536x1536, transparent, a 4x4 grid of square cells: hazard stripes (straight and corner), chevrons, abstract panel marker shapes (bars, dots, triangles, no letters or digits), vent grilles, hatch outlines, rivet rows, warning triangles without symbols inside, oxide red paint patches with worn edges. Colours: #7E2B22, #A88F4C, #1C1F24, white #E8E2D6, yellow #D8B23A. Each cell self-contained with a transparent background.
2. a14_grime.png, same size and grid as a13, transparent: rust streaks running down, oil leak stains, scorch marks (round and long), sand drifted against a plate edge, dust layer patches, chipped paint edges, bullet-scar pits, soot plumes.
3. a15_mesas_1.png, a15_mesas_2.png, a15_mesas_3.png, 1536x1024, transparent above the skyline: far desert mesas and buttes seen from 15 km in heat haze, horizon colour #E9D7B8 blending in, bottom quarter fading into haze. Three different skylines.
4. a16_sandstorm.png, 1536x1024: a straight-on view of a towering wall of billowing brown dust (#B07A4A with lighter #E8C99A tops), filling the frame, seamless horizontally, the top edge thinning to soft wisps.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D2_images/ (create if missing). Exact file names. Each 10 MB or less. Do not delete or change the canyon files (a05, a06, a07, a17) if they are there.
2. D2_NOTES.md in the same folder: one line per image you made in this run, anything changed from this text, and an ASSUMPTIONS section. If D2_NOTES.md already exists, add your lines and keep the lines already there.
3. If the folder or names differ from what you expect, find the nearest match yourself, continue, and note it in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH
1. The 6 files above exist with exact names. 2. Transparent ones have real alpha. 3. No text or logos anywhere. 4. D2_NOTES.md has a line for each of them.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_3_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 3 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/D2_images/
SAVED: <number> of 6 images
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 3
```

## RUN 4：D3 ocean sky concept art

```
DOTS RUN 4: D3 ocean sky concept art

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Make 6 concept art images of the bright ocean sky stage (O1 to O6).
2. Save them to My Drive/orbital-relay/stage_art/D3_ocean/ with D3_NOTES.md.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make or fetch only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK D3: Make 6 concept art images for a new air combat stage of an original browser flight game, ORBITAL. Image generation only. Save them to Google Drive.

GAME CONTEXT (read, do not draw text about it)
1. The player flies a small angular fighter (about 15 m long) that can transform into a humanoid robot. Two wingmen fly the same kind of craft.
2. Machines in this world are built from boxes and flat plates: chunky, angular, hard-edged silhouettes, panel lines, bolted plates, no smooth organic curves on machines.
3. Hostile machines have red glowing eyes and red lamps (#FF3B2E). Hostile hulls are dull iron grey (#4A4F57) with rusted red (#7E2B22) and dull brass (#A88F4C) trim.
4. The current game look is cinematic and photoreal-leaning with strong light, bloom on bright lights, and aerial perspective. Match that: realistic lighting, high detail, no cartoon, no cel shading, no painterly brush look.

STAGE: BRIGHT OCEAN SKY (clear midday, friendly and open, never dark)
A dogfight high above a calm, bright ocean on a sunny day. Every view is from 400 m or higher: the sea is always far below, deep blue with a broad glittering sun path and turquoise near the glint, small whitecaps, soft shadows of clouds on it. Big white fair-weather cumulus clouds with flat bases at about 1100 m and bright tops, a thin high cirrus veil, deep blue sky. No storm, no rain, no night, no waves crashing, nothing underwater, no ships on the water.
The enemy: a huge flying carrier, about 1200 m long, 380 m wide, 160 m tall hull plus a tower to 240 m. A flat lifting body built from boxes and plates, iron grey with rusted red bands, brass trim and red lamps, two hangar mouths at the bow, six big lift fans in its belly behind louvres (open louvres glow hot orange), four domed barrier emitters on the corners of its back with bright cores, a reactor vent on the back. It is wrapped in a thin, mostly transparent shell of light made of faint hexagons (a barrier) that glows at the edges and ripples where lasers hit it.
Enemy fighters: angular delta-wing jets made of plates, 13 m long, iron grey with rusted red stripes, one red eye in the canopy, red engine glow, white wingtip contrails in hard turns.
Palette: sea deep #0E3F6E, sea glint #2E8FB4, sky top #2D6FD2, horizon #CFE6F7, cloud white #FFFFFF, cloud shade #B9C9DA, sun #FFF4E0, barrier cyan #7FE3FF (faint), carrier hull #4A4F57, oxide red #7E2B22, brass #A88F4C, red lamps #FF3B2E, fan glow #FF8A3D, player and wingmen craft white #E8ECF0 with blue #3A7BD5 trim.

IMAGES TO MAKE (exactly these 6, landscape 1536x1024, PNG)
O1_carrier_establishing.png: the carrier seen from 7 km away at the same altitude, half lost in blue haze, sitting above the cloud tops, the barrier shell faintly visible as a glowing outline, three tiny friendly fighters in the foreground for scale.
O2_dogfight_sun.png: a dogfight among the cloud tops: the player's fighter banking hard toward the bright sun, an enemy missile with a smoke trail curving after it, enemy fighters with contrails, the sea far below.
O3_inside_barrier.png: flying low over the carrier's back, inside the barrier: the hexagon shell arching overhead against the sky, a barrier emitter close by with its bright core, red flak bursts, a friendly wingman ahead.
O4_belly_fans.png: looking up at the carrier's belly from 200 m below it: the six lift fans, two with open louvres glowing hot orange with heat shimmer, the shadow of the huge hull, sunlight around its edges.
O5_carrier_fall.png: the climax: the carrier breaking in three with chain explosions from its back, trailing black smoke, falling through the white clouds toward the bright sea, seen from above.
O6_ocean_material_sheet.png: a material and palette sheet on a neutral grey background: 6 square swatches (open ocean seen from 2 km with sun glitter, cumulus cloud close up, the barrier hexagon pattern glowing, carrier hull plates with rusted red paint, an open fan louvre glowing orange, a contrail against blue sky) plus the palette colours as flat squares. No text.

RULES
1. All designs must be original. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: the S.H.I.E.L.D. helicarrier, the Ace Combat Arsenal Bird or Aigaion, Skyrim or Final Fantasy airships, Gundam ships, Macross ships, Star Wars ships, Top Gun aircraft, the Laputa castle.
2. No text, letters, numbers, logos, watermarks, signatures or UI in any image.
3. No people visible. No gore. No dark, stormy or frightening sea; the sea is always bright and far below.
4. Keep the palette colours above. Keep the scale described (use the fighters as scale references).
5. Photoreal-leaning concept art, sharp, high detail, cinematic composition.
6. If an image comes out wrong (text in it, wrong scale, a dark sea, a design that looks like a known franchise), regenerate it. Do not deliver it.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D3_ocean/ (create it if missing).
2. File names exactly as listed above. PNG. Each file 10 MB or less (if larger, save as JPG quality 92 with the same base name).
3. Also save D3_NOTES.md in the same folder: one line per image saying what it shows and anything you changed from this brief, and an ASSUMPTIONS section.
4. If the Drive folder or a file name differs from what you expect, find the nearest match yourself (parent or child folder), continue, and write what you did in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH (all must be true)
1. 6 images exist with the exact names. 2. None contains text or logos. 3. Each is landscape 1536x1024 (or larger, same ratio). 4. No image shows a dark or stormy sea. 5. D3_NOTES.md exists.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_4_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 4 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/D3_ocean/
SAVED: <number> of 6 images + D3_NOTES.md
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 4
```

## RUN 5：D4 mining ring concept art

```
DOTS RUN 5: D4 mining ring concept art

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Make 6 concept art images of the mining ring stage (M1 to M6).
2. Save them to My Drive/orbital-relay/stage_art/D4_millring/ with D4_NOTES.md.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make or fetch only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK D4: Make 6 concept art images for a new space stage of an original browser flight game, ORBITAL. Image generation only. Save them to Google Drive.

GAME CONTEXT (read, do not draw text about it)
1. The player flies a small angular fighter (about 15 m long) that can transform into a humanoid robot about 16 m tall. Two wingmen fly the same kind of craft, white #E8ECF0 with blue #3A7BD5 trim.
2. Machines in this world are built from boxes and flat plates: chunky, angular, hard-edged silhouettes, panel lines, bolted plates, no smooth organic curves on machines.
3. Hostile machines have red glowing eyes and red lamps (#FF3B2E). Hostile parts are dull iron grey (#4A4F57) with rusted red (#7E2B22) and dull brass (#A88F4C) trim.
4. The game is set in low Earth orbit: the Earth is always visible somewhere below, black space, a strong white sun. Look: cinematic and photoreal-leaning, strong light, bloom on bright lights, high detail, no cartoon, no cel shading, no painterly brush look.

STAGE: THE MINING RING IN AN ASTEROID BELT
An unmanned mining plant taken over by hostile machines, inside a field of drifting asteroids in orbit. The plant is a giant ring about 3 km across that slowly turns: its inside is a continuous floor 220 m wide with low walls on both edges, ribs across it every few dozen metres, big box-shaped grinder blocks standing on it, amber work lamps along it. Four straight truss spokes run from the ring to a collar clamped around a captured asteroid (about 760 m wide) at the centre. From the centre a long open-lattice launch rail (a square tube about 1.3 km long, 110 m wide, coil frames glowing cyan-white) points out along the ring's axis and fires glowing orange-white ore slugs into space. The ring's paint is warm grey #8C8273 with hazard yellow #D9A62E stripes and bare steel #5C5A55; hostile retrofits (turrets, armoured hatches, drones) are iron grey with red lamps.
Asteroids: dark grey-brown #4A4038 to #6B5E52, rough, some with metallic veins; fine dust glittering where the sun shines through it.

IMAGES TO MAKE (exactly these 6, landscape 1536x1024, PNG)
M1_ring_establishing.png: the whole ring seen at an angle from 7 km away, half-lit by the sun, the captured asteroid at its centre, the launch rail pointing toward the viewer's side, asteroids in the foreground, the curve of the Earth below.
M2_asteroid_belt.png: flying through the belt: big asteroids close by, one being split by a thick white-blue laser beam, small red-eyed drones coming from behind rocks, the ring far behind, glittering dust backlit by the sun.
M3_spoke_gap.png: the moment of entering: a huge spoke sweeping past very close on the right, the inside of the ring opening ahead, a wingman fighter darting through the gap.
M4_ring_floor.png: standing on the ring's inner floor in robot form: the floor curving up and away in both directions until it rises overhead like an arch, ribs and grinder blocks, amber lamps, a hostile turret with red lamps, an armoured hatch with yellow chevrons beside it, stars and the Earth visible past the ring's edge.
M5_inside_rail.png: inside the launch rail tube: square coil frames receding toward a glowing core at the far end, cyan-white light chasing along the frames, open lattice gaps on the sides showing space and the ring outside.
M6_ring_material_sheet.png: a material and palette sheet on a neutral grey background: 6 square swatches (warm grey plant paint with hazard stripes worn at the edges, bare steel floor plate with scuffs, asteroid rock with a metallic vein, glowing coil frame, iron grey hostile plate with a red lamp, ore slug glowing orange-white) plus the palette colours as flat squares. No text.

RULES
1. All designs must be original. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: Halo rings, the Elysium station, the 2001 space station, Expanse ships or stations, Gundam colonies, Macross, Star Wars, Dead Space ships, Elite Dangerous stations, Interstellar's Endurance.
2. No text, letters, numbers, logos, watermarks, signatures or UI in any image.
3. No people visible. No gore.
4. Keep the palette colours above. Keep the scale described (use the fighters and the robot as scale references).
5. Photoreal-leaning concept art, sharp, high detail, cinematic composition.
6. If an image comes out wrong (text in it, wrong scale, a design that looks like a known franchise), regenerate it. Do not deliver it.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D4_millring/ (create it if missing).
2. File names exactly as listed above. PNG. Each file 10 MB or less (if larger, save as JPG quality 92 with the same base name).
3. Also save D4_NOTES.md in the same folder: one line per image saying what it shows and anything you changed from this brief, and an ASSUMPTIONS section.
4. If the Drive folder or a file name differs from what you expect, find the nearest match yourself (parent or child folder), continue, and write what you did in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH (all must be true)
1. 6 images exist with the exact names. 2. None contains text or logos. 3. Each is landscape 1536x1024 (or larger, same ratio). 4. D4_NOTES.md exists.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_5_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 5 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/D4_millring/
SAVED: <number> of 6 images + D4_NOTES.md
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 5
```

## RUN 6：D5 orbital elevator concept art

```
DOTS RUN 6: D5 orbital elevator concept art

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Make 6 concept art images of the orbital elevator stage (T1 to T6).
2. Save them to My Drive/orbital-relay/stage_art/D5_tether/ with D5_NOTES.md.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make or fetch only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK D5: Make 6 concept art images for a new space stage of an original browser flight game, ORBITAL. Image generation only. Save them to Google Drive.

GAME CONTEXT (read, do not draw text about it)
1. The player flies a small angular fighter (about 15 m long) that can transform into a humanoid robot about 16 m tall. Two wingmen fly the same kind of craft, white #E8ECF0 with blue #3A7BD5 trim.
2. Machines in this world are built from boxes and flat plates: chunky, angular, hard-edged silhouettes, panel lines, bolted plates, no smooth organic curves on machines.
3. Hostile machines have red glowing eyes and red lamps (#FF3B2E). Hostile parts are dull iron grey (#4A4F57) with rusted red (#7E2B22) and dull brass (#A88F4C) trim.
4. The game is set in Earth orbit: the Earth is below, black space, a strong white sun. Look: cinematic and photoreal-leaning, strong light, bloom on bright lights, high detail, no cartoon, no cel shading, no painterly brush look.

STAGE: THE ORBITAL ELEVATOR
A space elevator: a flat dark ribbon 30 m wide, made of carbon #1E2228 with silver guide rails #B8BEC6 on both edges and blue-white lamps #CFE8FF every 100 m, hangs straight down from an orbital station toward the Earth for many kilometres, getting thinner to the eye until it vanishes against the planet. The station at the top is civilian: white-grey #D8DCE0 with orange #E87A2E bands, docking arms, many small lit windows, a big reel housing where the ribbon leaves it. Box-shaped stabiliser nodes with fins sit on the ribbon at intervals. A civilian climber car (white and orange box, wrapped around the ribbon, gripping both rails) rides it. Hostile cutter crawlers (iron grey, armoured front shield, glowing orange vent on the back, red lamps) cling to the ribbon and cut it, throwing sparks. At the bottom end, near the top of the atmosphere, a lower terminal platform with a huge hostile spider-like drilling machine clamped around it by six legs.
The Earth: large, blue oceans and white clouds, the thin blue glow of the atmosphere at the limb; deeper down the Earth fills most of the view.

IMAGES TO MAKE (exactly these 6, landscape 1536x1024, PNG)
T1_station_and_ribbon.png: the station in the foreground with docking arms and lit windows, the ribbon dropping from it straight down toward the Earth far below, three tiny friendly fighters for scale.
T2_cutter_on_ribbon.png: close to the ribbon: a hostile cutter crawler on its face turning its armoured shield toward the viewer, sparks and a glowing cut line, the ribbon running up and down out of frame, the Earth to the side.
T3_standing_on_ribbon.png: a 16 m robot standing on the vertical face of the ribbon as if it were the ground, the ribbon running down toward the huge Earth, the guide rails on both sides, blue lamps receding.
T4_runaway_car.png: the climber car sliding down the ribbon at high speed with sparks from its brakes, glowing yellow brake bolts on its sides, a friendly fighter flying alongside, small red-eyed drones escorting it.
T5_anchor_drill.png: the lower terminal platform at the bottom end of the ribbon with the huge spider-like drilling machine clamped around it, six legs gripping the edges, orange glowing seams, the curve of the Earth and the blue atmosphere glow below.
T6_drill_burning.png: the drilling machine falling away toward the Earth, its underside glowing orange from entry heat, a bright streak with a long trail, seen from above the terminal with the ribbon in the foreground.

RULES
1. All designs must be original. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: Gundam 00 orbital elevators, Mobile Suit Gundam colonies, Halo's Tether, Expanse stations, Elysium, Star Wars, Mass Effect, Destiny's Traveler.
2. No text, letters, numbers, logos, watermarks, signatures or UI in any image.
3. No people visible. No gore.
4. Keep the palette colours above. Keep the scale described (use the fighters and the robot as scale references).
5. Photoreal-leaning concept art, sharp, high detail, cinematic composition.
6. If an image comes out wrong (text in it, wrong scale, a design that looks like a known franchise), regenerate it. Do not deliver it.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D5_tether/ (create it if missing).
2. File names exactly as listed above. PNG. Each file 10 MB or less (if larger, save as JPG quality 92 with the same base name).
3. Also save D5_NOTES.md in the same folder: one line per image saying what it shows and anything you changed from this brief, and an ASSUMPTIONS section.
4. If the Drive folder or a file name differs from what you expect, find the nearest match yourself (parent or child folder), continue, and write what you did in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH (all must be true)
1. 6 images exist with the exact names. 2. None contains text or logos. 3. Each is landscape 1536x1024 (or larger, same ratio). 4. D5_NOTES.md exists.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_6_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 6 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/D5_tether/
SAVED: <number> of 6 images + D5_NOTES.md
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 6
```

## RUN 7：D6 comet tail concept art

```
DOTS RUN 7: D6 comet tail concept art

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Make 6 concept art images of the comet tail stage (C1 to C6).
2. Save them to My Drive/orbital-relay/stage_art/D6_comet/ with D6_NOTES.md.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make or fetch only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK D6: Make 6 concept art images for a new space stage of an original browser flight game, ORBITAL. Image generation only. Save them to Google Drive.

GAME CONTEXT (read, do not draw text about it)
1. The player flies a small angular fighter (about 15 m long) that can transform into a humanoid robot about 16 m tall. Two wingmen fly the same kind of craft, white #E8ECF0 with blue #3A7BD5 trim.
2. Machines in this world are built from boxes and flat plates: chunky, angular, hard-edged silhouettes, panel lines, bolted plates, no smooth organic curves on machines.
3. Hostile machines have red glowing eyes and red lamps (#FF3B2E). Hostile parts are dull iron grey (#4A4F57) with rusted red (#7E2B22) and dull brass (#A88F4C) trim.
4. The game is set near the Earth in space: black space, a strong white sun, the Earth visible far away. Look: cinematic and photoreal-leaning, strong light, bloom on bright lights, high detail, no cartoon, no cel shading, no painterly brush look.

STAGE: INSIDE A COMET'S TAIL
A comet passing near the Earth. Its nucleus is an irregular dark body about 2.4 km long: dark crust #2A2624 with bright ice patches #D8EEF8 and cracks. On its sunlit side, bright white-blue gas jets (#E6F4FF) burst out of vents and stream away, carrying glittering ice chunks. Around it a glowing haze (the coma) of ice dust, blue-grey #8FA6BA, and a long bright tail #B8CADA streaming away from the sun. Inside the haze, visibility is short: shapes fade out after a few hundred metres, the sunlight makes the dust glow. A hostile harvester ship (a long box-built ship about 420 m long, iron grey with rusted red and brass, red lamps, a wide intake funnel on its belly) hovers just above one vent, tied to the comet by four thin dark cables with small red lamps, sucking up ice. Small pale grey drones with red eyes hide in the haze. A friendly scan pulse is a thin bright ring expanding through the haze, after which hidden enemies show as glowing red outlines.

IMAGES TO MAKE (exactly these 6, landscape 1536x1024, PNG)
C1_comet_establishing.png: the comet seen from outside the haze with the sun behind the viewer: the lit nucleus, several gas jets, the coma glowing, the tail streaming away into space, three tiny friendly fighters in the foreground for scale, the Earth small and far away.
C2_haze_ping.png: inside the haze: short visibility, a thin bright scan ring expanding outward, three enemy drones revealed as glowing red outlines in the dust, a wingman fighter close by.
C3_gas_jet.png: beside an erupting gas jet close to the comet's surface: a towering white-blue plume, ice chunks tumbling in it, the dark crust and bright ice below, a fighter riding the edge of the plume.
C4_harvester_cables.png: the harvester ship hovering over a vent in the haze, its four cables running down to anchors on the surface, red lamps along the cables, turrets on its back, a fighter cutting toward a cable.
C5_harvester_flipped.png: the harvester ship tumbling over after a jet blast, its funnel now facing outward with a glowing blue-white core inside, ice spraying around it.
C6_golden_tail.png: the ending: all jets firing at once, the whole tail lit gold #E8D2A0 by the sun, the fighters flying out of the haze toward clear black space.

RULES
1. All designs must be original. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: Rosetta's comet 67P photos used directly, Armageddon or Deep Impact comet scenes, Star Wars, Halo, Mass Effect, Destiny, Expanse ships, Gundam.
2. No text, letters, numbers, logos, watermarks, signatures or UI in any image.
3. No people visible. No gore.
4. Keep the palette colours above. Keep the scale described (use the fighters as scale references).
5. Photoreal-leaning concept art, sharp, high detail, cinematic composition.
6. If an image comes out wrong (text in it, wrong scale, a design that looks like a known franchise), regenerate it. Do not deliver it.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D6_comet/ (create it if missing).
2. File names exactly as listed above. PNG. Each file 10 MB or less (if larger, save as JPG quality 92 with the same base name).
3. Also save D6_NOTES.md in the same folder: one line per image saying what it shows and anything you changed from this brief, and an ASSUMPTIONS section.
4. If the Drive folder or a file name differs from what you expect, find the nearest match yourself (parent or child folder), continue, and write what you did in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH (all must be true)
1. 6 images exist with the exact names. 2. None contains text or logos. 3. Each is landscape 1536x1024 (or larger, same ratio). 4. D6_NOTES.md exists.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_7_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 7 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/D6_comet/
SAVED: <number> of 6 images + D6_NOTES.md
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 7
```

## RUN 8：D7 drydock concept art

```
DOTS RUN 8: D7 drydock concept art

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Make 6 concept art images of this stage (E1 to E6).
2. Save them to My Drive/orbital-relay/stage_art/D7_drydock/ with D7_NOTES.md.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK D7: Make 6 concept art images for a new stage of an original browser flight game, ORBITAL. Image generation only. Save them to Google Drive.

GAME CONTEXT (read, do not draw text about it)
1. The player flies a small angular fighter (about 15 m long) that can transform into a humanoid robot about 16 m tall. Two wingmen fly the same kind of craft, white #E8ECF0 with blue #3A7BD5 trim.
2. Machines in this world are built from boxes and flat plates: chunky, angular, hard-edged silhouettes, panel lines, bolted plates, no smooth organic curves on machines.
3. Hostile machines have red glowing eyes and red lamps (#FF3B2E). Hostile parts are dull iron grey (#4A4F57) with rusted red (#7E2B22) and dull brass (#A88F4C) trim.
4. Look: cinematic and photoreal-leaning, strong light, bloom on bright lights, high detail, no cartoon, no cel shading, no painterly brush look.

STAGE: THE ORBITAL DRYDOCK (space, near the Earth; black space, a strong white sun behind the viewer, the grey Moon large in the background)
A huge unfinished warship, 1600 m long, sits in an orbital drydock. The ship is mostly bare skeleton: 41 octagonal hull frames in a row, a box truss keel, thin stringers, and only about half of the hull covered by plates (primer grey-green #7A8079 with red-oxide patches #7E2B22). Inside the open frames you see half-built deck plates and warm work floodlights (#FFF1D0) every 80 m. The dock around it: square lattice towers on both sides, hazard yellow #D9A62E with black #1C1F24 stripes, girders and braces between them, cranes on top, and four big clamp arms holding the ship (two near the stern, two near the bow). Hostile box-built work machines (iron grey, red eyes) cling to the clamp arms, trying to unbolt them; welding sparks everywhere. At the stern inside the hull: a control room with a glowing red column behind an armoured shutter. Hijacked parts show red lamps: the bridge tower's windows, turrets on the hull top. When the clamps are secured their lamps turn green #90FFB0.

IMAGES TO MAKE (exactly these 6, landscape 1536x1024, PNG)
E1_drydock_establishing.png: the whole ship in its dock seen from a distance, the Moon behind it, sunlight on the scaffolding, welding sparks dotted along it, three tiny friendly fighters in the foreground for scale.
E2_scaffold_weave.png: flying between the yellow-and-black towers and girders close up, a swarm of small hostile welding drones, a wingman banking through a gap.
E3_clamp_arm.png: one clamp arm close up: three hostile work machines on it prying at the clamp, a hydraulic actuator under a red energy shield, the hull frames behind, a fighter attacking.
E4_bow_entry.png: looking into the open bow of the ship: a long corridor of octagonal frames receding into the distance, floodlights making stripes of light and dark, unfinished deck plates sticking out, a fighter flying in.
E5_control_shutter.png: inside the hull at the stern: the control room with a glowing red column behind an armoured shutter that is half open, a fighter in robot form aiming a heavy beam weapon at it.
E6_lights_out.png: the ending: all the ship's red lamps gone dark, a side hull plate blown out with debris drifting, the fighters flying out into open space, the dock still holding the silent ship, the Moon behind.

RULES
1. All designs must be original. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: Star Wars star destroyers or shipyards, Battlestar Galactica, The Expanse shipyards, Gundam, Macross, Halo, Mass Effect.
2. No text, letters, numbers, logos, watermarks, signatures or UI in any image.
3. No people visible. No gore. No sea, no water, no storm.
4. Keep the palette colours above. Keep the scale described (use the fighters as scale references).
5. Photoreal-leaning concept art, sharp, high detail, cinematic composition.
6. If an image comes out wrong (text in it, wrong scale, a design that looks like a known franchise), regenerate it. Do not deliver it.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D7_drydock/ (create it if missing).
2. File names exactly as listed above. PNG. Each file 10 MB or less (if larger, save as JPG quality 92 with the same base name).
3. Also save D7_NOTES.md in the same folder: one line per image saying what it shows and anything you changed from this brief, and an ASSUMPTIONS section.
4. If the Drive folder or a file name differs from what you expect, find the nearest match yourself (parent or child folder), continue, and write what you did in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH (all must be true)
1. 6 images exist with the exact names. 2. None contains text or logos. 3. Each is landscape 1536x1024 (or larger, same ratio). 4. D7_NOTES.md exists.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_8_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 8 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/D7_drydock/
SAVED: <number> of 6 images + D7_NOTES.md
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 8
```

## RUN 9：D8 sunsail fleet concept art

```
DOTS RUN 9: D8 sunsail fleet concept art

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Make 6 concept art images of this stage (F1 to F6).
2. Save them to My Drive/orbital-relay/stage_art/D8_sunsail/ with D8_NOTES.md.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK D8: Make 6 concept art images for a new stage of an original browser flight game, ORBITAL. Image generation only. Save them to Google Drive.

GAME CONTEXT (read, do not draw text about it)
1. The player flies a small angular fighter (about 15 m long) that can transform into a humanoid robot about 16 m tall. Two wingmen fly the same kind of craft, white #E8ECF0 with blue #3A7BD5 trim.
2. Machines in this world are built from boxes and flat plates: chunky, angular, hard-edged silhouettes, panel lines, bolted plates, no smooth organic curves on machines.
3. Hostile machines have red glowing eyes and red lamps (#FF3B2E). Hostile parts are dull iron grey (#4A4F57) with rusted red (#7E2B22) and dull brass (#A88F4C) trim.
4. Look: cinematic and photoreal-leaning, strong light, bloom on bright lights, high detail, no cartoon, no cel shading, no painterly brush look.

STAGE: THE SOLAR-SAIL FLEET (space; black space, a strong white sun shining from the side, the Earth small and far away)
A hostile fleet moves on sunlight. Each ship is a small box-built hull (iron grey #4A4F57, brass #A88F4C trim, red lamps) with a huge flat square sail: a thin mirror film of pale gold #E8D9A8 with soft wrinkles, 1200 m on a side for cargo ships and 1600 m for the flagship. The front faces of the sails (toward the sun) glow and glint; their back faces are dark. Each sail is tied to its hull by four thin dark cables #1C1F24 with small red lamps. The flagship has a long boom through a hole in the centre of its sail, ending in a glowing sphere (the collector, #FFE7A0, strong bloom) inside a faint hexagon-patterned energy shell. One cargo ship's sail faces the flagship and sends a faint golden cone of light (#FFD98A) to the collector.

IMAGES TO MAKE (exactly these 6, landscape 1536x1024, PNG)
F1_sails_establishing.png: the fleet from a distance: several huge golden square sails in a row catching the side light, the flagship in the middle, the faint golden cone of light, three tiny friendly fighters in the foreground for scale.
F2_sail_faces.png: flying close along one sail: the bright wrinkled mirror face on one side, the dark back face on the other, its edge as a thin bright line, a wingman and hostile drones crossing the edge.
F3_cable_cut.png: a sail's corner cable snapping with a spark, the sail corner flipping back, a second sail half folded and sagging, a fighter passing.
F4_collector_shield.png: the flagship's collector close up: the glowing sphere in its hexagon energy shell on the end of the boom, turrets on the hull below firing red bolts, a fighter's beam stopped on the shell with a ripple.
F5_mirror_shot.png: the key moment: a fighter in robot form fires a heavy beam at a cargo ship's sail; the beam bounces off the mirror sail and travels as a bright line to the collector.
F6_gold_collapse.png: the ending: the flagship's huge sail breaking up into glittering gold fragments, the collector burnt out, the fighters flying out through the sparkling cloud toward black space.

RULES
1. All designs must be original. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: Star Wars solar sailers, Interstellar, Halo, Mass Effect, The Expanse, Gundam, real NASA or JAXA solar sail mission photos used directly.
2. No text, letters, numbers, logos, watermarks, signatures or UI in any image.
3. No people visible. No gore. No sea, no water, no storm.
4. Keep the palette colours above. Keep the scale described (use the fighters as scale references).
5. Photoreal-leaning concept art, sharp, high detail, cinematic composition.
6. If an image comes out wrong (text in it, wrong scale, a design that looks like a known franchise), regenerate it. Do not deliver it.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D8_sunsail/ (create it if missing).
2. File names exactly as listed above. PNG. Each file 10 MB or less (if larger, save as JPG quality 92 with the same base name).
3. Also save D8_NOTES.md in the same folder: one line per image saying what it shows and anything you changed from this brief, and an ASSUMPTIONS section.
4. If the Drive folder or a file name differs from what you expect, find the nearest match yourself (parent or child folder), continue, and write what you did in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH (all must be true)
1. 6 images exist with the exact names. 2. None contains text or logos. 3. Each is landscape 1536x1024 (or larger, same ratio). 4. D8_NOTES.md exists.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_9_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 9 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/D8_sunsail/
SAVED: <number> of 6 images + D8_NOTES.md
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 9
```

## RUN 10：D9 far-side dish concept art

```
DOTS RUN 10: D9 far-side dish concept art

This text is complete by itself. Do not rely on any earlier run, chat or memory. Everything you need is below. Do only what this text asks.

THIS RUN DOES (only these, in this order)
1. Make 6 concept art images of this stage (M1 to M6).
2. Save them to My Drive/orbital-relay/stage_art/D9_fardish/ with D9_NOTES.md.
3. Save the run report.

IF PART OF THIS WAS DONE BEFORE
If the target folder already holds some of these files from an earlier try, check each one against this text. Keep the ones that pass. Make only the missing or failing ones. Never make duplicates (no "copy" or "(1)" in names).
If you run out of time, save what is finished, write the report with STATUS: PARTIAL, and stop. The same text will be sent again as the next run.

==== TASK ====
TASK D9: Make 6 concept art images for a new stage of an original browser flight game, ORBITAL. Image generation only. Save them to Google Drive.

GAME CONTEXT (read, do not draw text about it)
1. The player flies a small angular fighter (about 15 m long) that can transform into a humanoid robot about 16 m tall. Two wingmen fly the same kind of craft, white #E8ECF0 with blue #3A7BD5 trim.
2. Machines in this world are built from boxes and flat plates: chunky, angular, hard-edged silhouettes, panel lines, bolted plates, no smooth organic curves on machines.
3. Hostile machines have red glowing eyes and red lamps (#FF3B2E). Hostile parts are dull iron grey (#4A4F57) with rusted red (#7E2B22) and dull brass (#A88F4C) trim.
4. Look: cinematic and photoreal-leaning, strong light, bloom on bright lights, high detail, no cartoon, no cel shading, no painterly brush look.

STAGE: THE FAR-SIDE RADIO TELESCOPE (on the Moon's far side; airless, black sky full of sharp stars, a low hard white sun making long black shadows; no Earth in the sky except in the ending image M6)
A crater about 6 km across with a rim 420 m high. On its light grey floor (regolith #8A8781, darker #5E5B57 in small craterlets) stand 36 white bowl-shaped radio dishes (each 60 m across on a pedestal) in three rings, each with a small beige-grey #B8B2A6 control hut beside it and a flat landing pad in front of the hut. In the centre, one giant dish 320 m across on a tripod, with a receiver housing at its focus. Six dishes have been hijacked: iron grey retrofit plates #4A4F57, red lamps #FF3B2E and a pulsing red haze at the feed horn; around them the view shimmers with red interference (the jamming). Low gravity: a robot can leap from dish rim to dish rim.

IMAGES TO MAKE (exactly these 6, landscape 1536x1024, PNG)
M1_crater_reveal.png: flying low over the outer plain, cresting the crater rim: the whole valley of white dishes revealed below in long shadows, the giant central dish in the middle, three tiny friendly fighters for scale, black starry sky.
M2_jammed_view.png: inside the jamming: red interference shimmer around a hijacked dish, hostile drones flickering half visible, a wingman diving in ahead.
M3_pad_hold.png: a fighter in robot form standing on the landing pad in front of a control hut, the hijacked dish behind it with its red haze fading.
M4_dish_leap.png: a robot in mid-leap in low gravity from the rim of one white dish to the next, long shadows, dust drifting slowly.
M5_central_receiver.png: the giant central dish: its receiver housing opening at the focus, turrets around it, a sniper flash from the crater rim far away, a fighter aiming a heavy beam.
M6_earthrise.png: the ending: the jamming gone, stars sharp, the blue-and-white Earth slowly rising over the crater rim, the fighters flying above the quiet white dishes.

RULES
1. All designs must be original. Do not copy or imitate any existing game, film, anime or book design. Specifically do not resemble: 2001: A Space Odyssey, Contact, real Arecibo or FAST telescope photos used directly, Halo, Mass Effect, Gundam, the film Moon (2009).
2. No text, letters, numbers, logos, watermarks, signatures or UI in any image.
3. No people visible. No gore. No sea, no water, no storm.
4. Keep the palette colours above. Keep the scale described (use the fighters as scale references).
5. Photoreal-leaning concept art, sharp, high detail, cinematic composition.
6. If an image comes out wrong (text in it, wrong scale, a design that looks like a known franchise), regenerate it. Do not deliver it.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D9_fardish/ (create it if missing).
2. File names exactly as listed above. PNG. Each file 10 MB or less (if larger, save as JPG quality 92 with the same base name).
3. Also save D9_NOTES.md in the same folder: one line per image saying what it shows and anything you changed from this brief, and an ASSUMPTIONS section.
4. If the Drive folder or a file name differs from what you expect, find the nearest match yourself (parent or child folder), continue, and write what you did in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH (all must be true)
1. 6 images exist with the exact names. 2. None contains text or logos. 3. Each is landscape 1536x1024 (or larger, same ratio). 4. D9_NOTES.md exists.

==== RUN REPORT (always write it, even if the run failed) ====
1. Save it as DOTS_RUN_10_REPORT.md in My Drive/orbital-relay/dots_runs/ (create the folder if missing; overwrite an older one with the same name).
2. Also print the same text as your last message.
3. Use exactly this form, one line each:
DOTS RUN 10 REPORT
STATUS: DONE or PARTIAL or FAILED
FOLDER: My Drive/orbital-relay/stage_art/D9_fardish/
SAVED: <number> of 6 images + D9_NOTES.md
MISSING OR FAILED: <file names, or none>
CHANGES FROM THIS TEXT: <short, or none>
NEXT: <what is still left for a repeat of this same run, or none>

END OF DOTS RUN 10
```
