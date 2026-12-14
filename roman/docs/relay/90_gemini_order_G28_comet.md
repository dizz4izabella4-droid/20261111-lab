# Gemini 指示書 G28：彗星の尾 COLD WAKE（id comet）

- 出すのは G14 と G18 を Claude が受け入れたあと（G19・G20 と同時に出せる。演出の G21〜G27 とは別物）。D6 の絵が届いていること。
- 入力の zip（G28_inputs.zip）：Claude の `stage/base`（出す時点の最新。2026-12-14 は 2aff2d3）から、下の INPUT FILES。relay の 60・63・73・88・100 と D6 の絵、conversation/stage_ocean_lines.json（台詞ファイルの形の見本）。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G28/`。
- 2026-12-14：ユーザー決定（「全てそのまま決定でいいよ」）で発注。名前は COLD WAKE。「改修て困らないように各階層で分けて作ってね」により 100 の階層分けで作らせる。貼り付け文は project-files `orbital/paste/G28_paste.txt`。絵は PNG 2.4〜3.0MB なので、zip に入れるとき 1536 幅の JPG（品質85）にする（D4・D5 と同じ）。

## 貼り付け文

```
TASK G28: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), build the space stage COLD WAKE, a comet tail (stage id `comet`) on top of the stage kit in roman/js/stage/ (made by orders G14 and G18, in the zip). Top-quality visuals equal to the game's space scene on PC within the Apple M4 budget, and a phone version designed for its load.

READ FIRST (in the zip)
1. roman/docs/relay/88_stage_comet_design.md: THE DESIGN. Every number in it is the value to use.
1b. roman/docs/relay/100_stage_layers.md: HOW TO SPLIT THE FILES. Build in layers (config, world, actors, cine, flow, lines, glue) so one layer can be changed later without touching the others. Design section 13 names the files.
2. roman/docs/relay/73_space_stage_common.md: space mode, ctx.fogRange, ctx.space.tint, ctx.surface, Collider, rocks (ice kind), dust, outline, budgets.
3. roman/docs/relay/60_stage_common.md: the base contract (destination module, StageGame, ctx, quality tiers, dev and tests).
4. art/: concept art C1 to C6. Match composition, light, palette and detail. Where an image and the design disagree, the design wins (design section 0).
5. roman/js/stage/*.js: the kit API. Use it; do not edit it. If something is missing, write a small helper inside roman/js/stage/comet/ and list it in REPORT.md under "kit requests".
6. roman/js/space.js: read SUN_DIR (import it; do not copy the numbers if the import works).

STEPS (do them in this order; finish and self-check each step before the next)
Step 1. Read every file in READ FIRST. In ASSUMPTIONS.md list the exact kit names you will use: ctx members (say, push, surface, fogRange, space.tint, holdWing, wingShot, rinSnipe, marker, bar, hitPlayer, explode, shake, end, dev), Collider, RockField (ice kind), SpaceDust, DustSheets, Outline, stage_foes SwarmGroup and Turret, stage_fx Plume, Burst and Sparkles. If a name differs from the design, use the real one.
Step 2. comet_config.js (config layer): every number of the design as CONFIG, and TIER.pc / TIER.phone for counts and detail. Later steps read numbers only from here.
Step 3. comet_world.js (world layer): export function buildWorld(THREE, tier). Build in this order and check each in the view page:
   3a. The 7 spheres of design section 3 as SPHERES = [[x, y, z, r], ...] (from CONFIG).
   3b. Union surface: start from an icosphere of radius 1200 (detail 6 PC, 4 phone). For each vertex direction d, find the largest t such that d * t is on the surface of any sphere: for each sphere (c, r) solve |d t - c| = r for the larger root t = dot(d, c) + sqrt(dot(d, c)^2 - |c|^2 + r^2) (skip if the square root is negative); take the maximum over spheres. Set the vertex to d * t, then add the normal displacement 40 * fbm3(v / 300). Recompute normals. Export surfacePoint(dir) with the same formula.
   3c. Material: MeshStandardMaterial with onBeforeCompile: crust #2A2624; ice #D8EEF8 where (noise(v / 180) > 0.35 and dot(normal, SUN) > 0); dark crack lines from cellular noise; roughness 0.95 crust, 0.4 ice.
   3d. Ice chunks: RockField with the ice kind, placement within 2500 m of the origin and outside the nucleus spheres + 40 m, seeded random 8801. Coma glow and dust.
   3e. export function zoneAt(p, out): the zone and the blended fog values of design sections 1 and 2 (blend within 300 m of a border).
   3f. Return { mesh, spheres, chunks, colliders }.
   Self-check: the nucleus reads as one irregular body (no visible sphere seams); draw calls of the nucleus at most 2.
Step 4. Actors (actor layer; each has update(dt), hit(...) where it can be hit, and readable state; none of them knows the phases or calls ctx.say):
   4a. comet_jets.js: the 5 jets. Vent = surfacePoint(jet direction of design section 3); jet direction = normalize(lerp(surface normal, SUN, sin 20 deg)); one stage_fx Plume per jet; on if ((time + offset) mod 16) < 10, with a 1 s ramp; pushAt(p, out) returns the push of design section 3 (inside the cone: 0 <= s <= 1800 and distance from the axis <= 20 + 200 * s / 1800; size 120 * (1 - s / 1800); zero outside or while off); erupt(j) for a forced eruption.
   4b. comet_rig.js: the rig hovering 140 m above the J0 vent along its normal, belly toward the vent; 4 anchors on the surface 300 m from the vent in 4 directions (perpendicular to the normal); 4 cables of 20 capsules each from the rig's corners to the anchors (instanced cylinders); turrets; funnel; core. State: cables [{ hp: 4, cut }], core { open, hp }. Pose setters for the cine layer: setFlip(t), setBreakUp(t).
   4c. comet_skimmers.js: skimmers and their bolts (design section 5).
   4d. comet_ping.js: Mio's ping (design section 4): timer 8 s while enabled; ring visual; Outline.show(hostiles within 3000 m, red, 3); Outline.show(uncut cables, amber, 3); revealed = those hostiles for 3 s.
Step 5. comet_cine.js (cine layer): named moments the flow calls with play(name): 'eruption' (J0 fires 3 s after the 4th cable), 'flip' (ends within 4.5 s, drives rig.setFlip), 'breakup' (rig.setBreakUp, bursts), 'gold' (all jets fire, the tail turns gold), 'finish' (fly-out and end card timing). busy is true while one runs; onDone(name) tells the flow.
Step 6. comet_flow.js (flow layer): one switch on this.phaseN for design section 7; the trigger keys of section 10 (each said once per run except the ones the table marks with a count); wingman goals of section 9 with rinFoes = ping.revealed; markers and bars; jump(n) for ?stagephase=n. It reads actor state and calls actor and cine methods. It creates no meshes and reads numbers from CONFIG.
Step 7. Glue. comet_dest.js: export async function build(THREE, opts). Return { group, boxes: [], spawn: CONFIG.spawn ([3500, 1800, 6000]), yaw facing the origin (copy the yaw convention from roman/js/dest/arcgate04.js), ground: () => null, gravity: 0, space: true, radius: 12000, exit: null, fog: { color: 0x000000, near: 20000, far: 40000 }, game: (ctx) => new CometGame(ctx, parts), perfPoints: [the 6 points of design section 11 as { pos, look }] }. comet_game.js: export class CometGame per 60 §6. In update(dt), call in this exact order every frame:
   7a. world.zoneAt and ctx.fogRange(near, far, color).
   7b. jets.update; ctx.push(jets.pushAt(player)).
   7c. ping.update.
   7d. rig.update, skimmers.update.
   7e. collision push-out and standing (design section 8, world colliders).
   7f. cine.update.
   7g. flow.update (phases, keys, wingmen, markers, bars).
   Return 'run' or 'done'.
   beam(P, D, L, R, thin, hit): first clip L at the nucleus spheres (ray-sphere, nearest hit). Then route, in this order: the core (thick only, after the flip), cable capsules (any beam: the hit cable's hp -= 1 per hit frame for thin, -4 for thick), turrets, skimmers, ice chunks (thick splits big ones). Return the number of things broken.
   Rules for every file: no `new` inside update; preallocate every Vector3, Matrix4 and Quaternion as class fields.
Step 8. roman/conversation/stage_comet_lines.json (lines layer), in the shape of roman/conversation/stage_ocean_lines.json: { "stage": "comet", "lines": [], "keys": { one entry per trigger key of design section 10: "when it fires; speakers" } }. Leave "lines" empty.
Step 9. Tests, view page, ASSUMPTIONS.md, REPORT.md.

EDIT ONLY
New files in roman/js/stage/comet/ and roman/tests/stage/comet/, and the new file roman/conversation/stage_comet_lines.json. Nothing else. (Claude adds the episode entry and the warp.js line.)

PROHIBITIONS
1. Do not edit any existing file, including roman/js/stage/*.js (the kit) and roman/js/space.js.
2. Do not write radio lines (the lines file keeps "lines" empty). Do not change saved-data keys.
3. Do not use names, designs, music or images from other works. No network loads except `three` and this game's files.
4. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
5. No eval, no new Function, no new globals, no per-frame allocation.
6. Never let the player fail: hits only shake (ctx.hitPlayer with 0 damage).

DELIVERABLES
1. Every new file in full at its path.
2. Tests in roman/tests/stage/comet/ (Node, real `three`, fakes; PASS/FAIL lines; last line ALL_PASSED=true|false):
   (1) zones: 6 sample points give the zones of a hand-made table (outside, coma, tail at along 1000 and 6000, the border blend is continuous: no jump over 5% between points 10 m apart);
   (2) every nucleus vertex lies on the union of the 7 spheres within 45 m (the 40 m displacement plus tolerance);
   (3) jet cycle: J0 to J4 are on exactly when ((t + offset) mod 16) < 10, sampled every 0.25 s for 64 s;
   (4) the push inside an active cone points along the jet and its size is 120 * (1 - s / 1800); zero outside the cone and while the jet is off;
   (5) pings every 8 s in phases 1 to 4 only; rinFoes is empty except during the 3 s after a ping;
   (6) cables: 4 hits on one cable cut it; all 4 cut start the J0 eruption 3 s later; the flip ends within 4.5 s and core_open is said once;
   (7) only the thick laser damages the core, and only after the flip;
   (8) the phase machine goes 0 to 6 with a scripted fake player, each trigger key said in the right phase (cable_cut twice, others once; cable_hint at most once);
   (9) 600 frames of game.update allocate nothing per frame;
   (10) layers: no file except comet_config.js holds a tunable number literal (allowed: 0, 1, -1, 2, 0.5, Math constants); no lower layer imports a higher one (100_stage_layers.md rule 2); comet_flow.js creates no mesh; the lines file has every trigger key of section 10 under "keys" and an empty "lines".
3. roman/tests/stage/comet/comet_view.html: runs the stage alone with a free camera, buttons for PC/phone, each phase (jump), each measurement point; shows draw calls, triangles, texture MB, particle count.
4. ASSUMPTIONS.md and REPORT.md (file by file, grouped by layer, with one line each on what to edit for a typical change; PC vs phone; the budget split you counted; kit requests).
Return one zip named G28_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G28_inputs.zip; read them all first)
- roman/docs/relay/88_stage_comet_design.md, 100_stage_layers.md, 73_space_stage_common.md, 60_stage_common.md, 63_stage_graphics_plan.md
- art/C1 to C6
- roman/js/stage/*.js (the kit), roman/js/stage/stage_host.js reads roman/conversation/stage_<id>_lines.json, roman/conversation/stage_ocean_lines.json (format example), roman/js/main.js, warp.js, quality.js, util.js, weapons.js, hostiles.js, enemies.js, wingmen.js, models.js, space.js (read only), roman/js/dest/arcgate04.js (yaw convention example)

ACCEPTANCE (Claude checks)
0. The files follow the layers of 100_stage_layers.md.
1. node --check passes; the stage tests print ALL_PASSED=true.
2. ?dest=comet plays from phase 0 to the end card on PC and phone tiers; ?stagephase=n starts each phase; the fog changes smoothly between zones.
3. Counts at every measurement point within the design's budget split for both tiers (particles included).
4. Screenshots at the measurement points read as the concept art (Claude puts them side by side for the user).

END OF ORDER
```
