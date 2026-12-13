# Gemini 指示書 G17：明るい洋上の空中戦と空中母艦（AZURE BREAK・仮）

- 出すのは G14 を Claude が受け入れたあと（G15・G16 と同時に出せる）。D3 の絵が届いていること。
- 入力の zip（G17_inputs.zip）：Claude の `stage/integration`（G14 入り）から、下の INPUT FILES。relay の 60・63・70 と D3 の絵。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G17/`。

## 貼り付け文

```
TASK G17: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), build the air combat stage "bright ocean" (stage id `ocean`) on top of the stage kit in roman/js/stage/ (already in the zip, made by order G14). Top-quality visuals equal to the game's space scene on PC within the Apple M4 budget, and a phone version designed for its load.

READ FIRST (in the zip)
1. roman/docs/relay/70_stage_ocean_dogfight_design.md: THE DESIGN. Build every section: coordinates, altitude floor, clouds, the carrier and its parts, barrier rule, louvre timing, the vent shot, flow and phases, enemy fighters and missiles with sun break, light, sky, sea, wingmen, radio trigger keys, measurement points, budget split, files, carrier collision.
2. roman/docs/relay/60_stage_common.md: the contract (destination module, StageGame including beamClip, ctx including push, quality tiers and budgets, dev and tests).
3. roman/docs/relay/63_stage_graphics_plan.md: texture names and fallbacks; use stage_tex for every texture so a missing file falls back.
4. art/: concept art O1 to O6. Match composition, light, palette and detail.
5. roman/js/stage/*.js: the kit API. Use it; do not edit it. If the kit lacks something you need, write a small helper inside your stage folder and list it in REPORT.md under "kit requests".
6. roman/js/enemies.js and hostiles.js: the hostile look and numbers (import only).

BUILD
1. The files listed in the design's "Files" section, in roman/js/stage/ocean/.
2. `ocean_dest.js` exports `build(THREE, opts)` returning the object of 60 §4 (gravity 0, ground returns 400, radius 20000), with `game` creating your StageGame and `perfPoints` (the measurement points of the design) for the host's ?perf=1.
3. The barrier: implement `beamClip(P, D, L)` exactly as the design says; missiles pass; fighters inside the barrier are not in rinFoes.
4. The carrier is not a world part: collision in carrier space inside the game (push-out with ctx.push, contact shake with ctx.hitPlayer); beams against it in game.beam.
5. Radio: call ctx.say(trigger) with exactly the trigger keys of the design's radio table, at the moments it gives. Write no line text.
6. PC and phone tiers per 60 §8; stay inside the design's budget split table; no per-frame allocation.

EDIT ONLY
New files in roman/js/stage/ocean/ and roman/tests/stage/ocean/. Nothing else. (Claude adds the episode entry and the warp.js line.)

PROHIBITIONS
1. Do not edit any existing file, including roman/js/stage/*.js (the kit), enemies.js and hostiles.js.
2. Do not write radio lines. Do not change saved-data keys.
3. Do not use names, designs, music or images from other works. No network loads except `three` and this game's texture files.
4. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
5. No eval, no new Function, no new globals.
6. No dark, stormy or underwater scene; the player can never reach the water.

DELIVERABLES
1. Every new file in full at its path.
2. Tests in roman/tests/stage/ocean/ (Node, real `three`, fakes; PASS/FAIL lines; last line ALL_PASSED=true|false):
   (1) ground() returns 400 at 1000 random points and the push below 600 m grows from 0 to 40 m/s² as the design says;
   (2) beamClip: a beam from outside toward an emitter ends on the barrier shell (within 1 m) for 200 random beams; a beam that starts inside is not clipped; after all 4 emitters die nothing is clipped;
   (3) a homing missile from outside reaches and kills an emitter (fake weapons);
   (4) louvres open for 4 s every 12 s, staggered by 2 s, and a fan takes damage only while open;
   (5) a thick-laser beam on the hull outside the vent breaks nothing and says armor_hold once; one into the open vent starts phase 5;
   (6) a fake enemy missile loses lock when the missile-to-player direction is within 12 degrees of the sun, and after 12 s;
   (7) the carrier push-out keeps a fake player outside the carrier collision shapes over 2000 random approach frames;
   (8) the phase machine goes 0 to 5 with a scripted fake player, each trigger key said in the right phase (wave_clear 3 times, emitter_down 4 times, fan_down twice, others once);
   (9) 600 frames of game.update allocate nothing per frame.
3. roman/tests/stage/ocean/ocean_view.html: runs the stage alone with a free camera, buttons for PC/phone, each phase (jump), and each measurement point; shows draw calls, triangles, texture MB.
4. ASSUMPTIONS.md and REPORT.md (file by file; PC vs phone; the budget split you measured by counting; kit requests).
Return one zip named G17_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G17_inputs.zip; read them all first)
- roman/docs/relay/70_stage_ocean_dogfight_design.md, 60_stage_common.md, 63_stage_graphics_plan.md
- art/O1 to O6
- roman/js/stage/*.js (the kit), roman/js/main.js, warp.js, quality.js, util.js, weapons.js, hostiles.js, enemies.js, wingmen.js, collapse.js, models.js

ACCEPTANCE (Claude checks)
1. node --check passes; the stage tests print ALL_PASSED=true.
2. ?dest=ocean plays from phase 0 to the end card on PC and phone tiers; ?stagephase=n starts each phase.
3. Counts at every measurement point within the design's budget split for both tiers.
4. Screenshots at the measurement points read as the concept art (Claude puts them side by side for the user).

END OF ORDER
```
