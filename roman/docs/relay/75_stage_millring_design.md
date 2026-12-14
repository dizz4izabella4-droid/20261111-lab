# 宇宙ステージ1：回る採掘環（MILLSTONE・仮）設計書

- 本人（2026-12-14）：「メインは宇宙」「追加ステージ３つ採用」「モデルが低いAIでも作れるように丁寧に書いていってね」
- ひとことで：小惑星帯の中で、敵の機械に乗っ取られた無人の採掘プラントを止める話。直径約3kmの巨大な環がゆっくり回り、中心には捕まえた小惑星。プラントの射出レールが、鉱石の塊を航路へ撃ち出し続けている。
- 流れ（約9分、失敗なし）：
  1. 小惑星帯を抜ける（極太レーザーで大岩が割れる）。
  2. 回るスポークのすき間をくぐって環の内側へ入る。
  3. 環の内側の面を沿って飛び、3か所の回転モーターを壊す。モーターはふたの下にあり、人型で足場に3秒立つとふたが開く。環の内側では遠心力で「床」に立てる。
  4. 3つ壊すと環が止まる。
  5. 射出レールの筒の中を根元まで飛び込み、開いた炉に極太レーザー。
  6. レールが崩れる中を横のすき間から抜けて終わり。
- 僚機：ハル（先にスポークをくぐって手本を見せる、砲台を引きつける）、リン（帯の外の岩の上から、岩陰の小型機を一撃で落とす）、ミオ（モーターの位置を示す、スポークが来る拍子を数える）。
- 共通の決まり：`60_stage_common.md`、`73_space_stage_common.md`。絵：D4（`76`）。作る指示書：G19（`77`、G14 と G18 のあと）。

The rest is the build spec. English on purpose. Every number here is the value to use; do not change numbers unless a test proves one wrong (then write it in ASSUMPTIONS.md).

## 1. Frames and units

- Stage id `millring`, base [360000, 0, 0], radius 9000, gravity 0, `ground` returns null, `space: true`.
- Stage-local metres. The ring's axis is local +Z. Ring centre = local origin.
- `ringFrame`: an Object3D at the origin that turns about +Z by angle `theta` (radians). Everything marked "ring frame" below is a child of ringFrame and turns with it.
- Spin: `omega` starts at `OMEGA0 = 2 * PI / 90` (0.0698 rad/s, one turn in 90 s). Each frame: `theta += omega * dt`.
- Useful values at the inner face radius `R_IN = 1400`: rim speed `omega * R_IN` = 97.7 m/s; spin gravity `omega^2 * R_IN` = 6.82 m/s².

## 2. The plant (all sizes in metres)

| part | frame | shape and position | notes |
|---|---|---|---|
| ring floor (inner face) | ring | cylinder shell, inner radius `R_IN = 1400`, outer radius `R_OUT = 1520`, along Z from −110 to +110 | 48 identical segments of 7.5° each, built once and instanced (one InstancedMesh per material) |
| ring side rims | ring | on both edges (z = ±110), a wall rising inward from radius 1400 to 1360 (40 m tall), 12 m thick | part of the segment |
| ribs | ring | every segment: one rib across the floor, 8 m wide, 6 m tall | visual and small collision box |
| grinder blocks | ring | in every 4th segment, starting at segment 2 so they stay off the drives (12 blocks; 2026-12-14 fix): a box 90 (along the circle) × 60 (height, toward the axis) × 120 (along Z), standing on the floor at z = 0 | obstacles; dull grey with hazard stripes |
| spokes ×4 | ring | truss beams with a 60 × 60 square section, from radius 420 to 1400, at ring angles 45°, 135°, 225°, 315°, in the plane z = 0 | the player must pass between them to enter the ring's inside (they sweep past) |
| collar | ring | a short cylinder around the asteroid: radius 420, along Z from −140 to +140 | the spokes meet it |
| captured asteroid | ring | rough sphere radius 380 at the origin (noise-displaced, from stage_rocks shapes scaled up) | turns with the ring |
| spin drives ×3 | ring | on the floor at ring angles 0°, 120°, 240°, z = 0: a domed housing 40 × 30 × 40 under an armoured hatch (2 doors, 40 × 40 each) | hp 40 each once the hatch is open; the hatch is not breakable |
| pads ×3 | ring | a 24 × 24 m plate on the floor beside each drive, 50 m before it along the spin direction, marked with yellow chevrons | stand on it in Assault Form for 3 s to open that drive's hatch |
| turrets ×18 | ring | 6 around each drive, on the floor and rim walls within 300 m of it | hp 12, red bolts, world style (stage_foes Turret) |
| mass driver rail | ring | a square tube along +Z from z = 420 to z = 1700, inner opening 70 × 70, wall thickness 8, made of 24 coil frames (every 53 m) joined by 4 corner rails; the sides between coil frames are open lattice (gaps 40 × 40) | it rolls with the ring (it is on the axis, so it only spins about itself) |
| muzzle | ring | the end frame at z = 1700, 110 × 110 outer, 70 × 70 opening | ore slugs come out here |
| driver core | ring | inside the rail at z = 450..490: a glowing cylinder radius 25, behind a shutter (2 doors) | the final target; the shutter opens in phase 5 |

Lights: amber work lamps #FFB040 on every segment (instanced emissive quads), green guide lamps #90FFB0 on the spokes, red lamps #FF3B2E on hostile retrofits (turrets, hatches, drones), coil frames glow cyan-white #BFEFFF while the driver is powered.

Colours: plant paint #8C8273 (warm grey), hazard yellow #D9A62E stripes, bare steel #5C5A55, hostile retrofit plates iron grey #4A4F57 with rusted red #7E2B22 and brass #A88F4C, asteroid #4A4038 with metal glints.

## 3. The asteroid belt (fixed, not in the ring frame)

- A slab: rocks are placed where `1900 < |p| < 7000` (distance from the origin) and `|p.y| < 600`, but never within 300 m of the slug lane (the line x = 0, y = 0 for z > 1700), and never within 250 m of the spawn point or of the straight line from the spawn to the origin (so the first view is clear).
- Counts: PC 900 small (radius 4 to 40, log-uniform) + 40 big (radius 80 to 160); phone 300 small + 20 big. Use a seeded random (seed 4401) so the layout is the same every run.
- Big rocks break with the thick laser (stage_rocks breakAt). Small rocks break with any laser hit of 0.5 s or one missile.
- Rock colours: #4A4038 to #6B5E52, roughness 0.9, a few instances with metallic veins (metalness 0.6 on a noise mask).
- Dust: stage_dust SpaceDust everywhere; brighter toward the sun.

## 4. Ore slugs (the threat that is never deadly)

- While the driver is powered (phases 0 to 4), every 6 s an ore slug leaves the muzzle along +Z at 1800 m/s: a glowing orange-white box 6 × 6 × 14 (#FFD9A0, bloom), with a bright streak behind it (stage_fx Streaks, 1 per slug). It is removed at z = 9000.
- Because the rail rolls with the ring, slugs always leave along +Z (the axis).
- If the player is within 60 m of a slug's path when it passes: ctx.hitPlayer(0, pos, 'slug') (shake only) and say `slug_close` the first time.
- When the player first comes within 400 m of the slug line (x² + y² < 400², z > 1700): say `slug_warn` once.

## 5. Spin gravity and standing on the ring

All in the ring frame. Let p be the player's stage-local position and q = ringFrame inverse applied to p (ring-frame position). rho = sqrt(q.x² + q.y²).

1. On the inner face zone: `rho > R_IN - 30` and `|q.z| < 110`.
2. Spin gravity (Assault Form only, in the zone): ctx.push along the outward radial direction (in stage-local axes) with magnitude `omega^2 * rho`. This makes the robot fall to the floor.
3. Standing: when Assault Form, in the zone, `rho > R_IN - (PLAYER_R + 4)` and the speed relative to the floor below 40 m/s: call `ctx.surface(point, normal, vel)` every frame with
   - point = the floor point under the player: ring-frame (q.x, q.y) scaled to radius R_IN, same q.z, converted back to stage-local;
   - normal = toward the axis: −(radial direction) in stage-local axes;
   - vel = omega × r: the floor velocity at that point = `omega * R_IN` along the tangent direction (Z cross radial).
   Ribs, pads and the tops of grinder blocks are standable too: use Collider.nearest with the ring-frame shapes and pass the shape's point, normal and vel.
4. Leaving: jump, boost, transform to cruise, or rho < R_IN − 60: call ctx.surface(null).
5. Orbit Form inside the ring: no spin gravity. Co-rotation assist: if `rho > R_IN - 120` (within 120 m of the floor), push the player's tangential velocity toward the floor velocity: `ctx.push(tangent * (omega * rho - vTangential) * 0.8)` (an acceleration of 0.8 per second toward matching). This lets the player keep pace with the floor along the ring.
6. When omega becomes 0 (phase 4 on), all of this still runs with omega = 0 (no gravity, no assist).

## 6. Collision

One Collider (stage_collide.js) with the ring-frame shapes, updated each frame:
- floor: addCylinderShell(ringFrame, R_IN, R_OUT, 110);
- rims: 48 × 2 boxes (one per segment per edge), ribs 48 boxes, grinder blocks 12 boxes, drive housings 3 boxes, pads 3 boxes (thin), turrets 18 boxes;
- spokes: 4 capsules (from radius 420 to 1400, r = 42 to cover the square section);
- collar: 1 capsule along Z (−140 to +140, r 420); asteroid: 1 capsule with a = b = origin, r 380;
- rail: 4 wall boxes along the tube (each 1280 long), but leave the lattice gaps open: model each side wall as 24 thin frame boxes (the coil frames) plus 2 corner rails, so the player can fly out through the gaps;
- muzzle: 4 boxes; core and shutter: 1 box.
Each frame: if Collider.push(p, PLAYER_R, out) → ctx.push(out * 60) and, if the depth is over 2 m, ctx.hitPlayer(0, p, 'bump') (shake only). Only test shapes whose bounding sphere is within 300 m of the player (precompute bounding spheres; that is the 400-shape budget of 73 §6).
Beams: game.beam uses Collider.ray first; a beam stops at the first plant surface.

## 7. Flow (no fail; advance by place and destruction)

| phase | starts when | what happens | trigger keys | typical time |
|---|---|---|---|---|
| 0 arrive | episode start | Spawn at (2600, 300, 7600), yaw facing the ring centre (look at the origin). Wingmen in formation. The ring turns, slugs fire every 6 s. After 4 s Mio scans: outline ping (stage_outline) on the 3 drives and the core for 4 s, markers on the drives. | `start`, `mio_scan` | 0–20 s |
| 1 belt | the player passes |p| < 6500 | 2 drone waves hidden behind big rocks: 8 swarm, then 10 swarm (HOSTILE.swarm numbers), the second when the first is down to 2 or after 45 s. Rin stops on a big rock 900 m behind the player and snipes swarm (rinFoes = swarm). The first big rock the player splits: say `rock_split`. | `belt_enter`, `swarm`, `rin_snipe` (first Rin kill), `rock_split`, `slug_warn`, `slug_close` | 90–150 s |
| 2 enter | the player is within 2200 m of the origin | The way in: through the open space between the collar (r 420) and the floor (r 1400), crossing the plane z = 0 is blocked only by the 4 spokes sweeping. The bar shows the time until the next spoke passes the marker gap (Mio's count: `ctx.bar.set(1 - t/22.5, 'SPOKE')`, where t = time since the last spoke passed the gap angle). Haru goes first through the gap right after a spoke passes (holdWing on a path through the gap). Marker: the gap on the side facing the player. | `ring_close`, `spoke_timing`, `haru_in` | 20–40 s |
| 3 drives | the player is inside the ring (R_IN − 400 < rho < R_IN and |q.z| < 110) | Turrets wake. Markers on the 3 pads. For each drive: stand on its pad in Assault Form for 3 s (bar 'HATCH'), the hatch doors slide open over 2 s, then the drive can be destroyed (hp 40). Each drive destroyed: `omegaTarget -= OMEGA0 / 3`, and omega eases to omegaTarget over 6 s (`omega += (omegaTarget - omega) * (1 - exp(-dt / 2))`); sparks along the floor seams; a deep grinding sound. Order of drives: any. Haru stays near the player's drive and draws turret fire (holdWing 120 m above the floor, wingShot at turrets). | `inside_ring`, `spin_gravity` (first time standing), `pad_hold` (first pad), `hatch_open` (first), `drive_down` ×3 | 150–240 s |
| 4 stopped | omega < 0.001 after the third drive | Omega = 0. The ring stops with a shudder (shake 0.4 for 1 s). Lamps flicker to emergency red-amber. A last wave: 8 swarm from the hub. The driver still fires (own power): coil frames glow brighter. Marker on the muzzle (z = 1700). | `ring_stop`, `rail_seen` | 40–70 s |
| 5 rail | the player enters the muzzle opening (|q.x| < 35, |q.y| < 35, q.z < 1700) | Slugs stop (the driver charges). Coil frames light in sequence toward the core (a chase light). 6 flak pods inside the rail (2 per 400 m, hp 8). When the player is within 300 m of the core, the shutter opens over 1.5 s (`core_open`). A thick-laser hit on the open core: `core_hit`. A thin laser or missile on the core only makes sparks. | `rail_enter`, `core_open`, `core_hit` | 40–80 s |
| 6 out | core hit | 12 s of chain explosions walking from the core outward along the coil frames (one frame every 0.5 s). The player flies out through any side gap or back out the muzzle. Marker: nearest gap. Then the plant goes dark, the asteroid slowly drifts free of the collar (moves 2 m/s along −Z), dust settles. When the player is 1500 m from the rail: say `finish`, end card. | `finish` | 30–45 s |

`idle_hint`: no progress for 40 s in a phase (once per phase).

Dev: `?stagephase=0..6` puts the player at that phase's start (phase 3: standing on pad 1; phase 5: at the muzzle).

## 8. Wingmen

| who | where | what |
|---|---|---|
| Haru (0) | phase 1: formation, shoots swarm with wingShot. Phase 2: goes through the spoke gap first. Phase 3: 120 m above the floor near the player's current drive, shoots turrets. Phase 5: waits at the muzzle. | decoy, never hit |
| Rin (1) | phase 1 to 4: on a big rock 900 to 1100 m from the player (holdWing goal = that rock's surface), outside the ring | snipes swarm only (rinFoes = alive swarm units outside the ring) |
| Mio | voice | scan, pad and drive markers, spoke count bar, core marker |

## 9. Radio trigger keys (lines by ChatGPT later)

| trigger | when | expected speakers |
|---|---|---|
| start | phase 0 | CTRL, AI |
| mio_scan | the scan ping | AI |
| belt_enter | phase 1 starts | L2 |
| swarm | the first drone wave appears | AI, L2 |
| rin_snipe | Rin's first kill | L3 |
| rock_split | the player splits the first big rock | L2 |
| slug_warn | the first time near the slug line | AI |
| slug_close | a slug passes within 60 m of the player | L2 |
| ring_close | phase 2 starts | CTRL |
| spoke_timing | the spoke bar appears | AI |
| haru_in | Haru goes through the gap | L2 |
| inside_ring | phase 3 starts | AI |
| spin_gravity | the first time standing on the floor | AI |
| pad_hold | the first pad hold starts | AI |
| hatch_open | the first hatch opens | AI |
| drive_down | each drive destroyed (1st, 2nd, 3rd) | L2, AI, CTRL |
| ring_stop | the ring stops | CTRL, L2 |
| rail_seen | the muzzle marker appears | AI |
| rail_enter | the player enters the rail | L2 |
| core_open | the shutter opens | AI |
| core_hit | the thick laser hits the core | L3 |
| finish | the end | CTRL, L2, L3, AI |
| idle_hint | no progress for 40 s | AI |

## 10. Measurement points

1. (2600, 300, 7600) looking at the ring (establishing; art M1)
2. inside the belt at (1500, 100, 4200) looking at a big rock with the ring behind (M2)
3. at the spoke gap, 200 m from a passing spoke (M3)
4. standing on pad 1 looking along the floor curving up into the sky (M4)
5. inside the rail at z = 1200 looking toward the core (M5)
6. outside a side gap during the chain explosions (M6)

## 11. Budget split (PC / phone)

| part | draw calls | triangles |
|---|---|---|
| ring segments (instanced per material: plate, rim, rib, lamps) | 8 / 4 | 600 k / 90 k |
| grinder blocks, drives, hatches, pads | 6 / 4 | 80 k / 15 k |
| spokes, collar, asteroid | 4 / 3 | 250 k / 40 k |
| rail and muzzle (instanced coil frames) | 4 / 3 | 150 k / 25 k |
| rocks (6 shapes × 3 LOD, only non-empty drawn) | 18 / 12 | 700 k / 120 k |
| turrets, flak pods, swarm, slugs | 6 / 4 | 60 k / 15 k |
| particles and dust | 10 / 5 | 6000 / 1200 particles |
| outline | 2 / 1 | — |
| total | about 58 / 36 | about 1.8 M / 0.3 M |

## 12. Files (G19; edit only these)

- `stage/millring/millring_dest.js`: build() per 60 §4 and 73 §2; perfPoints.
- `stage/millring/millring_plant.js`: the ring, segments, spokes, collar, asteroid, rail, drives, hatches, pads, lamps; damage and stop states; the collider shapes.
- `stage/millring/millring_belt.js`: the rock field and dust (with stage_rocks, stage_dust).
- `stage/millring/millring_game.js`: `MillringGame`: phases, spin, spin gravity and standing, co-rotation assist, slugs, foes, wingmen, radio triggers, dev jump.
- Tests in `roman/tests/stage/millring/`, view page `millring_view.html` there.
