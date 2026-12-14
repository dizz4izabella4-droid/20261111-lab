# Gemini 指示書 G19：回る採掘環（MILLSTONE・仮）

- 出すのは G14 と G18 を Claude が受け入れたあと。D4 の絵が届いていること。
- 入力の zip（G19_inputs.zip）：Claude の `stage/base`（85c8002、G14・G18 入り、公開版と同じ）から、下の INPUT FILES。relay の 60・63・73・75 と D4 の絵。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G19/`。
- 本人「モデルが低いAIでも作れるように丁寧に」→ 手順（STEPS）を細かく、数と式をそのまま書いた。

- 2026-12-14 作成済み：Drive `orbital-relay/gemini_G19/G19_inputs.zip`（2.9 MB）。貼り付け文は project-files `orbital/paste/G19_paste.txt`。



```
TASK G19: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), build the space stage "mining ring" (stage id `millring`) on top of the stage kit in roman/js/stage/ (made by orders G14 and G18, in the zip). Top-quality visuals equal to the game's space scene on PC within the Apple M4 budget, and a phone version designed for its load.

READ FIRST (in the zip)
1. roman/docs/relay/75_stage_millring_design.md: THE DESIGN. Every number in it is the value to use.
2. roman/docs/relay/73_space_stage_common.md: space mode, ctx.surface, Collider, rocks, dust, outline, budgets.
3. roman/docs/relay/60_stage_common.md: the base contract (destination module, StageGame, ctx, quality tiers, dev and tests).
4. art/: concept art M1 to M6. Match composition, light, palette and detail.
5. roman/js/stage/*.js: the kit API. Use it; do not edit it. If something is missing, write a small helper inside roman/js/stage/millring/ and list it in REPORT.md under "kit requests".

STEPS (do them in this order; finish and self-check each step before the next)
Step 1. Read every file in READ FIRST. In ASSUMPTIONS.md list the exact kit names you will use: StageHost ctx members (say, push, surface, holdWing, wingShot, rinSnipe, marker, bar, hitPlayer, explode, shake, end, dev), Collider methods, RockField, SpaceDust, Outline, stage_foes SwarmGroup and Turret, stage_fx Burst and Streaks. If a name differs from the design, use the real one.
Step 2. millring_dest.js: export async function build(THREE, opts). Return { group, boxes: [], spawn: [2600, 300, 7600], yaw (facing the origin: yaw = atan2(-2600, -7600) in the game's yaw convention; check how other dest files compute yaw), ground: () => null, gravity: 0, space: true, radius: 9000, exit: null, game: (ctx) => new MillringGame(ctx, plant, belt), perfPoints: [the 6 points of design section 10 as { pos, look }] }.
Step 3. millring_plant.js: export function buildPlant(THREE, pc). Build in this order and check each in the view page before going on:
   3a. ringFrame = new THREE.Object3D() at the origin.
   3b. One segment (7.5 degrees) as geometry in the ring frame: floor plate (curved: 8 sub-steps along the arc), two rims, one rib, lamp quads. Merge per material (plate, rim, rib, lamps).
   3c. Instance it 48 times with rotation k * 7.5 degrees about Z (one InstancedMesh per material).
   3d. Grinder blocks in segments 0, 4, 8, ... 44 (box 90 x 60 x 120 standing on the floor at z = 0; "standing on the floor" = its outer face at radius 1400, so its centre is at radius 1400 - 30).
   3e. Spokes (4), collar, asteroid (scale up a stage_rocks shape to radius 380), rail (24 coil frames + 4 corner rails, instanced frames), muzzle, core, shutter, drives, hatches, pads, turrets placeholders.
   3f. Return { ringFrame, meshes, drives: [{ angle, housing, hatch, pad, hp: 40, open: 0 }], rail, core, shutter, lamps, colliderShapes(collider) } where colliderShapes adds every shape of design section 6 to a Collider.
   Self-check: the ring turns smoothly when you set ringFrame.rotation.z each frame; draw calls for the plant at most 22 on PC (design section 11).
Step 4. millring_belt.js: export function buildBelt(THREE, pc, seed = 4401). Use RockField and SpaceDust. Placement rule of design section 3, with a seeded random (mulberry32(seed)). Reject a candidate position and draw again if it breaks a rule; give up after 20 tries for one rock.
Step 5. millring_game.js: export class MillringGame per 60 §6. Write update(dt) as these sub-steps in this exact order every frame:
   5a. spin: theta += omega * dt; ringFrame.rotation.z = theta; ringFrame.updateMatrixWorld(); collider.update(dt).
   5b. player in ring frame: q = inverse(ringFrame.matrixWorld) * p_local; rho = hypot(q.x, q.y).
   5c. collision push-out (design section 6).
   5d. spin gravity, standing (ctx.surface) and co-rotation assist (design section 5), with these formulas:
       radialOut (stage-local) = ringFrame rotation applied to (q.x/rho, q.y/rho, 0)
       tangent (stage-local) = ringFrame rotation applied to (-q.y/rho, q.x/rho, 0)
       floorPoint = ringFrame matrix applied to (q.x * 1400/rho, q.y * 1400/rho, q.z)
       floorVel = tangent * (omega * 1400)
   5e. slugs (design section 4): a fixed pool of 8 slugs; timer 6 s; move z += 1800 * dt; recycle at z > 9000.
   5f. phase logic (design section 7), one switch on this.phaseN. Each trigger key said once per run except the ones the table marks with a count.
   5g. omega easing: omega += (omegaTarget - omega) * (1 - exp(-dt / 2)); if omegaTarget is 0 and omega < 0.001 then omega = 0.
   5h. wingmen goals (design section 8) with ctx.holdWing; Rin's targets through rinFoes.
   5i. markers and bars.
   Return 'run' or 'done'.
   Rules: no `new` inside update; preallocate every Vector3, Matrix4 and Quaternion as class fields.
Step 6. beam(P, D, L, R, thin, hit): first collider.ray to clip L. Then test, in this order: the open core (thick only: core_hit), drives with open hatch (any beam, damage per frame as other stages do), turrets, flak pods, rocks (RockField.ray; thick splits big rocks). Return the number of things broken.
Step 7. jump(n) for ?stagephase=n: set phase, omega (phase 4 and later: 0), drives destroyed for phases 4 to 6, and the player position: 0 spawn; 1 (2000, 200, 6000); 2 (0, 600, 2200); 3 standing on pad 1; 4 (0, 0, 2400) looking at the muzzle; 5 (0, 0, 1650) inside the muzzle; 6 (0, 0, 600) inside the rail with the core destroyed.
Step 8. Tests, view page, ASSUMPTIONS.md, REPORT.md (see DELIVERABLES).

EDIT ONLY
New files in roman/js/stage/millring/ and roman/tests/stage/millring/. Nothing else. (Claude adds the episode entry and the warp.js line.)

PROHIBITIONS
1. Do not edit any existing file, including roman/js/stage/*.js (the kit).
2. Do not write radio lines. Do not change saved-data keys.
3. Do not use names, designs, music or images from other works. No network loads except `three` and this game's files.
4. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
5. No eval, no new Function, no new globals, no per-frame allocation.
6. Never let the player fail: hits only shake (ctx.hitPlayer with 0 damage).

DELIVERABLES
1. Every new file in full at its path.
2. Tests in roman/tests/stage/millring/ (Node, real `three`, fakes; PASS/FAIL lines; last line ALL_PASSED=true|false):
   (1) after 45 s at OMEGA0 the ring has turned PI radians (within 0.01);
   (2) a fake AF player placed 10 m above the floor falls to it under spin gravity and then stands (ctx.surface called every frame) for 30 s without drifting more than 0.5 m in ring-frame coordinates;
   (3) the floorVel passed to ctx.surface equals omega x r within 1%;
   (4) a fake cruise player inside the ring never ends a frame inside any collider shape over 3000 random frames;
   (5) the pad opens its hatch after 3 s standing in Assault Form, not in Orbit Form, not after 2.9 s;
   (6) each drive destroyed lowers omegaTarget by OMEGA0/3; after the third, omega reaches 0 and ring_stop is said once;
   (7) slugs: exactly one every 6 s while powered, none in phase 5 and later; the pool never grows;
   (8) no rock is placed inside the slug lane or within 250 m of the spawn line (all rocks checked);
   (9) the phase machine goes 0 to 6 with a scripted fake player, each trigger key said in the right phase (drive_down 3 times, others once);
   (10) 600 frames of game.update allocate nothing per frame.
3. roman/tests/stage/millring/millring_view.html: runs the stage alone with a free camera, buttons for PC/phone, each phase (jump), each measurement point; shows draw calls, triangles, texture MB.
4. ASSUMPTIONS.md and REPORT.md (file by file; PC vs phone; the budget split you counted; kit requests).
Return one zip named G19_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G19_inputs.zip; read them all first)
- roman/docs/relay/75_stage_millring_design.md, 73_space_stage_common.md, 60_stage_common.md, 63_stage_graphics_plan.md
- art/M1 to M6
- roman/js/stage/*.js (the kit), roman/js/main.js, warp.js, quality.js, util.js, weapons.js, hostiles.js, enemies.js, wingmen.js, models.js, roman/js/dest/arcgate04.js (yaw convention example)

ACCEPTANCE (Claude checks)
1. node --check passes; the stage tests print ALL_PASSED=true.
2. ?dest=millring plays from phase 0 to the end card on PC and phone tiers; ?stagephase=n starts each phase.
3. Counts at every measurement point within the design's budget split for both tiers.
4. Screenshots at the measurement points read as the concept art (Claude puts them side by side for the user).

END OF ORDER
```
