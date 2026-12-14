# Gemini 指示書 G16：砂漠の巨大陸上艦（IRON TIDE・仮）

- 出すのは G14 を Claude が受け入れたあと（G15 と G16 は同時に出せる）。
- 入力の zip（G16_inputs.zip）：Claude の `stage/base`（G14・G21 入り）から、下の INPUT FILES。relay の 60〜63 と D1 の絵、D2 の画像（あれば）も入れる。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G16/`。
- 本人「モデルが低いAIでも作れるように丁寧に」→ 2026-12-14 に手順（STEPS：順番・式・決まった名前・確かめ方）を足した。
- 2026-12-14 入力 zip を作って Drive に置いた（stage/base 30b3f2e から、Drive id 1wbD7ly2gmGxSVhTwTXGYiutki0rmVIub）。

- 2026-12-14：Step 2 の desert_shape.js はテッサ（S1、`93_tessa_orders.md`）に回した。届いていれば G16 の zip に入れる。

## 貼り付け文

```
TASK G16: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), build the ground stage "land battleship" (stage id `landship`) on top of the stage kit in roman/js/stage/ (already in the zip, made by order G14). Top-quality visuals equal to the game's space scene on PC within the Apple M4 budget, and a phone version designed for its load.

READ FIRST (in the zip)
1. roman/docs/relay/62_stage_land_ship_design.md: THE DESIGN. Build every section: coordinates, the desert, the ship parts table, flow and phases, collision, camera, wingmen, radio trigger keys, measurement points, budget split, files.
2. roman/docs/relay/60_stage_common.md: the contract (destination module, StageGame, ctx, mover, quality tiers and budgets, dev and tests).
3. roman/docs/relay/63_stage_graphics_plan.md: assets and texture names; use stage_tex for every texture so a missing file falls back.
4. art/: concept art B1 to B5. Match composition, light, palette and detail. d2/ (if present): generated textures and cards for this stage.
5. roman/js/stage/*.js: the kit API. Use it; do not edit it. If the kit lacks something you need, write a small helper inside your stage folder and list it in REPORT.md under "kit requests".

BUILD
1. The files listed in the design's "Files" section, in roman/js/stage/landship/.
2. `landship_dest.js` exports `build(THREE, opts)` returning the object of 60 §4, with `game` creating your StageGame and `perfPoints` (the measurement points of the design) for the host's ?perf=1.
3. Radio: call ctx.say(trigger) with exactly the trigger keys of the design's radio table, at the moments it gives. Write no line text.
4. PC and phone tiers per 60 §8; stay inside the design's budget split table; no per-frame allocation.

STEPS (do them in this order; finish and self-check each step before the next. The BUILD list says WHAT; these steps say HOW and in which order)
Step 1. Read every input file. In ASSUMPTIONS.md write the real names you found for: the kit exports you use (createStageRenderer, Clipmap, TerrainMaterial, loadSet, applyStageFog, Plume, Streaks, Burst, HeatHaze, SwarmGroup, Turret), the StageGame interface and ctx members of 60 §6, the mover API of 60 §7, enemies.js `Squad` and `EnemyUnit` constructors and update signatures, the MS-form flag and the "grounded" flag in main.js, and the existing acro start for a wingman. If a name differs from this order, use the real one and write the mapping.
Step 2. desert_shape.js (it is already in the zip, made by S1 and checked by Claude; branch stage/base 0c875ab. The text below is for reference only) (pure functions, seeded value noise, no allocation; stage-local metres). If the zip already holds roman/js/stage/landship/desert_shape.js (made earlier by another worker), use it as it is, do not rewrite it, and skip to Step 3; if it lacks a name you need, add it in a new small file in the same folder.
   export const SHIP_X0 = -5200, SHIP_X1 = 6000, V0 = 30, DECK_Y_ABOVE = 110, PATH_W = 300;
   export function swell(x, z) { return 35 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (x + 40 * noise(z / 900)) / 1800)); }   (crests along Z)
   export function dunes(x, z): p = fract((x + 280 * noise(x / 1500, z / 2000) + 60 * noise(z / 500)) / 330) (crest spacing about 275..420 m); shape = p < 0.75 ? smoothstep(0, 0.75, p) : 1 - smoothstep(0.75, 1, p) * 1.0 (long windward slope from -X, short sharp lee facing +X); return 18 * shape.
   export function duneH(x, z) { return swell(x, z) + dunes(x, z); }   range about 0..53 (check in a test print).
   export function pathH(x): the mean of duneH(x', 0) over x' in [x - 600, x + 600] sampled every 50 m, precomputed once into a table every 10 m from -9000 to 9000, then smoothed by 3 passes of a 5-tap box filter; clamp the slope to 2% (walk the table and limit each step to 0.2 m). pathH(x) interpolates the table.
   export function groundH(x, z): k = smoothstep(PATH_W / 2, PATH_W / 2 + 200, |z|); return mix(pathH(x), duneH(x, z), k).
   export const WRECKS = 7 entries { x, z, yaw, tilt, len } with x spread from -4000 to 5500, |z| from 600 to 2500 (alternating sides), tilt 8..25 degrees, len 120..260 m (fixed numbers, write them out).
   export const STORM = { z: -6000, h: 1200, w: 30000 }.
   export const ROCKS = 30 entries { x, z, w, h, yaw, seed } (design §1 rock outcrops: w 20..80, h 6..25, |z| > 150 + w / 2 so none is inside the track corridor; write the numbers out; put 3 of them between 150 and 600 m in front of measurement points 1 and 6).
   Self-check: test (1) setup, print min and max of duneH over a 20 km square.
Step 3. landship_materials.js: export function makeMaterials(THREE, tex, pc) -> { sand, steel, paint, brass, glow, wreck, glass, furrow }. sand = TerrainMaterial with sandRipples on (wind direction +X) and macro variation; colour range from 63 §2. steel: MeshStandardMaterial metalness 0.85, roughness 0.45 with the steel textures; paint: oxide red bands, roughness 0.7, slight edge wear by world-position noise (onBeforeCompile: where noise(pos / 3) > 0.7, mix to steel). brass: metalness 1, roughness 0.3, color #b08a3c. glow: emissive #ff8a3a (hubs), #ff2b1a (turret lamps), #9fe8ff (bridge). All through applyStageFog.
Step 4. landship_model.js: export function buildShip(THREE, mats, q) -> { group, parts, boxes, setTrack(i, state), setStack(i, state), openHatch(t), update(dt, speed) }.
   a. Build every part of the design table §2 from boxes in ship-local coordinates (bow +X, origin at deck centre, deck top y = 0). Write the table as a data array PARTS = [{ id, kind, box: [x0, y0, z0, x1, y1, z1], hp, rin }] and build meshes from it, so the boxes for collision come from the same numbers.
   b. Wedge bow (design §2 hull row): from x 230 to 360 the deck half-width goes linearly from 110 to 60 and the hull's lower edge from -70 to -30; build it as 6 slices of 21.7 m, each slice a box with those values at its centre (the collision boxes are the same slices). The deck top stays at 0 up to x 300, then slopes down to -8 at 360.
   c. Details on PC (merged into the section meshes): plate seams (a thin box every 12 m along the hull), rivets (instanced tiny cylinders, 2000 PC, 0 phone), brass trim along the deck edge, railings (instanced), 60 window lights on the tower (one InstancedMesh, emissive).
   d. Track units: 6 units (design §2: rear, middle, front on each side). DRIVES = [rear -Z, front -Z, rear +Z, front +Z] are the 4 units with a cover and hub; the 2 middle units are idlers. Each unit = a long box with a tread texture; animate the texture offset by speed * dt / 1.2 (UV metres); 8 wheels per unit (instanced cylinders) rotated by speed * dt / 6 rad. setTrack(i, 'stopped') freezes them.
   e. Merge per section and material (hull, tracks, deck parts, tower, lights) to meet the budget split.
   The ship group moves as a whole: group.position = (shipX, pathH(shipX) + DECK_Y_ABOVE, 0).
Step 5. The mover (60 §7). mover = ctx.mover('ship', boxes). Each frame in this order: oldX = shipX; shipX = min(SHIP_X1, shipX + v * dt); dx = shipX - oldX; dy = pathH(shipX) - pathH(oldX); mover.move(dx, dy, 0); group.position.set(shipX, pathH(shipX) + DECK_Y_ABOVE, 0). The ship never rotates while moving (lurch is visual: rotate only the model's child node, not the boxes).
   Speed: v = V0 * (hubsLost < 4 ? Math.pow(0.8, hubsLost) : 0.25); after the 3 valves v = 0 (ease to 0 over 4 s: v -= V0 * 0.25 / 4 * dt).
   Self-check: tests (1) and (2).
Step 6. groundAt(lx, lz, ly): convert to ship-local (sx = lx - shipX, sy = ly - (pathH(shipX) + DECK_Y_ABOVE), sz = lz). If |sx| <= 360 and |sz| <= 110 and sy >= -4: return the highest top among the deck (0), a turret top or a stack top whose footprint contains (sx, sz) (only if sy >= that top - 4), converted back to stage y. Else null. ground(lx, lz, ly) of the destination = max(groundH(lx, lz), groundAt(...) or -Infinity). Self-check: test (3).
Step 7. landship_game.js: class LandshipGame implementing StageGame.
   constructor(ctx, parts): create everything now: 8 turrets, 4 covers, 4 hubs, 3 valves, the core, the hangar swarm pools (4 groups of 6), 2 enemy squads of 3 (enemies.js), and the bolt pool. Inactive until used.
   update(dt, player) in this fixed order every frame:
     1. Mover (Step 5) and model.update(dt, v).
     2. Distance from the player to the ship centre (dShip). Phase transitions by the design table §3: 0 -> 1 when dShip < 2500; 1 -> 2 when 5 turrets are down or 90 s in phase 1; 2 -> 3 when 4 hubs are lost; 3 -> 4 when 3 valves are down and v == 0; 4 -> 5 when the core dies; 5 -> 6 when the breakup ends and ctx.talking() is false. Say the radio keys of §7 at the moments given, each once (stack_down once per stack, rin_hub first and last only).
     3. Phase 0 scan: at dShip < 2500 (first time) call the kit Outline or a 1.5 s emissive flash on the 4 track units, 3 stacks and the core; say 'mio_scan'. At dShip < 1500 say 'ship_seen'.
     4. Turrets: aim at the target chosen every 2.2 s: if Haru is within 2000 m and (phase 1 and a coin flip with probability 0.5), Haru, else the player; fire a bolt at 520 m/s with a 0.3 s lead. Bolts that reach Haru disappear (Haru is never hit). Bolts that reach the player call ctx.hitPlayer.
     5. Hangars: every 25 s (phase 1) or 40 s (phase 2, 3), alternate side, if fewer than 2 groups alive, open the door (rotate down 1 s), release a group of 6 at the door, say 'swarm_hangar' first time. Catapult: every 30 s (40 s after phase 1), if fewer than 2 squads alive, launch one squad from x = -330 on deck toward +X at 200 m/s, say 'squad_launch' first time.
     6. Wingmen: phase 1: Haru decoy path: ship-local x goes from 360 to -360 and back at 120 m/s relative to the ship, z = -(110 + 60), y deck height; ctx.holdWing(0, that point in stage space, look +X, 'ship'); start the acro once per pass; say 'haru_decoy' at the first pass. Phase 3: holdWing(0) and holdWing(1) 80 m above the deck at x = ±150, mover 'ship'. Rin otherwise keeps the G8 hang-back (do nothing; the host does it).
     7. Covers and hubs (phase 2; index i = 0..3 into DRIVES): the marker cycles to the nearest unbroken cover. When a cover breaks: hub.exposed = true, hub joins rinFoes, say 'hub_exposed' first time; after a random 2..6 s delay call ctx.rinSnipe(hub) if it is still alive (say 'rin_hub' first and last). A player kill first time: 'player_hub'. On each hub lost: setTrack(DRIVES[i], 'stopped') (when all 4 drives are lost, also stop the 2 idlers), lurch (model child pitch 0.6 deg for 1.5 s, smooth), sand drag particles.
     8. Deck (phase 3): markers on the 3 valves; 2 EnemyUnits land on the deck (low altitude fight); 'deck_landed' the first time the player is grounded on the deck. Valve hit rule: see beam().
     9. Core (phase 4): openHatch over 2 s with steam (Plume), marker on the core, core hp 60.
     10. Breakup (phase 5): call landship_breakup.update(dt) (Step 8).
   beam(P, D, L, R, thin, hit): convert to ship-local. Covers, turrets, valves, core: thin = damage 12 * dt per frame inside (dps), thick = destroyed. Valve: each valve sits in a recess on the side of its stack (design §2: facing -Z for the stacks at x -180 and -60, +Z for the stack at -120). First test the ray against the recess boxes (3 walls and a roof per valve); if the ray hits a recess box before the valve, no damage. Wreck hulls and stacks: thick only (a thick hit on a stack counts as its valve down). Return the number of kills.
   rinFoes: swarm drones, enemy units and exposed hubs only (never turrets, covers, valves, core).
   Self-check: tests (4) to (7), (9).
Step 8. landship_breakup.js: export function makeBreakup(THREE, ship, ctx, fx) -> { start(), update(dt), done }.
   Timeline (t in seconds from start): explosions every 0.4 s from bow (x = 340) to stern (x = -340) stepping 34 m, alternating z = ±90 (each: Burst + light flash + ctx.explode + shake 0.25). t = 6: split at x = 0: replace the ship boxes (ctx.removeBoxes of the mover boxes) with the static wreck boxes (two halves at their final pose, added with ctx.addBoxes at t = 6 so nothing can be entered during the motion). Bow half: pitch from 0 to -8 deg and sink 30 m with an ease-out over 12 s. Stern half: roll 5 deg; tower leans 10 deg over 10 s. Fires: 8 Plume systems on deck (PC 150 particles each, phone 30). Dust ring: expanding to 800 m over 10 s. t = 20: done = true, say 'finish'. Look assist: for 3 s from the split, if the player's stick input magnitude < 0.3, turn the view 30% toward the split point (use the host's look-assist if it has one; else skip and write it in kit requests). Never call ctx.hitPlayer.
   Self-check: test (8).
Step 9. Desert rendering: rock outcrops: for each ROCKS entry one merged mesh made of 3 to 6 stacked, slightly rotated flat boxes with noise-displaced vertices (layered red-brown rock as in B1 and B4), desert rock material, 1 to 3 collision boxes; all outcrops merged into one draw per material. Then the terrain: kit Clipmap with heightFn = groundH, 6 rings PC / 5 phone; furrows: a strip mesh behind the ship (2 pairs, 50 m wide), its vertices appended in a fixed-size ring buffer (1500 m long, 5 m steps) as the ship moves, drawn with a darkened, smoothed sand material; sky with sun elevation 68 deg from slightly +Z; HeatHaze on PC; sandstorm wall = 3 layered vertical card strips at STORM.z with scrolling noise (alpha), coloured by the fog; dust plume and track spray (Plume) at each moving track unit, drifting +X.
Step 10. landship_dest.js: build(THREE, opts) returns { radius: 15000, boxes: wreck boxes, ground, game: (ctx) => new LandshipGame(ctx, parts), stage: the kit stage renderer, perfPoints: the 6 points of §8, spawn: (-8800, 450, 2500) heading +X speed 280 } plus every other field of 60 §4.
Step 11. Tests, landship_view.html, ASSUMPTIONS.md, REPORT.md.

EDIT ONLY
New files in roman/js/stage/landship/ and roman/tests/stage/landship/. Nothing else. (Claude adds the episode entry and the warp.js line.)

PROHIBITIONS
1. Do not edit any existing file, including roman/js/stage/*.js (the kit).
2. Do not write radio lines. Do not change saved-data keys.
3. Do not use names, designs, music or images from other works. No network loads except `three` and this game's texture files.
4. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
5. No eval, no new Function, no new globals.

DELIVERABLES
1. Every new file in full at its path.
2. Tests in roman/tests/stage/landship/ (Node, real `three`, fakes; PASS/FAIL lines; last line ALL_PASSED=true|false):
   (1) the ship mover keeps every box axis-aligned and shifted by exactly v*dt per frame over 1000 frames (no drift beyond 1 mm);
   (2) a grounded AF player on the deck stays at the same deck-relative position over 600 frames; a cruise player is not carried;
   (3) groundAt returns the deck top only when ly >= deck top - 4 and null below;
   (4) valves cannot be hit by a beam from above 15 degrees elevation (recess boxes block it) and can from deck level;
   (5) covers then hubs: a hub is in rinFoes only after its cover breaks; turrets, covers, valves and the core are never in rinFoes;
   (6) speed after each hub is x0.8, after four is 25 percent of the start;
   (7) the phase machine goes 0 to 6 with a scripted fake player, each trigger key said once in the right phase;
   (8) the breakup removes all ship boxes and adds the wreck boxes, and never calls hitPlayer with damage;
   (9) 600 frames of game.update during phase 1 allocate nothing per frame.
3. roman/tests/stage/landship/landship_view.html: runs the stage alone with a free camera, buttons for PC/phone, each phase (jump), and each measurement point; shows draw calls, triangles, texture MB.
4. ASSUMPTIONS.md and REPORT.md (file by file; PC vs phone; the budget split you measured by counting; kit requests).
Return one zip named G16_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G16_inputs.zip; read them all first)
- roman/docs/relay/62_stage_land_ship_design.md, 60_stage_common.md, 63_stage_graphics_plan.md
- art/B1 to B5 (and d2/ if present)
- roman/js/stage/*.js (the kit), roman/js/main.js, warp.js, quality.js, util.js, weapons.js, hostiles.js, enemies.js, wingmen.js, collapse.js, models.js
- roman/js/debris.js (rock and hulk shapes for reference)

ACCEPTANCE (Claude checks)
1. node --check passes; the stage tests print ALL_PASSED=true.
2. ?dest=landship plays from phase 0 to the end card on PC and phone tiers; ?stagephase=n starts each phase.
3. Counts at every measurement point within the design's budget split for both tiers.
4. Screenshots at the measurement points read as the concept art (Claude puts them side by side for the user).

END OF ORDER
```
