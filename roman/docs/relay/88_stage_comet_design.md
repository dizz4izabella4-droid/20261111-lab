# 宇宙ステージ3：彗星の尾 COLD WAKE 設計書（2026-12-14 ユーザー決定で WHITE WAKE から改名。id は comet のまま）

- 本人（2026-12-14）：「メインは宇宙」「追加ステージ３つ採用」「モデルが低いAIでも作れるように丁寧に書いていってね」。リンの狙撃（user's words）「一瞬　一撃　遠く　爆発でわかる」。
- ひとことで：地球の近くを通る彗星で、敵の採取船が氷を盗んでいる。彗星のまわりは氷のちりで霧のように見通しが悪い。ミオの探知（ピン）で8秒ごとに敵の輪郭が光り、その一瞬に、霧の外にいるリンが遠くから一撃で落とす（霧の中では爆発の光だけが見える）。
- 流れ（約8分、失敗なし）：
  1. 霧の外から彗星を見る（太陽を背に、ガスの噴き出しと長い尾）。
  2. 霧の中へ。隠れた小型機をピンとリンの狙撃で減らす。
  3. 彗星の本体に近づく。ガスの噴き出しが周期的に起き、巻き込まれると強く押し流される（乗れば加速にもなる）。氷の塊は極太レーザーで割れる。
  4. 採取船は4本のケーブルで本体に留まっている。霧の中でケーブルを探して4本とも切る。
  5. 次の噴き出しで採取船がひっくり返り、吸い込み口の炉が見えるので極太レーザー。
  6. 最後に噴き出しが一斉に起きて尾が金色に光り、霧の外へ抜けて終わり。
- 僚機：ハル（採取船の砲台を引きつける）、リン（霧の外から、ピンで見えた敵を一撃で落とす）、ミオ（ピン、噴き出しの拍子）。
- 2026-12-14 仕上げ（Claude）：D6 の絵（C1〜C6、合格済み）と見比べた。絵と設計が食い違う所は設計に従う（下の §0）。キットの名前（ctx.fogRange・space.tint・surface・holdWing・wingShot・rinSnipe・marker・bar、RockField・SpaceDust・DustSheets・Outline・SwarmGroup・Turret・Plume・Burst・Sparkles）は stage/base 5ca30f6 にすべてあることを確かめた。ワープの基点 [-360000,0,0] は使用中の基点と重ならない（95 §4）。
- 共通の決まり：`60_stage_common.md`、`73_space_stage_common.md`。絵：D6（`89`）。作る指示書：G28（`90`、G14 と G18 のあと）。

The rest is the build spec. English on purpose. Every number here is the value to use; do not change numbers unless a test proves one wrong (then write it in ASSUMPTIONS.md).

## 0. Concept art notes (art D6, C1 to C6)

Where an image and this design disagree, this design wins:
- C2 shows the far comet through the haze. In the game the haze is thick: use the fog numbers of section 2, not the image.
- C4 shows the red lamps on the ground anchors. Put them along the cables as section 5 says (they help the player find the cables in the fog).
- C5 has one extra friendly fighter. It is only there for scale; do not add a craft.

## 1. Frames and units

- Stage id `comet`, base [-360000, 0, 0], radius 12000, gravity 0, `ground` returns null, `space: true`.
- Stage-local axes are the world axes. The sun direction is `SUN = normalize(0.5, 0.15, 0.85)` = (0.501, 0.150, 0.852) (SUN_DIR in space.js). The tail points away from the sun: `TAIL = -SUN`.
- The nucleus centre is the local origin.
- Zones (computed every frame from the player's local position p):
  - `along = dot(p, TAIL)`; `side = |p - TAIL * along|` (distance from the tail axis).
  - in the tail: `along > 800` and `side < 1200 + 0.12 * along`;
  - in the coma: `|p| < 5000` and not in the tail;
  - outside: everything else.

## 2. Visibility (the fog)

Each frame, set `ctx.fogRange(near, far, color)` from the zone the player is in:

| zone | near | far | colour |
|---|---|---|---|
| outside | 20000 | 40000 | #000000 (no visible fog) |
| coma | 400 | 2600 | #8FA6BA |
| tail | 150 | 900 | #B8CADA |
| tail, phase 6 (gold) | 300 | 1800 | #E8D2A0 |

Blend smoothly near zone borders: within 300 m of a border, interpolate the values linearly by distance (so there is no pop).

Dust: stage_dust SpaceDust everywhere inside the coma and tail (PC 3000 streaks, phone 700); DustSheets (PC 5, phone 3) only in the coma and tail, coloured like the fog, brighter toward the sun.

## 3. The nucleus and jets

- Nucleus: an irregular body about 2400 × 1500 × 1400 m. Build it as the union of 7 spheres (centres and radii below) for collision, and as one mesh: an icosphere (detail 6 on PC, 4 on phone) whose vertices are pushed to the union surface and then displaced by `40 * fbm3(v / 300)` along the normal.
  Spheres (centre, radius): (0, 0, 0) 650; (700, 80, -100) 520; (-650, -60, 120) 560; (250, 300, 350) 380; (-300, -250, -400) 420; (1000, -100, 200) 300; (-1050, 120, -150) 320.
- Look: dark crust #2A2624 (roughness 0.95), bright ice patches #D8EEF8 where a noise mask is high and the surface faces the sun, cracks (dark lines from a cellular noise), a soft rim glow of the coma around it.
- Jets ×5: vents on the sunlit side. Each jet: vent point on the surface, direction = the surface normal there tilted 20° toward SUN.
  - J0 (the rig's vent): at the surface point in the direction (0.8, 0.3, -0.5) from the origin (near the line between day and night).
  - J1 to J4: at the surface points in the directions (0.2, 0.5, 0.85), (0.6, -0.2, 0.75), (-0.2, 0.1, 0.97), (0.9, 0.35, 0.25).
  - Cycle: on 10 s, off 6 s (16 s period); offsets J0 0 s, J1 3 s, J2 6 s, J3 9 s, J4 12 s.
  - Shape: a cone from the vent along its direction, length 1800, radius 20 at the vent growing to 220 at the end. While on: a bright white-blue plume (#E6F4FF) made of particles (stage_fx Plume, PC 600 per jet, phone 100), with a 1 s ramp up and 1 s ramp down.
  - Push: if the player is inside an active cone, `ctx.push(dir * 120 * (1 - t))` where t = distance along the cone / 1800 (strong near the vent, weak at the end). Say `jet_push` the first time. Flying with the jet (velocity within 30° of dir) is a free speed boost: say `jet_ride` the first time the player's speed goes over 500 m/s inside a jet.
- Ice chunks: stage_rocks RockField of the ice kind around the nucleus within 2500 m (PC 300, phone 100, radius 6 to 60); big ones (radius over 35) break with the thick laser. Inside an active jet's cone, chunks are carried outward at 60 m/s.

## 4. Mio's ping and Rin's shot

- Every 8 s while in the coma or tail (phases 1 to 4), Mio pings: a thin bright ring expands from the player to 3000 m in 1 s (a flat torus in the camera plane, additive), then every hostile within 3000 m is outlined in red (stage_outline, colour #FF3B2E) for 3 s, and the 4 rig cables are outlined in amber (#FFB040) for 3 s.
- Rin stays outside the fog (see §7). While a hostile is outlined, it is in `rinFoes`; at other times rinFoes is empty. So Rin's shot always comes just after a ping: in the fog the player sees a thin flash and an explosion far away. Say `rin_snipe` on her first kill.
- The first ping: say `ping_first`.

## 5. Hostiles

- Skimmers: swarm units (HOSTILE.swarm numbers) with a pale grey coat; they hide inside the fog (they keep 500 to 1500 m from the player while not attacking, attack in passes).
  - Phase 1: 2 waves (8, then 10; the second when the first is down to 2 or after 50 s).
  - Phase 3: 6 more around the rig.
- Harvester rig (the boss): a long box-built ship, 420 long × 120 wide × 90 tall, iron grey with rusted red and brass, red lamps, a wide intake funnel on its belly facing the vent J0. It hovers 140 m above J0's vent, belly toward the vent, long axis along the surface.
  - 4 cables from the rig's corners to 4 anchors on the nucleus surface 300 m away from the vent (in 4 directions around it). Each cable is a chain of 20 capsules (each 40 m long, radius 3), drawn as a thin dark cable with small red lamps every 80 m. Any laser or missile hit on any capsule of a cable: hp 4 per cable (the whole cable shares one hp); at 0 the cable snaps (both halves whip back and drift).
  - Cables are hard to see in the fog: visible at full strength within 300 m, and always during a ping (outlined).
  - 4 turrets on the rig's back (hp 12), red bolts.
  - The intake core: a glowing blue-white (#BFEFFF) sphere radius 20 inside the funnel. Only visible after the flip (§6). Only the thick laser hits it.

## 6. The flip

- When all 4 cables are cut, the rig drifts away from the surface at 2 m/s and J0's timer is set so it erupts 3 s later.
- When J0 erupts with the rig in its cone: the rig is pushed outward at 40 m/s and tumbles 180° about its long axis over 4 s (smoothstep), so the funnel and core face away from the vent; it then slowly turns (0.05 rad/s) and drifts.
- Say `rig_flip`, then `core_open` when the flip ends.
- A thick-laser hit on the core: `core_hit`. The rig breaks apart over 6 s with a huge burst of ice crystals that catch the sunlight (stage_fx Burst, Sparkles on PC).

## 7. Flow (no fail; advance by place and destruction)

| phase | starts when | what happens | trigger keys | typical time |
|---|---|---|---|---|
| 0 arrive | episode start | Spawn at (3500, 1800, 6000), facing the origin. The sun is behind the player; the comet is lit, J1 to J4 are cycling, the tail streams away beyond it. After 4 s, Mio's long scan: marker on the rig direction (J0) labelled with distance. | `start`, `mio_scan` | 0–20 s |
| 1 coma | the player enters the coma | Fog closes in (§2). Pings every 8 s (§4). Skimmer waves. Rin holds outside the coma. | `fog_in`, `ping_first`, `swarm`, `rin_snipe` | 90–150 s |
| 2 jets | both skimmer waves down | Marker on the rig. On the way the player passes the jets; the bar shows the next jet near the player (`ctx.bar.set(1 - t/16, 'JET')`, t = time since that jet last started). Ice chunks. | `jet_seen` (first jet within 1500 m), `jet_push`, `jet_ride`, `ice_split` (first big chunk split) | 40–90 s |
| 3 cables | the player is within 1200 m of the rig | Turrets wake. 6 skimmers. Markers on the cables (only while visible). Haru draws turret fire. Each cable cut: `cable_cut` (1st and 4th). | `rig_seen`, `cable_hint` (if no cable is cut 30 s after the phase starts), `cable_cut` ×2 | 60–120 s |
| 4 flip | the 4th cable cut | §6. Marker on the core after the flip. | `rig_flip`, `core_open`, `core_hit` | 15–40 s |
| 5 roll | 6 s after core_hit | All 5 jets fire at once for 4 s; the fog turns gold (§2) and `ctx.space.tint(0xFFD890, 0.2)`; then marker straight out of the coma along SUN (back toward the sun). | `gold_tail` | 10 s |
| 6 out | phase 5's 10 s are over | The player flies out; Rin and Haru join formation. When the player is outside (zone) or after 25 s: say `finish`, end card. | `finish` | 15–25 s |

`idle_hint`: no progress for 40 s in a phase (once per phase).

Dev: `?stagephase=0..6` (1: (2600, 1300, 4400); 2: (1800, 900, 2200); 3: 900 m from the rig; 4: 600 m from the rig with 3 cables cut; 5 and 6: 800 m from the rig, rig destroyed).

## 8. Collision and standing

- Nucleus: the 7 spheres (Collider capsules with a = b). Push-out as other stages (ctx.push(out * 60), hitPlayer shake over 2 m).
- Rig: a Collider box (it moves and turns; the Collider takes its frame). Cables are not solid.
- Ice chunks: RockField spheres within 600 m.
- Standing (Assault Form): on the nucleus (Collider.nearest on the spheres: point, normal, vel 0) and on big ice chunks (point, normal, and the chunk's velocity). Say `stand_comet` the first time on the nucleus.

## 9. Wingmen

| who | where | what |
|---|---|---|
| Haru (0) | phase 1 and 2: formation inside the fog (stays within 250 m so the player can see him). Phase 3: circles the rig at 300 m, wingShot at turrets. | decoy, never hit |
| Rin (1) | phases 1 to 4: just outside the coma, on the sun side, 1800 to 2500 m from the player (holdWing goal = player position + SUN * 2200, clamped to |goal| > 5200) | snipes only outlined hostiles (§4) |
| Mio | voice | pings, rig marker, jet bar |

## 10. Radio trigger keys (lines by ChatGPT later)

| trigger | when | expected speakers |
|---|---|---|
| start | phase 0 | CTRL, AI |
| mio_scan | the long scan | AI |
| fog_in | the player enters the coma | L2 |
| ping_first | the first ping | AI |
| swarm | the first skimmer seen in a ping | AI, L2 |
| rin_snipe | Rin's first kill | L3 |
| jet_seen | the first jet within 1500 m | AI |
| jet_push | the first time pushed by a jet | L2 |
| jet_ride | the first jet ride over 500 m/s | L2 |
| ice_split | the first big ice chunk split | L3 |
| stand_comet | the first time standing on the nucleus | AI |
| rig_seen | phase 3 starts | CTRL, AI |
| cable_hint | no cable cut 30 s into phase 3 | AI |
| cable_cut | the first and the fourth cable | L2, AI |
| rig_flip | the jet flips the rig | L2 |
| core_open | the flip ends | AI |
| core_hit | the thick laser hits the core | L3 |
| gold_tail | all jets fire and the tail turns gold | CTRL, L3 |
| finish | the end | CTRL, L2, L3, AI |
| idle_hint | no progress for 40 s | AI |

## 11. Measurement points

1. (3500, 1800, 6000) looking at the comet (establishing; art C1)
2. inside the coma at (2000, 1000, 2600) during a ping (C2)
3. beside jet J1 while it is on, 400 m from the vent (C3)
4. 500 m from the rig with the cables in view (C4)
5. the rig after the flip, core in view (C5)
6. inside the tail at along = 4000 during phase 5 (gold) (C6)

## 12. Budget split (PC / phone)

| part | draw calls | triangles |
|---|---|---|
| nucleus | 2 / 1 | 650 k / 80 k |
| jets (particles) | 5 / 5 | 3000 / 500 particles |
| ice chunks (rock field, ice kind) | 12 / 8 | 400 k / 60 k |
| dust streaks and sheets | 6 / 4 | 3000 / 700 particles |
| rig, turrets, cables (instanced capsules), core | 8 / 5 | 200 k / 35 k |
| skimmers and bolts | 3 / 2 | 30 k / 8 k |
| ping ring and outlines | 4 / 3 | — |
| total | about 40 / 28 | about 1.3 M / 0.2 M; particles 6000 / 1200 (rig break-up and explosions borrow from the jets' share: while a burst is alive, jets emit at half rate) |

## 13. Files (G28; edit only these; layers per 100_stage_layers.md)

- `stage/comet/comet_config.js` (config): every number of this design; `TIER.pc` / `TIER.phone` for counts and detail.
- `stage/comet/comet_world.js` (world): the nucleus mesh and its 7 spheres, ice chunks, coma glow, dust; `zoneAt(p)` and the fog values per zone (sections 1 to 3, look only).
- `stage/comet/comet_jets.js` (actor): the 5 jets: vents, cones, plumes, cycle, `pushAt(p)`.
- `stage/comet/comet_rig.js` (actor): the harvester rig, anchors, cables, turrets, funnel, core; state (cable hp and cut, core open).
- `stage/comet/comet_skimmers.js` (actor): skimmers and their bolts.
- `stage/comet/comet_ping.js` (actor): Mio's ping ring and outlines; `revealed` set.
- `stage/comet/comet_cine.js` (cine): the J0 eruption, the flip, the break-up, the finish and end card timing.
- `stage/comet/comet_flow.js` (flow): the phase machine of section 7, trigger keys of section 10, wingman goals of section 9 (rinFoes from ping.revealed), markers and bars, `jump(n)`.
- `stage/comet/comet_dest.js` and `comet_game.js` (glue): build() per 60 §4 and 73 §2 with perfPoints; `CometGame` update order and beam routing.
- `roman/conversation/stage_comet_lines.json` (lines): every trigger key of section 10 under "keys" (when; speakers), "lines" empty (ChatGPT fills it).
- Tests in `roman/tests/stage/comet/` (one per layer plus the order's tests), view page `comet_view.html` there.
