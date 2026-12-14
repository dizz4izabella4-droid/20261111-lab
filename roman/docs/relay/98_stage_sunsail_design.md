# 宇宙ステージ5：光の帆の船団（SUNSAIL・仮）設計書

- 本人（2026-12-14）：「どんどん設計して」「メインは宇宙」「モデルが低いAIでも作れるように丁寧に書いていってね」。リンの狙撃（user's words）「一瞬　一撃　遠く　爆発でわかる」。案は `96` の案2。
- ひとことで：太陽の光で進む敵の船団。各船は1辺1200mの薄い鏡の帆を張り、帆の1枚（S3）は集めた日光を旗艦の受光器へ送っている。受光器は盾に包まれ、S3 から届く光の向きだけを通す。極太レーザーを S3 の帆に当ててはね返し、光の通り道に乗せて受光器を焼く。
- 流れ（約8分、失敗なし）：
  1. 横から差す太陽の中、金色に光る巨大な帆が何枚も並ぶ遠景。
  2. 護衛のドローンと戦う。帆の表（まぶしい）と裏（暗い）で見え方が変わる。
  3. 貨物船4隻の帆の綱を切る（リンが遠くから1本ずつ切る）。綱が2本切れた帆はしぼんでたたまれる。
  4. 旗艦の砲台が目を覚ます（ハルが引きつける）。受光器を直接撃っても盾に止まる。ミオが「S3 の帆ではね返せば届く」と気づき、立つ場所と狙う点を印で出す。
  5. S3 の帆の印を極太で撃つと、光の筋が曲がって受光器に入り、旗艦の帆が光の粒になって崩れる。
  6. 光の粒の中を抜けて終わり。
- 僚機：ハル（帆の間を低く飛んで護衛を引きはがす、旗艦の砲台を引きつける）、リン（遠くから帆の綱を一撃で切る。綱の切れる火花と帆の角がはねるのでわかる）、ミオ（はね返りの立ち位置と狙う点を印で出す）。
- 共通の決まり：`60_stage_common.md`、`73_space_stage_common.md`。絵：D8（`92` の RUN 9、2026-12-14 発注）。作る指示書：G30（`103`）。
- まぶしさは見えなくならない程度に抑える（§2）。

The rest is the build spec. English on purpose. Every number here is the value to use; do not change numbers unless a test proves one wrong (then write it in ASSUMPTIONS.md).

## 0. Concept art notes (art D8, F1 to F6)

Where an image and this design disagree, this design wins:
- F1 and F6 have a deck in the foreground, and F1, F3, F4 and F6 have a standing figure or a parked craft for scale. None of these is in the stage; do not build them.
- F3 shows a sail twisting as it goes slack. Fold it as section 3 says (toward its hull-side edge, to 25%, over 6 s).
- F4 draws the focus light from S3 as a wavy stream. Make it the faint straight cone of light of section 3 ("The focus beam").
- Use the images for the gold film, the sun glare, the collector's look, the V of the reflected shot (F5) and the gold fragments (F6).

## 1. Frames and units

- Stage id `sunsail`, base [360000, 0, -360000], radius 12000, gravity 0, `ground` returns null, `space: true`. (Nearest other base 360 km away, `95` §4.)
- Stage-local metres, axes = world axes. Nothing turns. The fleet does not move in the stage frame; SpaceDust drifts along −N at 25 m/s to suggest that the fleet sails away from the sun.
- Sail axes (fixed): `N = SUN = (0.501, 0.150, 0.852)` (SUN_DIR in space.js), `U = normalize(cross((0,1,0), N)) = (0.862, 0, −0.507)`, `V = cross(N, U) = (−0.076, 0.988, −0.129)`.
- Positions below are written as (u, v, n); the stage-local position is `u·U + v·V + n·N`. Every sail is a flat square in a plane of constant n, its front face toward +N (the sun).

## 2. The fleet (all sizes in metres)

| part | centre (u, v, n) | shape | notes |
|---|---|---|---|
| flagship hull F | (0, 0, 0) | box 320 (u) × 90 (v) × 120 (n), with 2 side pods 80 × 60 × 60 at u = ±200 | iron grey #4A4F57, brass #A88F4C trims, red lamps |
| flagship sail | (0, 0, 350) | square 1600 × 1600, 2 m thick, a round hole r 40 at its centre | mirror film (section 3); 4 rigging cables from its corners to the hull |
| collector boom | from (0, 0, 60) to (0, 0, 650) | cylinder r 12 through the sail's hole | |
| collector | (0, 0, 650) | glowing sphere r 30 (#FFE7A0, bloom) inside a shield shell r 70 | the final target; see section 4 |
| cargo ship S1 | hull (−2600, 900, −300), sail (−2600, 900, −50) | hull box 200 × 60 × 80; sail 1200 × 1200 | foldable |
| cargo ship S2 | hull (−2600, −1100, −250), sail (−2600, −1100, 0) | same | foldable |
| cargo ship S3 | hull (3200, 0, −450), sail (3200, 0, −200) | same | the focusing mirror; never foldable |
| cargo ship S4 | hull (2600, 1700, −350), sail (2600, 1700, −100) | same | decoration only (not foldable, not the mirror target) |
| cargo ship S5 | hull (−1400, 2200, −400), sail (−1400, 2200, −150) | same | foldable |
| cargo ship S6 | hull (1300, −2300, −400), sail (1300, −2300, −150) | same | foldable |
| rigging cables | from each sail corner to the nearest hull corner | capsule r 2, dark #1C1F24 with small red lamps every 100 m | 4 per sail; on S1, S2, S5, S6 they are breakable (hp 4) |
| turrets ×8 | on the flagship hull's faces | | hp 12, red bolts (stage_foes Turret), asleep until phase 3 |

Light: the sun is strong and from the side. Exposure: clamp the sail glint so the screen never goes fully white: the sail's specular is capped at 1.6 before bloom, and when the camera looks within 15° of the sun the stage adds a soft dark vignette (0.25).

The focus beam: a faint golden cone of light from S3's sail to the collector (additive, #FFD98A, opacity 0.15, a cylinder r 30 at the collector growing to r 500 at the sail), always on until phase 5.

## 3. Sails (look and the mirror rule)

- Look: front face = a thin metal film, metalness 1, roughness 0.15, colour #E8D9A8 (pale gold), a normal map of soft wrinkles made in code (2 octaves of noise, strength 0.35); the back face = dark grey #2A2C30, roughness 0.7. Edges: a thin rim frame 4 m wide, #A88F4C.
- Folding (S1, S2, S5, S6): when 2 of a sail's 4 cables are cut, the sail crumples over 6 s: scale it toward its hull-side edge to 25% with a wobble (vertex noise grows), then hangs. A folded sail no longer reflects and has no collision except a box 300 × 300 × 40 at its hull end.
- Mirror rule (all unfolded sails, the flagship's too): a beam that hits a sail's front face (`dot(D, N) < 0`) reflects once: `D' = D − 2·dot(D, N)·N`, starting from the hit point, with the remaining length. A beam that hits a back face stops there (a small scorch sparkle). Only one reflection per beam (a reflected beam that hits another sail stops on it).
- The main beam is drawn by the game; the stage clips it at the sail with `game.beamClip(P, D, L)` (stage_host already calls it) and draws the reflected part itself: an additive beam mesh with the same width and colour as the shot (thin or thick), for as long as `game.beam` keeps being called for that shot.
- Any beam (thin or thick) reflects; only the thick laser can hurt the collector (section 4). Reflected beams hit swarm, turrets and cables normally.

## 4. The collector and its shield

- Let `C = (0, 0, 650)` (collector) and `A = S3 sail centre = (3200, 0, −200)`. `axis = normalize(A − C)`; distance |A − C| = 3311. (S3 is this far out so that every reflected path from S3's sail to C passes outside the flagship's sail edge: it crosses the plane n = 350 at |u| ≥ 932, the sail ends at 800.)
- Window: a beam segment that reaches the shield shell (r 70 around C) passes it only if the angle between `−D_segment` and `axis` is below 14°. Otherwise it stops on the shell (a ripple of light on the shell, #FFE7A0, and `shield_block` the first time).
- Glare cone: points p with angle(p − C, axis) < 14° and |p − C| < 3261 are inside the focused sunlight. The player there is pushed out sideways (perpendicular to the axis) by `ctx.push(out · 60)` and shakes lightly (hitPlayer 0, 'glare'), say `glare` the first time. So the player cannot sit in the cone and shoot straight down it.
- The aim help (phase 4): `C* = C mirrored across S3's sail plane = (0, 0, −1050)`. For the player at P (in front of S3: p.n > −200), the aim point is `Q = the point where the segment P → C* crosses the plane n = −200`. If Q is inside S3's sail (|q.u − 3200| < 560 and |q.v| < 560): marker 'AIM' on Q. Otherwise: marker 'POSITION' on `P* = (5440, 0, 395)` (a spot on the far side of S3 from which Q is at the sail centre).
- A thick-laser beam that reflects off S3 and passes the window reaches C: `core_hit`.

## 5. Hostiles

- Swarm (escort drones): stage_foes SwarmGroup, HOSTILE.swarm numbers. Phase 1: 8, then 10 (when the first is down to 2 or after 45 s). Phase 2: 6. Phase 3: 6 from the flagship.
- Turrets: 8 on the flagship hull, asleep until phase 3; they fire at whoever is nearer of the player and Haru.
- Hits on the player only shake.

## 6. Flow (no fail; advance by place and destruction)

| phase | starts when | what happens | trigger keys | typical time |
|---|---|---|---|---|
| 0 arrive | episode start | Spawn at (u, v, n) = (−6500, 400, 1200), facing the origin: the sun is to the player's left-behind, the sails glow gold. Wingmen in formation. After 4 s Mio scans: outline ping on S1, S2, S5, S6 cables, S3 and the flagship for 4 s. | `start`, `mio_scan` | 0–20 s |
| 1 escorts | the player is within 4500 m of the origin | 2 swarm waves among the sails. Rin goes to (−4500, 2600, 800). | `fleet_enter`, `swarm`, `sail_back` (the first time the player flies behind a sail: it goes dark) | 60–100 s |
| 2 rigging | phase 1 swarm down, or 100 s | Markers on the cables of the 4 foldable sails (only the uncut ones of the sail nearest the player). Rin cuts one cable every 6 s on the foldable sail nearest the player (only within 4000 m of her). Each sail folded: `sail_fold`. | `rigging`, `rin_snipe` (first Rin cut), `sail_fold` ×4 | 90–150 s |
| 3 flagship | all 4 foldable sails folded | Turrets wake, 6 swarm. Marker on the collector. Haru goes in front of the turrets. The first time a beam stops on the shield, or after 25 s in this phase: Mio's plan (`mirror_plan`) and go to phase 4. | `turrets_wake`, `haru_draw`, `shield_block` | 30–60 s |
| 4 reflect | `mirror_plan` | The aim help of section 4 (marker 'POSITION', then 'AIM'). The bar shows how close the aim is: `ctx.bar.set(1 − min(1, angleError / 14°), 'MIRROR')`, where angleError is the angle between the player's look and the direction to Q (or 1 when there is no Q). | `position_ok` (the first time Q is valid), `glare` (once), `core_hit` | 30–80 s |
| 5 collapse | core hit | The collector flares for 1 s; the flagship sail breaks into glittering gold fragments over 8 s (stage_fx Burst + Sparkles, gold #FFD98A); the focus beam goes out; the cargo sails dim. Marker: away from the flagship (toward the spawn). When the player is 1500 m from the flagship sail centre: say `finish`, end card. | `sail_break`, `finish` | 20–40 s |

`idle_hint`: no progress for 40 s in a phase (once per phase).

Dev: `?stagephase=0..5` puts the player at that phase's start (phase 2: 600 m in front of S1; phase 3: 900 m from the flagship; phase 4: at P*; phase 5: at P* with the collector hit).

## 7. Collision

One Collider (stage_collide.js), static shapes:
- hulls: 1 box each (flagship: 3 boxes with its pods); boom: 1 capsule; collector shell: 1 capsule with a = b = C, r 70;
- sails: 1 thin box each (1200 × 1200 × 4, the flagship 1600 × 1600 × 4) oriented in the sail plane (Collider box with rotation, or 4 boxes per sail split around the flagship's hole); folded sails: the small box of section 3;
- turrets: 8 boxes. Cables: no collision (too thin to matter).
Each frame: if Collider.push(p, PLAYER_R, out) → ctx.push(out · 60) and, if the depth is over 2 m, ctx.hitPlayer(0, p, 'bump'). Only test shapes whose bounding sphere is within 300 m of the player, except sails: test sails by plane distance (cheap) always.
Standing (Assault Form): hull top faces and sail front faces are standable (ctx.surface with the face normal, vel 0).
Beams: section 3 and 4.

## 8. Wingmen

| who | where | what |
|---|---|---|
| Haru (0) | phase 1: formation, shoots swarm. Phase 2: 100 m in front of the sail nearest the player, flying along it, shoots swarm. Phase 3–4: 150 m from the flagship hull on the side facing the player, wingShot at turrets. Phase 5: formation. | decoy, never hit |
| Rin (1) | phase 1–4 at (−4500, 2600, 800) (holdWing). | phase 1: snipes swarm (one every 6 s). Phase 2: cuts cables (rinFoes = uncut cables of the foldable sail nearest the player). Phase 3–4: snipes turrets (one every 8 s). One shot, no charge, no aim line; the cable snaps with a spark burst and the sail corner whips. |
| Mio | voice | scan, cable markers, mirror plan, 'POSITION' and 'AIM' markers, the MIRROR bar |

## 9. Radio trigger keys (lines by ChatGPT later)

| trigger | when | expected speakers |
|---|---|---|
| start | phase 0 | CTRL, AI |
| mio_scan | the scan ping | AI |
| fleet_enter | phase 1 starts | L2 |
| swarm | the first drone wave appears | AI, L2 |
| sail_back | the first time behind a sail | L2 |
| rigging | phase 2 starts | CTRL |
| rin_snipe | Rin's first cable cut | L3 |
| sail_fold | each foldable sail folded (1st to 4th) | L2, AI, L3, CTRL |
| turrets_wake | phase 3 starts | AI |
| haru_draw | Haru first draws turret fire | L2 |
| shield_block | the first beam stopped by the shield | AI |
| mirror_plan | phase 4 starts | AI, L3 |
| position_ok | the aim point first becomes valid | AI |
| glare | the first push out of the glare cone | AI |
| core_hit | the reflected thick laser reaches the collector | L3 |
| sail_break | the flagship sail breaks up | CTRL |
| finish | the end | CTRL, L2, L3, AI |
| idle_hint | no progress for 40 s | AI |

## 10. Measurement points

1. the spawn (−6500, 400, 1200) looking at the origin (establishing)
2. between S1 and S5 at (−2000, 1500, 300) looking along the sails
3. behind S2 at (−2600, −1100, −700) looking at its dark back with the sunlit edge
4. near the flagship at (600, −400, 200) with turrets firing at Haru
5. at P* (5440, 0, 395) looking at Q with the focus beam visible
6. 800 m from the flagship sail during the break-up

## 11. Budget split (PC / phone)

| part | draw calls | triangles |
|---|---|---|
| sails (7, film shader; front and back as one mesh each) | 8 / 7 | 60 k / 15 k (subdivided 64 × 64 on PC for the wrinkle wobble, 24 × 24 on phone) |
| hulls, boom, collector, shield shell | 6 / 4 | 80 k / 20 k |
| cables and lamps (instanced) | 2 / 2 | 20 k / 5 k |
| turrets, swarm | 4 / 3 | 50 k / 12 k |
| focus beam, reflected beam | 2 / 2 | — |
| particles (sparks, gold fragments, dust) | 8 / 4 | 6000 / 1200 particles |
| outline | 2 / 1 | — |
| total | about 32 / 23 | about 0.25 M / 0.06 M |

The scene is light on geometry; spend the PC margin on the sail shader (wrinkle normals, sun glint, bloom), not on more objects.

## 12. Files (G30; edit only these; layers per 100_stage_layers.md)

- `stage/sunsail/sunsail_config.js` (config): every number of this design (axes, positions, window, cone); `TIER.pc` / `TIER.phone`.
- `stage/sunsail/sunsail_world.js` (world): the sun, sky, light, hulls, sail film shader, cables, boom, collector; static colliders.
- `stage/sunsail/sunsail_mirror.js` (actor rules, pure maths): reflect, clip, the window test, the glare cone, the aim point Q; no meshes except the reflected beam.
- `stage/sunsail/sunsail_sails.js` (actor): sail folding and its state per ship.
- `stage/sunsail/sunsail_defense.js` (actor): shield shell, focus beam, turrets, foes.
- `stage/sunsail/sunsail_cine.js` (cine): the focus-beam moments, the collector failing, the finish.
- `stage/sunsail/sunsail_flow.js` (flow): phases, trigger keys, wingmen, markers, bar, `jump(n)`.
- `stage/sunsail/sunsail_dest.js` and `sunsail_game.js` (glue): build() per 60 §4 and 73 §2 with perfPoints; `SunsailGame` update order and beam routing.
- `roman/conversation/stage_sunsail_lines.json` (lines): every trigger key under "keys", "lines" empty.
- Tests in `roman/tests/stage/sunsail/`, one test file per layer plus these; view page `sunsail_view.html` there. Required tests include: a beam from P aimed at Q reflects off S3 and passes the window; a direct beam at C from anywhere outside the cone stops on the shell; the glare cone pushes the player out; 4 folded sails start phase 3; 600 frames allocate nothing.
