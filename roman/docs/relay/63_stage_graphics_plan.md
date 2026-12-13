# 地上ステージのグラフィック制作計画（宇宙と同じ品質、上限は M4 の Mac で快適に動くまで）

- 本人（2026-12-14）：「グラフィック強化し、いまの宇宙並みに作り込みたい。画像生成ほか、さまざま駆使して行う必要があると思うので、その設計や指示書も作成しておいて。」「限界値がmac m4で快適動作するまでだから、そのラインを見極めて。適宜スマホ用は負荷を考えて設計して。」
- 上限の数値と測り方は `60_stage_common.md` §8（M4：95パーセンタイル16.7ms、描画回数は全体で400、三角形は全体で350万、ステージの画像は256MB／スマホ：33ms、120、60万、48MB）。
- 誰が何を作るか：絵（コンセプトアート・空と遠景の板・マーク類）＝Dots の画像生成、写真の質感（雪・氷・岩・砂・鉄）＝CC0 の素材サイトから Claude が集める、光の計算と粒子と形を作るコード（シェーダ・地形・艦）＝Gemini、合体・圧縮・確認＝Claude。
- 順番：D1（コンセプトアート、2026-12-14 に10枚届いた：Drive `stage_art/D1_concept/`）→ Claude が設計の見た目を合わせた（61 §11b、62 §9b）→ D2（Dots）・T1（Claude）・G14（Gemini）を同時に → G14 が通ったら G15・G16 を同時に → Claude が合体して測る → 本人が M4 とスマホで `?perf=1` を回す。

The rest is the plan in English for the other AIs.

## 1. What "as good as space" means here

The space scene sets the bar: high-resolution photographic sky images, an HDR pipeline with bloom and a filmic output, sharp emissive lights, strong sun with hard shadows, and generous particle effects. The ground stages must match that on PC:
1. Light: one strong sun with a real shadow map on PC; sky light and bounce approximated (hemisphere + a cheap ambient occlusion baked into vertex colours); aerial perspective everywhere (60 §3 `stage_fog.js`).
2. Surfaces: photographic CC0 material sets (colour, normal, roughness) on every large surface, blended by slope and height, with large-scale variation so tiling never shows; hand-made details (decals) where the eye rests (ship hull, dam, pad).
3. Sky: an analytic atmosphere that agrees with the fog colour, a sun disk with halo and a cirrus layer; matte horizon cards for far mountains or mesas.
4. Motion: wind particles, falling snow curtains or dust plumes, sparkles on snow and ice, heat shimmer over sand (PC), steam, fire.
5. Phone: same composition, palette, sun and sky; coarser geometry, 512 px materials, no shadow map (blob shadows), fewer particles, no extra render targets.

## 2. Asset list

| # | asset | stage | made by | PC file | phone file | notes |
|---|---|---|---|---|---|---|
| A01 | concept art A1–A5, B1–B5 | both | Dots (D1) | reference only, not shipped | — | the visual target for every check |
| A02 | snow material (colour, normal, roughness) | canyon | Claude from CC0 (T1) | 2048² webp | 512² webp | |
| A03 | blue glacier ice material | canyon | T1 | 2048² | 512² | |
| A04 | dark rock / cliff material | canyon | T1 | 2048² | 512² | |
| A05 | glacier strata band (layered ice with sediment lines), tileable horizontally | canyon | Dots (D2) + Claude makes it seamless | 2048×1024 webp | 512×256 | applied by world height on walls |
| A06 | ice bubble layer (white bubbles and cracks on transparent) | canyon | Dots (D2) | 1024² png→webp with alpha | 256² | parallax layer inside ice (PC only) |
| A07 | far ice mountains horizon cards ×3 (transparent sky) | canyon | Dots (D2) | 1536×1024 webp alpha | 768×512 | placed in a ring at 15–25 km |
| A08 | rippled dune sand material | landship | T1 | 2048² | 512² | |
| A09 | packed / tracked sand material | landship | T1 | 2048² | 512² | furrows |
| A10 | desert rock material | landship | T1 | 2048² | 512² | mesas, wreck bases |
| A11 | painted steel plates material | landship | T1 | 2048² | 512² | ship hull |
| A12 | rusty metal / worn paint material | landship | T1 | 2048² | 512² | hull edges, wrecks |
| A13 | ship decal atlas (hazard stripes, chevrons, panel markers, vents, no letters or digits) | landship | Dots (D2) | 2048² webp alpha | 512² | 4×4 cells |
| A14 | grime atlas (rust streaks, oil leaks, scorch marks, sand drifts against plates) | landship | Dots (D2) | 2048² webp alpha | 512² | 4×4 cells |
| A15 | desert mesas horizon cards ×3 | landship | Dots (D2) | 1536×1024 webp alpha | 768×512 | |
| A16 | sandstorm wall texture (billowing dust, tileable horizontally) | landship | Dots (D2) + Claude seamless | 2048×1024 webp | 512×256 | scrolled and layered in a shader |
| A17 | pad and dam decal sheet (yellow-black edge stripes, bolts, frost on metal) | canyon | Dots (D2) | 1024² webp alpha | 256² | |
| A18 | sky, fog, sun, cirrus | both | Gemini (G14 shader) | code | code | no image; matches fog exactly |
| A19 | terrain shading (triplanar, slope/height blend, macro variation, ripples, sparkles) | both | Gemini (G14) | code | code (biplanar) | |
| A20 | ice shading (fresnel, depth tint, bubble parallax, backlight glow) | canyon | Gemini (G15) | code | code (no parallax) | |
| A21 | particles (snow streaks, spindrift, sand streaks, dust plume, steam, fire, sparkles, shards) | both | Gemini (G14 systems, G15/G16 presets) | code + one shared 512² soft-sprite atlas generated in code | same, 256² | one draw per system |
| A22 | heat haze | landship | Gemini (G14) | half-res pass inside the stage renderer | off | PC only |
| A23 | blob shadows for player and wingmen | both | Gemini (G14) | decals | decals | phone's only shadows |
| A25 | frozen lake in the canyon basin (polished ice, sky reflection by fresnel, cracks, floes) | canyon | Gemini (G15) | code, uses A03 colours | code (no cracks) | from A4; never open water |
| A26 | glacier icefall backdrop behind the basin | canyon | Gemini (G15) | code, ice and snow materials | code (coarser) | from A4 |
| A27 | desert rock outcrops (layered red-brown rock) | landship | Gemini (G16) | code, A10 material | same | from B1, B4 foregrounds |
| A24 | ship, dam, gate, pods, turrets geometry | both | Gemini (G15/G16) | code (boxes + bevel trick) | code (fewer parts) | world style: boxes |

Palettes measured from the D1 material sheets (use these for colour matching in T1 and for the fallback colours in stage_tex):
- Canyon (A5): #1D4C72, #4D88B4, #B5DBEC, #E9EFF6, #99AEC4, #2F3138, #584D46, #2B5C9E, #C8DDEE, #FDEFDA.
- Desert (B5): #E1BF8E, #C38E57, #845737, #664632, #5484B8, #E5CEAE, #AC7344, #585651, #1E1F23, #7D2B23, #A2864B, #F93F2F, #FD863C.

Not used on purpose: photogrammetry meshes, third-party models, video, any asset whose licence is not CC0 or self-made.

## 3. Files, sizes and formats

- Folder in the game: `roman/textures/stage/<canyon|landship>/pc/` and `/sp/`, plus `roman/textures/stage/CREDITS.md` (same table format as `textures/icarus/CREDITS.md`: file, where used, site, asset name and URL, licence).
- Names: `<material>_<map>.webp` with map one of `col`, `nrm`, `orm` (occlusion R, roughness G, metal B packed). Example: `snow_col.webp`, `snow_nrm.webp`, `snow_orm.webp`. Generated images: `<id>_<name>.webp` (for example `a05_strata.webp`).
- Encoding: colour webp quality 85; normal webp quality 92 (lossy is fine at that level, check for banding); orm webp quality 90; alpha images webp with alpha quality 90. Mipmaps generated by three.js. Anisotropy 8 PC (quality table), 1–4 phone.
- Totals per stage: PC folder at most 40 MB on disk and 256 MB in GPU memory (counted as width × height × 4 × 1.33 per texture); phone folder at most 5 MB and 48 MB in GPU memory.
- Loading: `stage_tex.js` loads only the tier's folder (PC: `pc/` only when `opts.pc`; otherwise `sp/`), during the fade of the episode start, and shows a procedural fallback if a file is missing, so a missing file never stops the game.

## 4. Drive folders for hand-over (each file at most 10 MB)

- `My Drive/orbital-relay/stage_art/D1_concept/` concept art (D1)
- `My Drive/orbital-relay/stage_art/D2_images/` generated textures and cards (D2), originals at the size generated
- `My Drive/orbital-relay/stage_art/T1_cc0/` CC0 downloads as fetched (Claude), plus `T1_SOURCES.md`
- `My Drive/orbital-relay/gemini_G14/`, `gemini_G15/`, `gemini_G16/` Gemini output zips
- Zips that Dots builds for Gemini start with a file `はじめに.md` whose first line is: 「貼り付け文は入力欄に直接貼る。zipやはじめに.mdを添付しても指示にはならない（添付だけだと依頼が空欄と判定される）」. The paste text itself always goes in the chat input.

## 5. Orders and their order

| order | to | file | can start when | output |
|---|---|---|---|---|
| D1 | Dots (image generation) | 64_dots_order_D1_concept_art.md | now | stage_art/D1_concept/ |
| D2 | Dots (image generation) | 65_dots_order_D2_stage_images.md | D1 is accepted by the user | stage_art/D2_images/ |
| T1 | Claude (this project) | 66_claude_order_T1_cc0_textures.md | D1 is accepted | textures/stage/… and CREDITS.md on branch stage/base |
| G14 | Gemini | 67_gemini_order_G14_stage_kit.md | D1 accepted (the art goes into its zip) | gemini_G14/ |
| G15 | Gemini | 68_gemini_order_G15_canyon.md | G14 accepted by Claude | gemini_G15/ |
| G16 | Gemini | 69_gemini_order_G16_landship.md | G14 accepted by Claude | gemini_G16/ |
| K-stage | Claude | — | each order arrives | merges into `stage/integration`, runs tests and screenshots, measures counts; the user publishes with 「公開」 |
| C-stage | ChatGPT (later) | — | after the stages play | radio lines for the trigger keys in 61 §9 and 62 §7 |

If a Claude Sonnet is useful for a side job (for example checking CREDITS.md against the sites), its paste text is addressed to 「Claude テッサ」.

## 6. Acceptance checks (Claude runs them; every order lists the ones that apply)

1. Licence: every shipped file is in CREDITS.md with a CC0 source URL, or is listed as generated for this game by Dots (D1/D2) or by code.
2. Look: headless screenshots at the measurement points (61 §10, 62 §8), PC tier and phone tier, put side by side with the matching concept art into `stage_art/checks/<order>/`; the user looks at them before 「公開」.
3. Seams: tileable images (A05, A16, all CC0 sets) rendered on a 4×4 repeat show no visible seam (Claude checks a crop at 400%).
4. Colour: the average colour of the sky, snow or sand and the shadowed walls in the screenshots stays within the D1 palette range (ΔE under 12 for the main areas).
5. No text: generated images contain no letters, digits, logos or watermarks.
6. Counts: draw calls, triangles, texture bytes and particles at each measurement point stay within 60 §8.1 for each tier.
7. Speed: the user's `?perf=1` runs on the M4 Mac and the phone (60 §8.3). If PC misses 16.7 ms at the 95th percentile, Claude lowers the PC budget by one step (60 §8.2 order) in code and asks for one more run.
8. Font rule for any page or image with text that the user reads (check sheets, view pages): standard Japanese system fonts only.

## 7. Ocean stage additions (70, added 2026-12-14)

| # | asset | maker | PC | phone | note |
|---|---|---|---|---|---|
| O-A1 | concept art O1 to O6 | Dots (D3, `71`) | — | — | the look to match |
| O-A2 | sea: 4-direction wave normals, sun glitter, sky reflection from the analytic sky, cloud shadow mask | Gemini (G17) | code + one 512² tiling noise normal made in code | code, 2 directions, no cloud shadows | no reflection render target |
| O-A3 | cumulus puffs: 8-shape atlas with a normal channel, generated in code | Gemini (G17) | 1024² atlas, 1500 puffs | 512² atlas, 400 puffs, none beyond 6 km | at most 6 layers deep per pixel |
| O-A4 | barrier shell: hexagon pattern, fresnel, hit ripples, quarter flicker, collapse wave | Gemini (G17) | code | code (no ripples beyond 4 at once) | additive, one draw |
| O-A5 | carrier hull and fighters | Gemini (G17) | code (boxes + bevel trick), hull steel and oxide paint from T1 (`landship` steel set reused) | same, fewer parts | world style: boxes |
| O-A6 | contrails, flak puffs, smoke, fire, splash | Gemini (G17 presets on G14 systems) | code | code, half counts | one draw per system |

No new texture files are needed for the ocean: the sea and clouds are generated in code, and the carrier reuses the steel and oxide paint of the landship (T1). The acceptance checks of section 6 apply, with O1 to O6 as the reference images.
