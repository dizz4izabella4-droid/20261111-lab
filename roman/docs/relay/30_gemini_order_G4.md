# Gemini 指示書 G4：EMBER LINE の仕上げ（街の場面のつなぎ込み）

- いつ出すか：G1・G2・G3・G5・G6 が ember/base に入ったあと（079b632）。今がそのとき。
- 入力の zip（G4_inputs.zip）は ember/base（079b632 以降）から、下の INPUT FILES をそのまま。
- 結果は Drive の My Drive/orbital-relay/gemini_G4/。
- 同時に動いている指示書とのすみ分けは 05_file_owners.md。G4 は降下（G7）・帰り道（G9）・リンの狙撃（G8）・宇宙のランダム事件（G10〜）のファイルに触らない。

## 貼り付け文

```
TASK G4: Finish the city part of the episode "EMBER LINE" of the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step): from arrival in the city sky through the assault, the repair drones, the chase, the cloud wall and the ring scene. The whole episode is already playable. Make this part look and feel finished on PC and phone.

CONTEXT
1. roman/js/ember/ember_line.js runs the whole episode: launch → space → descent path → re-entry flames (only dialogue audible) → city sky → swarm assault → calm, green repair drones working → chase one drone → cloud wall (open a hole with the reduced-power heavy laser) → ring inside the clouds → automatic return above the clouds → end card → episode list. The ring can be shot and destroyed; then discovery dialogue stops, the signal stops, the drones switch off, and the return has no see-off.
2. roman/conversation/ember_lines.json is the adopted script (140 lines, each with a trigger key). It is final.
3. The real parts are in roman/js/ember/ and already loaded by ember_line.js: repair_drones.js, cloud_wall.js, autoflight.js, endcard.js. roman/js/ember/standins.js is only the fallback. hostiles.js, descent.js, weapons.js, playerarms.js, audio.js and bgm.js already have the new APIs listed in STEP 1.
4. Some parts of ember_line.js are workarounds that exist only because the new APIs were missing when it was written (listed in STEP 1).
5. Other tasks are working at the same time on other parts. Do not edit their files: the descent and re-entry visuals (roman/js/descent.js, space.js, fx.js, acefx.js, audio.js, css/style.css), the return flight (in ember_line.js the methods `_startReturn`, `_return`, `stop`, `camera` and the EMBER return tunables; roman/js/ember/autoflight.js, roman/js/ember/endcard.js, roman/js/ember/return_*.js, roman/js/dest/icarus_stage.js), the wingmen (roman/js/wingmen.js, enemies.js, rin_sniper.js), and anything for random space events.

INPUT FILES (in G4_inputs.zip; read them all first)
- roman/js/ember/ember_line.js, roman/js/ember/standins.js, and every other file in roman/js/ember/
- roman/js/main.js (lines marked `[EMBER 骨組み]` are the hooks)
- roman/js/descent.js, roman/js/hostiles.js, roman/js/weapons.js, roman/js/playerarms.js, roman/js/audio.js, roman/js/bgm.js, roman/js/radio.js, roman/js/util.js
- roman/js/dest/icarus_stage.js, roman/js/space.js, roman/js/quality.js
- roman/conversation/ember_lines.json, roman/index.html, roman/css/style.css
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

STEP 1 — replace the workarounds with the real APIs (keep the old path as a fallback when the API is missing)
1. Hostiles: use `new Hostiles(scene, cfg)` / `wake()` / `allDown()` / `countAlive()` / `lightsOn()` for the city enemies instead of `_place()`, `_startAssault()` relocation and `_hostilesHold()`. Before the assault the red lights are off; at `assault_start` they all switch on in the same frame.
2. Flames: call `descent.begin(free, { burnHold })` with burnHold = max(20, T + 2) − 5, where T = sum over the `shake` and `fire` lines of max(1.8, chars / 6 + 0.5) + 0.3 seconds. Space the `fire` lines evenly over the hold. Use the returned `shake` for camera shake. Keep `burnReady()` only as the fallback.
3. Beam: use `weapons.onBeam(origin, dir, power)` instead of the `ember.beam()` call in main.js `laserDestroy`. Use `weapons.addProps()/removeProps()` for the repair drones and the ring instead of `propMux` when present.
4. Sound: `audio.muteWorld`, `audio.signal`, `audio.signalStop`, `audio.urgentBeep`, `bgm.fadeTo`, `bgm.hold` are already called; check the timing and levels against the story (signal quiet and sad, never louder than voices; only voices inside the flames).

STEP 2 — visual quality (the existing space scene and the Icarus city are the quality bar)
1. The swarm assault, the repair drones at work, the chase, the cloud wall, the hole, the ring area and the wreck field must match or exceed the existing space and Icarus visuals in lighting, colour and detail on PC, and look consistent on phone. You may improve repair_drones.js, cloud_wall.js and hostiles.js for this.
2. Light the new objects with the Icarus stage's sky and sun (read them from roman/js/dest/icarus_stage.js; do not edit it) so they sit in the same world. The ring must be hidden by the cloud until the player is inside.
3. Phone (`PHONE_TUNE` true): keep the added cost of the episode within the current phone budget (no extra full-screen render targets; reduce counts, not features).

STEP 3 — finishing
1. `?ember=PHASE` in the URL (PHASE is one of: city, assault, calm, chase, wall, discover, return; return only starts the existing return) starts the episode directly at that phase, for testing.
2. Every trigger key in ember_lines.json must be reachable in normal play; tune the trigger conditions in ember_line.js so situational keys (chase_far, wall_shrink, lock_first, tank_aim ...) can happen naturally.
3. The city turning hostile (shot_repair_2) is never a failure. Nothing in the episode is a failure.

PROHIBITIONS
1. Do not change the text, speaker or order of any line in ember_lines.json. Do not add lines, characters, ground forces or ally units.
2. Do not edit icarus/index.html. Do not change other episodes' behaviour or saved-data keys.
3. Do not use names, characters, designs, music or images from other works. No network loads except `three` through the import map.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md. Claude runs them.
5. Do not use `eval`, `new Function`, or new globals.
6. Edit only: roman/js/ember/ember_line.js (not the return methods listed in CONTEXT 5), roman/js/ember/standins.js, roman/js/ember/repair_drones.js, roman/js/ember/cloud_wall.js, roman/js/hostiles.js, new files in roman/js/ember/ named city_*.js, and in roman/js/main.js only the lines marked `[EMBER 骨組み]` and the `ember.beam(...)` call in `laserDestroy`.

DELIVERABLES
1. Every changed or new file in full, at its original path. Mark every change in existing files with `// [EMBER G4]`.
2. roman/tests/ember/t_ember_line.mjs — a Node test with fakes that runs the whole episode twice (watching the ring; destroying the ring) and prints every trigger key that was never spoken, one line per check, final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. ASSUMPTIONS.md and REPORT.md (every change, file by file; visual changes described for PC and phone).
Return everything as one zip named G4_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_ember_line.mjs prints `ALL_PASSED=true` with both runs reaching the end card.
3. Opening the game with `?ember=wall` on PC and phone shows the cloud wall and the hole works.

END OF ORDER
```
