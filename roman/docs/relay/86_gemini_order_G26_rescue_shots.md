# Gemini 指示書 G26：人助けの始まりと終わり（遠くの灯に首が向く・窓の明かりの点滅で見送る）

- 作成：2026-12-14 03:40 JST（Claude）
- もとのネタ：`cinematic_idea_bank.md` の N-01・N-02（束6）
- **前提**：G21 と、ランダムイベントの G10〜G13 が main に入ってから（G26 は `roman/js/rescue/` のファイルに足し算をする）。
- 共通の仕様：`40_rescue_events_spec.md`。本人：「裏とかなく、普通に感謝されて終わり。」→ 見送りは明るく、短く。
- 台詞は増やさない（台本は ChatGPT の `random_event_dialogue_draft.md` をそのまま使っている）。
- 結果は Drive の My Drive/orbital-relay/gemini_G26/。
- 持ち主表（05）：新規 `roman/js/cine/rescue_shots.js`、`roman/tests/cine/t_rescue_shots.mjs`、rescue/director.js と rescue/ev_*.js への足し算、main.js の [CINE G26] の差し込み。

## 貼り付け文

```
TASK G26: Add a cinematic start and a cinematic farewell to the seven random rescue events of the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), using the cinematic layer `Cine` in roman/js/cine/cine.js. Start: when a civilian calls for help, the pilot's head turns toward the far-away craft and its lights are seen blinking. Farewell: when the event is finished, the rescued craft leaves and blinks its window lights three times as a thank-you, seen from outside, then the view returns to the cockpit.

READ THIS FIRST
- Write plain JavaScript ES modules. No TypeScript, no build step, no new libraries.
- New code goes in the new file roman/js/cine/rescue_shots.js. Changes to existing files are additions, marked with `// [CINE G26]`.
- Every number goes into one exported object `RSHOT` at the top of rescue_shots.js, with a short English comment per value.
- No memory allocation inside per-frame functions.
- Do not change roman/js/cine/cine.js. Use only `cine.play`, `cine.stop`, `get active`. Read cine.js first: it explains the shot fields (`dur`, `anchor`, `from`, `to`, `look`, `lookTo`, `target`, `targetMid`, `up`, `fov`, `fovTo`, `ease`, `cut`, `handheld`, `slow`, `cockpit`) and the opts.
- Do not add, remove or reorder any radio line. The events already say their lines; this task only adds pictures.

INPUT FILES (in G26_inputs.zip; read them all first)
- roman/js/cine/cine.js, roman/js/main.js, roman/js/headlook.js, roman/js/player.js, roman/js/util.js
- roman/js/rescue/director.js and every roman/js/rescue/ev_*.js file (cargo, pods, tug, tanks, miner, robot, buoy)
- roman/docs/relay/40_rescue_events_spec.md (the contract between the director and the events)
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

FACTS ABOUT THE CURRENT CODE (verify; if one is wrong, follow the file and note it in ASSUMPTIONS.md)
F1. rescue/director.js (class `RescueDirector`) starts one event at a time at a point `at` 2500 to 4000 m ahead of the player, calls `start()` on the event module, then `update(dt)` every frame until it returns 'done', then removes it. 40_rescue_events_spec.md section 4 lists the module methods.
F2. Each event module builds its civilian craft in code (cargo ship, recovery ship and pods, work ship, mining ship, small tender craft with the robot, repair worker at a relay buoy). Civilian craft have lit windows and blinking navigation lights. The tanks event has no civilian craft.
F3. main.js updates the pilot's head turning with `headLook.update(dt, player, { active, target, rolling })` (search `headLook.update`). `target` is a world point to look at, or null.

WHAT TO BUILD

Step 1. A small addition to every event module except ev_tanks.js (marked `// [CINE G26]`):
  a. `get hero()`: returns the main civilian object as `{ pos, quat }` (the same Vector3 / Quaternion the module already moves; no copies). Cargo: the cargo ship. Pods: the recovery ship. Tug: the work ship. Miner: the mining ship. Robot: the tender craft (the pickup point). Buoy: the repair worker. ev_tanks.js returns null.
  b. `blinkLights(times, period)`: the hero's window lights (or, for the buoy worker, the helmet lamp) go off and on `times` times, each off-on cycle lasting `period` seconds; driven inside the module's own `update`. Keep the navigation lights blinking as before.
  c. `farewell()`: the hero starts leaving. Ships: accelerate gently along their current heading (or, if they have none, away from the player) from their current speed up to 60 m/s over 3 s. Robot: the tender craft, with the robot aboard, leaves the same way. Buoy: the worker stays; only the lamp blinks. After `farewell()`, `update(dt)` keeps moving and drawing the hero, and the getter `farewellDone` becomes true after 6 s.
  d. `nudgeLights(sec)`: for `sec` seconds, the navigation lights blink twice as fast and 1.5 times brighter (the "help" look at the start).

Step 2. rescue/director.js (marked `// [CINE G26]`):
  a. Add `this.onStart = null` and `this.onDone = null` (callbacks set by main.js).
  b. Right after the module's `start()`, call `this.onStart && this.onStart(module)`.
  c. When the module's `update` returns 'done': if the module has `farewell`, call `module.farewell()`, call `this.onDone && this.onDone(module)`, and keep calling `module.update(dt)` every frame until `module.farewellDone` is true or 7 s have passed; only then remove it as before. If the module has no `farewell` (tanks), call `onDone` and remove it at once as before.
  d. A cancel (player too far, sortie ended) still removes the event quietly at once, without `onDone`.

Step 3. Create roman/js/cine/rescue_shots.js exporting `RSHOT` and `class RescueShots`.
  Constructor: `new RescueShots({ cine, player, pc })`. Methods: `onStart(module)`, `onDone(module)`, `update(dt)`, `get lookTarget()` (a Vector3 or null), `reset()`.

Step 4. N-01 "a call for help: the head turns toward the far-away lights".
  a. In `onStart(module)`: if `module.hero` is null, do nothing. Otherwise call `module.nudgeLights(RSHOT.n01Nudge (5 s))` and set the look target to `module.hero.pos` for RSHOT.n01Look (2.6 s).
  b. `lookTarget` returns `module.hero.pos` during those 2.6 s, then null. main.js passes it to `headLook.update` as `target` when it is not null (Step 5b). The aircraft does not turn; only the pilot's head does.
  c. No letterbox, no camera sequence, no input lock for N-01. It must feel like part of normal flight.

Step 5. N-02 "the farewell".
  a. In `onDone(module)`: if `module.hero` is null (tanks), do nothing. If `cine.active` is true, do nothing. If the hero is more than RSHOT.n02Max (1800 m) from the player, do nothing.
  b. Otherwise call `module.blinkLights(3, 0.45)` after RSHOT.n02BlinkAt (1.2 s), and play at once:
     shot 1: `{ anchor: 'world', from: <player position + 40 m to the player's left + 10 m up>, to: <the same + 20 m forward>, targetMid: [<hero>, 'player'], look: [0, 0, 0], fov: 40, dur: 2.2, cut: 'black', handheld: 0.4 }` — the player's aircraft in the foreground, the rescued craft beyond it;
     shot 2: `{ anchor: 'world', from: <a point 120 m behind the hero and 25 m above it, at the moment shot 2 starts>, target: <hero>, look: [0, 0, 0], fov: 30, fovTo: 22, dur: 3.0, cut: 'hard', handheld: 0.3 }` — the craft leaving, its windows blinking;
     shot 3: `{ cockpit: true, dur: 0.1, cut: 'blend' }`.
     opts: `{ letterbox: true, lock: true, skippable: true, duck: 0.6 }`.
     Here <hero> means the object `module.hero` itself (it has `pos`), so cine follows it. "To the player's left" and "forward" use the player's orientation when the farewell starts. Compute the shot 2 start point when you build the shot list (you may estimate the hero's position 2.2 s later from its current velocity; write the method in REPORT.md).
  c. Buoy: shot 2 uses the worker with `from` 30 m to the side and 8 m above it, fov 34, and the helmet lamp blinks instead of windows.

Step 6. main.js hooks (marked `// [CINE G26]`):
  a. Import and create `const rescueShots = new RescueShots({ cine, player, pc: !PHONE_TUNE });` after `cine` and the rescue director exist; set `rescue.onStart = (m) => rescueShots.onStart(m); rescue.onDone = (m) => rescueShots.onDone(m);` (use the director variable name main.js already uses).
  b. In the `headLook.update(...)` call, use `rescueShots.lookTarget` as `target` when it is not null and no other target is set (landing targets keep priority).
  c. `rescueShots.update(dt)` once per flight frame; `rescueShots.reset()` next to every `cine.stop()` added by G21 and wherever the director is reset.
  d. URL `?ev=<id>` already starts an event for testing (G10). Add `?ev=<id>&fare=1`: the event returns 'done' after 8 s so the farewell can be checked quickly (implement this inside director.js, marked).

Step 7. Phone and PC: the same. The only new visual is the lights blinking (reuse existing materials or lights; no new lights, no new render passes).

TESTS AND DELIVERABLES
1. Every changed or new file in full, at its original path: roman/js/cine/rescue_shots.js, roman/js/rescue/director.js, every changed roman/js/rescue/ev_*.js, roman/js/main.js.
2. roman/tests/cine/t_rescue_shots.mjs — Node test with fakes (real `three`; fake cine recording `play`; fake player at the origin facing -Z; a fake module with `hero` = { pos, quat } at (0, 0, -900), and spies for `blinkLights`, `nudgeLights`, `farewell`). Print one line per check, `PASS` or `FAIL`:
   (1) `onStart(module)` calls `nudgeLights` once; `lookTarget` is the hero's pos for 2.6 s ± 0.05 and then null;
   (2) `onStart` with `hero` null does nothing and `lookTarget` stays null;
   (3) `onDone(module)` plays exactly once, with 3 shots, the first with `cut: 'black'`; `blinkLights(3, 0.45)` is called once, 1.2 s ± 0.05 later;
   (4) `onDone` with the hero 2500 m away does not play;
   (5) `onDone` while `cine.active` is true does not play;
   (6) a fake director run (start → 'done' → farewell) keeps calling the module's `update` until `farewellDone`, and calls `dispose` after it; a cancel calls `dispose` at once without `onDone`;
   final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. ASSUMPTIONS.md and REPORT.md (every change, file by file; for each event, what `hero` is and how its farewell moves).
Return everything as one zip named G26_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/.
2. Do not edit roman/js/cine/cine.js, roman/js/descent.js, space.js, fx.js, acefx.js, audio.js, css/style.css, wingmen.js, anything in roman/js/ember/ or roman/js/stage/. Do not edit icarus/index.html. Do not change saved-data keys.
3. In the event modules, only add the members of Step 1 and the code they need; do not change how the events play.
4. Do not use names, characters, designs, music or images from other works. No image or audio files. No network loads except `three` through the import map.
5. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
6. Do not use `eval`, `new Function`, or new globals.

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_rescue_shots.mjs prints `ALL_PASSED=true`.
3. In the game with `?ev=cargo&fare=1` (and the other ids): when the call comes, the pilot's head turns to the far lights; when the event ends, the rescued craft leaves and blinks its windows three times in a short outside shot, then the cockpit returns. The tanks event has no farewell shot.

END OF ORDER
```
