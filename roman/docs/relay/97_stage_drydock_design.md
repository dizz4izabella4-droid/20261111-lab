# 宇宙ステージ4：建造ドック（DRYDOCK・仮）設計書

- 本人（2026-12-14）：「どんどん設計して」「メインは宇宙」「モデルが低いAIでも作れるように丁寧に書いていってね」。リンの狙撃（user's words）「一瞬　一撃　遠く　爆発でわかる」。案は `96` の案1。
- ひとことで：月を背にした軌道上の建造ドック。骨組みに包まれた建造中の巨大艦（全長1600m）を敵が乗っ取り、未完成のまま固定具から外して発進させようとしている。固定具を守り、骨組みだけの艦の中を抜け、制御室の乗っ取り装置を極太レーザーで止める。
- 流れ（約8分、失敗なし）：
  1. 遠景：月を背に、黄色と黒の足場に包まれて眠る巨大艦。溶接の火花が点々と光る。
  2. 足場の中へ：鉄塔と梁の間を縫って、溶接ドローンの群れを片づける。
  3. 固定腕（艦尾側の2本）：腕には敵の作業機が3機ずつ取りついて外しにかかっている。作業機がいる間は油圧部に盾。作業機を落とす（リンが遠くのクレーンの上から1機ずつ落とす）と油圧部が出るので壊す → 腕が固まって緑のランプ。
  4. 固定腕（艦首側の2本）：同じ。艦の砲台が目を覚まし、ハルが正面で引きつける。
  5. 艦首の開口から、骨組みだけの船体の中を艦尾へ一直線（作りかけの床をよける。明暗が流れる見せ場）。
  6. 艦尾の制御室：乗っ取り装置のよろい戸が9秒ごとに3秒だけ開く。その一瞬に極太レーザー。艦の明かりが一斉に消え、横の外板が外れて外へ出る。艦は足場に固定されたまま静まり、終わり。
- 腕は外れきらない（進み具合は95%で止まる）。失敗はない。
- 僚機：ハル（艦の砲台の正面に出て弾を引きつける、艦首の開口で待つ）、リン（クレーンの上から、腕の作業機を一撃で1機ずつ落とす）、ミオ（腕が外れるまでの進み具合のバー、よろい戸の拍子）。
- 共通の決まり：`60_stage_common.md`、`73_space_stage_common.md`。絵：D7（`92` の RUN 8、2026-12-14 発注）。作る指示書：G29（`102`）。

The rest is the build spec. English on purpose. Every number here is the value to use; do not change numbers unless a test proves one wrong (then write it in ASSUMPTIONS.md).

## 0. Concept art notes (art D7, E1 to E6)

Where an image and this design disagree, this design wins:
- E1 shows the sun inside the frame. In the game the sun is behind the player at spawn (section 1), lighting the ship; the moon stays behind the ship.
- E5 is drawn from an open deck at the stern, with the moon visible. In the game the control room is enclosed inside the hull (section 2, x −560..−480) and the player reaches it through the spine corridor. Use E5 only for the shutter, the red column and the room's colours.
- E6 still shows a few warm lamps on the ship. In the game every ship light goes out (section 7, step "6 out"); only the dock tower floodlights stay on.

## 1. Frames and units

- Stage id `drydock`, base [-360000, 0, 360000], radius 9000, gravity 0, `ground` returns null, `space: true`. (Checked against `95` §4: the nearest other base is 360 km away.)
- Stage-local metres, axes = world axes. Nothing turns (no ring frame); only the arms' release slide and the shutter move.
- The ship's long axis is local X. Bow at x = +800, stern at x = −800. Ship centre = local origin. Up = +Y.
- The moon in the sky is at `moonDir = normalize(-0.45, 0.32, -0.83)` (space.js). The spawn is on the opposite side, so the first view has the moon behind the ship, and the sun (SUN_DIR = (0.501, 0.150, 0.852)) is behind the player, lighting the ship.

## 2. The ship (all sizes in metres)

| part | shape and position | notes |
|---|---|---|
| hull frames ×41 | every 40 m from x = −800 to +800: an octagonal ring, outer 180 wide (Z) × 220 tall (Y), section 6 × 6 | built once, instanced (one InstancedMesh). The hull is hollow inside the frames |
| keel truss | a box truss along X at y −100..−80, z −20..+20, x −800..+800 | instanced short truss segments every 20 m |
| stringers | 8 thin rods along X joining the octagon corners | visual only |
| hull plating | 4 m thick panels on the octagon's 8 faces between two frames. A panel exists where a seeded random (mulberry32(5107)) < 0.55; always present between x = −800..−720 (stern cap) and x = +700..+760 (bow ring), never on the 2 bow faces nearest the bow opening | primer grey-green #7A8079 with red-oxide patches #7E2B22 |
| bow opening | at x = +800: no plating, a ring frame with an inner clear opening 120 (Z) × 160 (Y) | the way in for phase 4 |
| inner decks | half-width plates 4 m thick at y = 0, each 40 m long (one frame bay), covering z 0..+80 or z −80..0 (alternating sides), in 45% of the bays from x = −480 to +760 (seed 5108) | obstacles inside the hull; at most 2 neighbouring bays on the same side |
| control room | inside the hull at x −560..−480, a box 80 × 80 × 80 centred at y = +10, walls with windows; open on the +X side (facing the corridor) | the final room |
| hijack node | in the control room's back wall (x = −560), centred (−556, 10, 0): a glowing column r 10, 30 tall, behind an armoured shutter 40 × 40 (2 doors sliding up and down) | the final target |
| exit panel | the plating panel on the +Z face at x −560..−520 | blows out in phase 6 (a 60 × 60 hole) |
| bridge tower | on top of the hull at x −620..−500, a stepped block 120 × 80 × 60 rising from y = 110 to 190 | visual landmark; dark windows that light up red when hijacked |
| anti-air turrets ×12 | on plated top faces (y = 110), 6 on each half: x = ±120, ±280, ±440 at z = ±50 (alternate sides) | hp 12, red bolts (stage_foes Turret). Asleep until phase 3 |

Ship lights: red lamps #FF3B2E on hijacked parts (bridge windows, turrets, shutter), work floodlights inside the hull #FFF1D0 every 80 m (instanced emissive quads plus 4 real spot lights on PC near the player only).

## 3. The dock (scaffolding)

| part | shape and position | notes |
|---|---|---|
| towers ×34 | square lattice towers, section 16 × 16, at x = −800, −700, … +800 (17 positions) on both sides z = +200 and z = −200, from y = −240 to +240 | hazard yellow #D9A62E with black #1C1F24 stripes every 20 m; instanced |
| top and bottom girders | along X at y = ±240, z = ±200 (4 girders), section 12 × 12 | collide |
| cross girders | along Z joining the two sides at every 2nd tower position (9), at y = +240 and y = −240, section 10 × 10 | collide; the top ones carry the crane rails |
| braces | diagonal thin beams in each tower bay | visual only, instanced |
| gantry cranes ×4 | on the top cross girders at x = −600, −200, +200, +600: a bridge beam across Z (420 long, 14 × 14) at y = 260, a trolley box 30 × 20 × 30 in the middle, a hanging hook cable to y = 140 | the trolley tops are Rin's sniping spots |
| welding points ×24 | on towers and hull plating edges (seed 5109) | sparks (stage_fx Sparkles, PC 24, phone 8) every 0.8 to 2 s |
| floodlights ×12 | on towers, pointing at the hull: additive cone sprites (no real lights on phone) | #FFF1D0 |

## 4. Mooring arms (the main task)

| arm | tower end | hull end | pair |
|---|---|---|---|
| A | (−500, 0, +200) | (−500, 0, +90) | 1 (stern) |
| B | (−500, 0, −200) | (−500, 0, −90) | 1 (stern) |
| C | (+500, 0, +200) | (+500, 0, +90) | 2 (bow) |
| D | (+500, 0, −200) | (+500, 0, −90) | 2 (bow) |

- Each arm: a box beam 40 × 40 from the tower end to the hull end, a clamp block 50 × 60 × 50 at the hull end, and a hydraulic actuator (a cylinder r 8, 60 long, along the arm) on its top face near the tower end.
- Release: while an arm is active and not locked, `release += dt / 50`, capped at 0.95. The clamp block slides back from the hull by `release * 30` m (visible gap). At 0.95 it stays there and shudders (shake on the clamp only, not the camera).
- Workers: 3 dock machines per arm (small boxy bots 6 × 4 × 6 with red lamps, sitting on the arm's top face at 25%, 50%, 75% of its length), hp 3 each. While at least one worker of an arm is alive, a faint red shield sphere r 12 covers that arm's actuator: beams and missiles stop on it with sparks.
- When all 3 workers of an arm are down, the shield drops; the actuator has hp 20. Destroyed: the arm is locked: release stops (the clamp slides back to the hull over 2 s), lamps on the arm turn green #90FFB0.
- Pair 1 (A, B) is active in phase 2, pair 2 (C, D) in phase 3. Locked arms stay locked.

## 5. Hostiles

- Swarm (welding drones): stage_foes SwarmGroup with HOSTILE.swarm numbers. Phase 1: 2 waves (8, then 10 when the first is down to 2 or after 45 s). Phase 2: 6. Phase 3: 6. Phase 5: 8 come out of the bridge tower.
- Turrets: 12 on the hull (section 2), asleep until phase 3. In phase 3 they fire at whoever is nearer of the player and Haru (Haru draws them, see section 9).
- Flak pods inside the hull: 6, on the frames at x = +600, +360, +120, −120, −300, −420 (alternate top and bottom of the corridor), hp 8, short bursts. Only in phase 4.
- Hits on the player only shake (ctx.hitPlayer with 0 damage).

## 6. The shutter

- Phase 5 only. A cycle of 9 s: closed 6 s, opening 0.4 s, open 2.2 s, closing 0.4 s. `ctx.bar.set(phaseOfCycle, 'SHUTTER')` shows the time to the next opening (Mio's count).
- While open (and opening/closing more than half open), a thick-laser hit on the hijack node: `core_hit`. A thin laser or missile on the node only makes sparks. A thick laser on the closed shutter: sparks and `shutter_closed` once.
- The thick laser takes time to charge; the cycle is long enough to charge while the shutter is closed and release when it opens.

## 7. Flow (no fail; advance by place and destruction)

| phase | starts when | what happens | trigger keys | typical time |
|---|---|---|---|---|
| 0 arrive | episode start | Spawn at (1800, −1280, 3320) (= −moonDir × 4000), facing the origin. Wingmen in formation. Welding sparks flicker, floodlights on. After 4 s Mio scans: outline ping on the 4 arms and the bridge tower for 4 s. | `start`, `mio_scan` | 0–20 s |
| 1 scaffold | the player is within 1200 m of the origin | 2 swarm waves among the towers. Haru flies with the player and shoots swarm. Rin goes to the crane trolley at x = −600. Marker: arms A and B. | `dock_enter`, `swarm` | 60–100 s |
| 2 stern arms | swarm of phase 1 down, or the player within 400 m of arm A or B | Arms A and B active (release starts). Bar 'RELEASE' shows the larger release of the active arms. 6 swarm. Rin kills one worker of the active arm nearest the player every 6 s (only within 1200 m of her crane). Each arm locked: `arm_locked`. | `arms_moving`, `rin_snipe` (first Rin kill), `shield_on` (first shot stopped by a worker shield), `arm_locked` (A or B) | 90–150 s |
| 3 bow arms | both A and B locked | Arms C and D active. Turrets wake (`turrets_wake`). Rin moves to the crane at x = +600. Haru goes in front of the turrets (section 9). 6 swarm. | `turrets_wake`, `haru_draw`, `arm_locked` (C or D), `arms_all` (the 4th lock) | 90–150 s |
| 4 spine run | all 4 arms locked | Marker on the bow opening. When the player enters (x < 800 and inside the opening): flak pods on, floodlights inside light in sequence toward the stern (a chase light, one light every 0.25 s). The player flies x from +800 to −480 avoiding inner decks. Haru waits outside at the bow. | `bow_open`, `spine_enter`, `spine_mid` (x < 0) | 30–60 s |
| 5 control room | the player is at x < −440 inside the hull | The shutter cycle starts (section 6). 8 swarm come out of the bridge tower (they fly outside; the room stays clear). | `room_seen`, `shutter_timing`, `shutter_closed` (once), `core_hit` | 20–60 s |
| 6 out | core hit | All ship lights go out over 1.5 s (from the stern to the bow), red lamps first. The exit panel blows out. Marker on the hole. Sparks die down; the ship stays in the dock. When the player is 1200 m from the ship's hull: say `finish`, end card. | `lights_out`, `finish` | 20–40 s |

`idle_hint`: no progress for 40 s in a phase (once per phase).

Dev: `?stagephase=0..6` puts the player at that phase's start (phase 2: 300 m from arm A; phase 3: 300 m from arm C; phase 4: at the bow opening; phase 5: at x = −420 inside, facing the room; phase 6: in the room with the node destroyed).

## 8. Collision

One Collider (stage_collide.js), static shapes (nothing turns):
- hull frames: per frame 8 boxes (the octagon's sides) → 41 × 8; plating panels: 1 box each; keel: 1 long box; inner decks: 1 box each; control room walls: 5 boxes; bridge tower: 2 boxes; turrets: 12 boxes;
- towers: 34 capsules (r 12, vertical); girders: 4 + 18 capsules; cranes: 4 bridge boxes + 4 trolley boxes;
- arms: 4 beam boxes + 4 clamp boxes (the clamp box moves with release: update its position each frame);
- shutter: 1 box (only while closed; while open, the node box);
- the exit panel's box is removed in phase 6.
Each frame: if Collider.push(p, PLAYER_R, out) → ctx.push(out * 60) and, if the depth is over 2 m, ctx.hitPlayer(0, p, 'bump') (shake only). Only test shapes whose bounding sphere is within 300 m of the player (precompute bounding spheres; 73 §6 budget of 400 shapes).
Standing (Assault Form): top faces of plating, the arms' top faces and the crane bridges are standable: ctx.surface(point, normal (0,1,0) or the face normal, vel 0). No gravity (space); standing only holds the robot to the face it touches (73 §3).
Beams: game.beam uses Collider.ray first; a beam stops at the first structure.

## 9. Wingmen

| who | where | what |
|---|---|---|
| Haru (0) | phase 1: formation, shoots swarm. Phase 2: 150 m above the hull near the active arms, shoots swarm. Phase 3: 120 m in front of the nearest awake turrets (between them and the player), wingShot at turrets. Phase 4: waits outside the bow opening. Phase 5–6: outside the exit panel side. | decoy, never hit; turrets target him when he is nearer |
| Rin (1) | phase 1–2: on the crane trolley at x = −600 (holdWing goal = trolley top (−600, 285, 0)). Phase 3–6: on the crane trolley at x = +600. | snipes workers only (rinFoes = alive workers of active arms within 1200 m of her), one every 6 s, no charge and no aim line; the worker explodes (that is how the player sees where she shot) |
| Mio | voice | scan, arm markers, release bar, shutter bar, room marker |

## 10. Radio trigger keys (lines by ChatGPT later)

| trigger | when | expected speakers |
|---|---|---|
| start | phase 0 | CTRL, AI |
| mio_scan | the scan ping | AI |
| dock_enter | phase 1 starts | L2 |
| swarm | the first drone wave appears | AI, L2 |
| arms_moving | phase 2 starts (release begins) | CTRL, AI |
| rin_snipe | Rin's first kill | L3 |
| shield_on | the first shot stopped by a worker shield | AI |
| arm_locked | each arm locked (1st to 4th) | L2, AI, L3, CTRL |
| turrets_wake | phase 3 starts | AI |
| haru_draw | Haru first draws turret fire | L2 |
| arms_all | the 4th arm locked | CTRL |
| bow_open | phase 4 starts | AI |
| spine_enter | the player enters the bow opening | L2 |
| spine_mid | the player passes x = 0 inside | AI |
| room_seen | phase 5 starts | AI |
| shutter_timing | the shutter bar appears | AI |
| shutter_closed | a thick laser hits the closed shutter | AI |
| core_hit | the thick laser hits the node | L3 |
| lights_out | the ship goes dark | CTRL |
| finish | the end | CTRL, L2, L3, AI |
| idle_hint | no progress for 40 s | AI |

## 11. Measurement points

1. (1800, −1280, 3320) looking at the origin (establishing; the moon behind the ship)
2. among the towers at (300, 120, 320) looking along the hull toward the stern
3. beside arm A at (−500, 60, 260) with the workers on the arm and the crane at x = −600 above
4. above the hull at (300, 260, 0) during phase 3 with the turrets firing at Haru
5. inside the hull at (200, 20, 0) looking toward the stern (the corridor, decks and chase lights)
6. in the control room at (−470, 10, 0) looking at the open shutter

## 12. Budget split (PC / phone)

| part | draw calls | triangles |
|---|---|---|
| hull frames, keel, stringers (instanced) | 4 / 3 | 250 k / 40 k |
| plating panels and decks (instanced per material) | 4 / 3 | 200 k / 35 k |
| control room, bridge tower, shutter, node | 4 / 3 | 40 k / 10 k |
| towers, girders, braces (instanced) | 5 / 3 | 450 k / 60 k |
| cranes | 2 / 2 | 30 k / 8 k |
| arms, clamps, actuators, workers | 4 / 3 | 40 k / 10 k |
| turrets, flak pods, swarm | 5 / 4 | 60 k / 15 k |
| lamps and floodlight cones (instanced) | 3 / 2 | — |
| particles (sparks, bursts, dust) | 8 / 4 | 5000 / 1000 particles |
| outline | 2 / 1 | — |
| total | about 41 / 28 | about 1.1 M / 0.2 M |

Phone: braces drawn only within 900 m; no real spot lights; welding points 8; inner deck plates without bevels.

## 13. Files (G29; edit only these; layers per 100_stage_layers.md)

- `stage/drydock/drydock_config.js` (config): every number of this design; `TIER.pc` / `TIER.phone`.
- `stage/drydock/drydock_world.js` (world; split into drydock_world_ship.js and drydock_world_dock.js if long): hull frames, keel, plating, decks, control room, bridge tower, towers, girders, braces, floodlights, sky and light; static colliders.
- `stage/drydock/drydock_arms.js` (actor): cranes, arms, clamps, actuators, shields, release state per arm.
- `stage/drydock/drydock_workers.js` (actor): workers and welding points.
- `stage/drydock/drydock_defense.js` (actor): the shutter and its cycle, the node, turrets, flak pods.
- `stage/drydock/drydock_cine.js` (cine): the lights-out, the release moments, the ship leaving, the finish.
- `stage/drydock/drydock_flow.js` (flow): phases, trigger keys, wingmen, markers, bars, `jump(n)`.
- `stage/drydock/drydock_dest.js` and `drydock_game.js` (glue): build() per 60 §4 and 73 §2 with perfPoints; `DrydockGame` update order and beam routing.
- `roman/conversation/stage_drydock_lines.json` (lines): every trigger key under "keys", "lines" empty.
- Tests in `roman/tests/stage/drydock/`, one test file per layer plus these; view page `drydock_view.html` there.
