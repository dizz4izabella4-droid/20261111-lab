# Gemini 指示書 G15：氷の峡谷（WHITE VEIN・仮）

- 出すのは G14 を Claude が受け入れたあと（G15 と G16 は同時に出せる）。
- 入力の zip（G15_inputs.zip）：Claude の `stage/integration`（G14 入り）から、下の INPUT FILES。relay の 60〜63 と D1 の絵、D2 の画像（あれば）も入れる。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G15/`。
- 本人「モデルが低いAIでも作れるように丁寧に」→ 2026-12-14 に手順（STEPS：順番・式・決まった名前・確かめ方）を足した。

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

STEPS (do them in this order; finish and self-check each step before the next. The BUILD list says WHAT; these steps say HOW and in which order)
Step 1. Read every input file. In ASSUMPTIONS.md write the real names you found for: the kit exports you use (createStageRenderer, Clipmap, TerrainMaterial, loadSet, makeFogUniforms, applyStageFog, Streaks, Curtains, Burst, Sparkles, SwarmGroup, GunPod), the StageGame interface of 60 §6, the ctx members of 60 §6, Hakuro's build() return fields (group, boxes, ground, HK.H or its real name) and its exit ring numbers. If a name differs from this order, use the real one and write the mapping.
Step 2. canyon_shape.js (pure functions; no THREE objects, no allocation; everything below in stage-local metres).
   export const S_END = 12500, RIM = 260, PORT_Z = -11200, FINISH_Z = -11900;
   export function cx(z)  { return 380 * Math.sin(z / 1700) + 160 * Math.sin(z / 530 + 1.3); }
   export function sOfZ(z) -> s: precompute once a table of 2501 entries for z = 0, -5, -10, ... -12500 with s += hypot(5, cx(z) - cx(z + 5)); sOfZ interpolates; zOfS is the inverse by binary search in the same table. (s is the arc length, which is what the design table uses.)
   export function width(s): S0: s < 0 -> 0; 0 <= s < 300 -> 60 + 240 * s / 300; S1 (300..3000): 330 + 70 * sin(s / 400) (blend from the S0 value at s = 300 over 100 m with smoothstep); S2: 3000..4200 lerp 280 -> 120; 4200..5200 120; 5200..6000 lerp 120 -> 220; S3: 220 + 40 * (0.5 + 0.5 * sin(s / 600)); S4: 9000..9600 smoothstep from width(9000) to 1600; > 9600 1600.
   export function wallH(s): S1, S2 220; S3, S4 edge 240; inside the basin (s > 9600) the wall height lowers to 60 at s = 12500 linearly.
   export function floorAt(lx, lz): s = sOfZ(lz); d = |lx - cx(lz)|; inside (d < width(s) / 2): 40 + 6 * noise1(s / 90). Outside the canyon: the plateau RIM + 6 * noise2(lx / 120, lz / 120). In the Hakuro footprint return Hakuro's ground (Step 6) and blend to 40 over 150 m outside it with smoothstep. Use one small value-noise function in this file (seeded 6101); same function for mesh and collision.
   export function wallDist(lx, ly, lz) -> signed distance from the open air to the wall (positive = inside rock). Profile at height t = ly - floor: half = width(s) / 2 + (t > 150 ? (t - 150) * tan(3 deg) : 0) - overhang(s, t) + 8 * noise2(s / 40, t / 30) + crack(s); dist = |lx - cx(lz)| - half.
     overhang(s, t): per 200 m cell k = floor(s / 200): height hk = 60 + 140 * hash(k), depth dk = 5 + 20 * hash(k + 0.5); value = dk * max(0, 1 - |t - hk| / 12). Clamp so that half >= width(s) / 2 - 25 (never closer to the centreline than the design allows).
     crack(s): every 40 to 80 m (spacing from hash) a notch 2 m deep and 3 m wide (negative, opens the wall).
     strata(t): bands at 60, 130, 185 (each ±10 by hash of the 200 m cell); used only for colour.
   export function wallBoxesAt(lx, lz, out) -> fills the array `out` (preallocated, length 64 boxes of 6 numbers) and returns the count. Cells of 24 m along s for s0 - 48 .. s0 + 48 (5 cells); for each cell and each side (left, right): a box from x = edge to edge ± 60 m (into the rock), y from floor - 10 to floor + wallH, z over the cell; edge = cx ± (min over the cell of the open half at t in [0, wallH]) + 2 (2 m inside the visible surface). Plus one box per overhang in the cell (x from the overhang face + 2 into the rock, y hk - 12 .. hk + 12).
   Self-check: tests (1), (2), (3).
Step 3. canyon_materials.js. export function makeMaterials(THREE, tex, pc) -> { ice, iceClear, snow, rock, metal, lamp, decal }.
   ice (walls): TerrainMaterial with 3 layers (rock where slope > 0.9 and in strata bands, blue ice elsewhere, snow on flat tops: normal.y > 0.8), triplanar scale 12 m (ice), 6 m (rock), 8 m (snow); subsurface fake: colour += vec3(0.05, 0.12, 0.2) * (1 - shadow) * 0.6 (PC only).
   iceClear (arches, seracs, icicles): MeshPhysicalMaterial transmission 0 (too costly), color #9ccfff, roughness 0.15, clearcoat 1, envMapIntensity 1.2, emissive #0b2a44 * 0.25. Phone: MeshStandardMaterial same colour, roughness 0.25.
   snow (plateau): TerrainMaterial with snowSparkle (PC).
   lakeIce (the frozen lake, design §5): MeshStandardMaterial color #8FC3E6, roughness 0.08, metalness 0; onBeforeCompile: reflection colour = the analytic sky colour at reflect(view, n) (the same function as stage_sky), mixed by fresnel = 0.02 + 0.98 * pow(1 - max(dot(n, -view), 0), 5); dark crack lines where abs(noise(pos.xz / 35)) < 0.02 (PC only); snow patches where noise(pos.xz / 120) > 0.55 (white, roughness 0.9).
   Every material goes through applyStageFog.
Step 4. canyon_mesh.js. export function buildCanyon(THREE, mats, q) -> { group, segments, arches, dam, gate, pad, update(camPos) }.
   a. Wall segments: for each 200 m of s from 0 to 9600 (48 segments): a grid with 41 rows along s (5 m) and 48 columns across the cross-section that go: left rim lip (x out 20 m) -> left wall top to floor (24 rows of height) -> floor (8 columns) -> right wall floor to top. For each vertex put the point on the surface wallDist = 0 by moving x along the normal of the profile (solve with 6 bisection steps between half - 40 and half + 40). Compute normals from the grid (cross product of neighbours). Vertex colour: strata band darkening 0.75 inside a band.
      LOD: build 3 index buffers per segment (full, every 2nd row and column, every 4th); pick by distance from the camera to the segment centre (< 2500 full, < 5000 half, else quarter; phone: one level coarser). Switch with geometry.setIndex to the prebuilt buffers (no new arrays).
   b. Basin (s > 9600): use the kit Clipmap with heightFn = floorAt (covers the basin and the plateau, size 24000, centred at local (0, 0, -6000)); the wall segments do not cover the basin.
   c. Arches: 4 at s = 700, 1400, 2100, 2700; heights 120, 160, 200, 140; thickness 18 + 12 * hash. Shape: a tube along the curve from wall to wall: points P(u) = (cx + (u - 0.5) * w, floor + h + 25 * sin(pi * u) - 25, z) for u in 0..1 with 24 steps; radius thickness / 2 with noise ±3. Collision: 8 boxes along u (each covering its piece of tube). Two unstable arches at s = 3700 and 4600 (height 90, thickness 18), same shape.
   d. Icicles: one InstancedMesh of a 6-sided cone (height 1, radius 0.08, scaled per instance 6 to 20 m long) under each arch and on overhangs: 12 clusters, 30 cones each (phone 12).
   e. Dam at s = 8600: a box-like wall 260 m tall across the full width, 60 m thick, made of 5 stacked layers with ±6 m noise on the face; gate opening 90 x 70 m at the centreline on the floor, covered by gate = 6 vertical iron plates (each 15 x 70 x 4 m) that slide up 70 m in 2 s when opened (ctx.mover('gate', boxes)). Alcove at x = cx + 70, 60 x 40 x 50 m cut into the dam base; pad (30 x 30 x 1 m) on its floor at floor + 18.
   f. Tunnel behind the gate: 400 m long, 90 x 70 m, 2 rows of amber lamps every 25 m (one InstancedMesh, emissive).
   g. Pipes: one CatmullRom curve on the right wall from s = 6000 to the port at height floor + 120, TubeGeometry radius 1.5, 300 segments; lamps every 50 m (instanced).
   i. Frozen lake (design §5): one flat grid at y = 40.05 covering the basin outside Hakuro's footprint (cut the footprint out of the grid by dropping its cells), material lakeIce; floes: one InstancedMesh of a flattened 8-sided prism (radius 5..40 m, height 1..3 m), 120 on PC, 40 on phone, placed by seeded hash on the lake only.
   j. Glacier icefall backdrop (design §5): a band 3000 m wide across the canyon axis at s 12 800..14 000, made of a grid 120 x 40 displaced by: height = 700 * smoothstep(0, 1, u) + 60 * noise(x / 90, z / 90) + 25 * noise(x / 25, z / 25), where u goes 0..1 from the near edge to the far edge; seracs = the noise clipped upward (max(0, noise - 0.3) * 80). Material: the wall ice material (blue ice with snow on flat tops). 3 LOD index buffers like the wall segments. Put the height formula in canyon_shape.js as icefallH(lx, lz) and add it in floorAt (floorAt = max(the floor, icefallH)), so mesh and collision agree.
   h. Merge all static pieces of one section into one geometry per material (BufferGeometryUtils.mergeGeometries) to meet the draw-call split.
   Self-check: in canyon_view.html at point 6 (looking down from 260 m) count draw calls and triangles; write the numbers in REPORT.md.
Step 5. Particles (kit fx): spindrift Curtains on the +X rim every 300 m (PC 8 curtains of 120, phone 4 of 60); snow Streaks around the camera (PC 600, phone 150); Burst for arch and serac breaks (PC 400 per burst, phone 100, at most 2 alive); Sparkles on icicles (PC 300, phone 0). Total stays inside 6000 / 1200.
Step 6. Hakuro placement (Step 1 names). h = hakuroBuild(THREE, opts). group.rotation.y = Math.PI / 2; group.position.set(0, 0, PORT_Z). A Hakuro box [x0, y0, z0, x1, y1, z1] becomes [z0, y0, -x1 + PORT_Z, z1, y1, -x0 + PORT_Z] (rotation by +90 degrees about Y maps (x, z) to (z, -x)); then sort each min/max pair. A Hakuro ground query: hx = -(lz - PORT_Z), hz = lx; return h.ground(hx, hz). Self-check: test (4).
Step 7. canyon_game.js: class CanyonGame implementing StageGame (60 §6).
   constructor(ctx, parts): keep refs; build foes with the kit: 10 GunPod (6 in S2 on shelves at s = 3300, 3700, 4100, 4500, 4900, 5300, alternating sides, height floor + 60 + 30 * hash; 4 on Hakuro terraces at the positions you read from hakuro_layout, mapped by Step 6), SwarmGroup pools: 3 waves x 6, 2 x 4 (lock), 2 x 8 (port). All units are created now and kept inactive (alive = false); nothing is created later.
   update(dt, player) in this fixed order every frame:
     1. s = sOfZ(player local z). stall timer: if s did not grow by 50 m in 40 s, say 'idle_hint' once per phase.
     2. Phase transitions by the design table §3 (0 -> 1 at s > 0, 1 -> 2 at s > 3000, 2 -> 3 at s > 6000 or all S2 done, 3 -> 3b at s > 8000, 3b -> 4 at s > 9000 and gate open or dam broken, 4 -> 5 when all port pods are down and the player crosses FINISH_Z toward -Z). Say each phase's keys from the radio table §9 exactly once.
     3. Wingmen: phase 1: ctx.holdWing(0, C(s + 150) at floor + 50, look C(s + 300)); Haru acro: when Haru passes under an arch call the existing acro start (startAcro or its real name) once per arch. Phase 2 and 4: ctx.holdWing(1, C(s - 500) shifted to the inner side of the bend (sign of d²cx/dz²) by width/2 - 20, y RIM + 80, look at the nearest swarm). Phase 3b while the player is on the pad: holdWing(0) and holdWing(1) above the alcove at floor + 120, ±40 m. Other times holdWing(i, null).
     4. Foes: wake pods within 1400 m (say 'pods_awake' on the first); waves spawn at s = 3600, 4400, 5100 if the previous wave is dead or 25 s passed (say 'swarm_wave' once per wave); foes stop chasing when more than 1500 m behind the player.
     5. Unstable arches: when 4 or more living swarm drones are within 80 m below an arch, ctx.marker(arch, 'UNSTABLE') and say 'mio_mark_arch' (once per arch). Breaking: see beam() below.
     6. Seracs (phase 3): 6 drops at fixed s = 6300, 6700, 7100, 7400, 7700, 7950, each triggered when the player is 600 to 900 m before it. Landing point: pick x on the floor at that s so that |x - predicted player x| >= 40 + block radius, where predicted = player pos + player vel * 2.5 s; if no x fits, drop at the wall foot farther from the prediction. Fall: y(t) = rim - (rim - floor) * (t / 2.5)^2; on landing addBoxes (1 to 3 boxes), Burst, shake 0.3, say 'serac_first' on the first.
     7. Pad (phase 3b): grounded = the player is in MS form (the real flag from Step 1), touching ground (support within 1 m below) and not boosting, with its position inside the pad square. Hold timer += dt while grounded, else reset to 0; ctx.bar('PAD', timer / 3). At 3 s: gate mover moves +70 in y over 2 s (move(0, 35 * dt, 0) each frame for 2 s), shake 0.4 for 2 s, say 'pad_hold' at grounded start and 'gate_open' at 3 s. Swarm groups of 4 x 2 from the rim only while on the pad.
     8. Port (phase 4): Hakuro emissive tint red at phase start (store original colours); ctx.bar('PODS', down / 4); at 4 down restore colours, marker at the trench entrance, say 'port_clear'.
     9. Finish: say 'finish'; when ctx.talking() is false, ctx.end('clear').
   beam(P, D, L, R, thin, hit): for each arch, test the segment P + D * L against the arch boxes; a thick beam breaks any arch, a thin beam only an unstable one; a broken arch: removeBoxes, hide its mesh, Burst, falling chunks (8 instanced pieces under gravity 9.8 for 3 s); for an unstable arch kill every swarm drone within 60 m below it (say 'arch_drop'). A thick beam on the dam: open a 90 m hole (remove the gate boxes and the dam boxes in a 90 m column at the hit x), say 'dam_broken'. Return the number of foes killed.
   Self-check: tests (5) to (9).
Step 8. canyon_dest.js: build(THREE, opts) returns { radius: 14000 (the route runs from local z +1500 to -12500, so 9000 was too small; 60 §2 now says 14000), gravity: (same as Icarus), boxes: static boxes, boxesAt: (lx, lz) => wallBoxesAt into a reused array, ground: (lx, lz, ly) => max(floorAt, pad top if inside the pad and ly above it), game: (ctx) => new CanyonGame(ctx, parts), stage: the kit stage renderer, perfPoints: the 6 points of §10, spawn: (0, 520, 1400) heading -Z speed 250 }. Fill every other field of 60 §4 with what the contract says.
Step 9. Tests and canyon_view.html, ASSUMPTIONS.md, REPORT.md.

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
