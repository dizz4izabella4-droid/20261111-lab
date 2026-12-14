# Gemini 指示書 G20：軌道エレベーター（LONG LINE・仮）

- 出すのは G14 と G18 を Claude が受け入れたあと（G19 と同時に出せる）。D5 の絵が届いていること。
- 入力の zip（G20_inputs.zip）：Claude の `stage/base`（85c8002、G14・G18 入り、公開版と同じ）から、下の INPUT FILES。relay の 60・63・73・78 と D5 の絵。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G20/`。

- 2026-12-14 作成済み：Drive `orbital-relay/gemini_G20/G20_inputs.zip`（2.9 MB）。貼り付け文は project-files `orbital/paste/G20_paste.txt`。



```
TASK G20: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), build the space stage "orbital elevator" (stage id `tether`) on top of the stage kit in roman/js/stage/ (made by orders G14 and G18, in the zip). Top-quality visuals equal to the game's space scene on PC within the Apple M4 budget, and a phone version designed for its load.

READ FIRST (in the zip)
1. roman/docs/relay/78_stage_tether_design.md: THE DESIGN. Every number in it is the value to use.
2. roman/docs/relay/73_space_stage_common.md: space mode, ctx.space.altitude and tint, ctx.surface, Collider, outline, budgets.
3. roman/docs/relay/60_stage_common.md: the base contract (destination module, StageGame, ctx, mover, quality tiers, dev and tests).
4. art/: concept art T1 to T6. Match composition, light, palette and detail.
5. roman/js/stage/*.js: the kit API. Use it; do not edit it. If something is missing, write a small helper inside roman/js/stage/tether/ and list it in REPORT.md under "kit requests".

STEPS (do them in this order; finish and self-check each step before the next)
Step 1. Read every file in READ FIRST. In ASSUMPTIONS.md list the exact kit names you will use: ctx members (say, push, surface, space.altitude, space.tint, addBoxes, mover, holdWing, wingShot, rinSnipe, marker, bar, hitPlayer, explode, shake, end, dev), Collider, Outline, stage_foes SwarmGroup and Turret, stage_fx Burst and Streaks. If a name differs from the design, use the real one.
Step 2. tether_dest.js: export async function build(THREE, opts). Return { group, boxes: [], spawn: [700, 350, 1200], yaw facing the station centre (0, 150, 0) (copy the yaw convention from roman/js/dest/arcgate04.js), ground: () => null, gravity: 0, space: true, radius: 16000, exit: null, game: (ctx) => new TetherGame(ctx, parts), perfPoints: [the 6 points of design section 11 as { pos, look }] }.
Step 3. tether_build.js: export function buildTether(THREE, pc). Build in this order and check each in the view page:
   3a. One ribbon section 250 m long in 3 LODs: LOD0 with seam lines every 10 m and rail bolts every 5 m (normal-map detail made in code is fine), LOD1 plain with rails, LOD2 one flat quad pair. Instance 48 sections at y = -125 - 250 k (k = 0..47). Pick the LOD per section by distance to the camera: < 800 m LOD0, < 3000 m LOD1, else LOD2 (phone: x0.6).
   3b. Rail lamps: one InstancedMesh of small emissive quads, 2 per 100 m (240 total); the chase: emissive strength = 0.4 + 0.6 * pulse(fract((y + time * 400) / 1200)) computed in the shader from the instance's y.
   3c. Station, nodes, terminal: boxes with the bevel trick of the kit; windows as emissive dots (instanced).
   3d. Car, cutters (body, shield, vent), drill (body, 6 legs as upper and lower boxes with a pivot Object3D at each joint, 6 clamps, 2 turrets, core, 2 doors).
   3e. Return { group, staticBoxes (design section 3), car, cutters: [5], drill, lamps, sections }.
   Self-check: total draw calls of the static parts at most 21 on PC (design section 12).
Step 4. tether_game.js: export class TetherGame per 60 §6. In update(dt), do these sub-steps in this exact order every frame:
   4a. altitude: ctx.space.altitude(400 - 300 * clamp(-py / 12000, 0, 1)) where py is the player's stage-local y; atmosphere glow: k = 0.25 * clamp((-py - 9000) / 3000, 0, 1); ctx.space.tint(0x9FD0FF, k).
   4b. cutters (design section 4): crawl y -= 3 * dt (only alive cutters of the current phase); shield turn: target = whoever of player and Haru is nearer (Haru only when within 300 m); a = atan2(target.x - c.x, target.z - c.z); s += clamp(wrapPI(a - s), -0.8 * dt, 0.8 * dt). Move each cutter with its mover.
   4c. car (design section 5): if loose: vy = max(vy - 20 * dt, -260); if boltsDown > 0: vy = min(0, vy + 15 * boltsDown * dt); if vy == 0 and boltsDown == 4 then stopped (car_stop once). If car.y <= -11850 + 40: vy = 0, stopped (car_bumper once). Move the car with its mover by vy * dt.
   4d. drill (design section 6): leg lift animations, swing (rotation about the axis through the two remaining feet: interpolate 0 to 70 degrees over 3 s with smoothstep), doors, fall (vy -= 12 * dt; position += vy * dt), heat glow ramp.
   4e. standing (design section 7): pick the nearest standable face within PLAYER_R + 4 in Assault Form; call ctx.surface(point, normal, vel) or ctx.surface(null).
   4f. collision push-out for the drill's Collider shapes (boxes and movers are handled by the host).
   4g. phase logic (design section 8), one switch on this.phaseN. Each trigger key said once per run except the ones the table marks with a count.
   4h. wingmen goals (design section 9) with ctx.holdWing; Rin's targets through rinFoes.
   4i. markers and bars.
   Return 'run' or 'done'.
   Rules: no `new` inside update; preallocate every Vector3, Matrix4 and Quaternion as class fields.
Step 5. beam(P, D, L, R, thin, hit) and the missile path: a cutter's shield blocks a hit whose direction from the cutter is within 50 degrees of the shield's facing (compute the angle between (hitPoint - cutterCentre) projected to XZ and the shield direction). A thick-laser hit on a shield adds PI/2 to s (shield_spin once). Then test, in this order: vents (outside the arc), brake bolts, clamps, drill turrets, the open core (thick only), swarm. Return the number of things broken.
Step 6. jump(n) for ?stagephase=n per design section 8 (set destroyed cutters, car state, drill state and the player position for that phase).
Step 7. Tests, view page, ASSUMPTIONS.md, REPORT.md.

EDIT ONLY
New files in roman/js/stage/tether/ and roman/tests/stage/tether/. Nothing else. (Claude adds the episode entry and the warp.js line.)

PROHIBITIONS
1. Do not edit any existing file, including roman/js/stage/*.js (the kit) and roman/js/space.js.
2. Do not write radio lines. Do not change saved-data keys.
3. Do not use names, designs, music or images from other works. No network loads except `three` and this game's files.
4. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
5. No eval, no new Function, no new globals, no per-frame allocation.
6. Never let the player fail: hits only shake (ctx.hitPlayer with 0 damage). The car never needs to be stopped in time; the bumpers always catch it.

DELIVERABLES
1. Every new file in full at its path.
2. Tests in roman/tests/stage/tether/ (Node, real `three`, fakes; PASS/FAIL lines; last line ALL_PASSED=true|false):
   (1) altKm gives 400 at y 0, 250 at y -6000, 100 at y -12000 and below;
   (2) a shield turning at most 0.8 rad/s: after 1 s with the target 180 degrees away it has turned 0.8 rad (within 0.01);
   (3) a beam from inside the shield arc does not damage the vent; from outside it does; a thick laser on the shield turns it by PI/2;
   (4) the car with no bolts down reaches -260 m/s and stops at the bumpers (car_bumper once); with 4 bolts down at y -8000 it stops before -10500 (car_stop once);
   (5) a fake AF player on the ribbon face stays on it for 30 s with ctx.surface normal (0, 0, 1) and does not drift off the face;
   (6) the drill: 4 clamps destroyed opens the core within 5 s; only a thick laser hits the core; after core_hit it falls and drill_burn is said once;
   (7) the phase machine goes 0 to 6 with a scripted fake player, each trigger key said in the right phase (cutter_down 5 times, alt_call 5 times, clamp_off twice, others once; car_stop or car_bumper, not both);
   (8) Rin's targets never include brake bolts, clamps or cutters;
   (9) 600 frames of game.update allocate nothing per frame.
3. roman/tests/stage/tether/tether_view.html: runs the stage alone with a free camera, buttons for PC/phone, each phase (jump), each measurement point; shows draw calls, triangles, texture MB.
4. ASSUMPTIONS.md and REPORT.md (file by file; PC vs phone; the budget split you counted; kit requests).
Return one zip named G20_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G20_inputs.zip; read them all first)
- roman/docs/relay/78_stage_tether_design.md, 73_space_stage_common.md, 60_stage_common.md, 63_stage_graphics_plan.md
- art/T1 to T6
- roman/js/stage/*.js (the kit), roman/js/main.js, warp.js, quality.js, util.js, weapons.js, hostiles.js, enemies.js, wingmen.js, models.js, space.js (read only), roman/js/dest/arcgate04.js (yaw convention example)

ACCEPTANCE (Claude checks)
1. node --check passes; the stage tests print ALL_PASSED=true.
2. ?dest=tether plays from phase 0 to the end card on PC and phone tiers; ?stagephase=n starts each phase; the Earth grows as the player goes down.
3. Counts at every measurement point within the design's budget split for both tiers.
4. Screenshots at the measurement points read as the concept art (Claude puts them side by side for the user).

END OF ORDER
```
