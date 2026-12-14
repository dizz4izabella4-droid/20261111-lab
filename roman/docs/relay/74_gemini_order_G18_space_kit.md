# Gemini 指示書 G18：宇宙ステージの土台（G14 への追加）

- 出すのは G14 を Claude が受け入れたあと。G15〜G17 と同時に出せる（さわるファイルが違う）。
- 入力の zip（G18_inputs.zip）：Claude の `stage/base`（G14・G21 入り）から、下の INPUT FILES。relay の 60・73・75・78・88。D4〜D6 の絵があれば `art/` に。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G18/`。
- 2026-12-14 入力 zip を作って Drive に置いた（stage/base 30b3f2e から、Drive id 1MZNRIgrgi90YOSJVE1qFLz9ar_FbmBZO）。

## 貼り付け文

```
TASK G18: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), extend the stage kit in roman/js/stage/ (made by order G14, in the zip) so it can run space stages: space mode of StageHost, surfaces that move and turn, a collider for turning shapes, rock fields, space dust, and a reveal outline.

READ FIRST (in the zip)
1. roman/docs/relay/73_space_stage_common.md: THE CONTRACT for this order. Sections 2 to 6 define what you build.
2. roman/docs/relay/60_stage_common.md: the base contract the kit already follows.
3. roman/docs/relay/75_stage_millring_design.md, 78_stage_tether_design.md, 88_stage_comet_design.md: the three stages that will use your additions (built later by other orders). Support everything they ask of the kit.
4. roman/js/stage/*.js: the kit made by G14. Read it fully before changing it.
5. roman/js/main.js: alignUp, groundUp, destPhysics, the AF jump and wall-kick code. roman/js/space.js: the backdrop (read only).
6. art/ (if present): concept art for the three space stages.

BUILD
1. stage_host.js: space mode per 73 §2 (space: true, no stage scene, group in the main scene, ctx.space.tint, ctx.space.dim, ctx.space.altitude), and ctx.surface per 73 §3.
2. Hooks in roman/js/main.js, each line marked // [STAGE G18]: in the AF ground code, when the host reports a surface this frame, use its normal instead of the ground normal for alignUp, groundUp, jump and wall-kick, clamp the player to the surface point and add the surface velocity. Change nothing when no surface is reported.
3. New roman/js/stage/stage_space.js: backdrop tint, dim and altitude per 73 §2 without editing space.js (if altitude cannot be done without editing space.js, put the exact change in REPORT.md as a patch for Claude).
4. New roman/js/stage/stage_collide.js per 73 §4.
5. New roman/js/stage/stage_rocks.js, stage_dust.js, stage_outline.js per 73 §5.
6. stage_test.js: add a space test stage `spacetest` (base [0, 0, -360000], radius 6000): a turning ring segment you can stand on in Assault Form, a tumbling block you can stand on, a rock field with breakable rocks, dust, an outline ping every 8 s. ?stress=0..4 as for stagetest.

STEPS (do them in this order; finish and self-check each step before the next)
Step 1. Read every file in READ FIRST. Write down in ASSUMPTIONS.md the exact names you found for: the AF up-alignment function in main.js (expected `alignUp(n, k)`), the ground test (expected `groundUp(out)`), the jump code (expected `inp.jump && player.form === 'ms'`), the wall-kick code, and the StageHost ctx object in stage_host.js. If a name differs, use the real one.
Step 2. Create roman/js/stage/stage_collide.js with exactly this public API (all vectors are THREE.Vector3, all positions stage-local metres):
   export class Collider {
     constructor(THREE)
     addBox(center, half, frame)            // center, half: Vector3 in the frame's local space; frame: Object3D or null (null = fixed)
     addCapsule(a, b, r, frame)              // segment a-b in the frame's local space, radius r
     addCylinderShell(frame, rIn, rOut, halfLen) // axis = frame's local +Z, centred at frame origin
     update(dt)                              // remember each frame's matrixWorld from last frame, to compute surface velocity
     push(p, r, out)                         // -> boolean; out = push-out vector (length = overlap depth)
     nearest(p, maxD, out)                   // -> boolean; out = { point: Vector3, normal: Vector3, vel: Vector3, dist: number }
     ray(P, D, L, out)                       // -> number distance to first hit, or L if none; out.normal set
   }
   Math to use:
   a. Transform p into the shape's frame with the frame's inverse matrixWorld (keep one preallocated Matrix4 per frame, recompute only when the frame's matrixWorld changed).
   b. Box: clamp the local point to [-half, half] per axis; the closest point q; d = |p - q|; overlap = r - d.
   c. Capsule: t = clamp(dot(p - a, b - a) / |b - a|^2, 0, 1); q = a + t (b - a); overlap = r + rCap - |p - q|.
   d. Cylinder shell (the inside of a ring): in local space let rho = sqrt(x^2 + y^2). Inside face: if rho > rIn - r and |z| < halfLen, the surface point is at rho = rIn, normal points to the axis: n = -(x, y, 0) / rho.
   e. Surface velocity at world point q: vel = (q - prevMatrixWorld * inverse(currMatrixWorld) * q) / dt. Keep prev matrices in update(dt).
   f. No `new` inside push, nearest or ray. Preallocate scratch vectors at module level.
   Self-check: write test (1) and (2) now (see DELIVERABLES).
Step 3. In stage_host.js add ctx.push if G14 did not (60 §6) and add ctx.surface exactly as 73 §3. Store the reported surface in host.surface = { on: false, point, normal, vel } (preallocated). Reset host.surface.on = false at the start of every host update; the game sets it again each frame it stands.
Step 4. In main.js add the hook lines, each marked // [STAGE G18]. Pseudo-code:
   // right after destPhysics(dt) is called:
   const sf = S.dest && S.dest.host && S.dest.host.surface;          // [STAGE G18]
   if (sf && sf.on && player.form === 'ms' && !player.xf) {           // [STAGE G18]
     player.pos.copy(sf.point).addScaledVector(sf.normal, PLAYER_R + 1.5).add(S.dest.base); // [STAGE G18]
     player.pos.addScaledVector(sf.vel, dt);                          // [STAGE G18] carry
     S.surfN = sf.normal;                                             // [STAGE G18] used by groundUp
   } else S.surfN = null;                                             // [STAGE G18]
   // inside groundUp(out): at the top
   if (S.surfN) { out.copy(S.surfN); return true; }                   // [STAGE G18]
   Also make the AF jump use the surface normal when S.surfN is set (the jump code already reads the ground normal through groundUp; check it does). Use the real variable names from Step 1. When S.surfN is null nothing changes.
   Self-check: test (5).
Step 5. Create stage_space.js: export function createSpaceLook(THREE, spaceBackdrop, renderer) returning { tint(color, k), dim(k), altitude(km), update(dt), reset() }. Tint and dim: ease toward the target with k' = k + (target - k) * (1 - exp(-3 dt)). Apply them by a full-screen multiply quad drawn right after the backdrop render (find where main.js renders space.scene; add one marked hook line there if needed). Altitude: see 73 §2 item 4.
Step 6. Space mode in StageHost: if the build result has space: true, do not create the stage renderer, add the stage group to the main scene, and create the space look from Step 5. On leave, call reset(). Also add ctx.fogRange(near, far, color) (73 §2 item 2): keep target values and ease the scene fog toward them each frame with k = 1 - exp(-dt / 0.5); restore the previous scene.fog on leave.
Step 7. Create stage_rocks.js: export class RockField { constructor(THREE, opts) ; add(pos, radius, kind) ; update(dt, camPos) ; ray(P, D, L, out) ; breakAt(index, power) ; get count() }.
   a. Shapes: 6 icospheres (detail 3, 2, 1 for LOD 0, 1, 2), each vertex moved along its normal by 0.25 * fbm3(v * 1.7 + seed) with fbm3 = 3 octaves of simplex noise. Recompute normals.
   b. One InstancedMesh per shape and LOD (18 at most). LOD by distance: < 400 m LOD0, < 1500 m LOD1, else LOD2; PC distances x1, phone x0.6.
   c. Tumble: per instance axis and speed in an instanced attribute; rotate in the vertex shader (onBeforeCompile) so no matrix update per frame.
   d. breakAt: hide the big instance, take 3 to 6 instances from a fixed pool (pool size PC 300, phone 100) at radius 0.35 to 0.5 of the parent, give them outward velocity 8 to 20 m/s, emit dust with stage_fx Burst.
Step 8. Create stage_dust.js: export class SpaceDust { constructor(THREE, opts) ; update(dt, camera, sunDir) } (streaks around the camera that wrap in a 400 m box, brighter when the camera faces the sun: brightness = 0.3 + 0.7 * max(0, dot(viewDir, sunDir))^4), and export class DustSheets { constructor(THREE, opts) ; update(dt, camera) } (3 to 5 large quads facing the camera, noise texture made in code, fade = smoothstep(0.2, 0.6, |dot(quadNormal, viewDir)|)).
Step 9. Create stage_outline.js: export class Outline { constructor(THREE) ; show(objects, color, seconds) ; update(dt) }. Draw each object again with side: BackSide, a flat colour, and the vertex pushed out along its normal by 0.6 m (onBeforeCompile). Hide after the time.
Step 10. Add spacetest to stage_test.js (BUILD 6) and its DESTS line.
Step 11. Write all tests, the view page, ASSUMPTIONS.md and REPORT.md.

EDIT ONLY
roman/js/stage/stage_host.js, roman/js/stage/stage_test.js, new files in roman/js/stage/ named above, roman/js/main.js lines marked // [STAGE G18], roman/js/warp.js one DESTS line for spacetest marked // [STAGE G18], new files in roman/tests/stage/space/.

PROHIBITIONS
1. Do not edit space.js, descent.js, fx.js, audio.js, hostiles.js, enemies.js, wingmen.js, weapons.js, roman/js/dest/*, roman/js/ember/*, roman/js/rescue/*, icarus/index.html.
2. Do not change how any existing episode plays when no stage surface is reported (the hooks must be no-ops then).
3. Do not write radio lines. Do not change saved-data keys.
4. Do not use names, designs, music or images from other works. No network loads except `three` and this game's files.
5. Do not install anything and do not run anything that needs network access. Write the tests, do not run them; mark each NOT RUN in REPORT.md.
6. No eval, no new Function, no new globals, no per-frame allocation.

DELIVERABLES
1. Every new or changed file in full at its path.
2. Tests in roman/tests/stage/space/ (Node, real `three`, fakes; PASS/FAIL lines; last line ALL_PASSED=true|false):
   (1) Collider.push keeps a sphere out of a box, a capsule and a cylinder shell turning at 0.07 rad/s over 2000 random frames;
   (2) Collider.nearest returns the surface velocity of a turning ring within 1% of omega cross r;
   (3) a fake AF player on ctx.surface of a turning ring stays on the face for 60 s with no drift above 0.5 m;
   (4) jump from a surface leaves along the normal; transform to cruise releases the surface;
   (5) with no surface reported, the main.js hook leaves position, velocity and orientation unchanged (fake frame);
   (6) a rock hit by a thick-laser beam splits into 3 to 6 pool rocks; pool never grows;
   (7) the outline ping shows for its time and hides after;
   (8) space mode: build with space: true adds nothing to a stage scene and the host renders no StagePass;
   (9) 600 frames of host.update on spacetest allocate nothing per frame.
3. roman/tests/stage/space/space_view.html: spacetest alone, free camera, PC/phone, stress 0 to 4, shows draw calls, triangles, texture MB.
4. ASSUMPTIONS.md and REPORT.md (every change file by file; PC vs phone; patches for Claude if any).
Return one zip named G18_output.zip, or print every file in full in its own code block headed by its path. Never partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G18_inputs.zip; read them all first)
- roman/docs/relay/73_space_stage_common.md, 60_stage_common.md, 75_stage_millring_design.md, 78_stage_tether_design.md, 88_stage_comet_design.md
- roman/js/stage/*.js (the kit), roman/js/main.js, warp.js, space.js, quality.js, util.js, weapons.js, wingmen.js, hostiles.js, enemies.js
- art/ (if present)

ACCEPTANCE (Claude checks)
1. node --check passes; the space tests and the G14 kit tests print ALL_PASSED=true.
2. ?dest=spacetest runs on PC and phone; standing on the ring and the tumbling block works; FIRST FEATHER, SPEARPOINT, EMBER LINE and NO ORDERS start and play as before.
3. Counts at stress 2 within the PC budget and at stress 0 within the phone budget (73 §6).

END OF ORDER
```
