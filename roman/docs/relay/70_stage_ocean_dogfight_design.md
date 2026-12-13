# ステージ3：明るい洋上の空中戦と空中母艦（AZURE BREAK・仮）設計書

- 本人（2026-12-14）：「空中戦もしてみたいから、明るい洋上の空中戦とかいいかもね」「敵大型母艦　極太レーザー１発でも倒せないやつとか」「弱点狙うやつあってもいいね」「バリアーがあってレーザー効かないとか」「明るい洋上で戦うのはあり、水には落ちない設定ならOK」「とりあえずステージやビジュアルは任せる」「メインは宇宙」
- ひとことで：快晴の海の上、積雲の間で敵の戦闘機と空中戦。レーザーを通さないバリアに包まれた空中母艦を、バリアの内側に飛び込んで発生器を壊し、通気口が開く一瞬の弱点（揚力ファン）を撃ち、最後に開いた炉の口へ極太レーザー。母艦が海へ落ちていくのを見下ろしながら、空が黒くなるまで上昇して終わる。約8分。失敗なし。
- 海に落ちない：海面から400mより下へは行けない（見えない床）。600mより下では警告音と、上向きにやさしく押し戻す力。暗い場面・嵐・水中はない。
- 仕掛け（こちらで選んだもの）：
  1. 空中戦：敵戦闘機の編隊3波。敵のミサイルは、太陽の方へ飛ぶと追尾が外れる（太陽で振り切る）。
  2. バリア：光の膜はどんなレーザーも止める（極太も吸われて母艦は無傷）。ミサイルと機体そのものは通り抜ける。内側に入ればレーザーも効く。
  3. バリアの発生器4基は母艦の四隅、膜の内側。ミサイルか、内側に入ってのレーザーで壊す。
  4. 弱点：母艦の腹の揚力ファン6基。覆いが12秒ごとに4秒だけ開いて熱を逃がす。開いた間だけ当たる。
  5. とどめ：ファンを4基落とすと母艦が傾いて沈み、背の炉の通気口が開く。そこへ極太レーザーで連鎖爆発。母艦の装甲そのものは極太1発では焦げるだけ。
- 見せ場の僚機：ハル（内側へ一緒に飛び込んで対空砲を引きつける）。リン（外で敵戦闘機を遠くから落とす。バリアに撃つと弾かれるのを見せて、ルールを伝える役）。ミオ（覆いが開く拍子を数える）。タカモリ（指示）。
- 宇宙とのつながり：終わりは雲を抜けて空が黒くなり、星が見えるまで（高度15km）上昇してから終了カード。始まりは今は空中から。EMBER LINE の降下（G7）が仕上がったら、母艦から発進して降下する始め方に替えられる（60 の entry）。
- 共通の契約：`60_stage_common.md`。絵：D3（`71_dots_order_D3_ocean_art.md`）。作る指示書：G17（`72_gemini_order_G17_ocean.md`、G14 のあと）。

The rest is the build spec for Gemini order G17 and Claude. English on purpose.

## 1. Coordinates and scale

- Stage id `ocean`, base [−240000, 0, 0], radius 20 000. Local frame: sea level y = 0, +Y up.
- Sea: visual only, the whole disc to the horizon.
- Gravity 0 (air stage; the existing destPhysics gravity stays off). The airspace limit is spherical (60 §5), radius 20 000 around the base at sea level, so the carrier circle and the 15 km climb both fit.
- Listed in 60 §2 (stage table).
- Floor: `ground(lx, lz, ly)` returns 400 everywhere (the player can never go below 400 m). Below 600 m the game applies `ctx.push(0, a, 0)` upward, growing from 0 at 600 m to 40 m/s² at 400 m, and plays a soft altitude chime (say `low_alt` once).
- Ceiling: none; during play the carrier fight stays between 800 and 4000 m. Phase 5 climbs to 15 km (inside the stage radius, which 60 §5 applies horizontally).
- Clouds: a cumulus field with bases at 1100 m and tops at 1500 to 2300 m, covering about 35% of the sky, in clusters 300 to 1200 m wide; a thin high cirrus layer at 9000 m (sky shader). Flying inside a cloud: white-out fog for the time inside (fog density ×40, a soft rush sound), no collision.
- Carrier: length 1200 m, width 380 m, height 160 m (hull) with a dorsal tower to 240 m. It flies a circle of radius 6000 m around (0, 2200, 0) at 60 m/s (one lap in about 10 minutes), banked 3° into the turn. Its shape: a flat lifting body made of boxes and plates (world style); top view an elongated hexagon: half-width 190 m for |z| ≤ 250, narrowing in a straight line to 50 m at the bow and stern tips (|z| = 600); the deck is flat at y 80 for |z| ≤ 450 and slopes down to y 50 at the tips; two hangar mouths at the bow, 4 barrier emitters at the corners, 6 lift fans in the belly, a reactor vent on the back.

## 2. The carrier parts (carrier-local frame: bow −Z, origin at the hull centre)

| part | where (carrier-local) | hp | breaks by | notes |
|---|---|---|---|---|
| hull | box stack within ±190 x, −80..80 y, ±600 z | keep | never (thick laser leaves a scorch decal and a heat glow for 6 s) | iron grey #4A4F57, oxide red bands, brass trim, red lamps |
| tower | x 0, z +350, y 80..240 | keep | never | bridge glow, antennae |
| hangar mouths ×2 | bow, x ±90, 60 × 40 m | keep | — | launch fighters |
| flak guns ×12 | edges of the back and belly | 12 | any weapon (inside the barrier or once it is down) | fire red flak bursts (proximity puffs, shake only) |
| barrier | ellipsoid, radii x 260, y 150, z 720 (contains the hull and the emitter domes; the tower stands through its top. Corrected 2026-12-14: the earlier "1.15 × the hull extents" left the corners and the emitters outside) | — | down when all 4 emitters are gone | blocks every beam crossing it (player lasers of every kind, Rin's shot, wingman rifle bolts); missiles, craft and enemy bolts pass |
| barrier emitters ×4 | on the back near the corners, x ±110, y 80, z ±420 (domes 14 m high, inside the barrier) | 40 | missiles from outside, or any weapon from inside the barrier | domed boxes with a bright core; their link beams draw the barrier's ribs |
| lift fans ×6 | belly, x ±120, z −350, 0, +350 | 30 | any weapon, only while its louvres are open | louvres open for 4 s every 12 s (fans staggered by 2 s); hot orange glow and shimmer while open |
| reactor vent | back, x 0, z −100, 40 × 60 m | — | opens after 4 fans are gone | when open, a thick laser into it starts the end; thin lasers and missiles only make sparks there |

## 3. Flow and timing (no fail; advance by what is destroyed)

| phase | start | what happens | typical time |
|---|---|---|---|
| 0 arrive | episode start | player at (−9000, 2600, 4000) heading toward the carrier, speed 300, wingmen in formation; bright sky, cloud tops below. say `start`. The carrier shows as a silhouette in the haze 7 km away; Mio scans it (outline flash: barrier, emitters, fans, vent; say `mio_scan`). | 0–20 s |
| 1 dogfight | player within 6 km of the carrier | 3 waves of enemy fighters from the hangars: 4, then 6, then 6 (next wave when the previous is down to 1 or after 50 s). Rin hangs back and snipes fighters (G8); Haru dogfights with his rifle (`wingShot`). Enemy missiles from wave 2 on (sun break, section 5). say `dogfight`, `missile_first`, `sun_break` (first successful sun break), `wave_clear` per wave. | 120–180 s |
| 2 barrier | wave 3 done | The carrier closes up (no more launches until phase 3). Rin fires once at the carrier and her shot splashes on the barrier (scripted, say `rin_barrier`), then Mio explains with markers on the 4 emitters (say `mio_barrier`). Two ways, both work: missiles from outside (emitters are lockable through the barrier), or fly inside the barrier (Haru goes in with the player as decoy, holdWing to the carrier's back, say `haru_inside`) where lasers work. Flak inside is dense but only shakes. Each emitter destroyed: a quarter of the barrier flickers out (say `emitter_down` once per emitter). All 4: the barrier collapses in a sweeping wave (say `barrier_down`). | 60–120 s |
| 3 weak points | barrier down | The carrier relaunches 4 fighters (one small wave). Mio counts the louvre rhythm (bar shows the next opening; say `louvre_rhythm` once, `louvre_open` the first time). Each fan destroyed: fire and smoke trail, the carrier lists 2° and drops 40 m (say `fan_down` per fan, first and fourth only). After 4: the carrier tilts 8°, descends steadily at 8 m/s, and the reactor vent opens (say `vent_open`). | 90–150 s |
| 4 the shot | vent open | Marker on the vent. The player charges the thick laser into the vent (any angle that reaches it). A thick laser that hits the hull anywhere else only scorches (say `armor_hold` the first time, the user's "one heavy shot cannot kill it"). Hit in the vent: say `vent_hit`. | 15–40 s |
| 5 fall and climb | vent hit | 25 s: chain explosions from the vent outward, the carrier breaks in three and falls, trailing smoke, through the clouds; a huge white splash at sea level 20 s later (seen from above). The host then asks the player to climb (marker straight up, say `climb`); an assist adds lift (`ctx.push` up 20 m/s²) while the player points up; the sky darkens with altitude (stage_sky altitude term), stars fade in above 10 km, the horizon drops and the sea reads as a blue curve (a slight downward bend of the sea grid's far edge). At 15 km: say `finish`, end card. | 60 s |

Dev: `?stagephase=0..5`.

## 4. Enemy fighters (new, world style)

- Look: angular delta-wing jets made of boxes and plates, 13 m long, iron grey with rusted red stripes, a single red eye in the canopy, red engine glow. Distinct from the player's craft and from the humanoid enemy units.
- Numbers: hp 6 (one missile, about 0.3 s of thin laser); speed 260 to 420 m/s; turn rate up to 0.9 rad/s; contrails from the wingtips above 4 g turns and a short trail in clouds.
- AI states: `patrol` (loose formation around the carrier), `pursue` (lead pursuit of the nearest of player and Haru; 70% player), `attack` (inside 700 m and 6° of aim: red bolt bursts 0.6 s, 1.2 s apart), `break` (when an attacker is behind within 500 m: a hard turn away, 2–4 s), `extend` (fly away 1.5 km, turn back), `headon` (occasionally pass head-on with a burst). Never collide with each other (simple separation).
- Missiles (wave 2 and 3): slow (450 m/s), turn 1.2 rad/s, smoke trail, a warning tone and an edge arrow. A missile loses lock when (a) the player's quick dodge happens inside 300 m, or (b) the angle between the missile→player direction and the sun direction is under 12° (sun break), or (c) after 12 s. Lost missiles fly straight and burst harmlessly.
- Rin targets fighters (rinFoes); emitters, flak, fans and the vent are not hers.

## 5. Light, sky, sea and clouds

- Sun: elevation 58°, warm white #FFF4E0, strong; the player sees it often in a dogfight, so lens glare (stage_sky halo + the existing bloom) and a short glare flash when the view crosses the sun.
- Sky: deep blue zenith #2D6FD2 to pale horizon #CFE6F7; altitude term darkens the zenith toward black between 6 and 15 km (phase 5).
- Sea: deep blue #0E3F6E to turquoise near the sun glint #2E8FB4; animated normals (sum of 4 wave directions plus detail), a broad sun glitter path, sky reflection from the analytic sky (no reflection render target), whitecaps as noise. Seen only from 400 m and higher, so no shoreline and no near-water detail needed.
- Clouds: lit impostor puffs (instanced quads, a code-generated puff atlas with 8 shapes and a normal for sun shading), soft edges against each other, sorted back to front per cluster; shadows of clouds on the sea as a projected noise mask matching the clusters (PC); in-cloud white-out (section 1). Phone: fewer, larger puffs, no cloud shadows.
- The carrier's barrier: a thin animated hexagon shell with fresnel glow, mostly invisible head-on; ripples where anything hits it; flickers by quarter when emitters die; the collapse sweeps as a wave of sparks.

## 6. Wingmen

| who | where | what |
|---|---|---|
| Haru (0) | phase 1: dogfights in formation range, rifle at fighters. Phase 2: inside the barrier with the player, flying low over the carrier's back (holdWing on the carrier mover). Phase 3: under the belly near the open fans. | Decoy for flak; never hit. |
| Rin (1) | 800–1000 m behind (G8), above the cloud tops | Snipes fighters. Her scripted shot on the barrier in phase 2 shows the rule. |
| Mio | voice | Scan, emitter markers, louvre rhythm bar, vent marker. |

## 7. Radio trigger keys (lines by ChatGPT later)

| trigger | when | expected speakers |
|---|---|---|
| start | phase 0 | CTRL, AI |
| mio_scan | the scan | AI |
| dogfight | the first wave launches | CTRL, L2 |
| missile_first | the first enemy missile | AI |
| sun_break | the player first breaks a missile with the sun | L3 |
| wave_clear | each wave down (1st, 2nd, 3rd) | L2 or L3 |
| rin_barrier | Rin's shot splashes on the barrier | L3 |
| mio_barrier | the emitters are marked | AI |
| haru_inside | Haru dives inside the barrier | L2 |
| emitter_down | each emitter (1st to 4th) | AI |
| barrier_down | the barrier collapses | CTRL, L2 |
| louvre_rhythm | Mio explains the opening rhythm | AI |
| louvre_open | the first time the player sees louvres open | AI |
| fan_down | the first and the fourth fan | L2, AI |
| vent_open | the vent opens | AI, CTRL |
| armor_hold | the first thick laser on the hull outside the vent | AI |
| vent_hit | the thick laser goes into the vent | L3 |
| low_alt | the first time below 600 m | AI |
| climb | after the fall, the order to climb | CTRL |
| finish | 15 km reached | CTRL, L2, L3, AI |
| idle_hint | no progress for 40 s in a phase (once per phase) | AI |

## 8. Measurement points

1. (−9000, 2600, 4000) looking at the carrier (establishing; O1)
2. 300 m behind a fighter in a turn, 1800 m up, sun in view (dogfight; O2)
3. inside the barrier, 80 m above the carrier's back, looking along it (O3)
4. 200 m below the belly looking up at open fans (O4)
5. 2 km from the carrier during the fall at 10 s (O5)
6. inside a cloud cluster, then out of it (worst case for cloud overdraw)
7. 14 km altitude looking down at the sea (the climb)

The perf path flies 1 → 2 → 6 → 3 → 4 in 60 s, then replays 5 and 7.

## 9. Budget split inside the stage (PC / phone)

| part | draw calls | triangles |
|---|---|---|
| sky (with altitude term) and sun | 2 / 2 | — |
| sea (projected grid, one draw) | 1 / 1 | 250 k / 60 k |
| clouds (instanced puffs; PC 1500 puffs, phone 400) | 3 / 2 | 6 k / 2 k |
| cloud shadows on the sea (PC) | 1 / 0 | — |
| carrier (merged per material per section) and barrier | 50 / 20 | 700 k / 120 k |
| flak, emitters, fans, vent (instanced per kind) | 6 / 4 | 60 k / 15 k |
| fighters (instanced, up to 10 alive) and missiles | 4 / 3 | 60 k / 20 k |
| particles (contrails, smoke, flak puffs, sparks, fire, splash) | 10 / 5 | 6000 / 1200 particles |
| total | about 77 / 37 | about 1.1 M / 0.2 M |

Clouds are the main cost on PC (overdraw): keep puffs at most 6 layers deep at any pixel by spacing; phone uses larger, fewer puffs and stops drawing puffs beyond 6 km.

## 10. Files (G17; edit only these)

- `stage/ocean/ocean_dest.js`: build() per 60 §4 (ground returns 400; fog; perfPoints).
- `stage/ocean/ocean_sea.js`: the sea shader and grid.
- `stage/ocean/ocean_clouds.js`: cloud field, in-cloud white-out, cloud shadows.
- `stage/ocean/ocean_carrier.js`: the carrier from boxes, the barrier shell, damage states, the fall.
- `stage/ocean/ocean_fighters.js`: enemy fighters, AI, missiles with sun break, contrails.
- `stage/ocean/ocean_game.js`: `OceanGame` per 60 §6: phases, mover for the carrier (60 §7, here the carrier turns: see below), barrier rule, louvre timing, vent shot, climb, radio triggers.
- Barrier rule for weapons: the game provides `beamClip(P, D, L)` (60 §6, added for this stage): the host shortens every player laser (thin, spread, thick) to the first barrier crossing before any hit test, so foes behind the barrier are not hit and the thick laser's visible beam ends on the barrier with a ripple there. Missiles are not clipped. Fighters inside the barrier are left out of `rinFoes`, so Rin never shoots through it except the scripted splash in phase 2 (drawn by the game with `ctx.wingShot(1, ...)` ending on the barrier).
- Tests in `roman/tests/stage/ocean/`, view page `roman/tests/stage/ocean/ocean_view.html`.

Carrier movement and collision: the carrier turns on its circle, so its boxes cannot stay axis-aligned. Collision for the carrier is therefore a small set of boxes in carrier space (`HULL_BOXES` in ocean_math.js: the middle hull, the bow and the stern in 4 steps each that follow the visible taper, and the tower; no wing shapes, because the model has no wings; corrected 2026-12-14), tested by the game itself: each frame the game transforms the player's position into carrier space and pushes it out (ctx.push for the push, ctx.hitPlayer for the contact shake). The carrier is not a world part; beams against it are handled in `game.beam` in carrier space. Wingmen held on the carrier use holdWing goals recomputed each frame from carrier space.
