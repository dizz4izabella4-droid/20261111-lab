# Gemini 指示書 G14：地上ステージの共通の土台（空・霧・地形・粒子・進行役・つなぎ込み・測る道具）

- 出すのは D1 のコンセプトアートを本人が受け入れたあと（絵を zip に入れる）。
- 入力の zip（G14_inputs.zip）：`stage/base`（2026-12-14 に main 6991253 から切った）から、下の INPUT FILES。relay/ember-line の 60〜63 と 70 も入れる。D1 の絵10枚は `art/` に入れる。zip の先頭に はじめに.md（63 §4 の一文）。
- 2026-12-14 22:46 UTC：G14_inputs.zip を作り直して Drive `My Drive/orbital-relay/gemini_G14/G14_inputs.zip` に置いた（コードは main 2ede147＝G7・G9・G10 入り、stage/base もここまで進めた。設計書は relay 17b547a、D1 の絵10枚は JPG で `art/`、4.4MB）。古い zip はごみ箱へ。
- 結果：Drive `My Drive/orbital-relay/gemini_G14/`。
- 本人「モデルが低いAIでも作れるように丁寧に」→ 2026-12-14 に手順（STEPS：順番・式・main.js の差し込みの書き方・確かめ方）を足した。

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

STEPS (do them in this order; finish and self-check each step before the next. The BUILD list above says WHAT; these steps say HOW and in which order)
Step 1. Read every file in READ FIRST and INPUT FILES. In ASSUMPTIONS.md write the exact names you found in main.js for: the StagePass class and the `stagePass` instance, `enterDest`, `destSwitch`, `leaveDest`, `startDest`, `destPhysics`, `destBoxes`, `groundUp`, `laserDestroy`, `icarusBreak`, `tgtAll`, `propMux`, `hitPlayer`, `epGo`, `startIcarusEp`, `curStart`, and the line where `destPhysics(dt)` is called in the flight frame. Expected names are these; if one differs, use the real one everywhere below.
Step 2. stage_tex.js first (everything else uses it).
   export async function loadSet(THREE, stageId, names, pc) -> { tex: { [name]: { col, nrm, orm } }, bytes }
   a. For each name load `roman/textures/stage/<stageId>/<pc ? 'pc' : 'sp'>/<name>_col.webp`, `_nrm.webp`, `_orm.webp` with THREE.TextureLoader (col: SRGBColorSpace; nrm, orm: NoColorSpace; wrap Repeat; anisotropy 8 on PC, 2 on phone).
   b. If a load fails, make a 64x64 canvas texture instead: col filled with the mean colour given in 63 §2 for that asset (pass it as names[i].mean, a hex number), nrm filled with (128, 128, 255), orm filled with (255, 230, 0) (ao 1, roughness 0.9, metal 0). Never throw.
   c. bytes = sum of width * height * 4 * 1.33 for every texture.
   Self-check: with no texture files present, loadSet returns fallbacks for every name.
Step 3. stage_fog.js.
   export function makeFogUniforms(THREE, o) -> { fogColor, sunColor, sunDir, density, heightFalloff, baseY, inscatter } (all THREE uniforms objects { value }).
   export function fogFactorCPU(dist, camY, pY, u) -> number (0..1) and export function fogColorCPU(viewDir, u, out) -> THREE.Color.
   The formula (use the same in GLSL and CPU):
     h = max(0.0001, heightFalloff)
     fogAmount = 1 - exp( -density * dist * (exp(-h * (camY - baseY)) - exp(-h * (pY - baseY))) / (h * (pY - camY)) )   when |pY - camY| > 0.01
     fogAmount = 1 - exp( -density * dist * exp(-h * (camY - baseY)) )   otherwise
     sunAmount = max(dot(viewDir, sunDir), 0)
     colour = mix(fogColor, sunColor, pow(sunAmount, 8.0) * inscatter)
     final = mix(objectColour, colour, fogAmount)
   export function applyStageFog(material, u): material.onBeforeCompile = (sh) => { add the uniforms; add `varying vec3 vStageWP;` set from the world position in the vertex shader; replace `#include <fog_fragment>` with the formula above (camera position from cameraPosition). } Set material.fog = false so three's own fog does not also apply.
   Self-check: test (2).
Step 4. stage_sky.js.
   export function createSky(THREE, o) -> { mesh, update(dt, camPos, sunDir), setAltitudeKm(km) }.
   a. A sphere radius 0.9 * far, BackSide, depthWrite false, rendered first (renderOrder -10), following the camera.
   b. Fragment shader: viewDir v; sun s. Rayleigh colour: zenith colour o.zenith, horizon colour o.horizon, mix by pow(1 - max(v.y, 0), 3). Mie halo: o.sunColor * (0.02 / (1.0001 - dot(v, s))^1.2) clamped to 4. Sun disk: smoothstep(cos(0.53 deg), cos(0.45 deg), dot(v, s)) * 40 (bloom will spread it). Below the horizon (v.y < 0): the fog colour at the horizon (equal to stage fog colour).
   c. Cirrus: 2D noise on the plane y = 9000 m projected along v (t = (9000 - camY) / v.y for v.y > 0.02), scrolled by wind, alpha 0.35 * smoothstep(0.02, 0.2, v.y).
   d. Altitude term (for 70): k = smoothstep(6, 15, altKm); zenith and horizon colours mix toward #02040A by k * (1 - 0.6 * (1 - v.y)); stars: hash-based points on the sphere with brightness * k.
   e. Optional horizon cards: a ring of 8 to 16 vertical quads at 0.8 * far with textures from stage_tex (alpha), coloured by the fog at that distance; fallback: a procedural ridgeline (noise) in the fog colour.
   Self-check: the view page at noon shows blue zenith, pale horizon, bright sun halo, no banding (use dithering: add (hash(gl_FragCoord.xy) - 0.5) / 255).
Step 5. stage_kit.js.
   export function createStageRenderer(THREE, renderer, o) -> { scene, cam, sun, fogU, sky, add(obj), update(dt, camera, base, h), render(r, target), stats() }.
   a. scene = new Scene(); cam = new PerspectiveCamera(camera.fov, aspect, 1, o.far).
   b. update: cam.quaternion.copy(camera.quaternion); cam.position.copy(camera.position).sub(base); copy fov and aspect; sky.update; shadow camera follows (PC).
   c. Shadow (PC only): DirectionalLight with castShadow, mapSize 2048, orthographic box 1600 x 1600 m centred on the player; snap the light target to whole shadow texels: texel = 1600 / 2048; centre.x = round(centre.x / texel) * texel, same for z, before placing the light at centre - sunDir * 3000.
   d. render(r, target): r.setRenderTarget(target); r.clear(); r.render(scene, cam); this is called by the existing StagePass (do not change StagePass).
   e. stats(): { calls: r.info.render.calls, tris: r.info.render.triangles, texMB }.
   Self-check: the test stage draws under the main scene exactly like Icarus does (the player and wingmen appear on top with correct depth).
Step 6. stage_terrain.js.
   a. Clipmap(THREE, heightFn, o) with o { size (metres of the baked area), res (PC 2048, phone 1024), levels (PC 6, phone 5), cell (PC 2, phone 4), center }.
      1. Bake: a Float32Array res*res; for each texel (i, j): x = center.x - size/2 + (i + 0.5) * size / res, same for z; value = heightFn(x, z). Make a DataTexture (RedFormat, FloatType, LinearFilter).
      2. Rings: level k has cell size cell * 2^k and covers a square of 64 cells per side (level 0 is a full 64 x 64 grid, levels >= 1 are rings with the inner 32 x 32 removed). One shared geometry per kind (full grid, ring), drawn with InstancedMesh or one mesh per level (at most 6 draws).
      3. Each frame snap each level's centre to its own cell size around the camera: cx = floor(camX / (2 * cellK)) * 2 * cellK.
      4. Vertex shader: world xz from the level transform; uv = (xz - (center - size/2)) / size; y = texture(heightTex, uv).r; normal from 4 neighbouring samples (central differences one texel apart).
      5. Seams: at a ring's outer edge, move odd vertices to the midpoint of their even neighbours (morph factor = 1 at the edge, 0 at 80% of the ring) so there are no cracks.
      6. Export heightAt(x, z) on the CPU that bilinear-samples the baked array (stages use it for ground()).
   b. TerrainMaterial(THREE, layers, o): MeshStandardMaterial with onBeforeCompile.
      1. Triplanar weights w = pow(abs(normal), vec3(4)); w /= (w.x + w.y + w.z). Sample each layer's col, nrm, orm three times (x, y, z projections) at scale layer.scale (metres per repeat). Phone: biplanar (only the two largest weights).
      2. Layer blend: layer 1 on flat (slope = 1 - normal.y < layer.slope0), layer 2 on steep, layer 3 by height band; edges broken by noise: t = smoothstep(a - 0.1, a + 0.1, value + 0.15 * noise(pos / 20)).
      3. Macro variation: colour *= 0.85 + 0.3 * noise(pos / 400); roughness += 0.1 * noise(pos / 300).
      4. Options: sandRipples (normal only: n.xz += 0.15 * cos(dot(pos.xz, windDir) * 2.1 + noise(pos / 6) * 3)), snowSparkle (PC: add tiny bright specular points where hash(floor(pos * 4)) > 0.998 and the sun reflects).
      5. applyStageFog at the end.
   Self-check: test (1); in the view page no seams or cracks at any ring border; tiling not visible from 300 m.
Step 7. stage_fx.js. One base class InstancedSprites(THREE, max, atlasCell) with a fixed pool (Float32Array per attribute: position, velocity, life, size, colour, cell), one InstancedMesh or Points draw, update(dt) that moves living particles and copies to the GPU only the used range (setUsage DynamicDrawUsage; addUpdateRange). The atlas: one 512 x 512 canvas made in code (PC; 256 on phone) with 4 x 4 cells: soft dot, streak, smoke puff, spark, flake, sand grain, shard, ring and 8 smoke variants.
   Build Streaks, Curtains, Plume, Burst, Sparkles, BlobShadow, HeatHaze on it with the counts of 60 §8.1. HeatHaze (PC): inside stage render, after drawing the scene, draw one full-screen quad at half resolution that offsets the screen UV by noise * 0.003 * (1 - smoothstep(0, 60, heightAboveGround)) using a copy of the stage image.
   Self-check: test (8) particle counts per stress level.
Step 8. stage_foes.js: SwarmGroup, GunPod, Turret. Each kind: one InstancedMesh for the body (boxes merged), one for the red eye/lamp (emissive), bolts in one shared InstancedMesh pool (PC 200, phone 80). Each unit object { pos (world Vector3), r, alive, hp, stage: true, rin, kind }. Numbers: SwarmGroup uses HOSTILE.swarm (r 5, hp 1, speed 380), GunPod hp 20 fireEvery 2.0 bolt 520, Turret hp 40 fireEvery 1.6 bolt 520 (from HOSTILE.warden). AI: swarm = seek the player with lateral sine wobble and separation 25 m; pods and turrets = aim at the player with a 0.3 s lead, fire when within 1500 m and line of sight is free (ray against the stage boxes).
Step 9. stage_host.js: export class StageHost { constructor(deps, info), start(), update(dt), get foes(), get rinFoes(), kill(t), beam(P, D, L, R, thin, hit), clip(P, D, L), get surface(), dispose() }.
   a. ctx: build it once in the constructor with every member of 60 §6 (say, talking, explode, shake, sfx, hitPlayer, holdWing, wingShot, rinSnipe, marker, bar, addBoxes, removeBoxes, mover, dev, end, push). Each member is a small function closing over deps; no new objects per call.
   b. push: accumulate into one Vector3 per frame; in update, apply it as player.vel.addScaledVector(acc, dt) and reset.
   c. holdWing(i, goal, look, moverName): store the goal; after the normal wingman update, move that wingman toward the goal with w.pos.lerp(goalWorld, 1 - exp(-2.5 * dt)) and turn it toward look. null goal: back to formation.
   d. marker and bar: reuse the HUD's existing marker element if there is one (look in main.js and style.css); otherwise add one absolutely positioned div each, styled to match the HUD.
   e. Radio: load roman/conversation/stage_<id>_lines.json (fetch); say(trigger) queues each line whose trigger equals it, once per run; use radio.external / radio.textOnly exactly as ember_line.js does.
   f. mover(name, boxes): see 60 §7. Return { move(dx, dy, dz), vel }. move adds dx, dy, dz to b[0], b[3] (x), b[1], b[4] (y), b[2], b[5] (z) of every box in place, and to the part's bb; then carry (60 §7 items 2 and 3).
   g. beam: convert P to stage-local (P - base) and call game.beam. clip: if game.beamClip exists return game.beamClip(local P, D, L) else L.
   h. Step-down (60 §8.2) and perf tools (60 §8.3): keep a 120-frame ring buffer of frame times; if the p95 is over the tier's limit for 3 s, turn on the next step (in the order listed in 60 §8.2), wait 5 s before the next; never turn steps back on during a run.
   i. End: end('clear') shows the end card (ember/endcard.js if its API fits) for 4 s, then returns to the episode select through the same path the pause menu uses.
Step 10. stage_test.js: the `stagetest` destination (BUILD item 9). heightFn(x, z) = 40 * noise(x / 900, z / 900) + 12 * noise(x / 160, z / 160). A box tower 60 x 200 x 60 at (300, 0, -400). A box ship 200 x 40 x 60 moving along +X at 20 m/s between x = -1500 and 1500 (mover, carry test). 3 gun pods, 2 swarm groups of 6. Tiny game with 2 phases (phase 0: reach the tower; phase 1: destroy the pods; then end('clear')).
Step 11. Hooks in main.js and warp.js, each line marked // [STAGE G14]. Pseudo-code with the expected names (use the real names from Step 1):
   warp.js ensure():       info.radius = r.radius; info.game = r.game; info.space = r.space;            // [STAGE G14]
   warp.js DESTS:           { id: 'stagetest', load: () => import('./stage/stage_test.js'), base: [0, 0, -240000], episode: true, wingFollow: true } // [STAGE G14] (copy the shape of the icarus entry)
   main.js destPhysics():   const R = D.radius || DEST_R;   (use R where DEST_R was)                    // [STAGE G14]
                            h = D.ground(lx, lz, player.pos.y - D.base.y)                               // [STAGE G14]
   main.js groundUp():      same third argument                                                         // [STAGE G14]
   main.js destSwitch():    if (info.game) { S.stageHost = new StageHost(hostDeps, info); S.stageHost.start(); } // [STAGE G14]
   main.js leaveDest(), game over, title, sortie end:  if (S.stageHost) { S.stageHost.dispose(); S.stageHost = null; } // [STAGE G14]
   main.js flight frame, right before destPhysics(dt):  if (S.stageHost) S.stageHost.update(dt);       // [STAGE G14]
   main.js tgtAll.list:     .concat(S.stageHost ? S.stageHost.foes : EMPTY)                             // [STAGE G14] (EMPTY = a module-level [] so nothing is allocated)
   main.js tgtAll.kill:     t.stage ? S.stageHost && S.stageHost.kill(t) : (the existing chain)         // [STAGE G14]
   main.js laserDestroy():  L = S.stageHost ? S.stageHost.clip(P, D, L) : L; at the top, and n += S.stageHost ? S.stageHost.beam(P, D, L, R, thin, hitsBox) : 0; next to the ember.beam line // [STAGE G14]
   main.js epGo:            if (st === 'canyon' || st === 'landship' || st === 'ocean') return startStageEp(st);  // [STAGE G14], commented out until Claude enables it
   main.js startStageEp(id): a copy of startIcarusEp with 'icarus' replaced by id                       // [STAGE G14]
   Self-check: test (5) of the hook (with no stage, every changed line is a no-op); start FIRST FEATHER, SPEARPOINT, EMBER LINE and NO ORDERS in the browser and check nothing changed.
Step 12. Tests, kit_view.html, ASSUMPTIONS.md, REPORT.md (see DELIVERABLES).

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
