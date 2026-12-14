# Gemini 指示書 G17：明るい洋上の空中戦と空中母艦（AZURE BREAK・仮）

- 出すのは G14 を Claude が受け入れたあと（G15・G16 と同時に出せる）。D3 の絵が届いていること。
- 入力の zip（G17_inputs.zip）：Claude の `stage/base`（G14・G21 入り）から、下の INPUT FILES。relay の 60・63・70 と D3 の絵。zip の先頭に はじめに.md（63 §4 の一文）。
- 結果：Drive `My Drive/orbital-relay/gemini_G17/`。
- 本人「モデルが低いAIでも作れるように丁寧に」→ 2026-12-14 に手順（STEPS：順番・式・決まった名前・確かめ方）を足した。
- 2026-12-14 入力 zip を作って Drive に置いた（stage/base 30b3f2e と D3 の絵6枚、Drive id 1wezbiqO5pi9wFNTGlHN7lmTqdelCt56R）。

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

STEPS (do them in this order; finish and self-check each step before the next. The BUILD list says WHAT; these steps say HOW and in which order)
Step 1. Read every input file. In ASSUMPTIONS.md write the real names you found for: the kit exports you use (createStageRenderer, createSky with setAltitudeKm, makeFogUniforms, applyStageFog, InstancedSprites, Plume, Burst, Streaks, Outline if present), the StageGame interface (update, beam, beamClip, foes, rinFoes) and ctx members (say, talking, explode, shake, sfx, hitPlayer, holdWing, wingShot, rinSnipe, marker, bar, push, end, dev), the player fields you need (position, velocity, forward, the quick-dodge flag or event, missile lock list), and how enemies.js draws red bolts. If a name differs from this order, use the real one and write the mapping.
Step 2. Constants. Since 2026-12-14 they live in roman/js/stage/ocean/ocean_math.js (Claude テッサ task S3, in the input zip). Import them from there; do not redefine them. The list below is for reading only; where it differs from ocean_math.js, ocean_math.js wins (BARRIER_K is replaced by BARRIER = { a: 260, b: 150, c: 720 }):
   FLOOR = 400, SOFT = 600, PUSH_MAX = 40, CIRCLE_C = (0, 2200, 0), CIRCLE_R = 6000, CARRIER_V = 60, BANK = 3 deg, HULL = { hx: 190, hy: 80, hz: 600 }, BARRIER_K = 1.15, LOUVRE_PERIOD = 12, LOUVRE_OPEN = 4, FAN_STAGGER = 2, SUN_BREAK = 12 deg, MISSILE_V = 450, MISSILE_TURN = 1.2, MISSILE_LIFE = 12, CLIMB_KM = 15, SUN_DIR = normalize of elevation 58 deg, azimuth chosen so the sun is to the right of the start heading (write the vector).
Step 3. Carrier pose. Use carrierPose(t, sink, out), toLocal, toWorld, dirToLocal and dirToWorld from ocean_math.js (sink = { lost, sinceLast, since4 } from the fan state; out = { pos, quat, vel } of THREE objects). Do not write another pose function. What it does, for reading: carrierPose(t, out) sets out.pos, out.quat, out.vel for time t (seconds since stage start; t is frozen while phase 0 is shown in screenshots only):
   ang = ang0 + CARRIER_V / CIRCLE_R * t (ang0 chosen so the carrier starts 7 km from the spawn point, ahead of it);
   pos = CIRCLE_C + (CIRCLE_R * cos(ang), 0, CIRCLE_R * sin(ang));
   forward (carrier -Z) = (-sin(ang), 0, cos(ang)) (tangent of the circle);
   quat = yaw so that local -Z points along forward, then roll BANK toward the circle centre;
   vel = forward * CARRIER_V.
   Phase 3 sinking adds an offset: drop (40 m per fan lost, eased over 3 s) and list (2 deg per fan lost, roll); after 4 fans: tilt 8 deg pitch and descend 8 m/s.
   toLocal(worldP, outLocal) = inverse(quat) * (worldP - pos); toWorld(localP, outWorld) = quat * localP + pos. Keep one preallocated Matrix4 and its inverse, updated once per frame.
Step 4. The carrier model (ocean_carrier.js): export function buildCarrier(THREE, mats, q) -> { group, parts, setFanOpen(i, k), setEmitter(i, alive), barrier, update(dt, t) }.
   a. Build from boxes and plates, all inside the HULL extents: a lifting body made of 9 stacked plate layers that taper toward bow and stern (top view an elongated hexagon), oxide red bands, brass trim, 40 red lamps (instanced, emissive), 2 hangar mouths at the bow (x ±90, 60 x 40 m, dark inside, warm lights), the tower at z +350 from y 80 to 240, 12 flak guns, 4 emitter domes at EMITTERS (±110, 80, ±420; 14 m high), the hull outline as in design 70 §2 (hexagon top view, deck sloping to y 50 at the tips) so that the whole hull stays inside the barrier except the tower, 6 fan wells in the belly at (±120, -80, -350 / 0 / +350) each with 8 louvre slats that rotate 0..80 deg (setFanOpen(i, k) with k 0..1), the vent (40 x 60 m) at (0, 80, -100) with two doors.
   b. Merge per material per section (bow, mid, stern, tower) to meet the budget split; slats, lamps, guns and domes instanced.
   c. Barrier: an ellipsoid mesh (64 x 32 segments PC, 32 x 16 phone), radii BARRIER (260, 150, 720), ShaderMaterial: hexagon cells in UV space (scale 40 around, 20 along), alpha = 0.08 + 0.6 * pow(1 - |dot(n, viewDir)|, 3) (fresnel), additive blending, depthWrite false; 8 ripple slots (uniform arrays: centre in local space, start time) that add a ring alpha 0.6 * exp(-((d - 120 * age) / 15)^2) * (1 - age / 1.5); quarter flicker: alpha *= quarterAlive(sign(x), sign(z)) per quadrant (uniform vec4); collapse: a sweep front from z = +600 to -600 over 2 s that adds sparks and sets alpha 0 behind it.
Step 5. Barrier math (ocean_game.js).
   Use insideBarrier and rayBarrier from ocean_math.js (rayBarrier(o, d, L) in carrier space returns the clipped length). For reading: insideBarrier(localP) = (x / A)^2 + (y / B)^2 + (z / C)^2 < 1 with A, B, C = BARRIER.a, b, c.
   Ray against the ellipsoid in local space: scale the ray by (1/A, 1/B, 1/C): o' = localP / (A, B, C), d' = localD / (A, B, C) (localD = inverse(quat) * D, not normalised after scaling). Solve a t^2 + b t + c = 0 with a = d'.d', b = 2 o'.d', c = o'.o' - 1. If the discriminant < 0: no crossing. t1 = (-b - sqrt(disc)) / (2a), t2 = (-b + sqrt(disc)) / (2a). The first crossing in front is the smallest t in (0, L] among t1, t2.
   beamClip(P, D, L): if the barrier is down return L. Convert P and D to local. Return t of the first crossing if there is one, else L. Whether P is inside or outside, the first crossing stops the beam (a beam from inside going out stops on the shell too). When the clip is shorter than L, add a ripple at the crossing point.
   foes: all fighters, flak, emitters, fans (only while open; see Step 7), the vent (only while open).
   rinFoes: fighters with insideBarrier false (or barrier down). Never flak, emitters, fans or the vent.
   Missiles from the player are not clipped (the host does not call beamClip for missiles); emitters are lockable from outside.
   Self-check: tests listed in DELIVERABLES for the barrier; also a beam from outside toward an emitter returns a length that ends on the shell, and one from inside returns the full length when the emitter is closer than the shell.
Step 6. Floor and carrier collision (ocean_game.js, every frame, before anything else):
   y = player local y (stage space). If y < SOFT: a = PUSH_MAX * clamp((SOFT - y) / (SOFT - FLOOR), 0, 1); ctx.push(0, a, 0); say 'low_alt' the first time. ground() of the destination returns FLOOR (hard floor).
   Carrier: local = toLocal(player position). Use carrierPushOut(local, PLAYER_R, n) from ocean_math.js (10 boxes in HULL_BOXES: middle, bow in 4 steps, stern in 4 steps, tower; build the visible hull to the taper in 70 section 2 so model and collision match; it returns the depth and the normal n in carrier space; there are no separate hangar boxes, they sit inside the bow box). Call it up to 3 times per frame, moving the local point by n * depth each time. If it returned a depth > 0: ctx.push(n_world * 600) for that frame (strong push out), set the player's velocity component into the surface to the carrier's velocity component (so it slides along), call ctx.hitPlayer(4, point, 'carrier') at most once per 0.5 s (shake only; the host never lets it fail).
Step 7. Louvres. Use louvreK, fanOpen and louvreBar from ocean_math.js (fan positions FANS). For reading: for fan i (0..5): phaseT = (t + i * FAN_STAGGER) mod LOUVRE_PERIOD; open = phaseT < LOUVRE_OPEN; k (slat angle 0..1) = open ? smoothstep(0, 0.5, phaseT) * (1 - smoothstep(LOUVRE_OPEN - 0.5, LOUVRE_OPEN, phaseT)) : 0. A fan can take damage only while k > 0.5. The bar shows 1 - (time to the next opening of any living fan) / LOUVRE_PERIOD.
Step 8. Enemy fighters and missiles (ocean_fighters.js). Pools created at start: 16 fighters, 12 missiles, 200 bolts. Each fighter { pos, vel, fwd, hp 6, state, timer, alive, stage: true, r: 7 }.
   Steering: desired direction from the state (patrol: point on a 2 km circle around the carrier; pursue: lead = target.pos + target.vel * (dist / 520); attack: same lead; break: away from the attacker plus up 0.3, 2 to 4 s; extend: away 1.5 km then back to pursue; headon: toward the target's front, once per 20 s at random). Turn toward desired by at most 0.9 rad/s (slerp the forward with that cap). Speed: 260 + 160 * (1 - |turn| / 0.9). Separation: for each other fighter within 60 m add a push away 30 m/s² (only check the fighters of the same wave).
   Attack: inside 700 m and aim error < 6 deg: bursts of 6 bolts over 0.6 s, then 1.2 s pause.
   Contrails: when the turn would be over 4 g (speed * turnRate / 9.8 > 4), emit 2 wingtip Streak particles per frame (PC), 1 (phone).
   Missiles (from wave 2): launched by a fighter in attack range every 8 s at most per fighter, at most 3 alive. Each frame: if lost, fly straight; else toTgt = normalize(player - m.pos); if missileLosesSun(toTgt) (ocean_math.js): lost (say 'sun_break' the first time); if the player's quick dodge happened this frame and dist < 300: lost; if age > MISSILE_LIFE: lost; steer toward toTgt with at most MISSILE_TURN rad/s; speed MISSILE_V. Within 12 m of the player: ctx.hitPlayer(8, pos, 'missile'), burst. A lost missile bursts after 2 s. Warning tone and edge arrow: call the host's existing missile warning (Step 1 name) if any, else ctx.sfx('warn') every 0.8 s and ctx.marker(missile, 'MSL').
Step 9. Sea, sky, clouds.
   Sea (ocean_sea.js): a projected grid (screen-space grid 256 x 128 PC, 128 x 64 phone, projected each frame onto the plane y = 0 from the camera; vertices beyond 30 km clamp to the horizon). Normal = sum of 4 Gerstner directions (wavelengths 60, 31, 17, 9 m; amplitudes for normals only) + a detail normal texture scrolling. Colour: mix(#0E3F6E, #2E8FB4, sunGlint); reflection colour from the analytic sky function (same as stage_sky) at reflect(view, n); fresnel = 0.02 + 0.98 * pow(1 - max(dot(n, -view), 0), 5); glitter = pow(max(dot(reflect(view, n), SUN_DIR), 0), 400) * 30. Whitecaps: noise > 0.92 -> white * 0.3. Far edge bend for phase 5: y -= dist^2 / (2 * 6371000) (Earth curvature) so the horizon drops as altitude grows.
   Sky: kit createSky with zenith #2D6FD2, horizon #CFE6F7, sun #FFF4E0; each frame setAltitudeKm(camera y / 1000).
   Clouds (ocean_clouds.js): place 40 clusters (PC) / 20 (phone) with a seeded generator: centre x, z within 12 km of CIRCLE_C, base 1100, top 1500 + 800 * hash; each cluster has puffs (PC 1500 total, phone 400) as instanced quads facing the camera, sizes 60..220 m (phone 120..300), a code-made atlas of 8 puff shapes with a normal map for sun shading: light = 0.55 + 0.45 * max(dot(n, SUN_DIR), 0); base darkening 0.85 near the base. Sort clusters back to front each frame by distance (an Int16 index array, insertion sort, no new arrays); puffs inside a cluster are pre-sorted by height. Phone: skip clusters beyond 6 km. Cloud shadows (PC): the sea shader multiplies by 1 - 0.35 * cloudMask(pos.xz - SUN_DIR.xz / SUN_DIR.y * 1300), where cloudMask samples a 256 x 256 texture made at start from the cluster footprints.
   White-out: if the camera is inside any cluster's ellipsoid (radius 0.6 x size), set the stage fog density x40 (ease 0.3 s) and ctx.sfx('cloud') once per entry.
Step 10. ocean_game.js: class OceanGame. update(dt, player) in this fixed order every frame:
   1. t += dt; carrier pose (Step 3), toLocal matrix.
   2. Floor push and carrier collision (Step 6).
   3. Phase transitions by the design table §3: 0 -> 1 when the player is within 6 km of the carrier; 1 -> 2 when wave 3 is down; 2 -> 3 when 4 emitters are down; 3 -> 4 when 4 fans are down; 4 -> 5 when the vent is hit; phase 5 ends at camera y >= 15000 with say 'finish' and, after the radio is quiet, ctx.end('clear'). Say each key of §7 at its moment, once (or once per item where the table says so).
   4. Waves (phase 1): wave sizes 4, 6, 6; the next wave launches from the hangar mouths when the living count of the current wave <= 1 or 50 s passed; say 'dogfight' at the first launch, 'missile_first' at the first missile, 'wave_clear' when each wave's last fighter dies.
   5. Phase 2 script: at phase start, ctx.wingShot(1, from Rin's position, to the carrier centre, ending at the barrier crossing found with Step 5) and a ripple there; say 'rin_barrier'; 1 s later markers on the 4 emitters and say 'mio_barrier'. Haru: ctx.holdWing(0, toWorld((0, 120, z)) with z sweeping -500..500 at 80 m/s, look along the carrier, 'carrier' mover) from the moment the player first enters the barrier (say 'haru_inside'). Flak: each living gun fires a proximity puff toward the player every 1.5 s if within 1200 m (shake only: ctx.shake(0.15) when within 40 m; no damage).
   6. Phase 3: relaunch 4 fighters; louvres (Step 7); say 'louvre_rhythm' at phase start and 'louvre_open' the first time an open fan is within 600 m and in front of the player; each fan down: fire Plume on it, list and drop (Step 3), say 'fan_down' on the first and the fourth; after 4: tilt and descend, vent doors open over 2 s, say 'vent_open'; Haru holds under the belly (y -200 local) near the nearest open fan.
   7. Phase 4: marker on the vent. In beam(): a thick laser whose ray hits the vent opening box first (vent box tested before the hull box) -> vent hit, say 'vent_hit'; a thick laser that hits the hull elsewhere -> a scorch decal (one of 8 reused decal quads) and a 6 s heat glow, say 'armor_hold' the first time; thin lasers and missiles on the vent -> sparks only.
   8. Phase 5: the fall: chain explosions from the vent outward every 0.3 s for 6 s; at 6 s split into 3 pieces (bow, mid, stern groups) that fall with gravity 9.8 plus tumbling (each its own small angular velocity) trailing smoke; their collision is removed at the split; a white splash (Burst + an expanding ring card at y = 0) when each piece reaches y = 0, seen from above. After 20 s: marker straight up, say 'climb'; while the player's forward has y > 0.5: ctx.push(0, 20, 0). Sky altitude term from the camera height; stars above 10 km.
   9. Wingmen otherwise: holdWing(i, null) (formation).
   beam(P, D, L, R, thin, hit): the host has already clipped L with beamClip. Convert to carrier space. Test, in this order, the vent (if open), the fans (if open), the emitters, the flak guns, then the hull; the first hit wins. Damage: thin = 12 * dt per frame (dps); thick = destroys any part that the design lets break (emitters, flak, open fans); hull only scorches. Return the number of kills.
   Self-check: the phase test with a scripted fake player.
Step 11. ocean_dest.js: build(THREE, opts) returns { radius: 20000, gravity: 0, ground: () => FLOOR, game: (ctx) => new OceanGame(ctx, parts), stage: the kit stage renderer (fog colour #CFE6F7, far 40000), perfPoints: the 7 points of §8, spawn: (-9000, 2600, 4000) facing the carrier, speed 300 } plus every other field of 60 §4.
Step 12. Tests, ocean_view.html, ASSUMPTIONS.md, REPORT.md.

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
- roman/js/stage/ocean/ocean_math.js and roman/tests/stage/ocean/ocean_math.test.mjs (Claude テッサ S3; already tested; import from it, do not edit it)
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
