# Gemini 指示書 G15：氷の峡谷（WHITE VEIN・仮）

- 出すのは G14 を Claude が受け入れたあと（G15 と G16 は同時に出せる）。
- 入力の zip（G15_inputs.zip）：Claude の `stage/integration`（G14 入り）から、下の INPUT FILES。relay の 60〜63 と D1 の絵、D2 の画像（あれば）も入れる。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G15/`。

## 貼り付け文

```
TASK G15: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), build the ground stage "ice canyon" (stage id `canyon`) on top of the stage kit in roman/js/stage/ (already in the zip, made by order G14). Top-quality visuals equal to the game's space scene on PC within the Apple M4 budget, and a phone version designed for its load.

READ FIRST (in the zip)
1. roman/docs/relay/61_stage_ice_canyon_design.md: THE DESIGN. Build every section: coordinates, sections and wall shape, Hakuro port placement, things in the canyon, flow and phases, collision, camera, wingmen, radio trigger keys, measurement points, budget split, files.
2. roman/docs/relay/60_stage_common.md: the contract (destination module, StageGame, ctx, mover, quality tiers and budgets, dev and tests).
3. roman/docs/relay/63_stage_graphics_plan.md: assets and texture names; use stage_tex for every texture so a missing file falls back.
4. art/: concept art A1 to A5. Match composition, light, palette and detail. d2/ (if present): generated textures and cards for this stage.
5. roman/js/stage/*.js: the kit API. Use it; do not edit it. If the kit lacks something you need, write a small helper inside your stage folder and list it in REPORT.md under "kit requests".
6. roman/js/dest/hakuro.js and hakuro_layout.js: the existing ice refining port. Import its build() and place it as the design says (rotated 90 degrees, offset). Do not edit it.

BUILD
1. The files listed in the design's "Files" section, in roman/js/stage/canyon/.
2. `canyon_dest.js` exports `build(THREE, opts)` returning the object of 60 §4, with `game` creating your StageGame and `perfPoints` (the measurement points of the design) for the host's ?perf=1.
3. Radio: call ctx.say(trigger) with exactly the trigger keys of the design's radio table, at the moments it gives. Write no line text.
4. PC and phone tiers per 60 §8; stay inside the design's budget split table; no per-frame allocation.

EDIT ONLY
New files in roman/js/stage/canyon/ and roman/tests/stage/canyon/. Nothing else. (Claude adds the episode entry and the warp.js line.)

PROHIBITIONS
1. Do not edit any existing file, including roman/js/stage/*.js (the kit) and roman/js/dest/hakuro.js.
2. Do not write radio lines. Do not change saved-data keys.
3. Do not use names, designs, music or images from other works. No network loads except `three` and this game's texture files.
4. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
5. No eval, no new Function, no new globals.

DELIVERABLES
1. Every new file in full at its path.
2. Tests in roman/tests/stage/canyon/ (Node, real `three`, fakes; PASS/FAIL lines; last line ALL_PASSED=true|false):
   (1) wall boxes from wallBoxesAt never intersect the clear corridor (centreline, w(s)/2 - 25 wide, floor+15 to rim) at 2000 samples;
   (2) every wall box lies inside the visible wall surface (sampled distance function) within 2 m;
   (3) floorAt matches the wall mesh floor vertices within 0.5 m;
   (4) the Hakuro port boxes after the 90-degree turn equal the original boxes turned by hand (5 boxes checked);
   (5) the phase machine goes 0 to 5 with a scripted fake player path, each trigger key said once in the right phase;
   (6) the pad opens the gate after 3 s grounded in MS form and not in cruise form;
   (7) an unstable arch hit by a thin beam falls and kills a foe placed 40 m below it;
   (8) serac blocks never land within 40 m of the fake player's predicted path (500 random drops);
   (9) 600 frames of game.update allocate nothing per frame.
3. roman/tests/stage/canyon/canyon_view.html: runs the stage alone with a free camera, buttons for PC/phone, each phase (jump), and each measurement point; shows draw calls, triangles, texture MB.
4. ASSUMPTIONS.md and REPORT.md (file by file; PC vs phone; the budget split you measured by counting; kit requests).
Return one zip named G15_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G15_inputs.zip; read them all first)
- roman/docs/relay/61_stage_ice_canyon_design.md, 60_stage_common.md, 63_stage_graphics_plan.md
- art/A1 to A5 (and d2/ if present)
- roman/js/stage/*.js (the kit), roman/js/main.js, warp.js, quality.js, util.js, weapons.js, hostiles.js, enemies.js, wingmen.js, collapse.js, models.js
- roman/js/dest/hakuro.js, roman/js/dest/hakuro_layout.js

ACCEPTANCE (Claude checks)
1. node --check passes; the stage tests print ALL_PASSED=true.
2. ?dest=canyon plays from phase 0 to the end card on PC and phone tiers; ?stagephase=n starts each phase.
3. Counts at every measurement point within the design's budget split for both tiers.
4. Screenshots at the measurement points read as the concept art (Claude puts them side by side for the user).

END OF ORDER
```
