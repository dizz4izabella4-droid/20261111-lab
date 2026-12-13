# Gemini 指示書 G27：空から宇宙へ抜ける（空が黒くなり星が出る・風の音が消える）

- 作成：2026-12-14 03:50 JST（Claude）
- もとのネタ：`cinematic_idea_bank.md` の L-02・L-03・O-10（束7）
- **前提**：G21、G9（EMBER LINE の帰り道）、G14（地上ステージの共通の土台）、G18（宇宙ステージの土台。stage_host.js を書き換える）が main に入ってから。G15〜G17（峡谷・陸上艦・洋上）があればそれにも使う。
- すみ分け：G14 の `stage_sky.js` には、高度で天頂が暗くなり星が出る仕組みがもうある（67 の WHAT TO BUILD 2）。G9 は帰り道の空を自分で作る。G27 はこの2つの「空が黒くなっていく」見え方を一つの数字の表にそろえ、地上ステージの終わりに「雲を抜けて宇宙へ戻る」操作なしの場面を足す。
- 結果は Drive の My Drive/orbital-relay/gemini_G27/。
- 持ち主表（05）：新規 `roman/js/cine/sky_exit.js`、`roman/tests/cine/t_sky_exit.mjs`、stage/stage_sky.js と stage/stage_host.js と ember/return_fx.js の差し込み、main.js の [CINE G27]（必要なときだけ）。

## 貼り付け文

```
TASK G27: Make "leaving the sky for space" one shared, directed moment in the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step). Today two places darken the sky with altitude in their own way: the EMBER LINE return flight (roman/js/ember/return_fx.js, from task G9) and the ground-stage sky (roman/js/stage/stage_sky.js, from task G14). Give both the same look from one table of numbers, add a wind sound that fades out as the air thins, and add a non-interactive "climb back to space" ending to every ground stage, filmed with the cinematic layer `Cine` (roman/js/cine/cine.js).

READ THIS FIRST
- Write plain JavaScript ES modules. No TypeScript, no build step, no new libraries.
- New code goes in the new file roman/js/cine/sky_exit.js. Changes to existing files are small and marked with `// [CINE G27]`.
- Every number goes into one exported object `SKYX` at the top of sky_exit.js, with a short English comment per value.
- No memory allocation inside per-frame functions.
- Do not change roman/js/cine/cine.js. Use only `cine.play`, `cine.stop`, `get active`, `duck`, `unduck`. Read cine.js first for the shot fields.
- The result must look at least as good as today's EMBER LINE return and today's stage sky, on PC and on phone. If you cannot make it as good, keep the existing look and only add the shared numbers, and say so in REPORT.md.

INPUT FILES (in G27_inputs.zip; read them all first)
- roman/js/cine/cine.js, roman/js/main.js, roman/js/space.js, roman/js/audio.js, roman/js/util.js, roman/js/quality.js
- roman/js/ember/ember_line.js, roman/js/ember/return_fx.js, roman/js/ember/return_cam.js, roman/js/ember/autoflight.js, roman/js/dest/icarus_stage.js
- roman/js/stage/stage_kit.js, roman/js/stage/stage_sky.js, roman/js/stage/stage_host.js, and every stage folder present (roman/js/stage/canyon/, landship/, ocean/)
- roman/docs/relay/60_stage_common.md, roman/docs/relay/73_space_stage_common.md
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. If return_fx.js or the stage files do not exist at all, do the parts that do not need them and list what you skipped in ASSUMPTIONS.md. Do not stop and do not ask.

FACTS ABOUT THE CURRENT CODE (verify; if one is wrong, follow the file and note it in ASSUMPTIONS.md)
F1. The space background (space.js) is drawn behind everything, also inside destinations and stages. A sky that becomes transparent or dark at the top lets the real stars of space.js show through.
F2. stage_sky.js has an altitude term: the zenith darkens toward black between about 6 and 15 km and stars fade in.
F3. return_fx.js (G9) darkens the sky during the EMBER LINE return climb and fades stars in, using the Icarus stage's own sun and colours.
F4. stage_host.js runs a stage; the stage game calls `end(kind)`; `end('clear')` shows the end card and returns to the episode select.

WHAT TO BUILD

Step 1. Create roman/js/cine/sky_exit.js exporting `SKYX` and these functions and class:
  a. `skyExitK(altM)`: returns a number from 0 to 1 for an altitude in meters: 0 below SKYX.startM (6000), 1 above SKYX.endM (15000), smooth (smoothstep) in between.
  b. `skyExitColors(k, sunElev, outTop, outHorizon)`: writes into two THREE.Color objects the zenith and horizon colours for exit progress k and sun elevation sunElev (radians): at k = 0 return the caller's normal sky (the caller passes it in `outTop`/`outHorizon` first; mix from those); toward k = 0.5 the zenith becomes deep blue-violet (SKYX.mid, about rgb 0.05, 0.07, 0.20); at k = 1 the zenith is black (SKYX.top, rgb 0.003, 0.004, 0.010) and the horizon is a thin bright blue band (SKYX.limb, about rgb 0.25, 0.45, 0.85) that keeps the sun's warm tint when sunElev is low. No allocation.
  c. `skyExitStars(k)`: star visibility 0 to 1: stays 0 until k = SKYX.starFrom (0.35), reaches 1 at k = 0.9, smooth. Stars appear from the top of the sky first: callers multiply by a height factor (1 at the zenith, 0 at the horizon) raised to the power (1 − k) × 3.
  d. `class Wind`: `new Wind(audio)`, `update(k, speed)`: a synthesized wind sound (looping filtered noise made with `audio.ctx`, connected to `audio.world`). Gain rises with airspeed (0 at 0 m/s, full at 400 m/s, max gain SKYX.windGain 0.18) and falls with k: gain × (1 − k)^2. The lowpass cutoff goes from 1400 Hz at k = 0 to 300 Hz at k = 0.8. At k ≥ 0.98 the gain is exactly 0 (the moment of silence when reaching space). `stop()`, `dispose()`. Create nothing until `audio.ready` is true.

Step 2. Use the shared numbers in both skies (marked `// [CINE G27]`):
  a. stage_sky.js: replace its own altitude darkening and star fade with `skyExitK`, `skyExitColors` and `skyExitStars`. Keep everything else (sun disk, halo, cirrus, haze) as it is.
  b. ember/return_fx.js: the same. The return climb happens in the Icarus stage's local altitude; map it so that the top of the return path (`EMBER.returnPath`'s highest point) reaches k = 0.85, and the end card comes as before. If return_fx.js uses a different altitude scale, write the mapping in REPORT.md.
  c. Both: create one `Wind` and call `wind.update(k, speed)` every frame where the player is in the air (stage, EMBER city and return). In EMBER LINE, keep the wind off inside the re-entry flames (the existing muting already covers `audio.world`).

Step 3. The stage ending "climb back to space" (O-10). In stage_host.js (marked `// [CINE G27]`):
  a. This applies only to stages that have their own sky (the build result does NOT have `space: true`). Space stages (`space: true`, see roman/docs/relay/73_space_stage_common.md) keep today's ending exactly as it is.
  a2. When such a stage game calls `end('clear')`, do not show the end card at once. First run an automatic climb: take control away (use the same autopilot approach as roman/js/ember/autoflight.js: import and reuse `AutoFlight` if it fits; otherwise write a small one inside sky_exit.js), and fly the player up along a smooth path: pitch up to SKYX.climbPitch (55 degrees) over 2 s, accelerate to 700 m/s, climb from the current altitude to SKYX.endM + 2000 m. The wingmen follow in formation.
  b. Film it with `cine.play` and these shots (opts `{ letterbox: true, lock: true, skippable: true, duck: null }`):
     shot 1: `{ anchor: 'player', from: [0, 6, 30], look: [0, 2, -60], fov: 60, dur: 3, cut: 'black' }` — behind the aircraft as it pitches up;
     shot 2: `{ anchor: 'world', from: <a point 600 m to the side and 300 m below the player at shot start>, targetMid: ['player', 'wing0', 'wing1'], look: [0, 0, 0], fov: 22, fovTo: 30, dur: 5, cut: 'hard', handheld: 0.3 }` — the three aircraft rising above the ground or sea, small against the sky;
     shot 3: `{ anchor: 'player', from: [-30, 8, 10], to: [-18, 4, -20], look: [0, 0, -100], fov: 50, dur: 4, cut: 'white' }` — punching through the cloud layer, if the stage has one (white flash on the cut);
     shot 4: `{ anchor: 'player', from: [0, 40, 120], to: [0, 120, 420], target: 'player', look: [0, 0, 0], fov: 45, fovTo: 32, dur: 6, cut: 'hard' }` — pulling back while the sky turns black and stars appear;
     then hold on the last frame while `Wind` reaches silence, and show the stage's normal end card (the existing `end('clear')` behaviour) when the sequence ends.
     The climb must reach k ≥ 0.95 before shot 4 ends; tune the climb speed, not the shot lengths, if it does not.
  c. `end(kind)` with any kind other than 'clear' keeps today's behaviour.
  d. Dev: URL `?stage=<id>&exit=1` calls `end('clear')` 10 s after the stage starts, so the ending can be checked quickly.

Step 4. Phone and PC: the same shots and the same colours. Stars on phone use the existing star rendering (no extra star mesh). No extra render targets.

TESTS AND DELIVERABLES
1. Every changed or new file in full, at its original path: roman/js/cine/sky_exit.js, and each changed file among roman/js/stage/stage_sky.js, roman/js/stage/stage_host.js, roman/js/ember/return_fx.js, roman/js/main.js.
2. roman/tests/cine/t_sky_exit.mjs — Node test (real `three`; audio = fake object with a fake ctx that records created nodes, or `{ ready: false }`). Print one line per check, `PASS` or `FAIL`:
   (1) `skyExitK(0)` = 0, `skyExitK(6000)` = 0, `skyExitK(15000)` = 1, `skyExitK(30000)` = 1, and it never decreases between 0 and 20000 m (check every 100 m);
   (2) `skyExitColors(1, 0.3, top, hor)`: `top` is darker than rgb(0.02, 0.02, 0.03) in every channel; the horizon's blue channel is greater than its red channel;
   (3) `skyExitStars(0.2)` = 0, `skyExitStars(1)` = 1, never decreasing;
   (4) `Wind.update(0.99, 500)` sets the gain target to 0; `update(0, 400)` sets it to SKYX.windGain ± 0.01 (read the recorded gain values);
   (5) 100,000 calls of `skyExitColors` allocate nothing (check that `new THREE.Color` is not called inside it by reading the source text) and run in under 50 ms;
   final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. If stage_host.js exists: roman/tests/cine/t_stage_exit.mjs — with the G14 fakes, `end('clear')` starts the climb, `cine.play` is called once with 4 shots, the end card appears only after the sequence's `onDone`, and `end('fail')` (or any other kind) shows nothing new.
4. ASSUMPTIONS.md and REPORT.md (every change, file by file; the colour values; how each sky maps altitude to k; what you skipped if a file was missing).
Return everything as one zip named G27_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/.
2. Do not edit roman/js/cine/cine.js, roman/js/space.js, descent.js, fx.js, acefx.js, audio.js, css/style.css, roman/js/rescue/, or icarus/index.html. In roman/js/ember/ edit only return_fx.js. In roman/js/stage/ edit only stage_sky.js and stage_host.js. Do not change saved-data keys.
3. Do not change the EMBER LINE story, its end card text, or when `return_report` is said.
4. Do not use names, characters, designs, music or images from other works. No image or audio files. No network loads except `three` through the import map.
5. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
6. Do not use `eval`, `new Function`, or new globals.

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_sky_exit.mjs (and t_stage_exit.mjs if made) print `ALL_PASSED=true`.
3. In the game: the EMBER LINE return and every ground stage's ending climb show the same darkening sky with stars appearing from the top, and the wind fades to silence at the edge of space. A stage ending plays the four shots and then its end card.

END OF ORDER
```
