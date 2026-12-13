# Gemini 指示書 G9：EMBER LINE の帰り道の演出（操作なし・映像で見せる）

- 本人：「帰りの景色も重要だから演出とグラフィック強化ね」
- 入力の zip（G9_inputs.zip）は main（e45df9a 以降）から、下の INPUT FILES をそのまま。
- 結果は Drive の My Drive/orbital-relay/gemini_G9/。
- G7（降下）とのすみ分け：G9 は descent.js・space.js・fx.js・acefx.js・audio.js・style.css を書き換えない（G7 が触るため）。新しいものは roman/js/ember/return_*.js に置く。main.js は印つきの1〜2行だけ。合体のときに Claude が G7 と G9 のカメラの差し込み口をそろえる。

## 貼り付け文

```
TASK G9: Turn the return flight at the end of the episode "EMBER LINE" in the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step) into a directed, cinematic sequence with top-quality visuals, on PC and on phone. The player has no control during the return.

CONTEXT
1. Today: after the ring scene, roman/js/ember/ember_line.js enters phase 'return' (`_startReturn(seeOff)`, `_return(dt, pl, prompt)`). The aircraft flies itself (roman/js/ember/autoflight.js, `AutoFlight`) along `EMBER.returnPath` in the Icarus city sky (local coordinates; the city is drawn by roman/js/dest/icarus_stage.js, its cloud layer is near `W.CLOUD_Y`), up to local (100, 2100, 2400). The radio line `return_report` plays once the aircraft is above y 1300. Then, `EMBER.cloudsOnly` seconds after the radio is quiet, the end card (roman/js/ember/endcard.js) shows 'EMBER LINE' / 'END' and the game goes back to the episode list. main.js already blocks player control while `ember.autoOn` is true.
2. There are two endings, chosen by `seeOff` in `_startReturn(seeOff)`:
   - Ring left alone (seeOff = true): one repair drone ('seeoff', roman/js/ember/repair_drones.js) escorts the aircraft for about 13 s, stops, turns to look at it, then goes back to the ring. The distress signal sound keeps playing faintly.
   - Ring destroyed (seeOff = false): no drone, the signal is silent, every repair drone has fallen. This ending must feel lonelier: emptier frames, colder and dimmer light, longer quiet holds.
3. The space scene (roman/js/space.js) and the Icarus city are the quality bar. The return must look at least as good. You may improve the existing return code, the Icarus stage sky, clouds and light (roman/js/dest/icarus_stage.js), and the end-card timing when the result is as good or better on both PC and phone.
4. Another task (G7) is rewriting the descent at the same time. It edits roman/js/descent.js, roman/js/space.js, roman/js/fx.js, roman/js/acefx.js, roman/js/audio.js and roman/css/style.css. Do not edit those six files.

WHAT TO BUILD
1. Camera direction for the return: a short sequence of shots with smooth cuts or blends, for example: cockpit view as the aircraft lifts away from the ring → outside shot of the aircraft climbing over the empty city, long shadows → (ring kept) the escort drone in frame beside the aircraft, its green light, then the drone stopping and watching it leave; (ring destroyed) the aircraft alone, a wide shot with the city small and silent below → punch up through the cloud deck → the aircraft above a sea of clouds lit by a low sun → a slow, high wide shot as the sky darkens toward space and the first stars appear → hold, then the end card. Pick the shots and timing yourself; it must feel like a film, not a game menu. The `return_report` subtitle must stay readable over every shot.
2. Visuals: sunlit cloud tops and edges, light shafts through gaps, wisps rushing past during the punch-through, the sky gradient deepening from blue to dark with stars fading in at the top, haze over the city below, the aircraft's thruster glow and contrails. Use the Icarus stage's own sun direction and colours so everything matches.
3. The two moods: ring kept = warm low sun, the escort drone's green light as the last thing seen from the city. Ring destroyed = colder, dimmer, no green light anywhere, longer quiet holds, the end card a little later.
4. Path and timing: you may change `EMBER.returnPath` (keep it starting near the ring and climbing above the clouds) and `EMBER.cloudsOnly`. The return from leaving the ring to the end card should take about 45 to 70 s. Keep `return_report` and the end card exactly as they are (same text, same callbacks, `toEpisodes` at the end).
5. Code layout: new files roman/js/ember/return_fx.js (visual effects) and roman/js/ember/return_cam.js (camera). In ember_line.js, edit only `_startReturn`, `_return`, `stop`, the `EMBER` tunables used by the return, and add a method `camera(cam, dt)` that returns true when it placed the camera this frame. In main.js, add one marked call right after `updateCamera(dt)` that lets `ember.camera(camera, dt)` override the camera while it returns true. Synthesize any new sound inside return_fx.js with the game's AudioContext (`audio.ctx`) and the world bus (`audio.world`); no audio files.
6. Quality levels: PC (Apple M4 class, 1440p) at 60 fps with full effects; phone (`PHONE_TUNE` true in main.js, `pc: false` in ember_line.js) at 30 fps with the same shots and lighter effects (fewer particles, no extra full-screen render targets beyond one half-resolution target). The phone version must still look finished, not stripped. No per-frame memory allocation in the update functions.

EDIT ONLY: roman/js/ember/return_fx.js (new), roman/js/ember/return_cam.js (new), roman/js/ember/ember_line.js (only the parts listed in WHAT TO BUILD 5), roman/js/ember/autoflight.js, roman/js/dest/icarus_stage.js, and roman/js/main.js (the one camera call only). Mark every change in existing files with `// [EMBER G9]`.

PROHIBITIONS
1. Do not change roman/conversation/ember_lines.json or any dialogue text, speaker or order.
2. Do not edit icarus/index.html (it is in the zip to read only). Do not change other episodes or saved-data keys.
3. Do not edit roman/js/descent.js, roman/js/space.js, roman/js/fx.js, roman/js/acefx.js, roman/js/audio.js or roman/css/style.css.
4. Do not use names, characters, designs, music or images from other works. No image or audio files; generate textures in code. No network loads except `three` through the import map.
5. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
6. Do not use `eval`, `new Function`, or new globals.

DELIVERABLES
1. Every changed or new file in full, at its original path.
2. roman/tests/ember/t_return.mjs — Node test with fakes (real `three` package; fake DOM, radio and audio as needed). Checks, one line each, `PASS` or `FAIL`:
   (1) ring kept: from `_startReturn(true)`, stepping at 1/60 s, `return_report` is said once and the end card's `onDone` leads to `toEpisodes` once, within 90 s;
   (2) ring destroyed: the same with `_startReturn(false)`, and no drone with id 'seeoff' ever exists;
   (3) the destroyed ending reaches the end card later than the kept ending;
   (4) `camera(cam, dt)` returns true on every frame of the return before the end card and false after `stop()`;
   (5) 600 frames of the return effects' update run in under 50 ms total on PC settings;
   final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. roman/tests/ember/return_view.html — runs the whole return alone (no mothership needed), with buttons "ring kept", "ring destroyed", "PC/phone".
4. ASSUMPTIONS.md and REPORT.md (every change, file by file; the shot list with times for both endings; what differs between PC and phone).
Return everything as one zip named G9_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G9_inputs.zip; read them all first)
- roman/js/ember/ember_line.js, roman/js/ember/autoflight.js, roman/js/ember/repair_drones.js, roman/js/ember/cloud_wall.js, roman/js/ember/endcard.js
- roman/js/dest/icarus_stage.js, roman/js/main.js, roman/js/space.js, roman/js/fx.js, roman/js/acefx.js, roman/js/cockpit.js, roman/js/player.js, roman/js/models.js, roman/js/wingmen.js, roman/js/quality.js, roman/js/audio.js, roman/js/util.js
- roman/conversation/ember_lines.json, roman/index.html, roman/css/style.css, icarus/index.html

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_return.mjs prints `ALL_PASSED=true`.
3. In the game, both endings play from the ring to the end card with no input, the `return_report` subtitle is shown, and the game returns to the episode list.

END OF ORDER
```
