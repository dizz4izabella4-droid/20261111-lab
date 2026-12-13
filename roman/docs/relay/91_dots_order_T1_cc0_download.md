# Dots（ChatGPT）指示書 T1-DL：CC0 の写真の質感8種をダウンロードして Drive に置く

- 2026-12-14：本人の指示で、ダウンロードはデスクトップ版ノラが行う（`94_desktop_orders.md` の N1）。この文書は使わない。

- なぜ Dots か：T1（`66`）の素材サイト Poly Haven と ambientCG に、Claude の作業環境からはつながらない（2026-12-14 確認、接続拒否）。Dots が取ってきて Drive に置き、変換・色合わせ・登録は Claude が `66` の手順 3〜7 で行う。
- 何を：`63_stage_graphics_plan.md` §2 の A02・A03・A04・A08・A09・A10・A11・A12。見本は D1 の素材シート A5（峡谷）と B5（砂漠）。
- 結果：Drive `My Drive/orbital-relay/stage_art/T1_cc0/`（1ファイル10MB以下）と `T1_SOURCES.md`。
- Dots が自分でファイルを取れない場合：候補のページ URL を T1_SOURCES.md に書いて止まらずに終える。そのあと本人が URL から手で取って同じフォルダに置く。

- 2026-12-14：実際に出すのは `92_dots_runs.md` の RUN 1（同じ中身に、やることの一覧・やり直し方・決まった形の完了報告を付けたもの）。

## 貼り付け文

```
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

END OF TASK T1-DL
```
