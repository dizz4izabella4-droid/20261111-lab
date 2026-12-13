# Gemini 指示書 G8：リンの狙撃（全話）

- 本人：「一瞬　一撃　遠く　爆発でわかる　これでいこう」「リンの狙撃はもう作って」
- 入力の zip（G8_inputs.zip）は ember/base（8e0c00e 以降）から、下の INPUT FILES をそのまま。
- 結果は Drive の My Drive/orbital-relay/gemini_G8/。

## 貼り付け文

```
TASK G8: In the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), replace the rifle of the wingman Rin with a sniper beam, in every episode where Rin flies with the player. Top-quality visuals, on PC and on phone.

CONTEXT
1. Two wingmen fly with the player: Haru (Wingman name 'L2', role 'haru') and Rin (name 'L3', role 'rin'), created in main.js (`const wing = [...]`, `wing[1].role = 'rin'`). Their movement is in wingmen.js.
2. Today both shoot the same slow rifle bolts at enemy fighters through `WingGuns` in enemies.js (`wingGuns.update(dt, wing, fleet.list, onKill)` in main.js). That only runs in open space (`fleetOn()`), not inside destinations such as the Icarus city of the episode EMBER LINE, where the wingmen also follow the player (`wingFollow`, `wingLift`).
3. Enemy kinds and how main.js kills them (see `tgtAll` in main.js): enemy fighters `t.enemy` → `fleet.kill(t)`; drones `t.drone` → `drones.kill(t)`; swarm drones `t.swarm` → `hostiles.kill(t)`; wardens `t.warden` → `hostiles.kill(t)`.
4. The space scene (space.js) and the player's laser (weapons.js) are the quality bar. Rin's shot must look at least as good. You may improve the existing wingman, rifle-bolt and explosion code when the result is as good or better on both PC and phone.

THE SNIPER SHOT (the user's four words)
A. Instant (一瞬): no charge, no warning line, no aim line. In one frame a single thin, very bright beam appears from Rin's rifle muzzle to the target, and it is gone within 0.2 s (a fast fade, with a faint afterglow allowed).
B. One hit (一撃): the target it hits is destroyed by that one shot, in the same frame. Rin never misses.
C. Far (遠く): Rin shoots from far behind, deep in the scene. While enemies are present, Rin hangs back 500 to 1000 m behind the player (and somewhat to the side or above, so she is not hidden inside the player's own model), and shoots targets up to 5000 m away from her. The beam therefore crosses a long stretch of the screen.
D. Known by the explosion (爆発でわかる): the player mainly notices a distant enemy suddenly bursting apart. Make that explosion clearly different from other kills: a sharp, bright flash first, then debris and a short shock ring, readable at 3000 m. A short, sharp crack sound at the shot, and a distant boom on the kill.

WHAT TO BUILD
1. New file roman/js/rin_sniper.js exporting `RIN` (all tunables: hang-back distance, range, reload seconds, beam colour, beam life, explosion size, PC/phone counts) and `class RinSniper` with:
   - `constructor(scene, opts)` with `opts.pc` (true = PC, false = phone).
   - `update(dt, rin, player, foes, kill, camera, blocked)`: `rin` is the Wingman object; `foes` is an array of candidate enemies (objects with `pos`, `alive`); `kill(t)` destroys one enemy; `blocked(a, b)` is optional and returns true when a building stands between points a and b. Choose the target, fire, call `kill(t)` once, draw the beam and the explosion.
   - `clear()` and `dispose()`.
2. Target choice: alive enemies within range and not `blocked`. Prefer one inside the camera view and more than 600 m from the player, so the player sees it burst; otherwise the nearest. Reload 3.5 to 6 s between shots (random in that range). Only Rin shoots this way. Wardens (`t.warden`) are never targeted; enemy fighters, drones and swarm drones are.
3. Rin's position: make wingmen.js move Rin to the hang-back position while `foes` has any target in range, and back to her normal slot otherwise, smoothly (no snapping). Haru's behaviour does not change.
4. main.js hooks (small, marked): remove Rin from `wingGuns` (Haru keeps his rifle), create one `RinSniper`, and call its `update` every flight frame where Rin is in formation: in open space with the same enemy lists as today plus drones and swarm drones, and inside destinations (the EMBER LINE city) with the swarm drones of `hostiles`. Kill through the same calls as `tgtAll`, then play the existing Rin kill radio line (`wingSay('wing_kill_rin', 1)`). Pass a `blocked` function that uses the existing building boxes (`world.boxes`) in destinations.
5. Sound: synthesize the crack and the distant boom in audio.js (Web Audio only, no files), on the world bus (`this.world`) like the other effects.
6. Quality levels: PC (Apple M4 class, 1440p, 60 fps): full beam with glow and afterglow, full explosion. Phone (`opts.pc === false`, PHONE_TUNE in main.js, 30 fps): the same look with fewer particles; no extra render targets. Both must look finished. No per-frame memory allocation in `update`.

EDIT ONLY: roman/js/rin_sniper.js (new), roman/js/wingmen.js, roman/js/enemies.js, roman/js/audio.js, roman/js/fx.js, and roman/js/main.js through small hooks only. Mark every change in existing files with `// [G8]`.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or the files in roman/conversation/.
2. Do not edit icarus/index.html. Do not change saved-data keys.
3. Do not use names, characters, designs, music or images from other works. No image or audio files; generate everything in code. No network loads except `three` through the import map.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals.

DELIVERABLES
1. Every changed or new file in full, at its original path.
2. roman/tests/g8/t_rin_sniper.mjs — Node test with fakes (real `three` package, fake scene objects as needed). Checks, one line each, `PASS` or `FAIL`:
   (1) with one enemy 3000 m away and reload done, one `update` fires: `kill` is called exactly once for that enemy, in that same call;
   (2) the beam is visible right after the shot and invisible 0.25 s later;
   (3) a warden-only `foes` list never fires;
   (4) with `blocked` always true, nothing fires;
   (5) two shots are at least 3.5 s apart;
   (6) 600 frames of `update` with 20 enemies run in under 50 ms total and allocate no new objects per frame (count with a wrapper or by design);
   final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. roman/tests/g8/rin_sniper_view.html — runs alone: a player marker, Rin far behind, enemies scattered 1000 to 4500 m ahead; buttons "fire now", "PC/phone".
4. ASSUMPTIONS.md and REPORT.md (every change, file by file; what differs between PC and phone).
Return everything as one zip named G8_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G8_inputs.zip; read them all first)
- roman/js/main.js, roman/js/wingmen.js, roman/js/enemies.js, roman/js/drones.js, roman/js/hostiles.js
- roman/js/weapons.js, roman/js/fx.js, roman/js/acefx.js, roman/js/audio.js, roman/js/space.js, roman/js/models.js, roman/js/quality.js, roman/js/util.js
- roman/index.html

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_rin_sniper.mjs prints `ALL_PASSED=true`.
3. In the game, in open space and in the EMBER LINE city, Rin's shots show as one thin flash from far behind and the target bursts at once; Haru still uses his rifle.

END OF ORDER
```
