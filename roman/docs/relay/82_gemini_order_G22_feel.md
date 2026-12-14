# Gemini 指示書 G22：手触りの演出（大物の撃墜・最後の1機・極太の前の静けさ・耳鳴り・無線の途切れ）

- 作成：2026-12-14 03:00 JST（Claude）
- もとのネタ：`cinematic_idea_bank.md` の E-01・E-02・I-01・I-02・K-01（束3）
- J-01（被弾で映像が欠ける）は、もう main にある（main.js の `S.scrHit`・`S.glitch`、全周スクリーンのタイルが乱れる）。だからこの指示書には入れず、代わりに I-02（耳鳴り）を入れた。
- **前提**：G21 が入ってから（2026-12-14 stage/base 30b3f2e に入った。公開前なので main ではなく stage/base から zip を作る）。zip は stage/base（G21 入り）から、下の INPUT FILES をそのまま。
- 結果は Drive の My Drive/orbital-relay/gemini_G22/。
- 持ち主表（05）：新規 `roman/js/cine/feel.js`、`roman/tests/cine/t_feel.mjs`、radio.js の `dropout` の追加、main.js の [CINE G22] の差し込み。
- 2026-12-14 入力 zip を作って Drive に置いた（stage/base 30b3f2e から、Drive id 1O2LYxKKtVMvE_uf8CWV8BSX3b8R3mFmI）。

## 貼り付け文

```
TASK G22: Add five "feel" moments to the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), using the cinematic layer `Cine` that already exists in roman/js/cine/cine.js. The five moments are listed in WHAT TO BUILD. They happen automatically during normal play in every episode.

READ THIS FIRST
- Write plain JavaScript ES modules. No TypeScript, no build step, no new libraries.
- New code goes in the new file roman/js/cine/feel.js. Changes to existing files are small and marked with `// [CINE G22]`.
- Every number goes into one exported object `FEEL` at the top of feel.js, with a short English comment per value.
- No memory allocation inside per-frame functions.
- Do not change roman/js/cine/cine.js. Use only its public methods: `slow(scale, holdSec, inSec, outSec)`, `duck(level, sec, holdSec)`, `unduck(sec)`, `get active`, `get timeScale`. Read cine.js to learn their exact behaviour.

INPUT FILES (in G22_inputs.zip; read them all first)
- roman/js/cine/cine.js, roman/js/main.js, roman/js/weapons.js, roman/js/hostiles.js, roman/js/enemies.js, roman/js/radio.js, roman/js/audio.js, roman/js/bgm.js, roman/js/acefx.js, roman/js/fx.js, roman/js/util.js, roman/index.html
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

FACTS ABOUT THE CURRENT CODE (verify; if one is wrong, follow the file and note it in ASSUMPTIONS.md)
F1. main.js creates `const cine = new Cine({...})` (marked `[CINE G21]`).
F2. main.js has `const tgtAll = { get list() {...}, kill: (t) => ... }`. Kinds of target object: `t.enemy` (enemy fighter from the fleet), `t.drone` (drone), `t.swarm` (small suicide drone), `t.warden` (hard guard machine, hp 30), plain training targets. Every target has `pos` (Vector3), `alive` (boolean) and `r` (radius in m).
F3. When the player destroys something, main.js runs an `onKill: (t) => { ... }` callback (passed to the weapons). Rin's sniper kills go through `tgtAll.kill(t)` inside the `rinSniper.update(...)` call (marked `[G8]`).
F4. weapons.js: the laser state is `weapons.lz` with `state` ('ready', 'charge', 'fire', ...), `full` (true when the thick charge is complete and waiting), and `thin`. The thick beam fires where weapons.js calls `this.onFire && this.onFire()` and `this.audio.laserFire(true)`.
F5. main.js `hitPlayer(dmg, point, src)` is called when the player is hit; `S.glitch` and `S.scrHit` already make the screen flicker. Do not change that.
F6. radio.js: class `Radio` with `say(key, pri, force)`, `speaking()`, `update(dt)`, and a face element (`this.faceEl`, `this.faceImg`) shown next to the subtitles. `audio.static(on)` turns a soft radio static on and off.
F7. `explosions` (fx.js) and `audio.explosion(size)` make the normal explosion picture and sound.

WHAT TO BUILD

Step 1. Create roman/js/cine/feel.js exporting `FEEL` and `class Feel`.
  Constructor: `new Feel({ cine, audio, radio, player, camera, pc })`.
  Methods (all called from main.js, Step 7):
  - `kill(t)`: a target was destroyed (by the player or by Rin).
  - `bigFire()`: the thick laser has just fired.
  - `update(dt, raw, ctx)`: once per frame. `dt` is game time (already slowed), `raw` is real time. `ctx` = { foes, charging } where `foes` is the current list of live enemy targets near the player (Step 7c) and `charging` is true while the thick laser is fully charged and waiting (`weapons.lz.state === 'charge' && weapons.lz.full`).
  - `blast(pos, size)`: a large explosion happened at `pos` (used for Step 5).
  - `reset()`: clear all timers (called at the same reset points as `cine.stop()`).

Step 2. E-01 "big kill: light, a moment of silence, then the boom".
  - A kill is "big" when `t.warden` is true, or `t.big` is true, or `t.r >= FEEL.bigR` (12 m).
  - On a big kill (inside `kill(t)`): (a) call `cine.duck(FEEL.bigDuck, 0.03, FEEL.bigGap)` with FEEL.bigDuck = 0.05 and FEEL.bigGap = 0.22 seconds, so the world goes almost silent at once; (b) schedule a deep boom FEEL.bigGap seconds later (real time): a synthesized sound made in feel.js with `audio.ctx` (a low sine sweep from 70 Hz down to 32 Hz over 1.2 s plus filtered noise, peak gain about 0.9, connected to `audio.world`), and the duck releases at the same moment. The normal kill explosion sound still plays at the moment of the kill (do not remove it); the silence covers it only for the gap. If `audio.ready` is false, do nothing with sound.
  - Do not add a slow motion here.

Step 3. E-02 "the last enemy of a fight: 0.4 s of slow motion".
  - Keep a flag `inFight`. It becomes true when `ctx.foes` has at least FEEL.fightMin (2) live foes within FEEL.fightR (3000 m) of the player. It becomes false FEEL.fightCool (6 s) after the last foe within FEEL.fightR is gone.
  - On `kill(t)`: if `inFight` is true and, after this kill, no live foe is left within FEEL.fightR of the player (count `ctx.foes` from the last `update`, excluding `t`), call `cine.slow(FEEL.lastSlow, FEEL.lastHold, 0.05, FEEL.lastOut)` with lastSlow 0.3, lastHold 0.4, lastOut 0.45. Do this at most once per FEEL.lastCool (8 s).
  - Do not slow down when `cine.active` is true (a sequence already controls time).

Step 4. I-01 "a beat of silence before the thick laser".
  - While `ctx.charging` is true for longer than FEEL.holdMin (0.15 s), duck to FEEL.chargeDuck (0.12) over 0.25 s and keep it (`cine.duck(0.12, 0.25, null)`). The charge sound of the laser is part of the world sound, so it also becomes quiet; that is intended.
  - On `bigFire()`: release at once (`cine.unduck(0.04)`), so the shot sound comes back loud.
  - If `ctx.charging` becomes false without `bigFire()` (cancelled), release over 0.3 s.

Step 5. I-02 "ringing ears after a close big explosion".
  - On `blast(pos, size)` with distance from the player less than FEEL.ringR × size (FEEL.ringR = 120 m), and also on a big kill (Step 2) closer than FEEL.ringR × 2:
    (a) play a thin high tone in feel.js: sine at FEEL.ringHz (3600 Hz), gain 0.035, fading out over FEEL.ringSec (2.2 s), connected to `audio.master` (so the duck does not hide it);
    (b) during the same time make the world sound muffled: `cine.duck(0.35, 0.05, FEEL.ringSec * 0.6)`.
  - At most once per 5 s.

Step 6. K-01 "the radio drops out and comes back".
  - Add one method to radio.js: `dropout(sec)`. Mark it `// [CINE G22]`. While it runs (sec real seconds, default 1.6):
    (a) the face image next to the subtitles flickers: every 60 to 120 ms switch its CSS `opacity` between 0.15 and 0.9 and its CSS `filter` between 'none' and 'contrast(1.8) brightness(1.4)'; put both back exactly as they were at the end;
    (b) the subtitle text element (inside `#subs`; find it in index.html and radio.js) flickers the same way;
    (c) `audio.static(true)` at the start and `audio.static(false)` at the end, plus a short burst of louder noise at the start (create it in radio.js with `audio.ctx`, 0.25 s, gain 0.08, to `audio.master`);
    (d) the current line keeps playing; nothing is skipped or reordered.
  - Automatic trigger: in feel.js, when a big kill (Step 2) or a `blast` happens closer than FEEL.dropR (300 m), call `radio.dropout(1.4)` if `radio.speaking()` is true.
  - Dev trigger: if the URL has `?feel=test`, pressing the key `KeyK` calls `radio.dropout(2)`, `KeyL` calls `kill({ warden: true, pos: <a point 800 m in front of the player>, r: 16 })` on Feel only (no real target is touched), and `KeyJ` calls `blast(<a point 60 m in front of the player>, 1)`.

Step 7. main.js hooks (small, marked `// [CINE G22]`):
  a. `import { Feel } from './cine/feel.js';` and after `cine` exists: `const feel = new Feel({ cine, audio, radio, player, camera, pc: !PHONE_TUNE });`
  b. In the `onKill: (t) => { ... }` callback (F3) add `feel.kill(t);`. In the Rin sniper kill callback inside `rinSniper.update(...)` (marked `[G8]`) add `feel.kill(t);` after `tgtAll.kill(t);`.
  c. Once per frame where the flight is updated (near the `rinSniper.update` call), call `feel.update(dt, raw, ctx)`. Build `ctx.foes` without allocating a new array each frame: keep one array at module level, clear it with `length = 0`, and push the live items of `fleet.list`, `drones.list` and `hostiles.list` (only `alive` ones). `raw` is not available inside simulate: store the real frame time in `S.rawDt` inside `frame(now)` (one marked line next to the existing `raw` line) and pass `S.rawDt`.
  d. Where the thick beam fires (F4: the weapons `onFire` callback in main.js, or add one if it does not exist), call `feel.bigFire()`.
  e. Find where main.js makes big explosions (for example fuel tank chains or the ship/warden destruction: search `explosions.spawn(` with a size argument of 20 or more and `audio.explosion(` with a size of 1 or more) and call `feel.blast(pos, size / 20)` next to each one. List every place in REPORT.md.
  f. Call `feel.reset()` next to every `cine.stop()` that G21 added.

Step 8. Phone and PC: identical behaviour. No new render passes, meshes or lights.

TESTS AND DELIVERABLES
1. Every changed or new file in full, at its original path: roman/js/cine/feel.js, roman/js/radio.js, roman/js/main.js.
2. roman/tests/cine/t_feel.mjs — Node test with fakes (real `three`; a fake cine that records calls to slow/duck/unduck and has `active` false and `timeScale` 1; audio = { ready: false }; a fake radio with `speaking()` and a `dropout` spy). Print one line per check, `PASS` or `FAIL`:
   (1) `kill({ warden: true, pos, r: 16, alive: false })` calls `cine.duck` once with level 0.05 and does not call `cine.slow`;
   (2) after `update` with 3 foes near the player, killing them one by one calls `cine.slow` exactly once, at the third kill;
   (3) a plain kill with no fight (`inFight` false) never calls `cine.slow`;
   (4) `charging` true for 0.3 s calls `duck(0.12, ...)`; `bigFire()` then calls `unduck` with a time of 0.1 s or less;
   (5) a big kill 100 m away while `radio.speaking()` is true calls `radio.dropout` once;
   (6) 10,000 `update` calls with 30 foes run in under 30 ms;
   final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. ASSUMPTIONS.md and REPORT.md (every change, file by file; the list of explosion places from Step 7e).
Return everything as one zip named G22_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/.
2. Do not edit roman/js/cine/cine.js, roman/js/descent.js, roman/js/space.js, roman/js/fx.js, roman/js/acefx.js, roman/js/audio.js, roman/css/style.css, anything in roman/js/ember/, roman/js/rescue/ or roman/js/stage/. Do not edit icarus/index.html. Do not change saved-data keys.
3. Do not use names, characters, designs, music or images from other works. No image or audio files. No network loads except `three` through the import map.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals.

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_feel.mjs prints `ALL_PASSED=true`.
3. In the game: destroying a warden gives a short silence then a deep boom; the last enemy of a group gives a short slow motion; holding a full thick charge goes quiet and the shot is loud; with `?feel=test`, K, L and J show the radio dropout, big kill and ringing.

END OF ORDER
```
