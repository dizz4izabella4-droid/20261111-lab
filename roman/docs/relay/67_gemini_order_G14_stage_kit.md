# Gemini 指示書 G14：地上ステージの共通の土台（空・霧・地形・粒子・進行役・つなぎ込み・測る道具）

- 出すのは D1 のコンセプトアートを本人が受け入れたあと（絵を zip に入れる）。
- 入力の zip（G14_inputs.zip）：Claude が切る `stage/base` から、下の INPUT FILES。relay/ember-line の 60〜63 と 70 も入れる。D1 の絵10枚は `art/` に入れる。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G14/`。

## 貼り付け文

```
TASK G14: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), build the shared foundation for ground stages: a stage renderer (sky, height fog with aerial perspective, sun and shadow, terrain clipmap with triplanar materials, particles, heat haze), stage-owned hostiles, the StageHost that runs a stage game, the main.js and warp.js hooks, a flat test stage, and the performance measurement tools. Quality must reach the level of the game's current space scene on PC, within the Apple M4 limits, and be designed for phone load.

READ FIRST (in the zip)
1. roman/docs/relay/60_stage_common.md: THE CONTRACT. Follow every section. Sections 4 to 8 and 10 define what you build.
2. roman/docs/relay/63_stage_graphics_plan.md: what "as good as space" means, texture files and fallbacks.
3. roman/docs/relay/61_stage_ice_canyon_design.md, 62_stage_land_ship_design.md and 70_stage_ocean_dogfight_design.md: the three stages that will use your kit (built later by other orders). Your kit must support everything they ask for (push and beamClip for the ocean, walls via boxesAt, moving collision via mover, groundAt with height, carry, holdWing, markers, bars, radio triggers, rinSnipe fallback, end card).
4. art/: concept art A1 to A5 and B1 to B5. Your sky, fog, light and terrain shading must reach this look.
5. roman/js/dest/icarus.js and dest/icarus_stage.js: how an existing destination with its own scene is drawn (StagePass in main.js). Copy the pattern, do not edit these files.

BUILD (all new files in roman/js/stage/ unless stated)
1. stage_kit.js: createStageRenderer(THREE, renderer, opts) with opts { pc, phone, sun: {dir, color, intensity}, sky: {...}, fog: {...}, far }. Returns { scene, cam, sun, fogU, add(obj), update(dt, camera, base, h), render(r, target), stats() }. Its camera copies the main camera each frame (position minus base). PC: one directional shadow map 2048 following the player (1.6 km box, stabilised to texel steps to avoid shimmer); phone: no shadow map.
2. stage_sky.js: analytic sky dome (Rayleigh and Mie single-scattering approximation good enough to look right from ground level to 3 km altitude, plus an altitude term that darkens the zenith toward black from 6 to 15 km and fades in stars, for the ocean stage's climb in 70), sun disk and halo, a moving cirrus layer (procedural noise), horizon haze colour that equals the fog colour at the horizon, optional ring of horizon cards (images with alpha, from stage_tex; procedural ridgeline fallback).
3. stage_fog.js: applyStageFog(material, fogU): one GLSL chunk injected with onBeforeCompile into MeshStandardMaterial and custom shaders: exponential height fog plus in-scatter toward the sun (aerial perspective). Same function on CPU for the main-scene fog colour (dest.fog).
4. stage_terrain.js: (a) Clipmap(THREE, heightFn, opts): CPU bakes the height function into a float texture (PC 2048², phone 1024²) over the stage area; GPU rings (PC 6 levels, base cell 2 m; phone 5 levels, base 4 m) sample it in the vertex shader; normals from the texture; seams between rings stitched. (b) TerrainMaterial(THREE, layers, opts): triplanar on PC, biplanar on phone; up to 3 layers chosen by slope and height with noise-broken edges; each layer colour+normal+orm from stage_tex; macro variation (large-scale noise on colour and roughness) so tiling never shows; optional procedural sand ripples (normal only) and snow sparkles (PC). Fog chunk applied.
5. stage_tex.js: loadSet(THREE, stageId, names, pc) -> textures from roman/textures/stage/<id>/pc/ or sp/ with the names in 63 §3; if a file fails, return a procedural canvas fallback with the right mean colour (so the game never stops on a missing file). Reports total GPU bytes.
6. stage_fx.js: GPU-instanced particle systems with one draw call each: Streaks (wind-driven snow or sand near the camera), Curtains (spindrift falling off a rim line), Plume (dust trail behind a moving emitter), Burst (shards, dust, steam, fire, soot), Sparkles (snow glints, PC only), BlobShadow (dark soft decals projected under given objects onto ground()), HeatHaze (PC only: half-resolution distortion of the stage image near the ground inside stage render, no extra pass in main.js). One shared soft-sprite atlas generated in code. Counts per tier from 60 §8.1.
7. stage_foes.js: SwarmGroup, GunPod, Turret: world style (boxes, iron grey #4A4F57, rusted red #7E2B22, brass #A88F4C, red eyes and lamps), shape { pos, r, alive, hp, stage: true, rin }, numbers from HOSTILE in hostiles.js (import only). Bolts: red, drawn instanced. Each kind drawn instanced (one draw per kind).
8. stage_host.js: StageHost per 60 §5 and §6 (ctx with say, talking, explode, shake, sfx, hitPlayer, holdWing, wingShot, rinSnipe fallback beam, marker, bar, addBoxes, removeBoxes, mover with carry per §7, dev, end, push; and the optional game.beamClip applied to every player laser before hit tests, through a [STAGE G14] line in main.js where the laser length is decided). Radio like EmberLine in ember/ember_line.js (radio.external, radio.textOnly), lines from roman/conversation/stage_<id>_lines.json; create these three files with an empty lines array and the keys from 61 §9, 62 §7 and 70 §7. End card: reuse ember/endcard.js if its API fits, otherwise a simple card (title = episode code, one line "MISSION COMPLETE"), then the episode select. The automatic step-down of 60 §8.2. The perf tools of 60 §8.3 (?perf=1 camera path from the stage's measurement points given by the game as `perfPoints`, results panel and one console line).
9. stage_test.js: test stage `stagetest` per 60 §3: flat-ish procedural terrain with hills, a test box tower, a moving box ship (mover test with carry), 3 gun pods, 2 swarm groups, all FX on, `?stress=0..4` scales terrain density, particle counts, foe counts and draw calls from phone budget (0) through PC budget (2) to twice PC (4). A tiny StageGame with 2 phases so every host feature is used.
10. Hooks per 60 §5 in roman/js/main.js and roman/js/warp.js, each line marked // [STAGE G14]. Add the episodes for canyon and landship to roman/js/episodes.js only as comments (Claude enables them when G15 and G16 arrive); add stagetest to warp.js DESTS.

EDIT ONLY
New files in roman/js/stage/ (above), roman/conversation/stage_canyon_lines.json, stage_landship_lines.json and stage_ocean_lines.json (new), and small marked hooks in roman/js/main.js, roman/js/warp.js, roman/js/episodes.js. Do not edit any other existing file.

PROHIBITIONS
1. Do not edit icarus/index.html, roman/js/dest/*, roman/js/ember/*, roman/js/rescue/*, hostiles.js, enemies.js, wingmen.js, descent.js, space.js, fx.js, audio.js (other orders own them; see roman/docs/relay/05_file_owners.md).
2. Do not write any radio line text. Do not change saved-data keys.
3. Do not use names, designs, music or images from other works. No network loads except `three` through the import map and the texture files of this game.
4. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
5. No eval, no new Function, no new globals, no per-frame allocation in update or render paths.

DELIVERABLES
1. Every new or changed file in full at its path.
2. Tests in roman/tests/stage/kit/ (Node, real `three`, fakes for renderer, scene, radio, player): (1) clipmap height at 200 random points equals heightFn within 0.5 m; (2) applyStageFog compiles into MeshStandardMaterial (string check of the injected chunk) and the CPU fog colour equals the GLSL formula at 5 sample distances; (3) mover.move shifts every box and the part bb by exactly (dx,dy,dz) without allocating new arrays; (4) carry moves a grounded MS player by the same delta and leaves a cruise player alone; (5) StageHost runs the test game to 'done' with fakes; (6) say() queues each trigger once; (7) step-down turns steps off in the 60 §8.2 order; (8) stress levels 0, 2, 4 produce the expected particle and foe counts; (9) 600 frames of host.update with the test game allocate nothing per frame and take under 100 ms total in Node. Each prints PASS or FAIL; last line ALL_PASSED=true|false.
3. roman/tests/stage/kit/kit_view.html: runs alone (no game), free camera, buttons PC/phone, stress 0–4, toggles for shadow, fog, particles, heat haze; shows draw calls, triangles, texture MB.
4. ASSUMPTIONS.md and REPORT.md (every change file by file; PC vs phone differences; estimated cost of each feature in ms on an M4 class GPU and how you estimated it).
Return one zip named G14_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G14_inputs.zip; read them all first)
- roman/docs/relay/60_stage_common.md, 61_stage_ice_canyon_design.md, 62_stage_land_ship_design.md, 70_stage_ocean_dogfight_design.md, 63_stage_graphics_plan.md, 05_file_owners.md
- art/A1..A5, art/B1..B5 (concept art)
- roman/js/main.js, warp.js, episodes.js, hakoniwa.js, quality.js, util.js, weapons.js, hostiles.js, enemies.js, wingmen.js, fx.js, radio.js, audio.js, space.js
- roman/js/dest/icarus.js, roman/js/dest/icarus_stage.js, roman/js/ember/ember_line.js, roman/js/ember/endcard.js
- roman/index.html, roman/css/style.css

ACCEPTANCE (Claude checks)
1. node --check passes for every JS file; the kit tests print ALL_PASSED=true.
2. ?dest=stagetest runs on PC and phone tiers; the hooks do not change any other episode (Claude replays FIRST FEATHER, SPEARPOINT, EMBER LINE and NO ORDERS start-up).
3. Counts at stress 2 within the PC budget and at stress 0 within the phone budget (60 §8.1).
4. Screenshots of the test stage at noon light read as the same world as the concept art (sky, haze, sun, terrain shading).

END OF ORDER
```
