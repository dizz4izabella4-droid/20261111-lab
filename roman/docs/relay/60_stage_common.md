# 地上ステージ2つ（氷の峡谷・砂漠の陸上艦）：共通のつなぎ方

- 本人（2026-12-14）：「ステージ１、２追加のための準備だけして。コーディングはgeminiやclaudeが組めるように設計だけ本気で作って」「グラフィック強化し、いまの宇宙並みに作り込みたい」
- この文書：2ステージに共通の「契約」（ファイルの置き場所・main.js へのつなぎ方・品質の段階・試験）。各ステージの中身は `61_stage_ice_canyon_design.md` と `62_stage_land_ship_design.md`、絵と素材は `63_stage_graphics_plan.md`。
- 作るのは本人の「作って」のあと。順番は G14（共通の土台）→ G15（峡谷）と G16（陸上艦）を同時に。
- コード名（各話の名前）は仮：氷の峡谷＝WHITE VEIN（ホワイト・ヴェイン）、陸上艦＝IRON TIDE（アイアン・タイド）。本人が決めたら `episodes.js` の1行だけ変える。
- コードの土台：作るときに Claude が `ember/base` の最新から `stage/base` を切る（各話のコード名 episodes.js が入っている枝）。
- 本人「メインは宇宙」：地上は時々の変化として置く。最初は空中から始めるが、EMBER LINE の降下（G7）が仕上がったら、母艦から発進して降りる始め方に替えられるようにしておく（StageHost の start に `entry: 'air' | 'descent'` を持たせ、今は 'air' だけ）。
- 台詞：書かない。場面のキー（trigger）だけを各設計書に並べた。台本は後で ChatGPT。

The rest of this file is the shared contract for Gemini orders G14 to G16 and for Claude's integration. It is written in English on purpose.

## 1. Player experience in one paragraph

Each ground stage is an episode on the episode select screen. The player starts in the air above the stage with Haru (L2) and Rin (L3) in formation, flies a scripted route with free control, fights, uses the robot form (MS) where the stage asks for it, and finishes with an end card. Nothing can fail: collisions and hits only shake the screen (`hitPlayer` today). The stage advances by where the player is and what has been destroyed, never by a timer that can run out.

## 2. Where the stages live

| id | episode code (provisional) | destination base (world, m) | radius (m) | design doc |
|---|---|---|---|---|
| canyon | WHITE VEIN | [0, 0, 240000] | 14000 | 61_stage_ice_canyon_design.md |
| landship | IRON TIDE | [240000, 0, 0] | 15000 | 62_stage_land_ship_design.md |
| ocean | AZURE BREAK | [-240000, 0, 0] | 20000 | 70_stage_ocean_dogfight_design.md (air stage, gravity 0, added 2026-12-14) |

Both bases are far from every existing base (120 km ring) and from each other.

## 3. Files (new folder `roman/js/stage/`)

| file | order | what |
|---|---|---|
| stage/stage_kit.js | G14 | `createStageRenderer(THREE, renderer, opts)`: own scene, camera, sun, sky, fog, shadow, render(). Same role as `dest/icarus_stage.js` but generic. |
| stage/stage_sky.js | G14 | analytic sky dome (sun disk, halo, cirrus layer), horizon haze, optional horizon matte cards |
| stage/stage_fog.js | G14 | one GLSL chunk for height fog and aerial perspective, injected into every stage material (`applyStageFog(material, fogU)`) |
| stage/stage_terrain.js | G14 | (a) clipmap heightfield driven by a CPU height function and a baked height texture, (b) the triplanar terrain material with slope and height layers |
| stage/stage_tex.js | G14 | texture sets: loads `textures/stage/<id>/pc/` or `/sp/`, falls back to procedural textures when a file is missing |
| stage/stage_fx.js | G14 | shared particle systems: wind streaks (snow or sand), spindrift curtains, dust plumes, sparkles, blob shadows, heat haze (PC only) |
| stage/stage_foes.js | G14 | stage-owned hostiles in the look of hostiles.js: `SwarmGroup`, `GunPod` (fixed warden-like turret), `Turret` (ship deck gun). Same `{ pos, r, alive, hp }` shape. Does not import or edit hostiles.js internals; may import `HOSTILE` numbers. |
| stage/stage_host.js | G14 | `StageHost`: builds the ctx, runs the stage game, radio, marker, progress, wingman holds, end card, dev tools |
| stage/stage_test.js | G14 | a flat test stage (id `stagetest`, base [0, 0, -240000], radius 6000) that exercises every kit feature; only reachable by `?dest=stagetest` |
| stage/canyon/*.js | G15 | see 61 |
| stage/landship/*.js | G16 | see 62 |
| conversation/stage_canyon_lines.json, stage_landship_lines.json | Claude (after ChatGPT) | radio lines with `trigger` keys |
| textures/stage/<id>/{pc,sp}/ + CREDITS.md | Claude (T1, D2) | see 63 |

Existing files edited, only by marked small hooks: `main.js` (`// [STAGE G14]`), `warp.js` (`// [STAGE G14]`, two DESTS entries and pass-through fields), `episodes.js` (two entries, by Claude at merge). Nothing else outside `roman/js/stage/` changes.

## 4. The destination module (each stage's `<id>_dest.js`)

`warp.js` loads it like every destination: `export async function build(THREE, opts)`; `opts` = `{ renderer, pc, phone, lite }` (as `enterDest` passes today). It returns:

```js
{
  group,            // main-scene Group: only lights that match the stage sun (for player, wingmen, weapons, explosions drawn in the main scene)
  boxes,            // static collision boxes [x0,y0,z0,x1,y1,z1] in stage-local metres (things that never move)
  boxesAt,          // optional (lx, lz) => boxes near that point (canyon walls); the existing destBoxes() hook swaps them as the player moves
  spawn, yaw,       // start position (local) and heading
  ground,           // (lx, lz, ly) => support height or null. ly is new (see hook 2); old destinations ignore it
  gravity: 3.0,
  radius,           // new: airspace radius, replaces DEST_R for this destination
  fog,              // { color, near, far } for the main-scene fog (matches the stage fog at eye level)
  wingFollow: true, keep: true,   // keep: the world must not break these boxes; the stage breaks its own things through game.beam
  stage,            // the stage renderer (createStageRenderer): update(dt, camera, base, h) and render(r, target); drawn by the existing StagePass
  game,             // (ctx) => StageGame instance (section 6)
  stats,
}
```

Visual rule: everything the stage owns (terrain, props, the ship, stage foes) is drawn in the stage scene, lit by the stage sun and shadowed there. The main scene keeps the player, wingmen, missiles, lasers and explosions, lit by `group`'s lights, which match the stage sun colour, direction and ambient.

## 5. main.js and warp.js hooks (G14 only, all marked `// [STAGE G14]`)

1. warp.js `ensure()`: copy `radius`, `game` from the build result into `info` (as it copies `stage`, `boxesAt`). Add the DESTS entries `canyon`, `landship`, `stagetest` with `episode: true, wingFollow: true` and no gate ring (like `icarus`).
2. `destPhysics()`: use `D.radius || DEST_R` for the airspace limit; call `D.ground(lx, lz, ly)` with `ly = player.pos.y - D.base.y`.
3. `groundUp()` (MS jump and ground align): pass the same `ly`.
4. Episode start: `epGo` maps `start === 'canyon'` / `'landship'` to `startStageEp(id)`, which is `startIcarusEp` with the id as a parameter (`startDest(id)`, BGM `flight`). The pause menu "episode select" already returns from any destination.
5. After `enterDest()` resolves for a destination with `info.game`: `S.stageHost = new StageHost(hostDeps, info)`; `S.stageHost.start()`. In `leaveDest()`, game over, title and every sortie end: `S.stageHost.dispose(); S.stageHost = null`.
6. Each flight frame, after the wingman update and before `destPhysics()`: `if (S.stageHost) S.stageHost.update(dt)`.
7. Targets: `tgtAll.list` adds `S.stageHost.foes`; `tgtAll.kill` sends `t.stage` targets to `S.stageHost.kill(t)`. `propMux.add(stageHostProps)` once, where `stageHostProps` forwards to the current host or is empty.
8. Lasers: in `laserDestroy`, for both thin and thick beams, `if (S.stageHost) n += S.stageHost.beam(P, D, L, R, thin, hitsBox)`. The host forwards to `game.beam` with stage-local coordinates (subtract `S.dest.base`, like `icarusBreak`).
9. Rin's sniper (G8): when G8 is merged, Claude adds `S.stageHost.rinFoes` to the list Rin's sniper reads. Until then the host's `rinSnipe()` returns false and the game draws its own beam (same rule as rescue events).

`hostDeps` = `{ THREE, scene, camera, player, wing, world, weapons, radio, audio, explosions, shake, hitPlayer, mlog, pc, phone, S }` (all already in main.js scope).

## 6. StageGame contract (G15 canyon, G16 landship)

```js
// ctx (made by StageHost)
{
  THREE, scene /* main */, stageScene, camera, player, wing, pc, base /* Vector3 */,
  say(trigger),             // queue this stage's radio lines with that trigger (once per run)
  talking(),                // true while this stage's lines are queued or showing
  explode(localPos, size, tint), shake(k), sfx /* audio, existing methods only */,
  hitPlayer(dmg, localPos, kind),
  holdWing(i, goalLocal, lookLocal), // 0 Haru, 1 Rin; null goal = back to formation. Smooth, applied after the normal wingman update
  wingShot(i, fromLocal, toLocal),   // one rifle bolt drawn by the host
  rinSnipe(target),         // true if Rin's sniper took the shot this frame
  marker,                   // marker.set(localPos, label) / marker.clear()  (screen-edge arrow + distance)
  bar,                      // bar.set(0..1, label) / bar.clear()
  addBoxes(list), removeBoxes(list), // dynamic static boxes (gates, shutters) in stage-local metres
  mover(name, boxes),       // register boxes that move together; returns { move(dx, dy, dz), vel } (section 7)
  dev,                      // { on, phase } from ?stagephase=<n> and devMode()
  end(kind),                // finish: 'clear' shows the end card, then returns to the episode select
  push(ax, ay, az),         // add an acceleration (m/s², stage-local axes) to the player for this frame only (ocean: altitude floor, carrier push-out, climb assist)
}

class StageGame {
  constructor(ctx) {}
  start() {}                     // build stage-owned foes and props, say('start')
  update(dt) {}                  // 'run' | 'done'
  get foes() {}                  // lockable: [{ pos (world), r, alive, hp, stage: true, rin: bool }]
  get rinFoes() {}               // subset Rin may snipe (never armour plates; see each design)
  kill(t) {}                     // a weapon or Rin destroyed t
  get props() {}                 // null or { list, hit(p, dmg, at) }
  beam(P, D, L, R, thin, hit) {} // stage-local beam; return number of things broken
  groundAt(lx, lz, ly) {}        // extra support surfaces (deck, pads); null if none
  get phase() {}                 // current phase number
  jump(n) {}                     // dev: skip to phase n (put the player at that phase's start)
  beamClip(P, D, L) {}           // optional: return a shorter length if something (the ocean barrier) stops player lasers first; the host applies it to every player laser before hit tests
  dispose() {}
}
```

Rules:
1. Stage-owned foes use the world's hostile look: boxes, iron grey, red eyes and lamps, red bolts (as hostiles.js and enemies.js).
2. No per-frame allocation in `update`.
3. All positions the game keeps are stage-local; `foes[i].pos` is world (local + base) because weapons read it.
4. The game never edits main-scene objects except through ctx.

## 7. Moving collision (used by the land ship)

`ctx.mover(name, boxes)` registers a world part whose boxes are translated in place every frame by `move(dx, dy, dz)` (box arrays and the part's `bb` both shifted; no new arrays). The host then:
1. calls `world.update(player.pos, true)` only when the part's active state could change (its `bb` crossed the 3500 m active radius), otherwise relies on the in-place shift;
2. carries the player: if `player.form === 'ms'`, not boosting, and the last `ground()` support came from this mover's `groundAt`, add the same `(dx, dy, dz)` to `player.pos` (and to `S.pPrev`, so gate crossing tests do not see a jump);
3. carries wingmen held on that mover (`holdWing` goals given in mover-local coordinates through `ctx.holdWing(i, goal, look, moverName)`).

Ships never rotate while moving; boxes stay axis-aligned. Breakup (rotation) happens only after the ship stops, and then its collision boxes are removed and replaced by static wreck boxes.

## 8. Quality tiers and the M4 line

The user's limit (2026-12-14): 「グラフィック超強化といっても限界値がmac m4で快適動作するまでだから、そのラインを見極めて。適宜スマホ用は負荷を考えて設計して。」 So the PC tier is as rich as an Apple M4 Mac can run comfortably, and no richer. The numbers below are the starting line; the real line is found by measurement on the user's Mac (8.3).

| tier | when | target |
|---|---|---|
| PC | `!IS_PHONE && quality.level === 'high'` (opts.pc) | Apple M4 (base chip, 10-core GPU, fanless MacBook Air included), browser window filling a 13 to 15 inch Retina screen, pixel ratio capped at 1.5 by quality "high" (about 2200 x 1400 = 3.1 MP), 60 fps steady, no thermal drop after 10 minutes |
| Phone | everything else (opts.pc false), always when `PHONE_TUNE` | 30 fps steady on a recent phone with `PHONE_TUNE` (bloom at half size, shadow cap 512, no extra targets) |

### 8.1 Budgets (whole frame, the stage included)

| | PC (M4) | Phone |
|---|---|---|
| frame time, 95th percentile | 16.7 ms (60 fps) | 33 ms (30 fps) |
| GPU time target (headroom for heat) | 11 ms | 22 ms |
| main-thread JS per frame (simulate + stage update) | 5 ms | 9 ms |
| draw calls, whole frame | 400 | 120 |
| of which the stage scene | 180 | 70 |
| triangles, whole frame | 3.5 M | 0.6 M |
| of which the stage scene | 2.5 M | 0.4 M |
| texture memory, stage sets | 256 MB | 48 MB |
| shadow | one 2048 map following the player (1.6 km box), stage scene only | none: blob shadows and baked occlusion |
| post effects | the existing chain (bloom, output, final) + heat haze at half resolution (land ship only) | the existing chain only; no extra render targets |
| particles alive | 6000 (GPU instanced, one draw per system) | 1200 |
| stage camera far clip | canyon 12 km, land ship 16 km | canyon 5 km, land ship 7 km (fog hides the cut) |
| pixel shader cost | terrain at most 3 triplanar layers with 3 maps each (9 fetches x 3 axes); ice at most 2 parallax layers | 2 layers, biplanar instead of triplanar, no parallax |

### 8.2 Automatic step-down (PC only)

The host watches the frame time. If the 95th percentile over the last 3 s is above 18 ms for 5 s in a row, it turns off one step, in this order, and logs it: (1) heat haze, (2) sparkles and soft particles to half, (3) shadow 2048 to 1024, (4) stage far clip x0.75, (5) pixel ratio 1.5 to 1.25. It never turns a step back on in the same sortie. The phone tier has no step-down; it is built to fit.

### 8.3 How to measure (finding the line)

1. `?perf=1` with any stage id (for example `?dest=canyon&perf=1`): the host flies a fixed camera path through the stage's measurement points (listed in each design doc), 60 s, no input, then shows one panel and logs one line: average ms, 95th percentile ms, worst ms, draw calls (max), triangles (max), stage texture MB, particle count (max), steps turned off.
2. `?dest=stagetest&perf=1&stress=<0..4>`: the test stage at five loads (0 = phone budget, 2 = PC budget, 4 = twice the PC budget). The user runs stress 2, 3, 4 once on the M4 Mac in the usual browser and once after 10 minutes of play; the highest stress level whose 95th percentile stays at or under 16.7 ms is the line. Claude then scales the PC budgets in 8.1 to it (one table edit).
3. The phone check is the same on the user's phone with `stress=0` and both stages.
4. Claude's own headless runs (SwiftShader) only check counts (draw calls, triangles, texture bytes, particles), not speed.

## 9. Radio

Same machinery as EMBER LINE and rescue events: `conversation/stage_<id>_lines.json` with `lines[]` (`id`, `s` speaker, `ja`, `trigger`) and `keys` (trigger → meaning). Until ChatGPT's lines exist, the host ships an empty file with only `keys`, and `say()` writes the trigger to `mlog` in dev mode. The trigger lists are in each design doc. Lines are never written by Claude or Gemini.

## 10. Dev and tests

- URL: `?dest=canyon`, `?dest=landship`, `?dest=stagetest`, plus `?stagephase=<n>` (start at phase n).
- Dev mode (`localStorage['roman.devMode'] === '1'`): `stagephase` also works from the pause menu (one button per phase).
- Each order writes Node tests (real `three` package, fakes for the rest) that print one PASS/FAIL line each and a final `ALL_PASSED=true|false`, and a view page that runs alone with a free camera. Tests are written, not run, by Gemini; Claude runs them.
- Claude's acceptance for every order: `node --check` on every file; the tests pass; headless screenshots at the fixed camera points listed in each design doc, compared side by side with the concept art (`stage_art/D1_concept/`); perf numbers within section 8 on the headless counter (draw calls, triangles, texture bytes).
