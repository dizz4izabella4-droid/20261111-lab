# Gemini 指示書 G21：演出の土台（演出カメラ・上下の黒帯・スロー・音を引く）

- 作成：2026-12-14 02:50 JST（Claude）
- 本人：「どう見せるか　映画的な演出をたくさん盛りたい」「どんどん指示書をつくっていって」「モデルが低いAIでも作れるように丁寧に書いていってね」
- もとのネタ：`cinematic_idea_bank.md` の 0-01・0-02・0-03・0-04・0-05・0-06・0-07（束1）
- 入力の zip（G21_inputs.zip）は main（4dfe6cf 以降）から、下の INPUT FILES をそのまま。
- 2026-12-14：G21_inputs.zip を Claude が main 2ede147 から作って Drive `My Drive/orbital-relay/gemini_G21/G21_inputs.zip` に置いた（130KB）。
- 結果は Drive の My Drive/orbital-relay/gemini_G21/。
- **順番**：G22〜G27 はこの G21 の部品を使う。G21 を Claude が main に入れてから、G22〜G27 の zip を作る（その zip に `roman/js/cine/` が入る）。
- **G7（降下）・G9（帰り道）との関係**：G21 は G7・G9 のファイルを触らない。G7・G9 が届いたら、Claude が両方のカメラをこの仕組みに乗せ替える。
- 持ち主表（05）：新規 `roman/js/cine/`、`roman/tests/cine/`、bgm.js の1か所、main.js の [CINE G21] の差し込み。

## 貼り付け文

```
TASK G21: Build the shared "cinematic" layer of the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step). It gives every later feature four switches: (1) a director camera that plays a list of shots and then gives the view back, (2) black letterbox bars, (3) slow motion, (4) a "duck" that lowers music and world sound but keeps radio voices. This task builds the switches and one demo. It does not add cinematic moments to the story; later tasks do that.

READ THIS FIRST
- Write plain JavaScript ES modules. No TypeScript, no build step, no new libraries. Import three as `import * as THREE from 'three';` exactly like the other files.
- All new files go in roman/js/cine/ and roman/tests/cine/. Mark every change in an existing file with the comment `// [CINE G21]` on the same line or the line above.
- Every number the user may want to tune goes into one exported object `CINE` at the top of roman/js/cine/cine.js, with a short English comment per value.
- No memory allocation inside per-frame functions (`update`, `camera`): create Vector3 / Quaternion / Euler objects once at module level or in the constructor and reuse them.

INPUT FILES (in G21_inputs.zip; read them all first)
- roman/js/main.js, roman/js/bgm.js, roman/js/audio.js, roman/js/cockpit.js, roman/js/player.js, roman/js/util.js, roman/js/quality.js, roman/js/radio.js, roman/index.html, roman/css/style.css
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

FACTS ABOUT THE CURRENT CODE (verify them in the files; if one is wrong, follow the file and note it in ASSUMPTIONS.md)
F1. main.js has `function frame(now)`. Inside it: `const raw = (now - last) / 1000; let dt = Math.min(0.05, raw);` and later `if (S.paused || window.__hold) dt = 0;` and then `simulate(dt);`.
F2. Inside simulate, main.js calls `updateCamera(dt);` and on the next line `camera.updateMatrixWorld();`. updateCamera places the camera either in the cockpit (`S.view === 'cockpit'`, sets `cockPass.enabled = true; playerModel.visible = false;`) or behind the aircraft (chase view, `cockPass.enabled = false; playerModel.visible = true;`).
F3. The player aircraft is `player` (fields `pos` Vector3, `quat` Quaternion, `vel` Vector3, `speed`). Its visible model is `playerModel`. The two wingmen are `wing[0]` (Haru) and `wing[1]` (Rin), each with `pos` and `quat` (check wingmen.js / main.js for the exact field names).
F4. main.js function `pilot(dt, inp, chatty)` receives the player's input object `inp`. It already has a "locked input" pattern: `inp = Object.assign(_lockInp, inp, { ... })`.
F5. audio.js: `audio.ctx` is the AudioContext, `audio.master` is the master GainNode, `audio.world` is a GainNode for world sounds, connected to `audio.master`. Radio voices are connected to `audio.master` directly (not through `audio.world`). `audio.ready` is true after the user's first click.
F6. bgm.js: class `Bgm`, method `update(dt, ducking)` sets each slot's gain from `s.fade * master * this.duck * t.gain`. It also has `fadeTo(level, sec)` and `hold(on)` used by another feature; do not change their behaviour.
F7. The subtitles are the element `<div id="subs">` in index.html.

WHAT TO BUILD

Step 1. Create roman/js/cine/cine.js. Export `CINE` (tunables) and `class Cine`.

Step 2. Constructor: `new Cine({ camera, cockpit, playerModel, player, wing, audio, bgm, pc })`.
  - `camera`: the main THREE.PerspectiveCamera. `pc`: true on PC, false on phone (`!PHONE_TUNE` in main.js).
  - Create the letterbox DOM (Step 6) and nothing else that touches the page.

Step 3. Shots. `play(shots, opts)` starts a sequence and returns a number id. `shots` is an array of plain objects. Each shot has these fields (all optional except `dur`):
  - `dur` (seconds, real time, not slowed time).
  - `anchor`: what the camera is attached to. One of: 'player', 'wing0', 'wing1', 'world', or any object that has `pos` (Vector3) and `quat` (Quaternion).
  - `from`: camera position at the start of the shot, as [x, y, z]. If anchor is 'world' it is a world position; otherwise it is in the anchor's local frame (meters; -Z is the anchor's forward, +Y is its up).
  - `to`: camera position at the end of the shot (same frame as `from`). If missing, the camera stays at `from` (it still follows a moving anchor).
  - `look`: the point the camera looks at, in the same frame as `from`. Default [0, 0, 0] (the anchor itself).
  - `lookTo`: the look point at the end of the shot. If missing, `look` is used for the whole shot.
  - `target`: optional. One of 'player', 'wing0', 'wing1', or any object with `pos`. When set, the camera position still comes from `anchor`/`from`/`to`, but the camera looks at the target's CURRENT world position every frame, plus `look` read as a world-space offset in meters. Example: `{ anchor: 'world', from: [30, 42, 100], target: 'player', look: [0, 0, 0] }` keeps the camera fixed on the deck and turns it to follow the aircraft.
  - `targetMid`: optional array of anchors (same values as `target`). When set, the camera looks at the average of their current positions (for example ['player', 'wing0', 'wing1'] = the middle of the formation). If both `target` and `targetMid` are set, use `targetMid`.
  - `up`: 'anchor' (default; the anchor's up) or 'world' (+Y).
  - `fov`: vertical field of view in degrees at the start (default CINE.fov = 50). `fovTo`: at the end. Small numbers (12 to 25) make the "telephoto" look (idea 0-06).
  - `ease`: 'linear', 'inOut' (default), 'in', 'out'. Applies to the position, look and fov movement inside the shot.
  - `cut`: how this shot begins. 'hard' (default, instant), 'white' (the screen flashes white for CINE.flashSec and the shot starts under the flash), 'black' (a black dip for CINE.dipSec), 'blend' (the camera moves smoothly from the previous camera to this shot over CINE.blendSec).
  - `handheld`: 0 to 1, default CINE.handheld. Adds a tiny slow wobble to the camera (idea 0-05): rotation noise of amplitude handheld × CINE.handRot degrees with frequency about 0.7 Hz, plus a lag so the camera follows a moving anchor a little late. Use a smooth noise (sum of two sines with unrelated frequencies is fine). Never shake hard.
  - `slow`: a number between 0.1 and 1. While this shot plays, the game runs at this speed (Step 5). Default 1.
  - `cockpit`: true means this shot is the normal cockpit view (the director does not place the camera). Use it to start or end a sequence inside the cockpit.
  `opts` fields (all optional): `letterbox` (default true), `lock` (default true; the player's input is ignored while the sequence plays), `duck` (0 to 1, default null = no duck; Step 7), `skippable` (default false; Step 4), `onDone` (function, called once when the sequence ends or is stopped), `tag` (string for debugging).
  If `play` is called while another sequence plays, the new one replaces it: call the old `onDone`, then start the new one. The first shot of the new sequence uses its own `cut`.

Step 4. Methods and properties of Cine:
  - `stop()`: ends the current sequence now (calls `onDone` once). The view returns to the normal camera with a 'blend' of CINE.blendSec.
  - `get active()`: true while a sequence plays (including the final blend back).
  - `get locked()`: true while a sequence with `lock: true` plays.
  - `get timeScale()`: the current game speed multiplier (1 = normal). See Step 5.
  - `update(raw, paused)`: call once per frame with real seconds `raw` (not slowed). When `paused` is true, nothing advances. This advances shot timers, slow-motion ramps, the duck, the letterbox and flashes. If `skippable` is true and the player pressed fire, boost or the pause key this frame (read the same input object main.js uses; see `input.hit(...)` / `input.out` in main.js), call `stop()`.
  - `camera(cam, dt)`: call right after main.js's `updateCamera(dt)`. If no sequence is active, or the current shot has `cockpit: true`, return false and do nothing. Otherwise set `cam.position`, `cam.quaternion`, `cam.fov` (and call `cam.updateProjectionMatrix()`), then return true.
  - `slow(scale, holdSec, inSec, outSec)`: slow motion without a camera sequence. The game speed goes from its current value to `scale` over `inSec`, stays for `holdSec`, and returns to 1 over `outSec`. All in real seconds. Defaults: inSec CINE.slowIn (0.08), outSec CINE.slowOut (0.35).
  - `duck(level, sec, holdSec)`: lower music and world sound to `level` (0 = silent, 1 = normal) over `sec` real seconds, keep it for `holdSec` (null = until `unduck()`), then return to 1 over CINE.duckOut seconds. `unduck(sec)` returns to 1 over `sec`.
  - `letterbox(on)`: show or hide the bars by hand (a sequence with `letterbox: true` does this itself).
  - `dispose()`: remove the DOM it created and disconnect the audio node it inserted.

Step 5. Slow motion.
  - The game speed is the smallest of: the current shot's `slow` and the `slow()` ramp. It changes smoothly (never jumps), using the in/out times.
  - main.js multiplies `dt` by `cine.timeScale` (Step 9). Do not change any other speed in the game.
  - While the game speed is below 0.95, make the world sound a little duller and lower: insert ONE BiquadFilterNode (type 'lowpass') between `audio.world` and `audio.master` from cine.js (disconnect `audio.world` from `audio.master` once, connect world → filter → master). Normal cutoff 20000 Hz; at speed s the cutoff is 20000 × s^1.5, clamped to at least 900 Hz. Do this only after `audio.ready` is true; check every frame in `update` until it is done. Do not edit audio.js.

Step 6. Letterbox (idea 0-02).
  - Two DOM bars, one at the top and one at the bottom of the screen, black, `position: fixed`, `pointer-events: none`. Create them in cine.js with inline styles (do not edit style.css).
  - Height: CINE.barH (0.11) of the window height on PC. On phone in portrait (window height > width), use CINE.barHPortrait (0.06). On phone in landscape use CINE.barH.
  - They slide in over CINE.barIn (0.5 s) and out over CINE.barOut (0.6 s) with an ease-in-out curve (use CSS transform translateY and a JS-driven value, not a CSS transition, so pausing stops them).
  - z-index: above the 3D canvas and the HUD, below `#subs`. While the bars are visible, move `#subs` up so its bottom edge stays above the bottom bar (set its inline `transform: translateY(...)`; remove it when the bars go away). The subtitles must stay fully readable.
  - Also create one full-screen div for the 'white' and 'black' cuts (same z-index as the bars). White flash: opacity 1 → 0 over CINE.flashSec (0.35). Black dip: 0 → 1 → 0 over CINE.dipSec (0.4).

Step 7. Duck (idea 0-04).
  - Insert ONE GainNode in the same place as the filter of Step 5 (world → filter → duckGain → master). The duck sets this node's gain.
  - Music: add one property to bgm.js: `this.cineK = 1;` in the constructor, and multiply it into the gain in `update` (the expression from F6 becomes `s.fade * master * this.duck * this.cineK * t.gain`). Mark both lines `// [CINE G21]`. Cine sets `bgm.cineK` every frame.
  - Radio voices are not ducked (they go to `audio.master` directly).
  - A sequence with `opts.duck = x` ducks to x over CINE.duckIn (0.4 s) at the start and returns to 1 at its end.

Step 8. Hiding and showing the aircraft model and the cockpit.
  - While `camera()` returns true, main.js must render the outside view: `cockPass.enabled = false; playerModel.visible = true;` (done in main.js, Step 9). Cine does not touch `cockPass`.
  - When a sequence ends (or `stop()`), the last 'blend' goes from the director camera back to where main.js's normal camera is. To do that, `camera()` keeps returning true during the blend and mixes its own transform with the transform that updateCamera just wrote into `cam` (read it at the start of `camera()` before you overwrite it). When the blend is finished, return false.

Step 9. main.js hooks (small, marked `// [CINE G21]`):
  a. Import: `import { Cine, CINE } from './cine/cine.js';` next to the other imports.
  b. Create it after `bgm`, `cockpit`, `playerModel`, `player` and `wing` exist: `const cine = new Cine({ camera, cockpit, playerModel, player, wing, audio, bgm, pc: !PHONE_TUNE });`
  c. In `frame(now)`, right after the line `if (S.paused || window.__hold) dt = 0;` add: `cine.update(Math.min(0.1, raw), S.paused || !!window.__hold); dt *= cine.timeScale;`
  d. Right after `updateCamera(dt);` (inside simulate) add: `if (cine.camera(camera, dt)) { cockPass.enabled = false; playerModel.visible = true; }`
  e. In `pilot(dt, inp, chatty)`, at the top: when `cine.locked` is true, replace `inp` with a neutral input that keeps the aircraft flying straight at its current throttle: copy `inp` into the existing `_lockInp` object and set every steering, firing, boosting and transforming field to its "nothing pressed" value. Read the input object's fields in input.js / main.js to find them. Write the list of fields you neutralised in REPORT.md.
  f. When the player goes back to the title, the episode list, or a new launch (search main.js for where `rinSniper.clear()` is called; those are the reset points), call `cine.stop()`.
  g. Pass `cine` to nothing else for now. Later tasks will use it.

Step 10. Demo and dev trigger.
  - If the page URL has `?cine=demo`, 6 seconds after the aircraft finishes the catapult launch (search main.js for `S.mode = 'launch'` and for where the mode becomes 'flight'), play this sequence once: shot 1: anchor 'player', from [-40, 6, -10] to [-25, 4, 30], look [0, 0, 0], fov 45, 3 s, cut 'white'; shot 2: anchor 'player', from [0, 60, -400], look [0, 0, 0], fov 14, 3 s, cut 'hard' (telephoto); shot 3: anchor 'player', from [12, -8, -30], look [0, 0, -200], fov 60, 2.5 s, slow 0.3, cut 'black'; shot 4: cockpit: true, 0.1 s. opts: { duck: 0.25, skippable: true }.

Step 11. Phone and PC.
  - Same shots on both. On phone (`pc: false`): the handheld wobble uses half the amplitude; nothing else changes. Cine itself must not add render passes, render targets, lights or meshes.

TESTS AND DELIVERABLES
1. Every changed or new file in full, at its original path: roman/js/cine/cine.js, roman/js/main.js, roman/js/bgm.js.
2. roman/tests/cine/t_cine.mjs — Node test with fakes (real `three` package; fake camera = THREE.PerspectiveCamera; fake player/wing objects with pos and quat; fake audio = null; fake bgm = { cineK: 1 }; no DOM: Cine must work when `document` is undefined, skipping the DOM parts). Print one line per check, `PASS` or `FAIL`:
   (1) with no sequence, `camera()` returns false and `timeScale` is 1;
   (2) `play([{ anchor: 'world', from: [0, 0, 100], look: [0, 0, 0], dur: 1 }])` then one `update(0.016)` and `camera()`: camera position is (0, 0, 100) ± 0.01 and it looks toward -Z (its forward vector's z < -0.99);
   (3) a shot with `slow: 0.3`: after `update` calls totalling 0.3 s, `timeScale` is 0.3 ± 0.02; after the sequence ends and 0.5 s more, `timeScale` is 1 ± 0.01;
   (4) `onDone` is called exactly once at the end, and exactly once when `stop()` is called early;
   (5) `locked` is true during a sequence with default opts and false after it;
   (6) `slow(0.25, 0.5)`: `timeScale` never jumps by more than 0.2 between two updates of 1/60 s;
   (7) `duck(0, 0.2, 0.3)` sets `bgm.cineK` to 0 ± 0.02 after 0.25 s and back to 1 ± 0.02 after CINE.duckOut + 0.6 s more;
   (8) a shot with `cockpit: true` makes `camera()` return false;
   (8b) a shot `{ anchor: 'world', from: [100, 0, 0], target: 'player', dur: 2 }` with the fake player moving from (0, 0, 0) to (0, 0, -50): the camera stays at (100, 0, 0) and its forward vector points at the player's current position (angle under 1 degree) at both ends;
   (9) 10,000 frames of update + camera on a 4-shot sequence run in under 40 ms;
   final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. roman/tests/cine/cine_view.html — a page that loads three from the same import map as roman/index.html, shows a grey grid floor and three box "aircraft", and has buttons "play demo", "slow 0.25", "duck", "letterbox on/off", "PC/phone". It uses roman/js/cine/cine.js directly.
4. ASSUMPTIONS.md and REPORT.md (every change, file by file; which input fields you neutralised in Step 9e; anything in FACTS that was different).
Return everything as one zip named G21_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/.
2. Do not edit roman/js/descent.js, roman/js/space.js, roman/js/fx.js, roman/js/acefx.js, roman/js/audio.js, roman/css/style.css, anything in roman/js/ember/, roman/js/rescue/ or roman/js/stage/ (other tasks own them). Do not edit icarus/index.html. Do not change saved-data keys.
3. Do not use names, characters, designs, music or images from other works. No image or audio files. No network loads except `three` through the import map.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals (no `window.xxx =`).

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_cine.mjs prints `ALL_PASSED=true`.
3. In the game with `?cine=demo`, the four shots play after launch, the bars slide in and out, the third shot is slow, music and engine sound drop while radio voices stay, and the cockpit view returns. Without `?cine=demo`, nothing in the game looks or sounds different.

END OF ORDER
```
