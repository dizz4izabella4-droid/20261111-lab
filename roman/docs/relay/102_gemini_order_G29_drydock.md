# Gemini 指示書 G29：建造ドック DRYDOCK（id drydock）

- 2026-12-14 ユーザー決定（「全てそのまま決定でいいよ」）で採用。「改修て困らないように各階層で分けて作ってね」により `100` の階層分けで作らせる。
- 出すのは D7 の絵（`92` の RUN 8）が届いて Claude が見比べたあと。入力の zip（G29_inputs.zip）は Claude がそのとき stage/base の最新から作り、Drive `My Drive/orbital-relay/gemini_G29/` に置く。中身は下の INPUT FILES と D7 の絵（1536幅 JPG）、先頭に はじめに.md（63 §4 の一文）。
- 2026-12-14：D7 の絵を見比べて合格。G29_inputs.zip を stage/base ec72d8d から作り、Drive gemini_G29 に置いた（46ファイル、約2.8MB）。
- 結果：Drive `My Drive/orbital-relay/gemini_G29/`。
- 貼り付け文：project-files `orbital/paste/G29_paste.txt`（絵の見比べで設計を直したら作り直す）。

## 貼り付け文

```
TASK G29: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), build the space stage DRYDOCK, an orbital drydock (stage id `drydock`) on top of the stage kit in roman/js/stage/ (in the zip). Top-quality visuals on PC within the Apple M4 budget, and a phone version designed for its load.

READ FIRST (in the zip)
1. roman/docs/relay/97_stage_drydock_design.md: THE DESIGN. Every number in it is the value to use.
2. roman/docs/relay/100_stage_layers.md: HOW TO SPLIT THE FILES. Build in layers (config, world, actors, cine, flow, lines, glue) so one layer can be changed later without touching the others. Design section 13 names the files.
3. roman/docs/relay/73_space_stage_common.md: space mode, ctx.fogRange, ctx.space.tint, ctx.surface, Collider, rocks, dust, outline, budgets. roman/js/space.js: read SUN_DIR and the moon direction (import them; do not copy the numbers if the import works).
4. roman/docs/relay/60_stage_common.md: the base contract (destination module, StageGame, ctx, quality tiers, dev and tests).
5. art/: concept art E1 to E6. Match composition, light, palette and detail. Where an image and the design disagree, the design wins (design section 0).
6. roman/js/stage/*.js: the kit API. Use it; do not edit it. If something is missing, write a small helper inside roman/js/stage/drydock/ and list it in REPORT.md under "kit requests".
7. roman/conversation/stage_ocean_lines.json: the shape of a stage lines file.

STEPS (do them in this order; finish and self-check each step before the next)
Step 1. Read every file in READ FIRST. In ASSUMPTIONS.md list the exact kit names you will use (ctx members such as say, push, surface, fogRange, space.tint, holdWing, wingShot, rinSnipe, marker, bar, hitPlayer, explode, shake, end, dev; Collider, SpaceDust, DustSheets, Outline, SwarmGroup, Turret, BoltPool, Plume, Burst, Sparkles, Streaks). If a name differs from the design, use the real one.
Step 2. drydock_config.js (config layer): every number of the design as CONFIG, and TIER.pc / TIER.phone for counts and detail (design section 12). Later steps read numbers only from here.
Step 3. World layer (drydock_world.js; split into drydock_world_ship.js and drydock_world_dock.js if over about 600 lines): export function buildWorld(THREE, tier): the ship of design section 2 (hull frames, keel, stringers, plating with mulberry32(5107), bow opening, inner decks with seed 5108, control room, bridge tower, exit panel, floodlights) and the dock of section 3 (towers, girders, braces, cranes), the moon and sun from space.js. Return meshes and static colliders. Use instancing as the design says. Self-check in the view page at each measurement point (design section 11).
Step 4. Actor layer (drydock_arms.js, drydock_workers.js, drydock_defense.js): drydock_arms.js: the 4 arms of design section 4 (beam, clamp, actuator, shield sphere; release += dt / 50 capped at 0.95 while active and not locked; clamp gap release * 30 m; lock turns the lamps green and slides the clamp back over 2 s). drydock_workers.js: 3 workers per arm (hp 3) and welding points; the arm shield is up while any of its workers lives. drydock_defense.js: the shutter of section 6 (cycle 9 s: closed 6, opening 0.4, open 2.2, closing 0.4; isOpen() true when more than half open), the hijack node, 12 turrets (asleep until woken), 6 flak pods, the swarm waves of section 5. Each actor has update(dt), hit(...) where it can be hit, and readable state. Actors do not know the phases and never call ctx.say.
Step 5. drydock_cine.js (cine layer): named moments the flow calls with play(name): 'chase' (the inside floodlights lighting toward the stern, one every 0.25 s), 'lightsout' (all ship lights out over 1.5 s from stern to bow, red first), 'panel' (the exit panel blows out), 'finish' (end card timing). busy is true while one runs; onDone(name) tells the flow.
Step 6. drydock_flow.js (flow layer): one switch on this.phaseN for design section 7; the trigger keys of section 10 (each said once per run unless the design gives a count); wingman goals of section 9; markers and bars; idle_hint; jump(n) for ?stagephase=n as the design's Dev line says. It reads actor state and calls actor and cine methods. It creates no meshes and reads numbers from CONFIG.
Step 7. Glue. drydock_dest.js: export async function build(THREE, opts), returning the destination object per 60 §4, base [-360000, 0, 360000], radius 9000, gravity 0, space: true, ground: () => null, spawn and yaw per design section 7, with perfPoints = the measurement points of section 11 as { pos, look } and game: (ctx) => new DrydockGame(ctx, parts). drydock_game.js: export class DrydockGame per 60 §6. update(dt) calls, in this order every frame: world (fog or light changes if any), actors, collision push-out and standing (design section 8), cine, flow. Return 'run' or 'done'. beam(P, D, L, R, thin, hit): test, in this order: the hijack node (thick only, while the shutter is open), shields (stop the beam), actuators, workers, turrets, flak pods, swarm. Return the number of things broken.
   Rules for every file: no `new` inside update; preallocate every Vector3, Matrix4 and Quaternion as class fields.
Step 8. roman/conversation/stage_drydock_lines.json (lines layer), in the shape of roman/conversation/stage_ocean_lines.json: { "stage": "drydock", "lines": [], "keys": { one entry per trigger key of design section 10: "when it fires; speakers" } }. Leave "lines" empty.
Step 9. Tests, view page, ASSUMPTIONS.md, REPORT.md.

EDIT ONLY
New files in roman/js/stage/drydock/ and roman/tests/stage/drydock/, and the new file roman/conversation/stage_drydock_lines.json. Nothing else. (Claude adds the episode entry and the warp.js line.)

PROHIBITIONS
1. Do not edit any existing file, including roman/js/stage/*.js (the kit).
2. Do not write radio lines (the lines file keeps "lines" empty). Do not change saved-data keys.
3. Do not use names, designs, music or images from other works. No network loads except `three` and this game's files.
4. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
5. No eval, no new Function, no new globals, no per-frame allocation.
6. Never let the player fail: hits only shake (ctx.hitPlayer with 0 damage).

DELIVERABLES
1. Every new file in full at its path.
2. Tests in roman/tests/stage/drydock/ (Node, real `three`, fakes; PASS/FAIL lines; last line ALL_PASSED=true|false), one file per layer (t_config, t_world, t_actors, t_flow, t_cine) plus these:
   (1) release: an active arm reaches 0.95 at 47.5 s and stops there; a locked arm stops and its lamps are green;
   (2) shield: the actuator takes no damage while any worker of that arm lives; after 3 workers it breaks at 20 damage;
   (3) only pair A/B is active in phase 2 and C/D in phase 3; locked arms stay locked;
   (4) shutter: sampled every 0.1 s for 36 s, open exactly in the 2.2 s windows (plus half of opening and closing); a thick hit on the node counts only then; a thick hit on the closed shutter says shutter_closed once;
   (5) the phase machine goes 0 to 6 with a scripted fake player, each trigger key said in its phase;
   layers: no file except drydock_config.js holds a tunable number literal (allowed: 0, 1, -1, 2, 0.5, Math constants); no lower layer imports a higher one (100 rule 2); drydock_flow.js creates no mesh; the lines file has every trigger key under "keys" and an empty "lines";
   600 frames of game.update allocate nothing per frame.
3. roman/tests/stage/drydock/drydock_view.html: runs the stage alone with a free camera, buttons for PC/phone, each phase (jump), each measurement point; shows draw calls, triangles, texture MB, particle count.
4. ASSUMPTIONS.md and REPORT.md (file by file, grouped by layer, with one line each on what to edit for a typical change; PC vs phone; the budget split you counted; kit requests).
Return one zip named G29_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G29_inputs.zip; read them all first)
- roman/docs/relay/97_stage_drydock_design.md, 100_stage_layers.md, 73_space_stage_common.md, 60_stage_common.md, 63_stage_graphics_plan.md
- art/E1 to E6
- roman/js/stage/*.js (the kit; stage_host.js loads roman/conversation/stage_<id>_lines.json), roman/conversation/stage_ocean_lines.json (format example), roman/js/main.js, warp.js, quality.js, util.js, weapons.js, hostiles.js, enemies.js, wingmen.js, models.js, space.js (read only), roman/js/dest/arcgate04.js (yaw convention example)

ACCEPTANCE (Claude checks)
0. The files follow the layers of 100_stage_layers.md.
1. node --check passes; the stage tests print ALL_PASSED=true.
2. ?dest=drydock plays from phase 0 to the end card on PC and phone tiers; ?stagephase=n starts each phase.
3. Counts at every measurement point within the design's budget split for both tiers (particles included).
4. Screenshots at the measurement points read as the concept art (Claude puts them side by side for the user).

END OF ORDER
```
