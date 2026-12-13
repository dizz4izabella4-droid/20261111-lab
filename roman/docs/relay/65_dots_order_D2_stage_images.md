# Dots（ChatGPT）指示書 D2：地上ステージの画像素材（遠景の板・地層・マーク類）

- 出すのは D1 のコンセプトアートを本人が見て「これでいい」となったあと。D1 の絵を見本として一緒に渡す（Dots は D1 を自分で作ったので、同じ会話で続けるのがいちばん良い）。
- 何に使うか：`63_stage_graphics_plan.md` §2 の A05・A06・A07・A13・A14・A15・A16・A17。
- 結果：Drive `My Drive/orbital-relay/stage_art/D2_images/`。1ファイル10MB以下。圧縮・大きさ違いを作るのは Claude（継ぎ目の確認は本人の指示で後回し、2026-12-14）。

- 2026-12-14：Dots は 30分に1回しか動けないので、実際に出すのは `92_dots_runs.md` の RUN 2・RUN 3（この12枚を峡谷6枚・砂漠6枚に分けたもの）。下は元の全体版。

## 貼り付け文

```
TASK D2: Make 12 texture and backdrop images for the same two stages as D1 (ice canyon, desert land battleship). Image generation only. Match the D1 concept art and palettes exactly. Save to Google Drive.

COMMON RULES
1. Original designs only (same list of forbidden look-alikes as D1).
2. No text, letters, digits, logos, watermarks, signatures, UI, people.
3. Flat, even lighting for textures (no strong shadows baked in, no vignette, no perspective): they are applied to 3D surfaces in the game. Backdrop cards keep the D1 sunlight direction (canyon: sun high behind the viewer; desert: sun high, slightly from the viewer's right).
4. "Transparent" means a PNG with a real alpha channel (no checkerboard painted in).
5. Regenerate any image that breaks a rule. Do not deliver it.

IMAGES (exact names, PNG)
Canyon:
1. a05_strata.png, 1536x1024: a straight-on, flat view of a layered glacier ice wall: horizontal bands of clear blue ice, white bubbly ice and thin dark sediment lines, filling the whole frame, the left and right edges must continue each other (seamless horizontally). Palette: #1E4E79, #4F8FBF, #BFE3F2, #5B4E46.
2. a06_bubbles.png, 1024x1024, transparent: white air bubbles of many sizes and thin white cracks floating in nothing, evenly spread, seamless on all edges.
3. a07_ice_mountains_1.png, a07_ice_mountains_2.png, a07_ice_mountains_3.png, 1536x1024, transparent above the ridgeline: a far range of icy mountains seen from 20 km, pale and hazy (horizon colour #CFE4F2 blending into them), the ridgeline in the upper half, the bottom quarter fading into white haze. Three different ridgelines.
4. a17_pad_decals.png, 1024x1024, transparent, a 4x4 grid of square cells: yellow-black diagonal edge stripes (straight), stripes (corner piece), round bolt heads, frost crystals on metal edge, a grated floor panel, a drain grate, a lamp housing seen from the front, a scuffed metal plate, the rest frost streaks. Each cell self-contained with a transparent background.
Desert:
5. a13_ship_decals.png, 2048x2048 or 1536x1536, transparent, a 4x4 grid: hazard stripes (straight and corner), chevrons, abstract panel marker shapes (bars, dots, triangles, no letters or digits), vent grilles, hatch outlines, rivet rows, warning triangles without symbols inside, oxide red paint patches with worn edges. Colours from the D1 desert palette (#7E2B22, #A88F4C, #1C1F24, white #E8E2D6, yellow #D8B23A).
6. a14_grime.png, same size and grid, transparent: rust streaks running down, oil leak stains, scorch marks (round and long), sand drifted against a plate edge, dust layer patches, chipped paint edges, bullet-scar pits, soot plumes.
7. a15_mesas_1.png, a15_mesas_2.png, a15_mesas_3.png, 1536x1024, transparent above the skyline: far desert mesas and buttes seen from 15 km in heat haze, horizon colour #E9D7B8 blending in, bottom quarter fading into haze. Three different skylines.
8. a16_sandstorm.png, 1536x1024: a straight-on view of a towering wall of billowing brown dust (#B07A4A with lighter #E8C99A tops), filling the frame, seamless horizontally, the top edge thinning to soft wisps.

DELIVERY
1. Google Drive folder: My Drive/orbital-relay/stage_art/D2_images/ (create if missing). Exact file names. Each 10 MB or less.
2. D2_NOTES.md in the same folder: one line per image, anything changed from this brief, an ASSUMPTIONS section.
3. If the folder or names differ from what you expect, find the nearest match yourself, continue, and note it in ASSUMPTIONS. Do not stop.

CHECK BEFORE YOU FINISH
1. 12 images with exact names. 2. Transparent ones have real alpha. 3. No text or logos anywhere. 4. D2_NOTES.md exists.

END OF TASK D2
```
