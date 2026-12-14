# Gemini 指示書 G23：宇宙の見せ場（発艦の横から・逆光の編隊・敵艦隊の目覚め・最初の変形）

- 作成：2026-12-14 03:10 JST（Claude）
- もとのネタ：`cinematic_idea_bank.md` の A-01・B-01・C-01・D-01・H-01・H-02・H-03（束2）
- B-01 は「地球の縁からの日の出」の案だったが、今の宇宙は太陽が地平線の上の決まった向きにあり、日の出の位置を作るには space.js（G7 が持っている）を変える必要がある。この指示書では、同じ見せ方を「太陽を背にした編隊の逆光」として作る。本当の日の出は G7 の合体のあとで別に頼む。
- H-01（影が先）は、宇宙の敵艦が止まっているので「最初は灯の消えた黒い影、そこから赤い灯が順に点く」形にした（H-03 と一緒）。
- **前提**：G21 が入ってから（2026-12-14 stage/base 30b3f2e に入った。公開前なので main ではなく stage/base から zip を作る）。G22 とは同時に出せる（触るファイルが重ならない。main.js は印つきの差し込みだけで、Claude が合わせる）。
- 結果は Drive の My Drive/orbital-relay/gemini_G23/。
- 持ち主表（05）：新規 `roman/js/cine/space_shots.js`、`roman/tests/cine/t_space_shots.mjs`、enemies.js の艦隊の2か所、main.js の [CINE G23] の差し込み。
- 2026-12-14 入力 zip を作って Drive に置いた（stage/base 30b3f2e から、Drive id 1GuIzbW4xL7I5BUpfz2MhMuyJs9prFGzW）。

## 貼り付け文

```
TASK G23: Add four directed camera moments in open space to the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), using the cinematic layer `Cine` in roman/js/cine/cine.js. Each moment plays automatically, once, at the right time. The four moments are in WHAT TO BUILD, Steps 3 to 6.

READ THIS FIRST
- Write plain JavaScript ES modules. No TypeScript, no build step, no new libraries.
- New code goes in the new file roman/js/cine/space_shots.js. Changes to existing files are small and marked with `// [CINE G23]`.
- Every number goes into one exported object `SHOTS` at the top of space_shots.js, with a short English comment per value.
- No memory allocation inside per-frame functions.
- Do not change roman/js/cine/cine.js. Use only `cine.play(shots, opts)`, `cine.stop()`, `get active`, `get locked`. Read cine.js first: it explains the shot fields (`dur`, `anchor`, `from`, `to`, `look`, `lookTo`, `up`, `fov`, `fovTo`, `ease`, `cut`, `handheld`, `slow`, `cockpit`) and the opts (`letterbox`, `lock`, `duck`, `skippable`, `onDone`).
- `anchor: 'world'` means the positions are world coordinates (meters). Any object with `pos` and `quat` can also be an anchor.

INPUT FILES (in G23_inputs.zip; read them all first)
- roman/js/cine/cine.js, roman/js/main.js, roman/js/models.js, roman/js/enemies.js, roman/js/wingmen.js, roman/js/player.js, roman/js/space.js, roman/js/hakoniwa.js, roman/js/util.js, roman/js/quality.js, roman/index.html
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

FACTS ABOUT THE CURRENT CODE (verify; if one is wrong, follow the file and note it in ASSUMPTIONS.md)
F1. models.js exports `CARRIER` (the player's mothership) with `deckY` (40), `catX` (the two catapults' x, [-28, 28]), `catStartZ` (250), `bowZ` (-430). The carrier sits at the world origin; the catapult launches toward -Z.
F2. main.js: the launch starts at `S.mode = 'launch'` (with `audio.catapult()`); during it, `S.launchDist` grows; later `S.mode` becomes 'flight'. Find exactly where launch ends.
F3. space.js exports `SUN_DIR` (a unit Vector3 pointing from the scene toward the sun).
F4. enemies.js exports `FLEET` ({ center, ships, wake, recall, ... }) and a fleet class (created in main.js as `fleet`). When the player comes within `FLEET.wake` (4500 m) of the fleet, the nearest ship launches a squad (`fleet.update(dt, player, PLAYER_R, onHit, onLaunch)`). Each ship is built from boxes and has red lamp boxes made with a material named `lamp` (see `shipMats()` and the ship builder). Check the exact world positions of the ships (FLEET.center + FLEET.ships, possibly scaled by SPREAD from hakoniwa.js) in the code.
F5. main.js: when the aircraft starts to transform, `player.update` produces the event 'xformStart' (search `e === 'xformStart'`). `FLIGHT.transformTime` is the transform duration in seconds. `player.form` is 'cruise' or 'ms'.
F6. `wing[0]` is Haru, `wing[1]` is Rin. A wingman flying with the player has `state === 'formation'`.
F7. `radio.speaking()` is true while a radio line plays. `episodes.js` / `S.episode` tell which episode is running; `curStart()` in main.js returns how it starts ('tut', 'm1', 'descent', 'icarus', 'free').

WHAT TO BUILD

Step 1. Create roman/js/cine/space_shots.js exporting `SHOTS` and `class SpaceShots`.
  Constructor: `new SpaceShots({ cine, player, wing, fleet, radio, pc })`.
  Methods: `onLaunchStart()`, `onXformStart()`, `update(dt, ctx)`, `resetSortie()`.
  `ctx` = { mode: S.mode, inDest: !!S.dest, foesNear: <number of live enemies within 5000 m of the player>, start: curStart() }.
  Keep a set `done` of moments already played in this sortie (cleared by `resetSortie()`, which main.js calls at every new launch and every return to the title or episode list).

Step 2. Common rules for every moment.
  a. Never start a moment while `cine.active` is true.
  b. Never start a moment while `ctx.inDest` is true (cities and other destinations) or when `ctx.start === 'tut'`.
  c. Every moment uses opts `{ letterbox: true, lock: true, skippable: true }` plus what its step says.
  d. Every sequence ends with a shot `{ cockpit: true, dur: 0.1 }` so the view returns to the cockpit smoothly.

Step 3. A-01 "the launch seen from beside the catapult".
  - Trigger: `onLaunchStart()` (main.js calls it right after `S.mode = 'launch'`), once per sortie.
  - Wait SHOTS.a01Delay (0.25 s), then play:
    shot 1: `anchor: 'world'`, `target: 'player'`, `look: [0, 0, 0]`. Camera fixed at x = `player.pos.x` at launch + SHOTS.a01Side (34 m), y = CARRIER.deckY + SHOTS.a01Low (2.5 m), z = `player.pos.z` at launch − SHOTS.a01Ahead (160 m). The camera stays still on the deck and turns to follow the aircraft as it races past. fov 40, dur SHOTS.a01Dur (1.6 s), cut 'hard', handheld 0.6.
    shot 2: `{ cockpit: true, dur: 0.1 }` with cut 'white'.
  - opts: `{ duck: null }` (keep the catapult sound loud).

Step 4. B-01 "the formation against the sun".
  - Trigger: in `update`, once per sortie, when all are true: `ctx.mode === 'flight'`; at least SHOTS.b01After (22 s) of flight since launch; both wingmen have `state === 'formation'`; `ctx.foesNear === 0`; `radio.speaking()` has been false for at least 2 s.
  - Shot: let C = the middle of the three aircraft at the moment the shot starts. `anchor: 'world'`, `from` = C − SUN_DIR × SHOTS.b01Dist (320 m) + (0, SHOTS.b01Up (25 m), 0), `to` = `from` + the player's velocity × SHOTS.b01Dur (so the camera keeps pace with the formation), `targetMid: ['player', 'wing0', 'wing1']`, `look: [0, 0, 0]`. The sun is behind the three aircraft from the camera's view, so they are dark silhouettes with bright edges and the glow of the sun around them. fov from 18 to 26 (slow widening), dur SHOTS.b01Dur (4.5 s), cut 'black', handheld 0.3.
  - opts: `{ duck: 0.45 }`.

Step 5. C-01 + H-01 + H-02 + H-03 "the enemy fleet wakes up".
  - Trigger: the first time per sortie that the player comes within FLEET.wake of the fleet. Hold the fleet's first launch until this sequence ends (Step 7b).
  - Shot 1 (silhouette and lamps): `anchor: 'world'`. `from` = the player's position + (60 m behind and 15 m above the player, using the player's orientation at the start of the shot), `to` = `from` + the player's velocity × 2.4. `target: { pos: <world center of the ship nearest to the player> }`, `look: [0, 0, 0]`. fov 11 (telephoto), dur 2.4 s, cut 'black'. During this shot the ships' red lamps are dark at first (only silhouettes) and then light up one lamp box after another, from the stern of the nearest ship to its bow, over 1.8 s (Step 7b gives you `fleet.lampsOff()` and `fleet.lampOn(k)`). Each lamp turning on plays a short low click from `audio.ctx` (sine 140 Hz, 40 ms, gain 0.12, to `audio.world`), if `audio.ready`.
  - Shot 2 (under the hull): `anchor: 'world'`, `up: 'world'`. Let Y0 = the world y of the lowest box of the nearest ship, S = the world point of its stern on its center line, M = the world point of its middle on its center line (the ship's front is −Z in its own frame). `from` = (S.x, Y0 − SHOTS.c01Below (28 m), S.z), `to` = (M.x, Y0 − 28, M.z). `look` = `from` + (0, 40, 0) + 30 m toward the bow; `lookTo` = `to` + (0, 40, 0) + 30 m toward the bow. So the camera looks up at the hull and a little forward while it slides. fov 72, dur 3.0 s, cut 'hard', handheld 0.5. The hull must fill most of the frame for the whole shot; if it does not, lower SHOTS.c01Below and write the value in REPORT.md.
  - H-02 name tag: during shot 2, show a small text label at the bottom left of the screen (above the letterbox bar): the ship's type code from `SHOTS.tags.fleetShip` (default 'KR-3  CARRIER'). Plain system font (font-family "Hiragino Sans", "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif), white at 85 % opacity, letter-spacing 0.2em, a thin red line before the text. It fades in over 0.3 s, stays 2 s, fades out over 0.4 s. Create the DOM in space_shots.js with inline styles; remove it in `dispose()`.
  - Shot 3: `{ cockpit: true, dur: 0.1 }`, cut 'blend'.
  - opts: `{ duck: 0.3 }`.
  - When the sequence ends (`onDone`), release the fleet hold so the first squad launches.

Step 6. D-01 "the first transformation, seen from outside".
  - Trigger: `onXformStart()` (main.js calls it next to the existing 'xformStart' handling), only for the first transformation per sortie, and only if `ctx.foesNear === 0` within 1500 m (count live enemies within 1500 m; if any, do nothing now and try again at the next transformation).
  - Shot: anchor 'player', `up: 'anchor'`. Camera moves across the front of the aircraft from [-16, 3, -18] to [16, 5, -18] (left-front to right-front), look [0, 1, 0], fov 42, slow SHOTS.d01Slow (0.35), dur = FLIGHT.transformTime / SHOTS.d01Slow + 0.3 seconds (real time, so the whole transformation is seen), cut 'white', ease 'inOut'. Then `{ cockpit: true, dur: 0.1 }`, cut 'blend'.
  - opts: `{ duck: 0.6 }`.
  - Check that the camera never comes closer than 10 m to the aircraft model (Assault Form is taller than Orbit Form). If it does, move the path farther out and write the numbers in REPORT.md.

Step 7. Changes to existing files.
  a. main.js (marked `// [CINE G23]`): import and create `const spaceShots = new SpaceShots({ cine, player, wing, fleet, radio, pc: !PHONE_TUNE });` after `cine` exists; call `spaceShots.onLaunchStart()` right after `S.mode = 'launch'`; call `spaceShots.onXformStart()` in the 'xformStart' branch; call `spaceShots.update(dt, ctx)` once per flight frame (keep one ctx object and update its fields; do not allocate); call `spaceShots.resetSortie()` at every new launch and next to every `cine.stop()` added by G21.
  b. enemies.js (fleet class only, marked `// [CINE G23]`): add `hold` (boolean, default false; while true, `update` does not launch squads but still does everything else), `lampsOff()` (sets the lamp material's color/emissive to a dark value), `lampOn(k)` (k from 0 to 1: lights the first k fraction of lamp boxes of the nearest ship, ordered stern to bow; the simplest correct way is to give each lamp box its own material clone at build time so they can be lit one by one; there are few lamps, so this is cheap), and `lampsReset()` (all lamps back to normal). Restore normal lamps at the end of the sequence and on `resetSortie()`. In SpaceShots, set `fleet.hold = true` when the player first comes within FLEET.wake and the moment is going to play, and `false` in `onDone`. If the moment cannot play (Step 2 a/b), do not hold.

Step 8. Phone and PC: the same shots and timings on both. Space_shots.js adds no meshes, lights or render passes. On phone, the lamp click sound is skipped.

TESTS AND DELIVERABLES
1. Every changed or new file in full, at its original path: roman/js/cine/space_shots.js, roman/js/enemies.js, roman/js/main.js.
2. roman/tests/cine/t_space_shots.mjs — Node test with fakes (real `three`; a fake cine that records `play` calls and their shots/opts and lets the test end a sequence by calling the recorded `onDone`; fake player at the origin heading -Z; fake wingmen in 'formation'; fake fleet with `hold`, `lampsOff`, `lampOn`, `lampsReset` spies and one ship at (0, 0, -4000); fake radio). Print one line per check, `PASS` or `FAIL`:
   (1) `onLaunchStart()` then 0.3 s of updates: exactly one `play`, whose first shot has fov 40 and dur 1.6;
   (2) a second `onLaunchStart()` in the same sortie does not play again; after `resetSortie()` it plays again;
   (3) B-01 does not play before 22 s of flight, does not play while `radio.speaking()` is true, and plays once after both conditions are met;
   (4) for B-01, the vector from the camera to C points within 10 degrees of SUN_DIR (the sun is behind the formation);
   (5) moving the player to 4400 m from the ship plays the fleet sequence once, sets `fleet.hold` true, and `onDone` sets it false;
   (6) `onXformStart()` with an enemy 1000 m away does not play; a later `onXformStart()` with none near plays once with `slow` 0.35;
   (7) nothing plays while `ctx.inDest` is true or `ctx.start === 'tut'`;
   (8) 10,000 `update` calls run in under 30 ms;
   final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. ASSUMPTIONS.md and REPORT.md (every change, file by file; the shot list with real camera numbers; anything in FACTS that was different).
Return everything as one zip named G23_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/.
2. Do not edit roman/js/cine/cine.js, roman/js/descent.js, roman/js/space.js, roman/js/fx.js, roman/js/acefx.js, roman/js/audio.js, roman/css/style.css, anything in roman/js/ember/, roman/js/rescue/ or roman/js/stage/. Do not edit icarus/index.html. Do not change saved-data keys.
3. Do not use names, characters, designs, music or images from other works. No image or audio files. No network loads except `three` through the import map.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals.

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_space_shots.mjs prints `ALL_PASSED=true`.
3. In the game (NO ORDERS episode, free flight): the launch shows the side shot; about 22 s later the backlit formation shot plays; flying toward the enemy fleet shows the dark ships lighting up, the shot under the hull with the type label, and then the fighters launch; the first transformation is shown from outside in slow motion. Each plays once per sortie and can be skipped with fire or boost.

END OF ORDER
```
