# 地上ステージ2：砂漠を進む巨大陸上艦（IRON TIDE・仮）設計書

- 本人の選択（2026-12-14）：案2「砂漠の巨大陸上艦」。準備だけ、作るのは「作って」のあと。
- ひとことで：真昼の砂漠を進む全長720mの陸上艦を、動いている最中に止めて壊す。守りを削り、足（無限軌道）の覆いを割ってリンに撃たせ、甲板にAFで降りて放熱塔を止め、最後に艦首の炉を撃って艦が二つに割れる。約7分。失敗なし。
- 見せ場の僚機：リン（覆いが割れた駆動軸を遠くから一撃）。ハル（艦の横すれすれを飛んで砲を引きつける）。ミオ（弱点の走査と残り数）。
- 流用：敵の人型機（enemies.js の EnemyUnit・Squad）、群れの見た目（hostiles.js）、極太レーザーの崩れ（collapse.js の考え方）、AFの着地・ジャンプ、爆発（explosions）。
- 共通の契約：`60_stage_common.md`（動く当たり判定は §7）。絵と素材：`63_stage_graphics_plan.md`。
- D1 のコンセプトアート（B1〜B5）が届いた（2026-12-14）。絵に合わせて、艦首をくさび形に、履帯を片側3基（駆動軸は前後の4基のまま）に、放熱塔を艦橋のすぐ前に並ぶ背の高い3本に、弁のくぼみの向きを横に変えた。砂漠に岩の露頭を足した。遊び方と数は変えていない。

The rest is the build spec for Gemini order G16 and Claude. English on purpose.

## 1. Coordinates and scale

- Stage id `landship`, base [240000, 0, 0], radius 15 000 (60 §2). Local frame: the ship travels toward +X along z = 0. +Y up. 1 unit = 1 m.
- Desert: height function `duneH(x, z)` = large swells (amplitude 35 m, wavelength 1800 m, crests running along Z, perpendicular to the wind from −X) + dunes (amplitude 18 m, wavelength 260–420 m, crests slightly curved, sharp lee side facing +X) + ripples in the shader only (not in collision). Range about 0 to 53 m (35 + 18; corrected 2026-12-14 after S1, the earlier "about 0 to 90 m" was a slip).
- Ship track: a corridor 300 m wide around z = 0 where the height is smoothed to `pathH(x)` (gentle, slope under 2%), so the ship rides level. Track furrows (two pairs, 50 m wide each, 4 m deep) are drawn behind the ship as it moves (decal strip + height offset in the shader, not in collision).
- Ship start x = −5200, end of path x = +6000 (11.2 km). At 30 m/s it takes 6 min 13 s; it slows as it is damaged, so a normal player stops it well before the end. If it reaches x = +6000 it stops on a ridge anyway (no fail) and the remaining phases continue in place.
- Rock outcrops (B1, B3, B4 foregrounds): 30 clusters of dark red-brown layered rock, 20–80 m wide, 6–25 m tall, outside the 300 m track corridor; desert rock material (A10); 1–3 collision boxes each; a few near the measurement points so the foreground reads like the art.
- Wrecks: 7 half-buried older hulls along the route (z = ±600 to ±2500), built from `buildHulk`-like boxes, tilted 8–25°, sand drifted against them; static boxes; thick laser breaks them.
- Sandstorm wall: on the −Z horizon, a moving wall 6 km away, 1.2 km tall (visual only, horizon card + volume-like layered shader).

## 2. The ship (built from boxes; ship-local frame: bow +X, origin at deck level centre)

| part | ship-local box (x0..x1, y, z) | hp | notes |
|---|---|---|---|
| hull | −360..360, −70..0, −110..110; the bow is a wedge (B1, B3): from x 230 to 360 the deck edge narrows to ±60 and the hull's lower edge rises from −70 to −30, so the bow reads as a sloped ram; the deck stays flat to x 300 | keep (thick laser chips armour plates, does not break the hull) | iron grey plates, oxide red bands, brass trim |
| keel skirt | −340..300, −110..−70, −100..100 | keep | closes the gap under the hull (no flying under) |
| track units ×6 (3 per side, B1, B2) | rear x −340..−140, middle x −100..100, front x +140..+300 (ends at the wedge); z −110..−60 and +60..110; y −110..−60 | keep | animated tracks (UV scroll + wheel rotation), sand spray; armoured skirts with oxide red bands and brass edges (B2). Only the rear and front units of each side have a drive (4 drives); the middle units are idlers and have no cover or hub |
| drive cover ×4 | 30 × 40 × 6 m plate on the outer side of each drive unit (rear and front of each side), centred | 30 | any weapon; when broken, exposes the hub |
| drive hub ×4 | glowing hub 18 m behind the cover | 1, `rin: true` | Rin snipes an exposed hub within 2–6 s; the player may shoot it too |
| deck turrets ×8 | along both deck edges, x = −240, −120, 0, 120 at z = ±90, 14 × 8 × 14 m | 40 | fire red bolts (every 2.2 s, 520 m/s) at the nearest of player and Haru within 2000 m |
| side hangars ×2 | z = ±110, x 20..170, door 120 × 40 m | keep | open to release swarm groups |
| rear catapult | a launch rail on deck beside the tower: x −360..−240, z 50..76, rising 4 m toward the front (B3) | keep | launches an enemy squad (enemies.js `Squad` of 3 `EnemyUnit`) |
| radiator stacks ×3 (B2, B3) | in a row just forward of the tower: x = −180, −120, −60, z = 0; base 26 × 26 m tapering to 16 × 12 m at the top, 110 m tall; vertical louvre fins on the ±X faces glowing orange, a red beacon on top, heat shimmer above | keep (shutters) | each has a maintenance valve inside a recess at deck level; the recess faces −Z for the stacks at −180 and −60 and +Z for the stack at −120, so each opens onto open deck |
| valve ×3 | 8 × 8 m, inside a recess 14 m deep, 12 m tall at the stack's base | 20 | the recess walls block beams from the air (boxes); hittable only from about deck level (elevation under 15° within 250 m). The thick laser breaks a stack outright (alternative). |
| command tower (B1–B4) | x −320..−210, y 0..170, z −40..40; a stepped pyramid with a wide overhanging bridge deck at y 120–135 and 3 antenna masts to 200 | keep | rows of amber windows, red beacons, the bridge glow |
| bow core hatch | x 300..350, y −30..0, z −30..30 | — | opens in phase 4 |
| bow core | sphere-ish box cluster r 20 inside the hatch | 60, any weapon | its destruction starts the breakup |

Size check against the player: deck at 110 m above the sand, the AF (16 m) is small on it, the fighter (15 m) fits between turrets.

## 3. Flow and timing (no fail; advance by what is destroyed)

| phase | start | what happens | typical time |
|---|---|---|---|
| 0 approach | episode start | player at local (−8800, 450, 2500), heading +X, speed 280, wingmen in formation. The ship is a silhouette in the haze 3.5 km ahead (x −5200). say `start`. At 2.5 km Mio scans (outline flash on the four drive track units, three stacks and the core, 1.5 s, say `mio_scan`). | 0–25 s |
| 1 defenses | player within 2500 m of the ship | Turrets wake (say `turrets_awake`). Hangars open and release swarm groups of 6, one side at a time, every 25 s, at most 2 groups alive. The catapult launches a squad every 30 s, at most 2 squads alive (say `squad_launch` on the first). Haru takes the decoy role: holdWing 0 along the ship's side 60 m off the hull at deck height, from bow to stern and back, rolling (`startAcro`); turrets prefer him half the time (say `haru_decoy`). Rin hangs back 800–1000 m (G8 rule) and snipes swarm drones and enemy fighters. Phase 2 starts when 5 turrets are down or 90 s passed. | 60–90 s |
| 2 tracks | phase 1 done | Mio marks the four drive covers (marker cycles to the nearest). Breaking a cover exposes the hub (glow, say `hub_exposed` on the first); Rin one-shots it 2–6 s later (say `rin_hub`), unless the player already did. Each hub lost: that track unit stops and drags sand, the ship lurches (pitch 0.6°, 1.5 s), speed ×0.8. After 4: speed 25% of start (7.5 m/s), say `tracks_down`. Turrets and swarms continue at a slower rate (every 40 s). | 60–100 s |
| 3 deck | phase 2 done | say `deck_order` (land on the deck). Markers on the three valves. Landing: any AF grounded on the deck is carried (60 §7). Two enemy units land on the deck and fight at low altitude. Haru and Rin hold above the deck (holdWing on the mover) and shoot drones. Each valve destroyed: that stack vents steam, its glow dies (say `stack_down`, once per stack). After 3: the ship stops (say `ship_stops`). | 60–120 s |
| 4 core | ship stopped | The bow hatch opens with steam (say `core_open`), marker on the core. Destroying the core (hp 60) starts the breakup. | 20–40 s |
| 5 breakup | core destroyed | 20 s scripted: chain explosions from bow to stern (one every 0.4 s along the hull, alternating sides), the hull splits at x = 0; the bow half pitches down 8° and sinks 30 m into the sand over 12 s; the stern half rolls 5°, the tower leans 10°; fires on deck; dust walls expand to 800 m. Ship collision boxes are removed at the split and replaced by static wreck boxes. The player is never hit by the breakup (shake only). say `breakup`, then `finish` when it settles. | 20 s |
| 6 finish | breakup done and radio quiet | `ctx.end('clear')`. | 5 s |

Dev: `?stagephase=0..5`.

## 4. Movement and collision

- The ship is one mover (60 §7): every frame `dx = v·dt` along +X, `dy = pathH(x_new) − pathH(x_old)`. It never rotates while moving. Its boxes are translated in place.
- `groundAt(lx, lz, ly)`: if (lx, lz) is inside the deck rectangle and ly ≥ deck top − 4, return the deck top (or a turret or stack top when inside its footprint). Otherwise null. The terrain `ground` handles the rest.
- The player standing on the deck in Assault Form is carried (60 §7). A Orbit Form player is not carried (it flies).
- Turret bolts, swarm drones and enemy units are in the main scene logic but drawn in the stage scene (60 §4 visual rule).
- Breaking: `game.beam(P, D, L, R, thin, hit)`: covers, turrets and valves take damage from any beam (thin: dps over time; thick: destroyed at once). Wreck hulls and stacks break only with the thick laser. The hull and tower never break except in the breakup.

## 5. Camera and feel

- No forced camera during play. During the breakup, a soft automatic look-assist (the host turns the view 30% toward the split point for 3 s, then releases) so the player sees it; skip it if the player is steering hard.
- Sun: elevation 68°, slightly from +Z, hard short shadows, everything bleached. Heat haze over the sand within 1.5 km (PC). The ship's track spray and dust plume trail 1.5 km behind, drifting with the wind toward +X.

## 6. Wingmen

| who | where | what |
|---|---|---|
| Haru (0) | phase 1: decoy runs along the hull 60 m off, at deck height. Phase 3: above the deck. Otherwise formation. | Draws turret fire, rifle at drones. Never hit. |
| Rin (1) | 800–1000 m behind the player (G8 hang-back), above the dust | Snipes swarm drones, enemy fighters and exposed hubs (rinFoes). Never turrets, covers, valves or the core (armour). |
| Mio | voice only | Scan, markers, counts. |

## 7. Radio trigger keys (lines by ChatGPT later)

| trigger | when | expected speakers |
|---|---|---|
| start | phase 0 | CTRL, AI |
| mio_scan | the scan at 2.5 km | AI |
| ship_seen | the ship's full shape leaves the haze (1.5 km) | L2, L3 |
| turrets_awake | first turret fires | AI |
| haru_decoy | Haru starts his first decoy run | L2 |
| squad_launch | first enemy squad from the catapult | CTRL |
| swarm_hangar | first hangar opens | L3 |
| hub_exposed | first hub exposed | AI |
| rin_hub | Rin destroys a hub (first and last only) | L3 |
| player_hub | the player destroys a hub before Rin (first time) | L3 |
| tracks_down | all four hubs gone | CTRL, AI |
| deck_order | phase 3 starts | CTRL |
| deck_landed | the player first lands on the deck | L2 |
| stack_down | each stack stops (1st, 2nd, 3rd) | AI |
| ship_stops | the ship stops | AI, CTRL |
| core_open | the bow hatch opens | AI |
| breakup | the core is destroyed | L2, L3 |
| finish | the wreck settles | CTRL, AI, L2, L3 |
| idle_hint | no progress for 40 s in a phase (once per phase) | AI |

## 8. Measurement points (stage-local; the ship is placed at its phase-0 position for screenshots unless noted)

1. (−8800, 450, 2500) looking +X at the ship in haze (B1)
2. 60 m off the ship's −Z side at deck height, looking along the hull toward the bow (B2)
3. on the deck in AF height (deck + 16) between stacks, looking at the tower (B3)
4. 1.2 km off the bow, 300 m up, during the breakup at 8 s (B4)
5. 400 m above the ship looking down (worst case: hull, turrets, tracks, dust, swarms, squads)
6. 200 m above the sand 3 km from the ship, looking at the sandstorm wall (terrain + haze + horizon)

The perf path flies 1 → 2 → 3 → 5 → 6 in 60 s with the ship moving, and replays 4 with the breakup triggered.

## 9. Budget split inside the stage (PC / phone)

| part | draw calls | triangles |
|---|---|---|
| desert clipmap (6 rings PC, 5 phone) | 8 / 6 | 700 k / 120 k |
| sky, haze, sandstorm wall, horizon mesas | 4 / 3 | 20 k / 6 k |
| ship (merged per material per section: hull, tracks, deck parts, tower, lights) | 45 / 18 | 600 k / 110 k |
| turrets, covers, hubs, valves (instanced per kind) | 8 / 4 | 80 k / 20 k |
| wrecks ×7 (merged each) | 7 / 4 | 250 k / 40 k |
| furrow strip and decals | 3 / 2 | 40 k / 10 k |
| enemy units, swarms, bolts | 20 / 10 | 120 k / 40 k |
| particles (dust plume, track spray, sand streaks, steam, fire, debris) | 10 / 5 | 6000 / 1200 particles |
| heat haze pass (PC only) | 1 / 0 | — |
| total | about 106 / 52 | about 1.8 M / 0.35 M |

The ship's breakup adds up to 40 debris pieces (collapse-style) and 8 fire and smoke systems for 20 s; these stay inside the particle budget.

## 9b. Concept art map (D1, delivered 2026-12-14)

| art | what to match |
|---|---|
| B1 landship_establishing | point 1: the ship at three-quarter view, dust thrown from the tracks, double furrows behind, ribbed half-buried wrecks, rock outcrops in the foreground, the sandstorm wall on the horizon, mesas |
| B2 landship_side_close | point 2: hangar doors with brass frames, diagonal oxide red bands on grey steel plates, brass pipes and trim, red lamps, turrets on the deck edge, the stacks' orange louvres behind |
| B3 landship_deck_robot | point 3: flat plated deck with turrets, the tower and the three stacks, the robot for scale, the wedge bow edge |
| B4 landship_breakup | point 4: the hull broken in two, the bow half nose-down in the sand, fires and orange glow at the break, a towering dust cloud |
| B5 landship_material_sheet | materials: rippled sand, track-marked sand, riveted steel plates, flaking oxide red paint, worn brass, burnt metal. Palette measured from the sheet: #E1BF8E, #C38E57, #845737, #664632, #5484B8 (sky), #E5CEAE, #AC7344, #585651, #1E1F23, #7D2B23, #A2864B, #F93F2F (lamps), #FD863C (glow) |

The robot in B3 is a placeholder; the game uses its own AF model.

## 10. Files (G16; edit only these)

- `stage/landship/landship_dest.js`: `build()` per 60 §4.
- `stage/landship/desert_shape.js`: `duneH`, `pathH`, wreck placement, storm wall position; pure functions.
- `stage/landship/landship_model.js`: the ship from boxes (stage scene), parts table as data, damage states, track animation.
- `stage/landship/landship_game.js`: `LandshipGame` per 60 §6: phases, mover, turrets, hangars, catapult squads, covers, hubs, valves, core, radio triggers.
- `stage/landship/landship_breakup.js`: the scripted breakup.
- `stage/landship/landship_materials.js`: steel, paint, brass, sand, wreck materials (via stage_tex and stage_terrain).
- Tests in `roman/tests/stage/landship/`, view page `roman/tests/stage/landship/landship_view.html`.
