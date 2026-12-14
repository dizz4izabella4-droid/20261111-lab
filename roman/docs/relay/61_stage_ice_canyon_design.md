# 地上ステージ1：氷の峡谷（WHITE VEIN・仮）設計書

- 本人の選択（2026-12-14）：案1「氷の峡谷」。準備だけ、作るのは「作って」のあと。
- ひとことで：明るい昼、青い氷の峡谷の底を低く速く抜け、狭い所で砲台とドローンを片づけ、氷の堰をAFで開け、奥のハクロ氷精製港を取り戻す。約5分。失敗なし。
- 見せ場の僚機：ハル（先を飛んで道筋を見せる）。リン（崖の上から群れを撃つ）。ミオ（崩せる氷を見つけて印を付ける）。
- 流用：ハクロ氷精製港（dest/hakuro.js、形はそのまま）、AFの着地・ジャンプ・壁蹴り、極太レーザーの崩れ（collapse.js の考え方）、群れ・番機の見た目（hostiles.js）。
- 共通の契約：`60_stage_common.md`。絵と素材：`63_stage_graphics_plan.md`。
- D1 のコンセプトアート（A1〜A5）が届いた（2026-12-14、Drive `stage_art/D1_concept/`）。絵に合わせて §2 の盆地（凍った湖）、§5（凍った湖・奥の氷瀑）、§12（絵の対応）を直した。

The rest is the build spec for Gemini order G15 and Claude. English on purpose.

## 1. Coordinates and scale

- Stage id `canyon`, base [0, 0, 240000] (60 §2). Local frame: −Z is forward along the route, +Y up. 1 unit = 1 m.
- Player craft: radius 6.5 m (`PLAYER_R`), cruise up to 300 m/s, boost 800 m/s, brake 25 m/s. Assault Form about 16 m tall.
- The route is a centreline spline C(s), s = distance along it from the canyon mouth (s = 0 at local z = 0) to the basin (s ≈ 12 500).
- Centreline: x(z) = 380·sin(z/1700) + 160·sin(z/530 + 1.3) for z in [−12 500, 0]; the floor follows it. Bends are gentle enough to fly at 250 m/s.
- Plateau (outside the canyon): y_rim = 260, with low snow dunes ±6 m. The plateau extends 3 km to each side and 1.5 km before the mouth (z up to +1500), then the terrain rises into far ice mountains (horizon only, no collision).
- Floor height: y_floor(s) = 40 + 6·noise(s/90) (snow drifts), so the trench of Hakuro (floor 0, surface 40) meets it in the basin.
- (2026-12-14, S2) The rim and the plateau beside the canyon sit at 40 + wall height (rimAt), so they lower with the basin walls; the section widths blend over 200 m at s = 3000 and 6000 instead of jumping; the basin floor (s > 9600) is a flat 40. The exact formulas are in the S2 text of 93_tessa_orders.md.

## 2. Sections (route, width, depth, what is there)

| section | s (m) | floor width w(s) | wall height | content |
|---|---|---|---|---|
| S0 Plateau | −1500 to 0 | (no canyon; crevasse opens at s = 0, 60 m wide, widening to 300 m by s = 300) | — | start in the air over white plateau, snow streaks, the canyon mouth ahead |
| S1 Glass Gate | 0 to 3000 | 330 + 70·sin(s/400) | 220 | 4 ice arches across the canyon at heights 120 to 200 m (s = 700, 1400, 2100, 2700), icicle curtains, overhangs, spindrift falling from the rim. No enemies. |
| S2 Sentry Shelves | 3000 to 6000 | narrows linearly 280 → 120 (s 3000–4200), stays 120 to s = 5200, widens to 220 by 6000 | 220 | 6 gun pods on ice shelves (3 per wall), 3 ice caves that release swarm drones, 2 unstable arches (Mio marks them) above the cave mouths |
| S3 Serac Falls and Ice Lock | 6000 to 9000 | 220–260 | 240 | 6 serac drops (scripted ice blocks falling from the rim ahead of the player), then the Ice Lock at s = 8600: a frozen dam across the canyon with a machine sluice gate |
| S4 Basin and Port | 9000 to 12500 | opens to a 1600 m wide basin by s = 9600 | 240 at the basin edge, lowering to 60 | Hakuro ice refining port, 4 gun pods and 2 swarm groups occupying it, finish through the port's trench. The basin floor around the port is a frozen lake (A4): flat glossy blue ice at y = 40 with frozen-in floes and snow drifts, never open water. Behind the basin (s 12 800 to 14 000) a glacier icefall wall rises to 700 m as the backdrop (A4). |

Wall shape (cross-section at s): a vertical profile from floor to rim with three strata bands (sediment at heights 60, 130, 185 ±10), one overhang shelf 5–25 m deep at a random height per 200 m, cracks every 40–80 m, and noise ±8 m. Walls lean outward by 3° above 150 m so the sky strip is visible. Overhangs never reach closer than w(s)/2 − 25 to the centreline, so the centreline is always clear from y_floor + 15 to the rim.

## 3. Flow and timing (no timer can fail; numbers are what a normal pace takes)

| phase | start condition | what happens | typical time |
|---|---|---|---|
| 0 arrive | episode start | player placed at local (0, 520, 1400), heading −Z, speed 250, wingmen in formation. say `start`. Haru breaks formation after 4 s and dives into the canyon (say `haru_dive`). | 0–20 s |
| 1 glass gate | player s > 0 | Haru leads 150 m ahead on the racing line (holdWing 0 to C(s+150) at y_floor + 50), leaving a soft light trail (the host's trail, Haru's colour). Arches: flying under is the line, through-gaps exist. Thick laser breaks an arch (falls, dust, ice shards). say `canyon_enter`, `arch_first` at the first arch. | 20–35 s |
| 2 shelves | player s > 3000 | Gun pods wake one by one as the player comes within 1400 m (red lamps light, say `pods_awake`). Caves release swarm groups of 6 (3 waves, each when the player passes s = 3600, 4400, 5100; a wave only spawns if the previous one is down or 25 s passed). Rin moves to the rim: holdWing 1 to C(s − 500) offset to the inner side of the bend, y_rim + 80, and snipes swarm drones (rinFoes = swarm drones only; gun pods are armour, never Rin's). Mio marks the 2 unstable arches when a wave gathers under one (say `mio_mark_arch`): breaking that arch with any beam drops it; every foe within 60 m below it dies. Phase ends when all 6 pods are down and the waves are spent, or when the player passes s = 6000 (remaining foes stay behind and stop chasing beyond 1500 m). | 60–90 s |
| 3 seracs | player s > 6000 | 6 serac drops: a block 30–60 m falls from the rim 600–900 m ahead of the player, lands in 2.5 s, stays as an obstacle (boxes added), dust burst. say `serac_first` on the first. Blocks never land within 40 m of the player's predicted path at the moment they fall (they are scenery to weave around, not traps). | 25–35 s |
| 3b ice lock | player s > 8000 | The dam closes the canyon at s = 8600 (260 m high, full width). say `lock_seen`. Marker on the maintenance pad: a 30 × 30 m metal pad on a ledge 18 m above the floor at the base of the dam, inside an alcove 60 m wide, 40 m deep, 50 m tall. Standing on the pad in Assault Form (grounded, not boosting) for 3 s opens the sluice gate (bar shows the 3 s; say `pad_hold`, then `gate_open`). Haru and Rin hold above the alcove (holdWing) and shoot swarm drones that come down from the rim (2 small groups of 4, only while the player is on the pad). Alternative: a thick laser on the dam breaks a hole 90 m wide (counts as open, say `dam_broken`). The opened passage is a tunnel 90 m wide, 70 m tall, 400 m long, lit by amber lamps. | 30–60 s |
| 4 port | player s > 9000 | The basin opens; the port's lights are red (occupied). 4 gun pods on the port's terraces, 2 swarm groups of 8 circling the tanks. Mio counts what is left (bar: pods destroyed / 4). When the last pod falls, the port lights fade to amber and green (say `port_clear`), a marker sits at the trench entrance. | 60–90 s |
| 5 finish | port clear and the player crosses Hakuro's trench exit plane | say `finish`; after the radio is quiet, `ctx.end('clear')`. | 10 s |

Dev: `?stagephase=0..5` starts at the start of that phase (wingmen placed accordingly, earlier foes already gone).

## 4. Hakuro port placement (reuse, unchanged geometry)

- Build `dest/hakuro.js` with the same opts; take its `group`, `boxes`, `ground`. Do not edit hakuro.js.
- Rotate it +90° about Y and place its origin at local (0, 0, −11 200): canyon (x, y, z) = (h.z, h.y, −h.x − 11 200). Boxes stay axis-aligned under a 90° turn (swap x and z ranges, negate as needed).
- Its spawn and exit ring are not used; the finish plane is its exit plane mapped the same way (Hakuro exit c [700, ey, −20], axis x → canyon plane z = −11 900, crossing toward −Z).
- Basin floor around the port uses Hakuro's own height (`HK.H`) inside its footprint and blends to 40 m over 150 m outside it.
- Hakuro's lights: tint its amber and green emissive materials red during phase 4 (keep the original colours to restore). Do not change its meshes.

## 5. Things in the canyon (all built in code, world style)

| thing | count | size | collision | breakable | look |
|---|---|---|---|---|---|
| ice arch | 4 (S1) + 2 unstable (S2) | span = w(s), thickness 18–30 m, height 120–200 m | 6–10 boxes along the arch | thick laser: any arch; any beam: the 2 unstable ones (Mio marks) | clear blue ice, frosted top, icicles under it |
| icicle curtain | 12 | 20–60 m long clusters | none | no | instanced cones, sparkle |
| ice shelf | 6 (S2) + 4 (S4 terraces are Hakuro's) | 40 × 25 m ledges | boxes | no | snow-topped ledges |
| gun pod | 6 (S2) + 4 (S4) | box body 10 m, barrel 8 m | 1 box | yes, hp 24 | iron grey, red lamp, red bolts (warden numbers: fire every 1.6 s, bolt 520 m/s) |
| ice cave | 3 | mouth 50 m wide | walls only | no | dark blue inside, faint red glow when a wave is inside |
| swarm group | 3 waves × 6 (S2), 2 × 4 (lock), 2 × 8 (S4) | drone r 5 | — | hp 1 | as hostiles.js swarm (red eyes, red glow), speed 380 |
| serac block | 6 | 30–60 m chunks | 1–3 boxes after landing | thick laser | fractured blue-white ice, dust and shards when landing |
| dam and sluice gate | 1 | 260 m high, full width; gate 90 × 70 m | boxes | gate: opens by pad; dam: thick laser hole | layered ice with a machine gate of iron plates, amber lamps, frost on bolts |
| maintenance pad | 1 | 30 × 30 m | `groundAt` returns pad top | no | yellow-black edge stripes (decal), lit by two lamps |
| frozen lake | basin (s > 9600, outside Hakuro's footprint) | flat sheet, about 1400 × 2400 m | the floor (y 40, `floorAt`) | no | polished blue-white ice (A4), sky reflection by fresnel from the analytic sky (no reflection render target), dark crack lines, frozen-in floes 5–40 m (instanced, 1–3 m tall), snow drifts along the shores; on phone the same without the crack detail |
| glacier icefall (backdrop) | behind the basin, s 12 800–14 000, across 3 km | 700 m tall | `floorAt` includes its height (`icefallH`), so the player cannot fly through it; the airspace edge (14 km) is just behind it | no | seracs and crevasses in blue ice with snow on top (A4), one merged mesh with 3 LOD levels; shaded with the ice material |
| pipes along the wall | S3–S4 | 3 m diameter runs to the port | none above the floor (high on the wall) | no | insulated pipes with frost, amber marker lamps every 50 m |

## 6. Collision

- Walls: `boxesAt(lx, lz)` returns wall column boxes around the player (cells of 24 m along s, each a box from the floor to the wall surface height at that cell, kept 2 m inside the visible surface). Use the same distance function the mesh uses (`canyon_shape.js`), so visual and collision agree. Overhangs: one extra box per overhang cell. Arches, shelves, seracs, dam, gate and pods: boxes from the game (`ctx.addBoxes` / `removeBoxes`).
- Floor and plateau: `ground(lx, lz, ly)` = floor height inside the canyon, rim height on the plateau, Hakuro's height in the port footprint, the pad's top from `game.groundAt`.
- Grazing works as today (`graze` on thin boxes), so threading arches and walls scores near misses.

## 7. Camera and feel

- No forced camera. Two short cinematic touches only: (a) at the canyon mouth the cockpit HUD dims for 1.5 s while the player crosses the rim (the walls rise around the view); (b) when the gate opens, a 2 s low rumble and camera shake 0.4, dust falling from the dam.
- Sun direction: elevation 52°, from behind the player's start (sun at local direction (0.25, 0.79, 0.56)), so the canyon walls on the left are lit and the right wall is in cool shadow most of the way; the sky strip above is deep blue.
- Wind: from +X; spindrift falls off the +X rim in curtains (stage_fx), snow streaks pass the cockpit at 30 m/s relative.

## 8. Wingmen

| who | where | what |
|---|---|---|
| Haru (0) | S1: 150 m ahead on the racing line, y_floor + 50. S2–S4: normal formation, shooting with the rifle (`wingShot`) at swarm drones. Lock: above the alcove. | Shows the way; does his acrobatics (`startAcro`) under each arch. Never hit. |
| Rin (1) | S2 and S4: on the rim, 500 m behind the player, 80 m above the rim, inner side of the bend. Other phases: formation. Lock: above the alcove. | Snipes swarm drones (rinFoes). Never targets pods (armour). |
| Mio | voice only | Marks the unstable arches (marker label `UNSTABLE`), counts pods in S4, reports the gate. |

## 9. Radio trigger keys (lines by ChatGPT later; speakers CTRL = Takamori, L2 = Haru, L3 = Rin, AI = Mio)

| trigger | when | expected speakers |
|---|---|---|
| start | phase 0 begins | CTRL, AI |
| haru_dive | Haru dives into the canyon | L2 |
| canyon_enter | the player passes the rim into the canyon | L3, AI |
| arch_first | the player passes under or through the first arch | L2 |
| arch_broken | the player breaks an arch (first time only) | AI |
| pods_awake | first gun pod wakes | AI, CTRL |
| swarm_wave | each cave wave appears (1st, 2nd, 3rd; once each) | L3 |
| rin_snipe | Rin's first kill in this stage | L3 |
| mio_mark_arch | Mio marks an unstable arch | AI |
| arch_drop | an unstable arch falls on foes | L2 |
| narrows_clear | all S2 pods are down | CTRL |
| serac_first | first serac drop | L2, AI |
| lock_seen | the dam comes into view | AI, CTRL |
| pad_hold | the player stands on the pad | AI |
| gate_open | the gate opens | L2 |
| dam_broken | the player breaks the dam with the thick laser instead | L3 |
| port_seen | the basin opens | AI |
| port_clear | last port pod down | CTRL, AI |
| finish | the player crosses the finish plane | CTRL, L2, L3 |
| idle_hint | the player has not progressed for 40 s in any phase (once per phase) | AI |

## 10. Measurement points for ?perf=1 and screenshots (stage-local, look direction)

1. (0, 520, 1400) looking −Z, down 12° (establishing; compare with A1)
2. C(1400) at y_floor + 30 looking along −Z (floor run; compare with A2)
3. C(4600) at y_floor + 60 looking −Z (narrows with pods and a wave; A3)
4. C(8450) at y_floor + 40 looking at the dam (lock)
5. C(9700) at 160 looking −Z at the port (A4)
6. C(2100) at 260 looking straight down into the canyon (worst case: walls + plateau + arches + particles)

The perf path flies 1 → 2 → 3 → 6 → 4 → 5 in 60 s along C(s).

## 11. Budget split inside the stage (PC / phone)

| part | draw calls | triangles |
|---|---|---|
| canyon walls (segments of 200 m, LOD by distance: < 2.5 km full, < 5 km half, beyond quarter; phone: one level coarser) | 60 / 24 | 1.1 M / 180 k |
| plateau terrain (clipmap) | 12 / 6 | 300 k / 60 k |
| sky, haze, horizon | 3 / 2 | — |
| arches, seracs, dam, shelves (merged per section) | 30 / 12 | 300 k / 60 k |
| icicles (instanced) | 2 / 1 | 150 k / 20 k |
| Hakuro port | 40 / 15 (its LITE mode on phone) | 400 k / 60 k |
| foes (instanced per kind) | 8 / 4 | 50 k / 15 k |
| particles (snow streaks, spindrift, shards, sparkles) | 8 / 4 | 6000 / 1200 particles |
| total | about 163 / 68 | about 2.3 M / 0.4 M |

## 11b. Concept art map (D1, delivered 2026-12-14)

| art | what to match |
|---|---|
| A1 canyon_establishing | measurement point 1: white plateau with cracks, the canyon as a dark blue cut, strata of blue ice and dark rock, spindrift off the rims, far ice mountains |
| A2 canyon_floor_run | point 2: an arch spanning the canyon, spindrift falling from the rim in curtains, snow speed streaks near the floor |
| A3 canyon_narrows_fight | point 3: snow-topped ice shelves on the wall with pods (red lamps), a cave mouth glowing blue inside with red eyes |
| A4 canyon_port_basin | point 5: the basin opens to a frozen lake, terraces and tanks of the port, insulated pipes on a walkway along the right wall with amber lamps, a glacier icefall wall behind. The port's own buildings stay Hakuro's (reuse); only light, colour and the lake follow A4 |
| A5 canyon_material_sheet | materials: clear blue ice with bubbles, layered strata ice, fresh snow, wind-packed snow, dark slate rock, icicles. Palette measured from the sheet: #1D4C72, #4D88B4, #B5DBEC, #E9EFF6, #99AEC4, #2F3138, #584D46, #2B5C9E, #C8DDEE, #FDEFDA |

The craft drawn in A2 and A3 are placeholders; the game uses its own player, wingmen and foe models.

## 12. Files (G15; edit only these)

- `stage/canyon/canyon_dest.js`: `build()` per 60 §4.
- `stage/canyon/canyon_shape.js`: centreline, width, wall distance function, strata heights, overhangs, `floorAt`, `wallBoxesAt`; pure functions used by both the mesh and the collision.
- `stage/canyon/canyon_mesh.js`: wall segments, plateau, arches, icicles, dam, pad, pipes (stage scene).
- `stage/canyon/canyon_game.js`: `CanyonGame` per 60 §6: phases, foes, seracs, gate, port, radio triggers.
- `stage/canyon/canyon_materials.js`: ice, snow, rock, metal materials (using stage_terrain and stage_tex from G14).
- Tests in `roman/tests/stage/canyon/`, view page `roman/tests/stage/canyon/canyon_view.html`.
