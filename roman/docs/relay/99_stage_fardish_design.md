# 地上ステージ4：月の裏の電波望遠鏡（FAR DISH・仮）設計書

- 本人（2026-12-14）：「どんどん設計して」「モデルが低いAIでも作れるように丁寧に書いていってね」。リンの狙撃（user's words）「一瞬　一撃　遠く　爆発でわかる」。案は `96` の案4。
- ひとことで：月の裏側のクレーターに白いお椀型のアンテナが何十も並ぶ。敵が6基を乗っ取って妨害電波を出し、母艦の通信と自機の照準の印を乱している。星だけの黒い空の下、低い重力で跳ねながら、妨害アンテナを1基ずつ黙らせ、中央の大アンテナの受信機を極太レーザーで止める。最後に、クレーターの縁の向こうから地球が昇る。
- 流れ（約8分、失敗なし）：
  1. クレーターの外の平原を低く飛んでくる。縁を越えると、白いお椀が並ぶ谷が一気に見える。
  2. 縁を越えると妨害が始まる：敵の姿がちらつき、目標の印がふらつく。
  3. 妨害アンテナ6基：それぞれの制御小屋の前の台に人型で3秒立つと（ミオが乗っ取り返す）そのアンテナが止まり、まわりの妨害が晴れる。ハルが先に妨害の中へ飛び込み、ハルの近くの敵は見えるようになる。低い重力で、お椀の縁から縁へ大きく跳べる。
  4. 6基止めると中央の大アンテナの砲台が目を覚ます。リンがクレーターの縁の上から砲台を1基ずつ落とす。受信機のおおいが開いたら極太レーザー。
  5. 妨害が晴れ、星がくっきりする。クレーターの縁の向こうから地球がゆっくり昇って終わり。
- 地球の見え方：月の裏なので、終わりまで地球は出さない。終わりの場面だけ、縁の向こうから昇る演出（§2）。
- 僚機：ミオが主役（妨害を晴らす・乗っ取り返す）。ハル（妨害の中へ先に飛び込み、近くの敵を見えるようにする）。リン（縁の上から、受信機を守る砲台を一撃ずつ）。
- 暗い場面だが、海・嵐・水中ではない。地面は明るい灰色、太陽は低く強い。
- 共通の決まり：`60_stage_common.md`（地上ステージのキット G14）。宇宙の部品は使わない。絵：D9（`92` の RUN 10、2026-12-14 発注）。作る指示書：G31（`104`）。

The rest is the build spec. English on purpose. Every number here is the value to use; do not change numbers unless a test proves one wrong (then write it in ASSUMPTIONS.md).

## 0. Concept art notes (art D9, M1 to M6)

Where an image and this design disagree, this design wins:
- The number and spacing of dishes in M1, M2 and M6 are only for the picture. Use the 36 dishes and the layout of section 3.
- Parked craft, rovers, walkers and road traces (M4, M5, M6) are not in the stage; do not build them. Huts and pads follow section 3.
- M5 shows the receiver low in the bowl. Put it at the focus as section 3 says, inside the 4-petal housing.
- Use the images for the grey regolith and crater walls, the white dishes with blue trim, the red jamming haze (M2, M3), the pad (M3), the rim-to-rim leap (M4) and the Earth low on the horizon (M6).

## 1. Coordinates and scale

- Stage id `fardish`, base [−360000, 0, −360000], radius 9000, `gravity: 1.0` (ground stages use 3.0; this is low gravity, so AF jumps go about 3 times higher and fall slowly). Ground stage per 60 §4 (stage renderer, `ground`, `boxes`/`boxesAt`, `fog` with far = 60000 so it does nothing visible: there is no air).
- Stage-local metres, +Y up. Crater centre = local origin.
- Sun: low and hard, elevation 12°, from local direction `normalize(0.6, 0.21, −0.77)`: long black shadows across the crater floor. Sun colour #FFFFFF, intensity high; ambient very low (#20242A, 0.15); no sky light (black sky). Shadows on PC (one cascade over 3 km around the player), blob shadows on phone.
- Sky: black #000000 with stars in the stage scene: 3000 points on PC, 1200 on phone (seed 6202), sizes 1 to 3 px, a few tinted blue-white and orange; a sun disc (additive sprite, apparent 0.55°). No Earth until phase 4 (section 2).

## 2. Terrain and the Earth

Height `h(r, θ)` (r = distance from the origin in XZ, θ = atan2(z, x)):
- floor: r < 2600: `h = 0 + 4 · noise(x/60, z/60)` plus small craterlets (seed 6203: 40 bowls of radius 20 to 80, depth 0.2 × radius, not within 60 m of a dish).
- wall: 2600 ≤ r < 3200: `h = 420 · smoothstep(2600, 3200, r)` plus terraces: add `25 · sin(r/38)` faded by `sin(π · (r − 2600) / 600)`.
- rim: 3200 ≤ r < 3400: `h = 420 + 20 · noise(θ · 40)`.
- outer slope: 3400 ≤ r < 4600: `h = 420 − 270 · smoothstep(3400, 4600, r)`.
- plain: r ≥ 4600: `h = 150 + 60 · fbm(x/900, z/900)` with scattered small craters (seed 6204).
- Rin's ridge: on the rim at θ = 270° (−Z side), a raised block 200 m wide rising 40 m above the rim: Rin's sniping spot at (0, 470, −3300).
- `ground(lx, lz, ly)` returns `h`, or the top of a dish, hut, pad or tripod foot where the player is over one (from `game.groundAt`).
- Colours: regolith #8A8781 (lit) to #5E5B57, darker #3E3C3A in craterlets; roughness 1; a fine grain normal map (code noise); the sun-facing crater wall brighter.

The Earth (phase 4 only): a sphere in the stage scene, radius 1000, at 60 km from the origin in direction azimuth 180° (−X) — so its apparent size is about 1.9°, like the real Earth from the Moon. Day side toward the sun, blue #3A7BD5 seas, white #FFFFFF clouds (code noise), a thin blue limb glow. It starts at elevation −3° (hidden behind the rim, `visible = false` before phase 4) and rises to +4° over 25 s with smoothstep.

## 3. The dishes (all sizes in metres)

| part | where | shape | notes |
|---|---|---|---|
| small dishes ×36 | 3 rings: r 900 (8 dishes), r 1500 (12), r 2100 (16); ring k dish i at angle `i · 360° / count + (k · 7.5°)` | a paraboloid bowl 60 across, 12 deep, on a pedestal 20 tall (a cylinder r 4 and a yoke), bowl tilted 35° toward the sky in the dish's own random azimuth (seed 6205) | white #E8ECEE, grey struts #9A9EA3, a small feed horn on 3 thin legs. Instanced (one InstancedMesh per part) |
| control huts ×36 | 40 m from each dish toward the origin | box 20 × 10 × 14, a window strip, an antenna mast | beige-grey #B8B2A6 |
| pads ×36 | 14 m beside each hut, on the ground | 16 × 16 plate, 0.6 thick, yellow chevrons | only the jammers' pads do anything |
| jammers ×6 | the ring-3 dishes with i = 0, 3, 5, 8, 11, 13 | the same dish, plus iron-grey retrofit plates #4A4F57, red lamps #FF3B2E, and a pulsing red haze (additive sprite) at the feed horn | silenced: lamps off, a green lamp #90FFB0 on the hut |
| central dish | at the origin | a paraboloid bowl 320 across, 70 deep, on a ring base 40 tall; the bowl faces straight up | white with panel lines; its surface is standable |
| tripod | 3 legs from the central dish's rim (at 0°, 120°, 240°) to the focus | legs capsule r 3 | |
| receiver | the focus at (0, 135, 0) (focal length 160² / (4 · 70) = 91 m above the bowl bottom at y 40) | a drum r 18, 30 tall, inside an armoured housing (4 petals that open) | the final target |
| central turrets ×8 | on the central dish's ring base, every 45°, at r 172, y 40 | stage_foes Turret | hp 12, asleep until phase 3 |

## 4. The jamming

- Jam strength at the player: `J = max over unsilenced jammers of smoothstep(1400, 600, distance in XZ to that jammer)`; in phase 1 and 2 also `J = max(J, 0.35)` anywhere inside the rim (r < 3200) while at least 3 jammers are unsilenced.
- Effects (all stage-side, no change to main.js):
  1. Stage foes flicker: each frame each foe is drawn with probability `1 − 0.7 · J`, except foes within 300 m of Haru (always drawn; "Haru finds them").
  2. The stage marker wanders: `ctx.marker` position + noise offset of up to `80 · J` m (smooth noise, 2 Hz).
  3. A faint scan-line overlay in the stage render (a full-screen quad with horizontal bands, opacity `0.12 · J`), never strong enough to hide the ground.
  4. Radio: lines still play (the host's radio is not jammed); only the visuals above.
- Silencing: stand on a jammer's pad in Assault Form for 3 s (bar 'OVERRIDE', Mio's hack). Then the jammer is silenced (its effect gone), say `jammer_off`.

## 5. Hostiles

- Gun pods: 12 (2 near each jammer, on the ground 60 to 120 m from it), stage_foes GunPod, hp 10, red bolts. Awake from phase 1.
- Swarm: phase 1: 8 rise from behind dishes; phase 2: after the 2nd and the 4th jammer silenced, 8 each; phase 3: 6 from the central dish.
- Central turrets: section 3, asleep until phase 3.
- Hits on the player only shake.

## 6. Flow (no fail; advance by place and destruction)

| phase | starts when | what happens | trigger keys | typical time |
|---|---|---|---|---|
| 0 arrive | episode start | Spawn at (0, 300, 5600) facing the origin (yaw toward −Z): low over the plain, the rim ahead hides the crater. Wingmen in formation. Haru climbs ahead over the rim first. | `start`, `haru_over` (Haru crosses the rim) | 0–25 s |
| 1 rim | the player passes r < 3400 | The crater opens below: 36 dishes, the central dish, long shadows. Jamming starts (section 4). Mio: outline ping on the 6 jammers is attempted and comes out broken (outline flickers for 2 s). 8 swarm. Markers: the nearest unsilenced jammer (wandering by J). | `crater_seen`, `jam_on`, `swarm` | 20–40 s |
| 2 jammers | phase 1 swarm down, or 40 s | Silence 6 jammers in any order (section 4). Haru flies to the nearest unsilenced jammer ahead of the player and circles it at 120 m (holdWing), shooting gun pods. Each jammer silenced: `jammer_off` (1st to 6th); the 3rd: `half_clear`. | `low_gravity` (the first AF jump higher than 60 m), `pad_hold` (first pad), `jammer_off` ×6, `half_clear` | 180–260 s |
| 3 receiver | all 6 silenced | J = 0. Central turrets wake. Rin goes to her ridge (0, 470, −3300) and snipes one central turret every 6 s (rinFoes = central turrets). 6 swarm. When 4 turrets are down or after 60 s: the receiver housing opens over 2 s (`housing_open`). A thick-laser hit on the open receiver: `core_hit`. A thin laser or missile only makes sparks. | `turrets_wake`, `rin_snipe` (first), `housing_open`, `core_hit` | 60–100 s |
| 4 earthrise | core hit | The receiver bursts (sparks, a ring of light across the central bowl); all jammer red haze and scan lines gone; stars sharpen (star size +0.5 px). After 3 s the Earth rises over the rim at −X over 25 s. Wingmen form up beside the player. Marker: none. When the Earth reaches +4°, or the player is above y 1500: say `finish`, end card. | `receiver_down`, `earthrise`, `finish` | 30–40 s |

`idle_hint`: no progress for 40 s in a phase (once per phase).

Dev: `?stagephase=0..4` puts the player at that phase's start (phase 2: standing beside the first jammer's pad; phase 3: 600 m from the central dish; phase 4: above the central dish with the receiver destroyed).

## 7. Collision

- Terrain: `ground(lx, lz, ly)` (section 2).
- Boxes (static, from build): huts 36, dish pedestals 36 (a box 10 × 20 × 10 each), dish bowls 36 (a box around each bowl's lower half, 50 × 14 × 50; the bowl rim is grazable), central dish: 16 boxes around the bowl's rim and a ring of 8 boxes for the base, tripod legs: 3 capsules (from the game's Collider), receiver housing: 1 box.
- Standable: hut roofs, pads, dish bowls' upper rims (a flat ring at the rim height), the central dish bowl (its inner surface: `game.groundAt` returns the paraboloid height `y = 40 + 70 · (r/160)²` for r < 160 at the centre), tripod tops: not standable.
- Grazing works as today on thin boxes (dish rims, legs).

## 8. Wingmen

| who | where | what |
|---|---|---|
| Haru (0) | phase 0–1: ahead of the player, over the rim first. Phase 2: the nearest unsilenced jammer ahead of the player, circling at 120 m and 60 m above the ground, shooting gun pods (wingShot). Phase 3: 200 m above the central dish, shooting swarm. Phase 4: formation. | reveals foes within 300 m of him (section 4); never hit |
| Rin (1) | phase 0–2: formation, high (150 m above the player). Phase 3: on her ridge (0, 470, −3300). Phase 4: formation. | phase 3 only: snipes central turrets, one every 6 s, one shot, no charge, no aim line; the turret explodes (that is how the player sees it) |
| Mio | voice | the broken scan, jammer markers, the OVERRIDE bar, the housing |

## 9. Radio trigger keys (lines by ChatGPT later)

| trigger | when | expected speakers |
|---|---|---|
| start | phase 0 | CTRL, AI |
| haru_over | Haru crosses the rim | L2 |
| crater_seen | phase 1 starts | L3, AI |
| jam_on | the jamming starts | AI |
| swarm | the first swarm appears | L2 |
| low_gravity | the first AF jump higher than 60 m | L2 |
| pad_hold | the first pad hold starts | AI |
| jammer_off | each jammer silenced (1st to 6th) | AI, L2, AI, L3, AI, CTRL |
| half_clear | the 3rd jammer silenced | AI |
| turrets_wake | phase 3 starts | AI |
| rin_snipe | Rin's first kill | L3 |
| housing_open | the receiver housing opens | AI |
| core_hit | the thick laser hits the receiver | L3 |
| receiver_down | phase 4 starts | CTRL |
| earthrise | the Earth starts to rise | AI, L2, L3 |
| finish | the end | CTRL, L2, L3, AI |
| idle_hint | no progress for 40 s | AI |

## 10. Measurement points

1. the spawn (0, 300, 5600) looking at the rim
2. on the rim at (0, 520, 3300) looking down into the crater (the reveal)
3. standing on a jammer's pad at ring 3, looking at the dish with the red haze
4. mid-jump over ring 2 at y 180, looking across the dishes with long shadows
5. 500 m from the central dish at y 120, looking at the receiver on its tripod
6. above the central dish at y 600 looking −X during the earthrise

## 11. Budget split inside the stage (PC / phone)

| part | draw calls | triangles |
|---|---|---|
| terrain (clipmap or rings around the player; phone one level coarser) | 12 / 6 | 400 k / 80 k |
| sky (stars, sun disc), scan overlay, Earth | 4 / 3 | 50 k / 15 k |
| small dishes, pedestals, feeds (instanced per part) | 6 / 4 | 350 k / 60 k |
| huts, pads, masts (instanced) | 4 / 3 | 40 k / 10 k |
| jammer retrofits and haze | 3 / 2 | 30 k / 8 k |
| central dish, tripod, receiver, housing | 5 / 4 | 150 k / 30 k |
| foes (gun pods, turrets, swarm) | 6 / 4 | 60 k / 15 k |
| particles (sparks, dust kicked by landings, bursts) | 6 / 3 | 4000 / 800 particles |
| shadows (PC: one cascade) | +1 pass / none | — |
| total | about 46 / 29 (+ shadow pass on PC) | about 1.1 M / 0.22 M |

Landing dust: when the AF lands, a slow ballistic dust ring (no air: particles fly in arcs and fall back, no drifting cloud), 60 particles on PC, 20 on phone.

## 12. Files (G31; edit only these; layers per 100_stage_layers.md)

- `stage/fardish/fardish_config.js` (config): every number of this design; `TIER.pc` / `TIER.phone`.
- `stage/fardish/fardish_world.js` (world): the height function (shared by the mesh and `ground`), terrain mesh, stars, sun disc, the Earth, dishes, huts, the central dish, tripod, housing; boxes.
- `stage/fardish/fardish_jammers.js` (actor): jammers, pads and their hold timers, the jamming value J.
- `stage/fardish/fardish_foes.js` (actor): foes.
- `stage/fardish/fardish_cine.js` (cine): the receiver coming alive, the Earth rise, the finish.
- `stage/fardish/fardish_flow.js` (flow): phases, trigger keys, wingmen, markers, bar, `jump(n)`.
- `stage/fardish/fardish_dest.js` and `fardish_game.js` (glue): build() per 60 §4 with ground, boxes and perfPoints; `FardishGame` update order and beam routing.
- `roman/conversation/stage_fardish_lines.json` (lines): every trigger key under "keys", "lines" empty.
- Tests in `roman/tests/stage/fardish/`, one test file per layer plus these; view page `fardish_view.html` there. Required tests include: `ground` matches the terrain mesh within 0.5 m at 1000 random points; J is 0 after all jammers are silenced; a pad hold of 2.9 s does nothing and 3 s silences; foes near Haru are always drawn; the Earth is invisible before phase 4 and at +4° at the end; 600 frames allocate nothing.
