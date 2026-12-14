# 宇宙ステージ2：軌道エレベーター（LONG LINE・仮）設計書

- 本人（2026-12-14）：「メインは宇宙」「追加ステージ３つ採用」「モデルが低いAIでも作れるように丁寧に書いていってね」
- ひとことで：宇宙の駅から地球へ垂れ下がる長いリボン（軌道エレベーター）を、敵の切断機から守りながら下っていく話。下るほど地球が大きくなり、最後は大気のふちが青く光る所まで降りる。宇宙と地上をつなぐ話。
- 流れ（約9分、失敗なし）：
  1. 駅を守る（敵の小型機2波）。
  2. リボンに沿って降り、張り付いた切断機3台を壊す。切断機は硬い正面を自機に向けて回るので、回り込むか、人型でリボンに立って背中の排熱口を撃つ。
  3. ブレーキが壊れて暴走する昇降かごを追いかけ、止め金4つを撃ってブレーキを効かせる。
  4. 残りの切断機2台。
  5. 下の終点にしがみつく巨大な掘削機。脚の留め具6つのうち4つを撃つと体が振れて腹の炉が見え、極太レーザー。掘削機は地球へ落ちて、流れ星のように燃え尽きる。
- 僚機：ハル（暴走かごの横に並んで飛ぶ、切断機の気を引く）、リン（遠くから護衛の小型機を一撃で落とす）、ミオ（切断機の位置、高度の読み上げ）。
- 終わり方：今は終了カード。EMBER LINE の降下演出（G7）が仕上がったら、そのまま大気へ降りて洋上ステージ（70）の空へつなげられる（73 §2 と 60 の entry）。
- 共通の決まり：`60_stage_common.md`、`73_space_stage_common.md`。絵：D5（`79`）。作る指示書：G20（`80`、G14 と G18 のあと）。

The rest is the build spec. English on purpose. Every number here is the value to use; do not change numbers unless a test proves one wrong (then write it in ASSUMPTIONS.md).

## 1. Frames and units

- Stage id `tether`, base [0, 0, 360000], radius 16000, gravity 0, `ground` returns null, `space: true`.
- Stage-local metres. Local −Y points at the Earth (the space backdrop already draws the Earth below −Y).
- The ribbon hangs along the Y axis from y = 0 (station) to y = −12000 (lower terminal). Its flat faces point to +Z and −Z.
- Game altitude (shown to the player and sent to the backdrop): `altKm(y) = 400 - 300 * clamp(-y / 12000, 0, 1)`, so 400 km at the station and 100 km at the terminal. Each frame: `ctx.space.altitude(altKm(player.y))`.
- A "node" is a stabiliser block on the ribbon. Nodes at y = −2000, −4000, −6000, −8000, −10000.

## 2. The structures (all sizes in metres, all fixed unless "moves" is written)

| part | shape and position | notes |
|---|---|---|
| ribbon | a flat strip: x from −15 to +15, z from −1 to +1, y from −12000 to 0. Two guide rails along both edges (x = ±15), 3 × 3 section, silver. | Draw in 48 sections of 250 m (instanced), with LOD: near sections show rail bolts and seams, far ones are flat. |
| ribbon lights | blue-white lamps #CFE8FF every 100 m on both rails; a chase pattern moves downward at 400 m/s | instanced emissive quads |
| station (top) | centre (0, 150, 0): a hub box 300 × 160 × 300, 4 docking arms (box 200 × 30 × 30) at 90°, 2 hangar mouths (40 × 30) facing ±X, a big reel housing (box 120 × 80 × 60) where the ribbon leaves at y = 0 | civilian: white-grey #D8DCE0 with orange #E87A2E bands, many small windows (emissive dots) |
| nodes ×5 | at each node y: a box 120 × 40 × 40 across the ribbon (x −60..60), with 4 fins (box 80 × 4 × 40) on its ends | grey with orange bands; standable tops |
| climber car (moves) | a box 60 (x) × 80 (y) × 40 (z) wrapped around the ribbon, gripping both rails; centre starts at (0, −7000, 0) | civilian white-orange; 4 brake bolts (see §5) |
| terminal (bottom) | centre (0, −12100, 0): a platform box 240 × 60 × 240 with a bumper ring (4 boxes) at y = −11850 above it | grey-white; the anchor drill clings to it |
| cutters ×5 (move slowly) | crawler units on the ribbon: body box 40 × 30 × 24 on the +Z face, an armoured front shield (box 44 × 34 × 6) and a glowing vent on the back | hostile: iron grey, rusted red, brass, red lamps; positions in §4 |
| anchor drill (boss) | a spider-like machine 260 wide clamped around the terminal: body box 120 × 60 × 120 at (0, −11960, 0), 6 legs (each 2 boxes, upper 90 long, lower 110 long) reaching the terminal edges, a clamp at each foot | hostile; §6 |

Colours: ribbon carbon #1E2228, rails silver #B8BEC6, civilian white #D8DCE0, civilian orange #E87A2E, hostile iron grey #4A4F57, rusted red #7E2B22, brass #A88F4C, red lamps #FF3B2E, vents and the boss core hot orange #FF8A3D, brake bolts glowing yellow #FFD24A.

Backdrop: as the player goes down, `ctx.space.altitude` makes the Earth bigger. Below y = −9000, add the atmosphere glow: `ctx.space.tint(0x9FD0FF, k)` with `k = 0.25 * clamp((-y - 9000) / 3000, 0, 1)` (a faint blue haze toward the bottom of the screen; G18 applies it).

## 3. Collision

- Ribbon, rails, nodes, station, terminal: fixed axis-aligned boxes, added with `ctx.addBoxes` at start. Split the ribbon into 48 boxes of 250 m so the world's box tests stay cheap.
- Climber car: a mover (60 §7) with its box; it only moves in Y.
- Cutters: each a mover with 2 boxes (body, shield); they move in Y at 3 m/s and turn their shield (see §4). Because they turn, their shield box is recomputed as an axis-aligned box around the turned shield each frame (it is small, so this is fine).
- Anchor drill: a Collider (stage_collide.js) with a box for the body and 2 capsules per leg (the legs move in phase 5).
- Collision response as in other stages: push out (ctx.push(out * 60)) and, for depths over 2 m, ctx.hitPlayer(0, p, 'bump').

## 4. Cutters

- Placement: cutter 1 at y = −2300, cutter 2 at y = −4300, cutter 3 at y = −6300 (phase 2); cutter 4 at y = −8800, cutter 5 at y = −10600 (phase 4). All on the +Z face, x = 0, body centre z = +13.
- Crawl: down the ribbon at 3 m/s (visual: sparks where the blade touches the ribbon, a glowing cut line 0.5 m long behind it).
- Shield: it turns about the Y axis to face the player. Let `a` = the angle from the cutter to the player in the XZ plane, `s` = the shield's current angle. Each frame: `s += clamp(wrapPI(a - s), -0.8 * dt, 0.8 * dt)` (turns at most 0.8 rad/s). The shield blocks beams and missiles that arrive within ±50° of its facing. The vent is on the opposite side.
- Damage: the vent has hp 20. Beams and missiles hit the vent only from outside the ±50° shield arc. Thick laser: if it hits the shield it knocks the cutter's shield angle 90° away (it spins round), say `shield_spin` the first time; it does not destroy it.
- Ways to win (all work): circle round faster than 0.8 rad/s; fire homing missiles from the side so they curve to the vent; let Haru draw the shield (the shield turns toward whoever is nearer, player or Haru, when Haru is within 300 m); or stand on the ribbon in Assault Form (§7) behind it and shoot.
- Destroyed: the cutter lets go, tumbles away in −Z with sparks, explodes after 2 s.

## 5. The runaway climber car (phase 3)

- Start: the car breaks loose from y = −7000 (alarm lights flash orange, say `car_loose`).
- Motion (Y only): `vy -= 20 * dt` (accelerates downward) with `vy` clamped to −260 m/s, until brakes act.
- Brake bolts ×4: on the car's ±X sides, 2 per side, at car-local (±31, ±25, 0), glowing yellow; hp 6 each (one missile or 0.3 s of thin laser). They are not hostile: Rin never shoots them (not in rinFoes); they are lockable (in foes with `stage: true, rin: false`).
- Each bolt destroyed adds braking: `brake = 15 * boltsDown` m/s² upward. With all 4: the car slows at 60 m/s² and stops; say `car_stop`. Then it holds where it stopped.
- If it reaches the bumper ring at y = −11850 before 4 bolts are down: it hits the bumpers, stops with a shake and sparks, say `car_bumper` (no fail; the stage goes on).
- Escort: 6 swarm drones fly alongside the car (follow its y, 80 to 200 m from the ribbon); Rin snipes them (rinFoes = these swarm).
- Haru flies beside the car at the same speed on the −X side (holdWing goal = car position + (−90, 0, 0), moving with it) and fires at escorts.
- The car can be stood on in Assault Form: its top face (normal +Y) or its sides; ctx.surface with vel = (0, vy, 0).

## 6. The anchor drill (phase 5)

- 6 foot clamps on the terminal edges, at angles 0°, 60°, ..., 300° around the Y axis, radius 115 from the centre, y = −12070. Each clamp hp 15, glowing orange seams.
- Each clamp destroyed: that leg lifts off the terminal (lower leg swings outward over 1.5 s), shake 0.2. Say `clamp_off` for the first and the fourth.
- After 4 clamps: the body swings out on the remaining 2 legs: it rotates 70° about the axis through those two feet over 3 s, so its belly (−Y face, then facing sideways) shows a core (sphere radius 18, hot orange, pulsing) behind 2 sliding doors that open over 1.5 s. Say `core_open`.
- The core takes damage only from the thick laser; one thick-laser hit: say `core_hit`, the drill lets go entirely.
- Fall: it drops toward the Earth (−Y) accelerating at 12 m/s²; after 3 s its underside glows orange (entry heat, emissive ramp), after 6 s it is a bright streak with a trail (stage_fx Streaks with long life), visible until y = −16000 where it is removed. Say `drill_burn` when the glow starts.
- While clamped, the drill's 2 turrets (on its back, hp 10) fire red bolts.
- Thin lasers and missiles on the body: sparks only.

## 7. Standing on things (Assault Form, ctx.surface of 73 §3)

- Ribbon faces: when Assault Form, |x| < 15, |y| within the ribbon, and |z| < 1 + PLAYER_R + 4 on the +Z side (or −Z side): point = (x, y, ±1), normal = (0, 0, ±1), vel = (0, 0, 0). Movement then walks along the ribbon face ("up" is +Z or −Z, the Earth is to the side). Leaving: jump, boost, transform, or moving past the rails' edge.
- Node tops (normal +Y), station arms and hub tops (normal +Y), the car (§5), the terminal top (normal +Y): use the box face nearest the player.
- Say `ribbon_stand` the first time the player stands on a ribbon face.

## 8. Flow (no fail; advance by place and destruction)

| phase | starts when | what happens | trigger keys | typical time |
|---|---|---|---|---|
| 0 arrive | episode start | Spawn at (700, 350, 1200), facing the station. Wingmen in formation. After 4 s Mio scans: outline ping on the 5 cutters (seen far below as red dots) and markers on cutters 1 to 3. The altitude readout shows 400 km. | `start`, `mio_scan` | 0–20 s |
| 1 station | 6 s after start | 2 swarm waves from the station's hangars (8, then 10; second when the first is down to 2 or after 45 s). Rin hangs back above the station (holdWing goal (0, 600, 0)) and snipes. | `swarm`, `rin_snipe` (first Rin kill), `station_clear` | 60–100 s |
| 2 down 1 | station waves done | Marker on cutter 1, then 2, then 3. Altitude callouts at 350, 300, 250 km (`alt_call` each). Haru draws shields when near. | `go_down`, `cutter_seen` (first within 600 m), `shield_turn` (first time the shield turns to the player), `shield_spin`, `ribbon_stand`, `cutter_down` ×3, `alt_call` ×3 | 120–180 s |
| 3 car | the third cutter destroyed | The car breaks loose (§5). Marker on the car, bar = brake bolts down (0..4). | `car_loose`, `bolt_hit` (first bolt), `car_stop` or `car_bumper` | 40–80 s |
| 4 down 2 | the car stopped (either way) | Markers on cutters 4 and 5. Altitude callouts at 200 and 150 km. Atmosphere glow begins below y = −9000. | `cutter_down` ×2 (4th and 5th), `alt_call` ×2, `glow_seen` (first time below −9000) | 60–100 s |
| 5 drill | both cutters 4 and 5 destroyed | Marker on the drill. Clamps (§6). | `drill_seen`, `clamp_off` ×2, `core_open`, `core_hit`, `drill_burn` | 60–120 s |
| 6 end | 10 s after `drill_burn` | The ribbon's lights run a full chase upward (one pulse from bottom to top in 6 s). Camera free; the player looks up the ribbon to the station far above. After 8 s: say `finish`, end card. | `finish` | 15–20 s |

`idle_hint`: no progress for 40 s in a phase (once per phase).

Dev: `?stagephase=0..6` (phase 2: at (0, −1700, 300); 3: beside the car at y −7000; 4: (0, −8300, 300); 5: (0, −11600, 400); 6: same as 5 with the drill gone).

## 9. Wingmen

| who | where | what |
|---|---|---|
| Haru (0) | phase 1: formation. Phase 2 and 4: 250 m from the next cutter on the side away from the player, so the shield may turn to him. Phase 3: beside the car (§5). Phase 5: circles the drill at 300 m, wingShot at its turrets. | decoy, never hit |
| Rin (1) | phase 1: above the station. Phase 2 to 5: 900 m above the player on the ribbon's −Z side | snipes swarm only (rinFoes = alive swarm) |
| Mio | voice | scan, markers, altitude callouts, bolt bar |

## 10. Radio trigger keys (lines by ChatGPT later)

| trigger | when | expected speakers |
|---|---|---|
| start | phase 0 | CTRL, AI |
| mio_scan | the scan ping | AI |
| swarm | the first wave | L2 |
| rin_snipe | Rin's first kill | L3 |
| station_clear | both station waves down | CTRL |
| go_down | phase 2 starts | CTRL, L2 |
| cutter_seen | the first cutter within 600 m | AI |
| shield_turn | the first time a shield turns to the player | AI |
| shield_spin | the first thick laser on a shield | L2 |
| ribbon_stand | the first time standing on the ribbon | AI |
| cutter_down | each cutter destroyed (1st to 5th) | L2, AI, L3, L2, AI |
| alt_call | altitude 350, 300, 250, 200, 150 km | AI |
| car_loose | the car breaks loose | CTRL, AI |
| bolt_hit | the first bolt destroyed | AI |
| car_stop | the car stops by its brakes | L2 |
| car_bumper | the car stops on the bumpers | L2 |
| glow_seen | the first time below y −9000 | L3 |
| drill_seen | the drill marker appears | AI |
| clamp_off | the first and the fourth clamp | L2, AI |
| core_open | the core shows | AI |
| core_hit | the thick laser hits the core | L3 |
| drill_burn | the falling drill starts to glow | CTRL, L2 |
| finish | the end | CTRL, L2, L3, AI |
| idle_hint | no progress for 40 s | AI |

## 11. Measurement points

1. (700, 350, 1200) looking at the station and the ribbon going down (art T1)
2. (60, −4200, 160) looking at cutter 2 on the ribbon (T2)
3. standing on the ribbon face at y −6100 looking down the ribbon toward the Earth (T3)
4. beside the falling car at y −9000 (T4)
5. (0, −11700, 350) looking at the drill (T5)
6. (0, −11500, 200) looking down at the burning streak (T6)

## 12. Budget split (PC / phone)

| part | draw calls | triangles |
|---|---|---|
| ribbon sections (instanced, 3 LODs) and rails | 6 / 3 | 300 k / 50 k |
| ribbon lights (instanced quads) | 1 / 1 | 10 k / 4 k |
| station | 10 / 5 | 400 k / 60 k |
| nodes and terminal (instanced nodes) | 4 / 3 | 120 k / 20 k |
| car | 3 / 2 | 40 k / 8 k |
| cutters (instanced per part) | 4 / 3 | 50 k / 10 k |
| anchor drill | 8 / 4 | 250 k / 40 k |
| swarm, turrets, bolts | 4 / 3 | 40 k / 10 k |
| particles (sparks, cut lines, entry streak, explosions) | 8 / 4 | 6000 / 1200 particles |
| outline | 2 / 1 | — |
| total | about 50 / 29 | about 1.2 M / 0.2 M |

## 13. Files (G20; edit only these)

- `stage/tether/tether_dest.js`: build() per 60 §4 and 73 §2; perfPoints.
- `stage/tether/tether_build.js`: ribbon, rails, lights, station, nodes, terminal, car, cutters, drill (meshes and boxes).
- `stage/tether/tether_game.js`: `TetherGame`: phases, altitude and glow, cutters and shields, car physics and bolts, drill clamps, swing, core and fall, standing, wingmen, radio triggers, dev jump.
- Tests in `roman/tests/stage/tether/`, view page `tether_view.html` there.
