# Gemini 指示書 G10：ランダムイベントの進行役（いつ・どこで起きるか、無線・目印・進み具合、main.js へのつなぎ）

- 本人：「イベント案全部採用　起きる場所はランダム」「この台本で作って」
- 入力の zip（G10_inputs.zip）は ブランチ `rescue/base`（5ff7213 以降）から、下の INPUT FILES をそのまま。仕様 `40_rescue_events_spec.md` は relay/ember-line から同じ zip に入れる。
- 結果は Drive の My Drive/orbital-relay/gemini_G10/。
- G11〜G13 と同時に出してよい（中身の受け渡しは仕様の「契約」で決めてある）。

## 貼り付け文

```
TASK G10: In the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), build the director for seven random "help a civilian" events in open space, and hook it into main.js. Other orders (G11, G12, G13) build the seven event modules at the same time against the same contract; you build the director, the shared marker, progress bar and wingman helpers, and a stand-in event to test with.

READ FIRST
1. roman/docs/relay/40_rescue_events_spec.md is the specification. Sections 2, 3, 4 and 5 are your job. Follow it exactly.
2. roman/js/ember/ember_line.js shows how adopted dialogue is played through radio.external (say, _talk) and how propMux works (makePropMux). Copy that way of playing lines.
3. roman/conversation/random_event_lines.json holds the 50 adopted lines with event and trigger keys. Do not change any text, speaker or order in it.

WHAT TO BUILD
1. New file roman/js/rescue/director.js exporting `RESCUE` (all tunables: the timings, distances and limits from spec section 2) and `class RescueDirector`:
   - `constructor(c)` where c holds: scene, camera, player, wing, radio, explosions, shake, audio, hitPlayer, worldBoxes() (returns world.boxes), eligible() (returns true or false, written in main.js from spec section 2), pc, devMode().
   - Loads the lines file once with fetch. Loads event modules lazily with dynamic import of './ev_<id>.js' (cargo, pods, tug, tanks, miner, robot, buoy). If a module file is missing or fails to load, skip that id silently and use the next one in the bag.
   - `update(dt)`: eligibility timer, start, run the active event, play its lines, cancel rules (spec section 2), and the wingman holds.
   - `get foes()`: the active event's foes (empty array when none). `kill(t)`: forward to the event and spawn the explosion. `propSet`: a stable object `{ list, hit(p, dmg, at) }` that forwards to the active event's props (empty list when none), for `propMux.add`.
   - `reset()`: cancel the active event and reset the per-sortie counter.
   - The ctx object of spec section 4, built once per event run.
2. `ctx.marker`: a screen marker for the event (a small diamond and the label and distance in metres; on screen when visible, clamped to the screen edge with an arrow when not). DOM with inline styles only, z-index 6, pointer-events none. Label text comes from the module (`marker.set(pos, label)`).
3. `ctx.bar`: a thin progress bar with a label, top centre, inline styles, readable on phone.
4. `ctx.holdWing(i, goal, look)`: after the normal wingman update each frame, move wingman i from its current position toward goal with a smooth critically damped motion (no snapping, max speed 600 m/s), facing its motion or `look` if given; set its model position and rotation too. `holdWing(i, null)` blends it back to its normal slot over 1.5 s. Do not edit wingmen.js.
5. `ctx.wingShot(i, from, to)`: one short glowing rifle bolt from the wingman toward `to` (reuse the look of the wingman bolts in enemies.js `WingGuns` without editing enemies.js).
6. `ctx.rinSnipe(target)`: if `c.sniper` exists and has `shoot(target)` (the sniper of order G8, wired later by Claude), call it and return its result; otherwise return false.
7. A stand-in event roman/js/rescue/ev_test.js (`TestEvent`, id 'test', never in the random bag, only via `?ev=test`): a lit box with 3 swarm drones that attack it, using the triggers of the event 'buoy' for its lines, to prove the director works.
8. main.js hooks from spec section 5, marked `// [RESCUE G10]`, small and few. eligible() exactly as spec section 2 (SPEARPOINT: the `m1Cruise` test; EMBER LINE: `ember.phase === 'space' && !ember.said.has('space_dive')`; never in tutorial `curStart() === 'tut'`).

EDIT ONLY: roman/js/rescue/director.js (new), roman/js/rescue/ev_test.js (new), and roman/js/main.js through small hooks only. Do not edit any other existing file (other orders are editing hostiles.js, descent.js, space.js, fx.js, acefx.js, audio.js, wingmen.js, enemies.js, style.css and ember/ at the same time).

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/.
2. Do not edit icarus/index.html. Do not add or change saved-data keys.
3. Do not use names, characters, designs, music or images from other works. No image or audio files. No network loads except `three` through the import map and the game's own files.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals.

DELIVERABLES
1. Every changed or new file in full, at its original path.
2. roman/tests/g10/t_director.mjs (fakes for scene, radio, player, wing; real `three`). One line each, PASS or FAIL:
   (1) not eligible: no event starts in 600 s of updates;
   (2) eligible: the first event starts between 90 and 150 s;
   (3) after an event ends, no new event for at least 240 s, and never more than 2 per sortie;
   (4) the bag gives all 7 ids before any repeats;
   (5) the event centre is 2500 to 4000 m ahead, within 35 degrees of the heading, at least 1500 m from the origin, and outside the given boxes;
   (6) a fake event's lines play in file order, one at a time only when radio.busy() is false, each trigger once;
   (7) moving the player 8001 m from the centre cancels the event with no more lines;
   (8) a missing module id is skipped without throwing;
   (9) 600 updates with an active fake event allocate no new objects per frame;
   final line ALL_PASSED=true or ALL_PASSED=false.
3. roman/tests/g10/director_view.html: runs alone with ev_test.js, a free camera, and buttons "start test event", "move player away", "PC/phone".
4. ASSUMPTIONS.md and REPORT.md (every change, file by file; what differs between PC and phone).
Return everything as one zip named G10_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G10_inputs.zip; read them all first)
- roman/docs/relay/40_rescue_events_spec.md
- roman/js/main.js, roman/js/radio.js, roman/js/ember/ember_line.js, roman/js/wingmen.js, roman/js/enemies.js, roman/js/hostiles.js, roman/js/drones.js
- roman/js/weapons.js, roman/js/fx.js, roman/js/edgearrows.js, roman/js/quality.js, roman/js/util.js, roman/js/episodes.js, roman/js/mission_m1.js
- roman/conversation/random_event_lines.json, roman/conversation/speakers.json
- roman/index.html

ACCEPTANCE (Claude checks)
1. node --check passes for every JS file.
2. t_director.mjs prints ALL_PASSED=true.
3. In the game with ?ev=test, the test event starts 5 s after launch in NO ORDERS, its lines show as subtitles, the marker points to it, and landing cancels it.

END OF ORDER
```
