# Gemini 指示書 G30：光の帆の船団 SUNSAIL（id sunsail）

- 2026-12-14 ユーザー決定（「全てそのまま決定でいいよ」）で採用。「改修て困らないように各階層で分けて作ってね」により `100` の階層分けで作らせる。
- 出すのは D8 の絵（`92` の RUN 9）が届いて Claude が見比べたあと。入力の zip（G30_inputs.zip）は Claude がそのとき stage/base の最新から作り、Drive `My Drive/orbital-relay/gemini_G30/` に置く。中身は下の INPUT FILES と D8 の絵（1536幅 JPG）、先頭に はじめに.md（63 §4 の一文）。
- 2026-12-14：D8 の絵を見比べて合格。G30_inputs.zip を stage/base afb0c85 から作り、Drive gemini_G30 に置いた。
- 結果：Drive `My Drive/orbital-relay/gemini_G30/`。
- 貼り付け文：project-files `orbital/paste/G30_paste.txt`（絵の見比べで設計を直したら作り直す）。

## 貼り付け文

```
TASK G30: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), build the space stage SUNSAIL, a solar-sail fleet (stage id `sunsail`) on top of the stage kit in roman/js/stage/ (in the zip). Top-quality visuals on PC within the Apple M4 budget, and a phone version designed for its load.

READ FIRST (in the zip)
1. roman/docs/relay/98_stage_sunsail_design.md: THE DESIGN. Every number in it is the value to use.
2. roman/docs/relay/100_stage_layers.md: HOW TO SPLIT THE FILES. Build in layers (config, world, actors, cine, flow, lines, glue) so one layer can be changed later without touching the others. Design section 12 names the files.
3. roman/docs/relay/73_space_stage_common.md: space mode, ctx.fogRange, ctx.space.tint, ctx.surface, Collider, rocks, dust, outline, budgets. roman/js/space.js: read SUN_DIR and the moon direction (import them; do not copy the numbers if the import works).
4. roman/docs/relay/60_stage_common.md: the base contract (destination module, StageGame, ctx, quality tiers, dev and tests).
5. art/: concept art F1 to F6. Match composition, light, palette and detail. Where an image and the design disagree, the design wins (design section 0).
6. roman/js/stage/*.js: the kit API. Use it; do not edit it. If something is missing, write a small helper inside roman/js/stage/sunsail/ and list it in REPORT.md under "kit requests".
7. roman/conversation/stage_ocean_lines.json: the shape of a stage lines file.

STEPS (do them in this order; finish and self-check each step before the next)
Step 1. Read every file in READ FIRST. In ASSUMPTIONS.md list the exact kit names you will use (ctx members such as say, push, surface, fogRange, space.tint, holdWing, wingShot, rinSnipe, marker, bar, hitPlayer, explode, shake, end, dev; Collider, SpaceDust, DustSheets, Outline, SwarmGroup, Turret, BoltPool, Plume, Burst, Sparkles, Streaks). If a name differs from the design, use the real one.
Step 2. sunsail_config.js (config layer): every number of the design as CONFIG, and TIER.pc / TIER.phone for counts and detail (design section 11). Later steps read numbers only from here.
Step 3. World layer (sunsail_world.js): export function buildWorld(THREE, tier): the sun, light and sky; the hulls of design section 2 placed with the U, V, N axes of section 1; the sails with the film shader of section 3 (front pale gold mirror, dark back); the cables, boom and collector sphere; SpaceDust drifting along -N at 25 m/s. Return meshes and static colliders. Use instancing as the design says. Self-check in the view page at each measurement point (design section 10).
Step 4. Actor layer (sunsail_mirror.js, sunsail_sails.js, sunsail_defense.js): sunsail_mirror.js: pure maths and the reflected beam mesh only: reflect a beam once off S3's sail, clip at sails and hulls, the 14-degree window test at the shield shell, the glare cone, the aim point Q (design sections 3 and 4). sunsail_sails.js: cables (hp 4 on S1, S2, S5, S6) and folding when 2 cables of a sail are cut. sunsail_defense.js: the shield shell with its ripple, the focus beam cone, 8 turrets (asleep until woken), the escort foes of section 5. Each actor has update(dt), hit(...) where it can be hit, and readable state. Actors do not know the phases and never call ctx.say.
Step 5. sunsail_cine.js (cine layer): named moments the flow calls with play(name): 'reveal' (Mio shows the standing point P* and the aim point Q), 'collapse' (the collector flares 1 s, the flagship sail breaks into gold fragments over 8 s, the focus beam goes out), 'finish' (end card timing). busy is true while one runs; onDone(name) tells the flow.
Step 6. sunsail_flow.js (flow layer): one switch on this.phaseN for design section 6; the trigger keys of section 9 (each said once per run unless the design gives a count); wingman goals of section 8; markers and bars; idle_hint; jump(n) for ?stagephase=n as the design's Dev line says. It reads actor state and calls actor and cine methods. It creates no meshes and reads numbers from CONFIG.
Step 7. Glue. sunsail_dest.js: export async function build(THREE, opts), returning the destination object per 60 §4, base [360000, 0, -360000], radius 12000, gravity 0, space: true, ground: () => null, spawn and yaw per design section 6, with perfPoints = the measurement points of section 10 as { pos, look } and game: (ctx) => new SunsailGame(ctx, parts). sunsail_game.js: export class SunsailGame per 60 §6. update(dt) calls, in this order every frame: world (fog or light changes if any), actors, collision push-out and standing (design section 7), cine, flow. Return 'run' or 'done'. beam(P, D, L, R, thin, hit): first use sunsail_mirror.js to clip and reflect; then test, in this order: the shield shell (window rule), the collector (only through the window), cables, turrets, escorts. Draw the reflected part with the mirror's beam mesh. Return the number of things broken.
   Rules for every file: no `new` inside update; preallocate every Vector3, Matrix4 and Quaternion as class fields.
Step 8. roman/conversation/stage_sunsail_lines.json (lines layer), in the shape of roman/conversation/stage_ocean_lines.json: { "stage": "sunsail", "lines": [], "keys": { one entry per trigger key of design section 9: "when it fires; speakers" } }. Leave "lines" empty.
Step 9. Tests, view page, ASSUMPTIONS.md, REPORT.md.

EDIT ONLY
New files in roman/js/stage/sunsail/ and roman/tests/stage/sunsail/, and the new file roman/conversation/stage_sunsail_lines.json. Nothing else. (Claude adds the episode entry and the warp.js line.)

PROHIBITIONS
1. Do not edit any existing file, including roman/js/stage/*.js (the kit).
2. Do not write radio lines (the lines file keeps "lines" empty). Do not change saved-data keys.
3. Do not use names, designs, music or images from other works. No network loads except `three` and this game's files.
4. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
5. No eval, no new Function, no new globals, no per-frame allocation.
6. Never let the player fail: hits only shake (ctx.hitPlayer with 0 damage).

DELIVERABLES
1. Every new file in full at its path.
2. Tests in roman/tests/stage/sunsail/ (Node, real `three`, fakes; PASS/FAIL lines; last line ALL_PASSED=true|false), one file per layer (t_config, t_world, t_actors, t_flow, t_cine) plus these:
   (1) a beam from P* aimed at Q reflects off S3 and passes the window; a direct beam at the collector from anywhere outside the cone stops on the shell;
   (2) the glare cone pushes the player out;
   (3) 2 cut cables fold a sail; 4 folded sails start phase 3;
   (4) the phase machine goes 0 to 5 with a scripted fake player, each trigger key said in its phase;
   layers: no file except sunsail_config.js holds a tunable number literal (allowed: 0, 1, -1, 2, 0.5, Math constants); no lower layer imports a higher one (100 rule 2); sunsail_flow.js creates no mesh; the lines file has every trigger key under "keys" and an empty "lines";
   600 frames of game.update allocate nothing per frame.
3. roman/tests/stage/sunsail/sunsail_view.html: runs the stage alone with a free camera, buttons for PC/phone, each phase (jump), each measurement point; shows draw calls, triangles, texture MB, particle count.
4. ASSUMPTIONS.md and REPORT.md (file by file, grouped by layer, with one line each on what to edit for a typical change; PC vs phone; the budget split you counted; kit requests).
Return one zip named G30_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G30_inputs.zip; read them all first)
- roman/docs/relay/98_stage_sunsail_design.md, 100_stage_layers.md, 73_space_stage_common.md, 60_stage_common.md, 63_stage_graphics_plan.md
- art/F1 to F6
- roman/js/stage/*.js (the kit; stage_host.js loads roman/conversation/stage_<id>_lines.json), roman/conversation/stage_ocean_lines.json (format example), roman/js/main.js, warp.js, quality.js, util.js, weapons.js, hostiles.js, enemies.js, wingmen.js, models.js, space.js (read only), roman/js/dest/arcgate04.js (yaw convention example)

ACCEPTANCE (Claude checks)
0. The files follow the layers of 100_stage_layers.md.
1. node --check passes; the stage tests print ALL_PASSED=true.
2. ?dest=sunsail plays from phase 0 to the end card on PC and phone tiers; ?stagephase=n starts each phase.
3. Counts at every measurement point within the design's budget split for both tiers (particles included).
4. Screenshots at the measurement points read as the concept art (Claude puts them side by side for the user).

END OF ORDER
```
